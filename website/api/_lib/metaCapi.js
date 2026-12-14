/**
 * Utilidades de Meta Conversions API (CAPI).
 *
 * - Normaliza y hashea PII (email y teléfono) con SHA-256 en el servidor.
 * - Preserva el mismo `event_id` que envía el navegador para deduplicación.
 * - Extrae fbp/fbc, URL de origen, IP del cliente y User-Agent.
 * - No envía datos sin consentimiento explícito ni sin configuración válida.
 */

import crypto from 'node:crypto';

export const ALLOWED_META_EVENTS = new Set([
  'PageView',
  'Lead',
  'Contact',
  'ViewContent',
  'InitiateCheckout',
  'Purchase',
  'CompleteRegistration',
  'AddToCart',
]);

export function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest('hex');
}

/**
 * Regla oficial de Meta para email: quitar espacios y pasar a minúsculas antes de SHA-256.
 */
export function normalizeEmail(email) {
  if (typeof email !== 'string') return '';
  const cleaned = email.trim().toLowerCase();
  if (!cleaned || cleaned.length > 254) return '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) return '';
  return cleaned;
}

/**
 * Regla oficial de Meta para teléfono: solo dígitos (sin +, espacios, guiones ni ceros iniciales).
 */
export function normalizePhone(phone) {
  if (typeof phone !== 'string' && typeof phone !== 'number') return '';
  const digits = String(phone).replace(/\D+/g, '').replace(/^0+/, '');
  if (digits.length < 6 || digits.length > 20) return '';
  return digits;
}

export function parseCookieHeader(cookieHeader) {
  const result = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return result;

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export function extractClientIp(req) {
  const xff = req?.headers?.['x-forwarded-for'];
  let ip = '';
  if (typeof xff === 'string' && xff.trim()) {
    ip = xff.split(',')[0].trim();
  } else if (Array.isArray(xff) && xff.length > 0) {
    ip = String(xff[0]).split(',')[0].trim();
  } else if (typeof req?.headers?.['x-real-ip'] === 'string' && req.headers['x-real-ip'].trim()) {
    ip = req.headers['x-real-ip'].trim();
  } else if (typeof req?.socket?.remoteAddress === 'string') {
    ip = req.socket.remoteAddress.trim();
  }

  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  return ip.slice(0, 64);
}

function sanitizeTrackingCookie(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 255) return '';
  if (!/^[a-zA-Z0-9._-]+$/.test(trimmed)) return '';
  return trimmed;
}

function sanitizeEventSourceUrl(candidate, fallbackReferer) {
  for (const value of [candidate, fallbackReferer]) {
    if (typeof value !== 'string') continue;
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > 1000) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
    } catch {
      /* URL inválida: probar fallback */
    }
  }
  return '';
}

function sanitizeCustomData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};

  if (typeof raw.content_name === 'string' && raw.content_name.trim()) {
    out.content_name = raw.content_name.trim().slice(0, 200);
  }
  if (typeof raw.content_type === 'string' && raw.content_type.trim()) {
    out.content_type = raw.content_type.trim().slice(0, 60);
  }
  if (typeof raw.content_category === 'string' && raw.content_category.trim()) {
    out.content_category = raw.content_category.trim().slice(0, 100);
  }
  if (Array.isArray(raw.content_ids)) {
    const ids = raw.content_ids
      .filter((x) => typeof x === 'string' && x.trim())
      .map((x) => x.trim().slice(0, 100))
      .slice(0, 20);
    if (ids.length > 0) out.content_ids = ids;
  }
  if (raw.value !== undefined && raw.value !== null && raw.value !== '') {
    const num = Number(raw.value);
    if (Number.isFinite(num) && num >= 0) {
      out.value = Math.round(num * 100) / 100;
    }
  }
  if (typeof raw.currency === 'string' && /^[a-zA-Z]{3}$/.test(raw.currency.trim())) {
    out.currency = raw.currency.trim().toUpperCase();
  }
  if (raw.num_items !== undefined && raw.num_items !== null) {
    const n = Math.floor(Number(raw.num_items));
    if (Number.isFinite(n) && n > 0 && n <= 1000) {
      out.num_items = n;
    }
  }
  if (typeof raw.order_id === 'string' && raw.order_id.trim()) {
    out.order_id = raw.order_id.trim().slice(0, 128);
  }

  return out;
}

/**
 * Construye el payload oficial de Meta Conversions API (`{ data: [...], test_event_code? }`).
 */
export function buildMetaCapiPayload({ body, req, testEventCode = '', nowSeconds = Math.floor(Date.now() / 1000) }) {
  const eventName = typeof body?.event_name === 'string' ? body.event_name.trim() : '';
  if (!ALLOWED_META_EVENTS.has(eventName)) {
    const err = new Error('Evento Meta no permitido o faltante (event_name).');
    err.statusCode = 400;
    throw err;
  }

  const eventId = typeof body?.event_id === 'string' ? body.event_id.trim() : '';
  if (!eventId || eventId.length > 128) {
    const err = new Error('Falta event_id válido para deduplicación.');
    err.statusCode = 400;
    throw err;
  }

  let eventTime = nowSeconds;
  if (body?.event_time !== undefined && body?.event_time !== null) {
    const parsedTime = Math.floor(Number(body.event_time));
    const sevenDaysAgo = nowSeconds - 7 * 24 * 60 * 60;
    if (Number.isFinite(parsedTime) && parsedTime >= sevenDaysAgo && parsedTime <= nowSeconds + 60) {
      eventTime = parsedTime;
    }
  }

  const cookies = parseCookieHeader(req?.headers?.cookie);
  const rawUserData = body?.user_data && typeof body.user_data === 'object' ? body.user_data : {};

  const emailNorm = normalizeEmail(rawUserData.email ?? body?.email ?? '');
  const phoneNorm = normalizePhone(
    rawUserData.telefono ?? rawUserData.phone ?? body?.telefono ?? body?.phone ?? ''
  );

  const fbp = sanitizeTrackingCookie(body?.fbp ?? rawUserData.fbp ?? cookies._fbp ?? '');
  let fbc = sanitizeTrackingCookie(body?.fbc ?? rawUserData.fbc ?? cookies._fbc ?? '');
  if (!fbc) {
    const fbclid = sanitizeTrackingCookie(body?.fbclid ?? rawUserData.fbclid ?? '');
    if (fbclid) {
      fbc = `fb.1.${nowSeconds * 1000}.${fbclid}`;
    }
  }

  const clientIp = extractClientIp(req);
  const rawUa =
    (typeof req?.headers?.['user-agent'] === 'string' && req.headers['user-agent'].trim()) ||
    (typeof body?.user_agent === 'string' && body.user_agent.trim()) ||
    '';
  const clientUserAgent = rawUa.slice(0, 500);

  const userData = {};
  if (emailNorm) userData.em = [sha256Hex(emailNorm)];
  if (phoneNorm) userData.ph = [sha256Hex(phoneNorm)];
  if (fbp) userData.fbp = fbp;
  if (fbc) userData.fbc = fbc;
  if (clientIp) userData.client_ip_address = clientIp;
  if (clientUserAgent) userData.client_user_agent = clientUserAgent;

  const eventSourceUrl = sanitizeEventSourceUrl(body?.event_source_url, req?.headers?.referer);
  const customData = sanitizeCustomData(body?.custom_data);

  const event = {
    event_name: eventName,
    event_time: eventTime,
    event_id: eventId,
    action_source: 'website',
    ...(eventSourceUrl ? { event_source_url: eventSourceUrl } : {}),
    user_data: userData,
    ...(Object.keys(customData).length > 0 ? { custom_data: customData } : {}),
  };

  const payload = { data: [event] };
  if (testEventCode) {
    payload.test_event_code = testEventCode;
  }

  return payload;
}

/**
 * Envía el payload armado a Meta Graph API.
 * Envía `access_token` en el cuerpo JSON (nunca en la URL) para no exponerlo en logs HTTP.
 */
export async function sendToMetaGraphApi({
  pixelId,
  accessToken,
  apiVersion = 'v21.0',
  payload,
  fetchImpl = globalThis.fetch,
}) {
  if (typeof fetchImpl !== 'function') {
    const err = new Error('Cliente fetch no disponible en el entorno.');
    err.statusCode = 500;
    throw err;
  }

  const endpoint = `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(pixelId)}/events`;
  const requestBody = {
    ...payload,
    access_token: accessToken,
  };

  const options = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(requestBody),
  };

  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    options.signal = AbortSignal.timeout(8000);
  }

  let res;
  try {
    res = await fetchImpl(endpoint, options);
  } catch (networkErr) {
    const err = new Error('No se pudo conectar con Meta Graph API.');
    err.statusCode = 502;
    err.cause = networkErr;
    throw err;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const metaMsg = data?.error?.message || `HTTP ${res.status}`;
    const err = new Error(`Meta Conversions API rechazó el evento: ${metaMsg}`);
    err.statusCode = 502;
    err.metaCode = data?.error?.code ?? null;
    throw err;
  }

  return {
    events_received: data?.events_received ?? payload.data.length,
    fbtrace_id: data?.fbtrace_id || null,
  };
}
