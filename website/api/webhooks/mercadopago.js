import {
  approveOrderFromWebhook,
  getOrderById,
  recordWebhookEvent,
  updateOrderStatusFromWebhook,
} from '../_lib/db.js';
import { verifyMercadoPagoSignature } from '../_lib/crypto.js';
import { getDownloadConfig, getMercadoPagoConfig, getN8nSaleWebhookConfig, isMockMode } from '../_lib/env.js';
import { getQueryParam, isSafeHttpUrl, isValidUuid, parseJsonBody, sendNoStoreJson } from '../_lib/http.js';
import { fetchMercadoPagoPayment } from '../_lib/mercadopago.js';

function mapMercadoPagoStatus(mpStatus) {
  switch (mpStatus) {
    case 'approved':
      return 'approved';
    case 'in_process':
    case 'authorized':
    case 'in_mediation':
      return 'in_process';
    case 'pending':
      return 'pending';
    case 'rejected':
      return 'rejected';
    case 'cancelled':
      return 'cancelled';
    case 'refunded':
    case 'charged_back':
      return 'refunded';
    default:
      return 'pending';
  }
}

/**
 * POST /api/webhooks/mercadopago
 *
 * Seguridad obligatoria:
 * 1. Valida la firma HMAC-SHA256 (`x-signature` + `x-request-id` + `data.id`) con `MP_WEBHOOK_SECRET`.
 * 2. Consulta SIEMPRE el estado real del pago contra la API de Mercado Pago (`GET /v1/payments/{id}`).
 * 3. Verifica que `external_reference` coincida con una orden real, que la moneda sea ARS y que
 *    el monto pagado cubra el monto esperado de la orden.
 * 4. Solo si Mercado Pago confirma `status === 'approved'` habilita `descarga_jti` y `descarga_expira_en`.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendNoStoreJson(res, 405, { error: 'Método no permitido.' });
  }

  let body = {};
  try {
    body = await parseJsonBody(req);
  } catch {
    body = {};
  }

  const mpCfg = getMercadoPagoConfig();

  const queryType = getQueryParam(req, 'type') || getQueryParam(req, 'topic') || '';
  const bodyType = typeof body.type === 'string' ? body.type : typeof body.topic === 'string' ? body.topic : '';
  const eventType = (queryType || bodyType || '').toLowerCase();

  const queryDataId = getQueryParam(req, 'data.id') || getQueryParam(req, 'id') || '';
  const bodyDataId = body?.data?.id != null ? String(body.data.id) : body?.id != null ? String(body.id) : '';
  const dataId = queryDataId || bodyDataId;

  // 1. Verificación de firma HMAC-SHA256 de Mercado Pago
  const xSignature = req.headers?.['x-signature'];
  const xRequestId = req.headers?.['x-request-id'];

  const sigCheck = verifyMercadoPagoSignature({
    xSignature,
    xRequestId,
    dataId: queryDataId || bodyDataId,
    secret: mpCfg.webhookSecret,
    maxAgeSeconds: mpCfg.webhookMaxAgeSeconds,
  });

  if (!sigCheck.valid) {
    const canBypassUnsigned = isMockMode() && mpCfg.allowUnsignedWebhook;
    if (!canBypassUnsigned) {
      return sendNoStoreJson(res, 401, {
        error: 'Firma de webhook inválida.',
        detail: sigCheck.reason,
      });
    }
  }

  // Ignoramos eventos que no sean de pagos (ej. merchant_order o test ping sin payment id)
  if (eventType && eventType !== 'payment' && !eventType.startsWith('payment.')) {
    return sendNoStoreJson(res, 200, { received: true, ignored: true, type: eventType });
  }

  if (!dataId) {
    return sendNoStoreJson(res, 400, { error: 'Falta el ID del pago (data.id).' });
  }

  try {
    // 2. Consultar la API oficial de Mercado Pago para verificar el pago real
    const mockPayment = isMockMode() ? body.__mock_payment || null : null;
    const payment = await fetchMercadoPagoPayment(dataId, mockPayment);

    const mpPaymentId = String(payment.id || dataId);
    const mpStatus = String(payment.status || 'pending');
    const mpStatusDetail = payment.status_detail ? String(payment.status_detail) : null;
    const orderId = String(payment.external_reference || payment.metadata?.order_id || '').trim();

    if (!isValidUuid(orderId)) {
      await recordWebhookEvent({
        eventKey: `payment:${mpPaymentId}:${mpStatus}:no-order`,
        mpPaymentId,
        topic: eventType || 'payment',
        procesadoOk: false,
        detalle: 'Pago sin external_reference UUID válido',
      });
      return sendNoStoreJson(res, 200, { received: true, ignored: true, reason: 'order_id inválido' });
    }

    const order = await getOrderById(orderId);
    if (!order) {
      await recordWebhookEvent({
        eventKey: `payment:${mpPaymentId}:${mpStatus}:missing-order`,
        mpPaymentId,
        topic: eventType || 'payment',
        procesadoOk: false,
        detalle: `Orden ${orderId} no encontrada`,
      });
      return sendNoStoreJson(res, 200, { received: true, ignored: true, reason: 'orden no encontrada' });
    }

    const mappedStatus = mapMercadoPagoStatus(mpStatus);
    const rawSummary = {
      id: mpPaymentId,
      status: mpStatus,
      status_detail: mpStatusDetail,
      transaction_amount: payment.transaction_amount ?? null,
      currency_id: payment.currency_id ?? null,
      payment_method_id: payment.payment_method_id ?? null,
      date_approved: payment.date_approved ?? null,
      live_mode: payment.live_mode ?? null,
    };

    if (mappedStatus === 'approved') {
      // 3. Validación estricta de moneda y monto pagado
      const currency = String(payment.currency_id || '').toUpperCase();
      const paidAmount = Number(payment.transaction_amount);
      const expectedAmount = Number(order.monto_ars);

      if (currency !== 'ARS' || !Number.isFinite(paidAmount) || paidAmount + 0.01 < expectedAmount) {
        await recordWebhookEvent({
          eventKey: `payment:${mpPaymentId}:amount-mismatch`,
          mpPaymentId,
          topic: eventType || 'payment',
          procesadoOk: false,
          detalle: `Monto/moneda inconsistente: pagado=${paidAmount} ${currency}, esperado=${expectedAmount} ARS`,
        });
        return sendNoStoreJson(res, 422, {
          error: 'El monto o la moneda del pago no coincide con la orden.',
        });
      }

      const { ttlHours } = getDownloadConfig();
      const buyerEmail = payment?.payer?.email ? String(payment.payer.email).trim().toLowerCase() : null;

      await approveOrderFromWebhook({
        orderId: order.id,
        mpPaymentId,
        mpStatus,
        mpStatusDetail,
        buyerEmail,
        mpRawSummary: rawSummary,
        ttlHours,
      });

      await recordWebhookEvent({
        eventKey: `payment:${mpPaymentId}:approved`,
        mpPaymentId,
        topic: eventType || 'payment',
        procesadoOk: true,
        detalle: `Orden ${order.id} aprobada y link de descarga habilitado`,
      });

      // Notificación opcional a n8n (no bloquea ni falla la entrega si n8n no responde)
      const n8n = getN8nSaleWebhookConfig();
      if (!isMockMode() && n8n.url && isSafeHttpUrl(n8n.url)) {
        try {
          const headers = { 'Content-Type': 'application/json' };
          if (n8n.secret) headers['X-Webhook-Secret'] = n8n.secret;
          await fetch(n8n.url, {
            method: 'POST',
            headers,
            signal: AbortSignal.timeout(3500),
            body: JSON.stringify({
              event: 'pdf_sale_approved',
              order_id: order.id,
              mp_payment_id: mpPaymentId,
              producto_titulo: order.producto_titulo,
              producto_slug: order.producto_slug,
              monto_ars: Number(order.monto_ars),
              moneda: 'ARS',
              comprador_nombre: order.comprador_nombre || null,
              comprador_email: buyerEmail || order.comprador_email || null,
              utm_source: order.utm_source || null,
              utm_medium: order.utm_medium || null,
              utm_campaign: order.utm_campaign || null,
              utm_content: order.utm_content || null,
              pagado_en: new Date().toISOString(),
            }),
          });
        } catch {
          /* n8n timeout o error no debe frenar la confirmación de Mercado Pago */
        }
      }

      return sendNoStoreJson(res, 200, { received: true, order_id: order.id, estado: 'approved' });
    }

    // Estados no aprobados (pending, in_process, rejected, cancelled, refunded)
    await updateOrderStatusFromWebhook({
      orderId: order.id,
      estado: mappedStatus,
      mpPaymentId,
      mpStatus,
      mpStatusDetail,
      mpRawSummary: rawSummary,
    });

    await recordWebhookEvent({
      eventKey: `payment:${mpPaymentId}:${mappedStatus}`,
      mpPaymentId,
      topic: eventType || 'payment',
      procesadoOk: true,
      detalle: `Orden ${order.id} actualizada a ${mappedStatus}`,
    });

    return sendNoStoreJson(res, 200, { received: true, order_id: order.id, estado: mappedStatus });
  } catch (err) {
    const status = err.statusCode || 500;
    return sendNoStoreJson(res, status, {
      error: status < 500 || status === 502 || status === 503 ? err.message : 'Error procesando webhook.',
    });
  }
}
