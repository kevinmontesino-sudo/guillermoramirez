import crypto from 'node:crypto';

/**
 * Funciones criptográficas: hashes, comparaciones timing-safe,
 * tokens firmados de descarga y verificación de firma HMAC de Mercado Pago.
 */

export function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function randomTokenHex(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Firma un token de descarga con HMAC-SHA256.
 * Formato: base64url(jsonPayload).base64url(hmac)
 */
export function signDownloadToken({ oid, jti, exp }, secret) {
  if (!secret || secret.length < 16) {
    throw new Error('DOWNLOAD_TOKEN_SECRET no está configurado o es demasiado corto (mínimo 16 caracteres).');
  }
  const payloadStr = Buffer.from(JSON.stringify({ oid, jti, exp }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payloadStr).digest('base64url');
  return `${payloadStr}.${sig}`;
}

/**
 * Verifica firma y vencimiento de un token de descarga.
 * Devuelve { oid, jti, exp } o null si es inválido o vencido.
 */
export function verifyDownloadToken(token, secret, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!token || typeof token !== 'string' || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadStr, sig] = parts;
  if (!payloadStr || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(payloadStr).digest('base64url');
  const bufActual = Buffer.from(sig);
  const bufExpected = Buffer.from(expectedSig);
  if (bufActual.length !== bufExpected.length || !crypto.timingSafeEqual(bufActual, bufExpected)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadStr, 'base64url').toString('utf8'));
    if (!payload || typeof payload.oid !== 'string' || typeof payload.jti !== 'string') {
      return null;
    }
    if (typeof payload.exp !== 'number' || payload.exp <= nowSeconds) {
      return { ...payload, expired: true };
    }
    return { ...payload, expired: false };
  } catch {
    return null;
  }
}

/**
 * Parsea el header x-signature de Mercado Pago: "ts=1704908010,v1=618c85345248..."
 */
export function parseMercadoPagoSignatureHeader(headerValue) {
  if (!headerValue || typeof headerValue !== 'string') return null;
  let ts = '';
  let v1 = '';
  for (const part of headerValue.split(',')) {
    const [rawKey, ...rest] = part.split('=');
    const key = (rawKey || '').trim();
    const val = rest.join('=').trim();
    if (key === 'ts') ts = val;
    if (key === 'v1') v1 = val;
  }
  if (!ts || !v1) return null;
  return { ts, v1 };
}

/**
 * Verifica la firma HMAC-SHA256 del webhook de Mercado Pago según especificación oficial:
 * manifest = "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"
 * (omitiendo campos que no estén presentes, y pasando data.id alfanumérico a minúsculas).
 */
export function verifyMercadoPagoSignature({
  xSignature,
  xRequestId,
  dataId,
  secret,
  maxAgeSeconds = 900,
  nowMs = Date.now(),
}) {
  if (!secret) {
    return { valid: false, reason: 'MP_WEBHOOK_SECRET no configurado' };
  }
  const parsed = parseMercadoPagoSignatureHeader(xSignature);
  if (!parsed) {
    return { valid: false, reason: 'Header x-signature ausente o mal formado' };
  }

  // Verificar frescura del timestamp (acepta ts en segundos o milisegundos)
  const tsNum = Number(parsed.ts);
  if (!Number.isFinite(tsNum) || tsNum <= 0) {
    return { valid: false, reason: 'Timestamp ts inválido' };
  }
  const tsMs = tsNum > 1e12 ? tsNum : tsNum * 1000;
  if (maxAgeSeconds > 0 && Math.abs(nowMs - tsMs) > maxAgeSeconds * 1000) {
    return { valid: false, reason: 'Webhook expirado (timestamp fuera de ventana permitida)' };
  }

  let manifest = '';
  if (dataId !== undefined && dataId !== null && String(dataId).trim() !== '') {
    const cleanId = String(dataId).trim();
    const normalizedId = /^[a-zA-Z0-9]+$/.test(cleanId) ? cleanId.toLowerCase() : cleanId;
    manifest += `id:${normalizedId};`;
  }
  if (xRequestId && String(xRequestId).trim() !== '') {
    manifest += `request-id:${String(xRequestId).trim()};`;
  }
  manifest += `ts:${parsed.ts};`;

  const expectedHex = crypto.createHmac('sha256', secret).update(manifest).digest('hex');

  const bufActual = Buffer.from(parsed.v1.toLowerCase(), 'utf8');
  const bufExpected = Buffer.from(expectedHex.toLowerCase(), 'utf8');
  if (bufActual.length !== bufExpected.length || !crypto.timingSafeEqual(bufActual, bufExpected)) {
    return { valid: false, reason: 'Firma HMAC inválida' };
  }

  return { valid: true, ts: parsed.ts };
}
