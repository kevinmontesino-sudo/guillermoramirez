/**
 * Utilidades HTTP, sanitización y helpers compartidos entre funciones serverless.
 */

const MAX_BODY_BYTES = 4 * 1024 * 1024; // 4 MB (debajo del límite de 4.5 MB de Vercel)

export function sendJson(res, status, payload, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.end(JSON.stringify(payload));
}

export function sendNoStoreJson(res, status, payload, extraHeaders = {}) {
  return sendJson(res, status, payload, {
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    Pragma: 'no-cache',
    ...extraHeaders,
  });
}

export async function parseJsonBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === 'string') {
    if (!req.body.trim()) return {};
    return JSON.parse(req.body);
  }
  if (Buffer.isBuffer(req.body)) {
    const str = req.body.toString('utf8');
    if (!str.trim()) return {};
    return JSON.parse(str);
  }

  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) {
      const err = new Error('Payload demasiado grande (máximo 4 MB).');
      err.statusCode = 413;
      throw err;
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

export function getQueryParam(req, name) {
  if (req.query && req.query[name] !== undefined) {
    const val = req.query[name];
    return Array.isArray(val) ? val[0] : String(val);
  }
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    return url.searchParams.get(name);
  } catch {
    return null;
  }
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 90);
}

export function isValidSlug(slug) {
  return typeof slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 90;
}

export function isValidUuid(id) {
  return (
    typeof id === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
  );
}

export function sanitizeFilename(name, fallbackSlug = 'guia') {
  const base = String(name || `${fallbackSlug}.pdf`)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '');

  const clean = base || `${fallbackSlug}.pdf`;
  return clean.toLowerCase().endsWith('.pdf') ? clean : `${clean}.pdf`;
}

export function isSafeHttpUrl(value) {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    // Bloquea destinos locales / metadata de nube básicos (prevención SSRF)
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function normalizePriceArs(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num * 100) / 100;
}

export function serializePublicProduct(row) {
  if (!row) return null;
  // NUNCA devolvemos `archivo_key` en endpoints públicos
  return {
    id: row.id,
    titulo: row.titulo,
    slug: row.slug,
    descripcion_corta: row.descripcion_corta || '',
    descripcion: row.descripcion || '',
    precio_ars: Number(row.precio_ars),
    portada_url: row.portada_url || null,
    archivo_nombre: row.archivo_nombre || null,
    archivo_tamano_bytes: row.archivo_tamano_bytes != null ? Number(row.archivo_tamano_bytes) : null,
    link_compra: row.link_compra || null,
    orden: Number(row.orden || 0),
    destacado: Boolean(row.destacado),
    activo: Boolean(row.activo),
    updated_at: row.updated_at || null,
  };
}
