import { consumeDownloadSlot } from './_lib/db.js';
import { verifyDownloadToken } from './_lib/crypto.js';
import { getDownloadConfig } from './_lib/env.js';
import { getQueryParam, isValidUuid, sendNoStoreJson } from './_lib/http.js';
import { createPresignedDownloadUrl } from './_lib/storage.js';

/**
 * GET /api/download?token=<signedToken>
 *
 * Entrega privada de PDFs:
 * 1. Verifica la firma HMAC-SHA256 y la fecha de expiración del token.
 * 2. Verifica atómicamente en Neon que la orden esté `approved`, tenga `mp_payment_id`,
 *    el `jti` coincida, el link no haya vencido y no haya superado `descargas_max`.
 * 3. Incrementa `descargas_realizadas`.
 * 4. Genera una URL prefirmada efímera (60 s) del bucket PRIVADO en Cloudflare R2/S3
 *    con `Content-Disposition: attachment` y responde 302 con `Cache-Control: no-store`.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendNoStoreJson(res, 405, { error: 'Método no permitido.' });
  }

  const token = (getQueryParam(req, 'token') || '').trim();
  if (!token) {
    return sendNoStoreJson(res, 401, { error: 'Falta el token de descarga.' });
  }

  const { secret } = getDownloadConfig();
  if (!secret) {
    return sendNoStoreJson(res, 503, { error: 'Servicio de descargas no configurado (falta DOWNLOAD_TOKEN_SECRET).' });
  }

  const decoded = verifyDownloadToken(token, secret);
  if (!decoded || !isValidUuid(decoded.oid) || !isValidUuid(decoded.jti)) {
    return sendNoStoreJson(res, 403, { error: 'El enlace de descarga es inválido.' });
  }

  if (decoded.expired) {
    return sendNoStoreJson(res, 410, {
      error: 'Este enlace de descarga venció. Escribinos con tu número de orden si necesitás ayuda.',
    });
  }

  try {
    const claimed = await consumeDownloadSlot({
      orderId: decoded.oid,
      jti: decoded.jti,
    });

    if (!claimed) {
      return sendNoStoreJson(res, 410, {
        error: 'El enlace ya venció, alcanzó el límite de descargas o el pago no está aprobado.',
      });
    }

    const presigned = await createPresignedDownloadUrl({
      key: claimed.archivo_key,
      filename: claimed.archivo_nombre || `${claimed.producto_slug}.pdf`,
    });

    res.statusCode = 302;
    res.setHeader('Location', presigned.url);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.end();
  } catch (err) {
    const status = err.statusCode || 500;
    return sendNoStoreJson(res, status, {
      error: status < 500 || status === 503 ? err.message : 'No se pudo generar la descarga del PDF.',
    });
  }
}
