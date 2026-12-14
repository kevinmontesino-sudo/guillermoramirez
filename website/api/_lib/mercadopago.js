import { getMercadoPagoConfig, isMockMode } from './env.js';

const MP_API_BASE = 'https://api.mercadopago.com';

/**
 * Crea una preferencia de Mercado Pago Checkout Pro.
 * Nunca recibe el precio del cliente: usa siempre el precio leído desde la base de datos.
 */
export async function createCheckoutPreference({
  orderId,
  orderAccessToken,
  product,
  siteUrl,
  buyerEmail,
  buyerName,
}) {
  const mp = getMercadoPagoConfig();
  const baseReturn = `${siteUrl}/pdfs/compra/${encodeURIComponent(orderId)}?t=${encodeURIComponent(orderAccessToken)}`;

  if (isMockMode()) {
    const fakePrefId = `MOCK-PREF-${orderId.slice(0, 8)}`;
    const mockCheckoutUrl = `${baseReturn}&mp_result=pending&mock_checkout=1`;
    return {
      id: fakePrefId,
      init_point: mockCheckoutUrl,
      sandbox_init_point: mockCheckoutUrl,
      checkout_url: mockCheckoutUrl,
      mock: true,
    };
  }

  if (!mp.accessToken) {
    const err = new Error('Mercado Pago no está configurado (falta MP_ACCESS_TOKEN).');
    err.statusCode = 503;
    throw err;
  }

  const unitPrice = Number(product.precio_ars);
  const body = {
    items: [
      {
        id: product.id,
        title: product.titulo.slice(0, 250),
        description: (product.descripcion_corta || product.descripcion || product.titulo).slice(0, 250),
        quantity: 1,
        currency_id: 'ARS',
        unit_price: unitPrice,
      },
    ],
    external_reference: orderId,
    notification_url: `${siteUrl}/api/webhooks/mercadopago`,
    back_urls: {
      success: `${baseReturn}&mp_result=success`,
      pending: `${baseReturn}&mp_result=pending`,
      failure: `${baseReturn}&mp_result=failure`,
    },
    auto_return: 'approved',
    statement_descriptor: mp.statementDescriptor,
    metadata: {
      order_id: orderId,
      product_id: product.id,
      product_slug: product.slug,
    },
  };

  if (buyerEmail || buyerName) {
    body.payer = {};
    if (buyerEmail) body.payer.email = buyerEmail;
    if (buyerName) body.payer.name = buyerName;
  }

  const res = await fetch(`${MP_API_BASE}/checkout/preferences`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${mp.accessToken}`,
      'Content-Type': 'application/json',
      'X-Idempotency-Key': `pref-${orderId}`,
    },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      `Mercado Pago rechazó la creación de preferencia (${res.status}): ${data?.message || 'Error desconocido'}`
    );
    err.statusCode = 502;
    throw err;
  }

  // Mercado Pago depreció sandbox_init_point para credenciales de prueba modernas:
  // tanto en prueba como en producción se usa siempre init_point.
  const checkoutUrl = data.init_point || data.sandbox_init_point;

  return {
    id: data.id,
    init_point: data.init_point,
    sandbox_init_point: data.sandbox_init_point,
    checkout_url: checkoutUrl,
    mock: false,
  };
}

/**
 * Consulta un pago directamente en la API oficial de Mercado Pago.
 * Obligatorio desde el webhook: jamás confiamos en datos enviados por el navegador
 * ni aprobamos una orden sin verificar el pago contra Mercado Pago.
 */
export async function fetchMercadoPagoPayment(paymentId, mockOverride = null) {
  if (isMockMode()) {
    if (mockOverride) return mockOverride;
    const err = new Error('En TIENDA_MOCK_MODE debés pasar mockOverride o usar el script de pruebas.');
    err.statusCode = 400;
    throw err;
  }

  const mp = getMercadoPagoConfig();
  if (!mp.accessToken) {
    const err = new Error('Mercado Pago no está configurado (falta MP_ACCESS_TOKEN).');
    err.statusCode = 503;
    throw err;
  }

  const cleanId = encodeURIComponent(String(paymentId).trim());
  const res = await fetch(`${MP_API_BASE}/v1/payments/${cleanId}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${mp.accessToken}`,
      Accept: 'application/json',
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      `No se pudo verificar el pago ${paymentId} en Mercado Pago (${res.status}): ${data?.message || 'Error'}`
    );
    err.statusCode = res.status === 404 ? 404 : 502;
    throw err;
  }

  return data;
}
