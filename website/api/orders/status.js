import { getOrderWithProductById } from '../_lib/db.js';
import { sha256Hex, signDownloadToken, timingSafeEqualStr } from '../_lib/crypto.js';
import { getDownloadConfig, getSiteUrl } from '../_lib/env.js';
import { getQueryParam, isValidUuid, sendNoStoreJson } from '../_lib/http.js';

/**
 * GET /api/orders/status?order_id=<uuid>&t=<orderAccessToken>
 *
 * Consulta el estado real de una orden en la base de datos.
 * - Exige el token opaco `t` emitido al crear el checkout (`access_token_hash`).
 * - NUNCA confía en parámetros `status=approved` de la URL del navegador.
 * - Solo cuando la orden está `approved` por el webhook verificado (y no venció ni
 *   agotó sus descargas) genera y devuelve el enlace de descarga temporal firmado.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendNoStoreJson(res, 405, { error: 'Método no permitido.' });
  }

  const orderId = (getQueryParam(req, 'order_id') || '').trim();
  const accessToken = (getQueryParam(req, 't') || '').trim();

  if (!isValidUuid(orderId) || accessToken.length < 16) {
    return sendNoStoreJson(res, 400, { error: 'Parámetros de consulta inválidos.' });
  }

  try {
    const order = await getOrderWithProductById(orderId);
    if (!order) {
      return sendNoStoreJson(res, 404, { error: 'Orden no encontrada.' });
    }

    const tokenHash = sha256Hex(accessToken);
    if (!timingSafeEqualStr(tokenHash, order.access_token_hash)) {
      return sendNoStoreJson(res, 403, { error: 'Token de acceso de orden inválido.' });
    }

    const response = {
      order_id: order.id,
      estado: order.estado,
      producto: {
        titulo: order.producto_titulo,
        slug: order.producto_slug,
        portada_url: order.portada_url || null,
        archivo_nombre: order.archivo_nombre || `${order.producto_slug}.pdf`,
      },
      monto_ars: Number(order.monto_ars),
      moneda: order.moneda || 'ARS',
      pagado_en: order.pagado_en || null,
      descarga_disponible: false,
      descarga_url: null,
      descarga_expira_en: order.descarga_expira_en || null,
      descargas_realizadas: Number(order.descargas_realizadas || 0),
      descargas_max: Number(order.descargas_max || 5),
      motivo_no_disponible: null,
    };

    if (order.estado === 'approved' && order.mp_payment_id && order.descarga_jti && order.descarga_expira_en) {
      const expiresMs = Date.parse(order.descarga_expira_en);
      const nowMs = Date.now();
      const remaining = Number(order.descargas_max) - Number(order.descargas_realizadas);

      if (expiresMs <= nowMs) {
        response.motivo_no_disponible = 'expired';
      } else if (remaining <= 0) {
        response.motivo_no_disponible = 'limit_reached';
      } else {
        const { secret } = getDownloadConfig();
        const expSec = Math.floor(expiresMs / 1000);
        const signedToken = signDownloadToken(
          { oid: order.id, jti: order.descarga_jti, exp: expSec },
          secret
        );
        const siteUrl = getSiteUrl(req);
        response.descarga_disponible = true;
        response.descarga_url = `${siteUrl}/api/download?token=${encodeURIComponent(signedToken)}`;
      }
    }

    return sendNoStoreJson(res, 200, response);
  } catch (err) {
    const status = err.statusCode || 500;
    return sendNoStoreJson(res, status, {
      error: status < 500 || status === 503 ? err.message : 'No se pudo consultar el estado de la orden.',
    });
  }
}
