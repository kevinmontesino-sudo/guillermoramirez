import crypto from 'node:crypto';
import { getMcpToken, getSupabaseConfig, isMockMode } from './env.js';
import { getSupabaseAdmin } from './supabaseAdmin.js';

const CODE_TTL_SECONDS = 300; // 5 minutos
const ACCESS_TTL_SECONDS = 24 * 60 * 60; // 24 horas
const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 días

function getOauthSecret() {
  const secret = (process.env.MCP_OAUTH_SECRET || getMcpToken() || '').trim();
  if (!secret || secret.length < 16) return '';
  return secret;
}

export function isOauthConfigured() {
  return Boolean(getOauthSecret());
}

export function signOauthPayload(payload) {
  const secret = getOauthSecret();
  if (!secret) {
    throw new Error('OAuth MCP no configurado (falta MCP_API_TOKEN o MCP_OAUTH_SECRET).');
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyOauthPayload(token, expectedType) {
  const secret = getOauthSecret();
  if (!secret || !token || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const bufActual = Buffer.from(sig);
  const bufExpected = Buffer.from(expectedSig);
  if (bufActual.length !== bufExpected.length || !crypto.timingSafeEqual(bufActual, bufExpected)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || payload.typ !== expectedType) return null;
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp === 'number' && payload.exp <= now) return null;
    return payload;
  } catch {
    return null;
  }
}

export function isAllowedRedirectUri(uri) {
  if (!uri || typeof uri !== 'string') return false;
  try {
    const parsed = new URL(uri);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function createClientId({ clientName, redirectUris }) {
  return signOauthPayload({
    typ: 'mcp_client',
    name: String(clientName || 'Claude').slice(0, 80),
    redirect_uris: redirectUris,
    iat: Math.floor(Date.now() / 1000),
  });
}

export function resolveClient(clientId, redirectUri) {
  const verified = verifyOauthPayload(clientId, 'mcp_client');
  if (verified && Array.isArray(verified.redirect_uris)) {
    if (verified.redirect_uris.includes(redirectUri)) {
      return verified;
    }
    return null;
  }

  // Respaldo para clientes pre-configurados de Claude.ai / Claude.com
  try {
    const parsed = new URL(redirectUri);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'claude.ai' ||
        parsed.hostname.endsWith('.claude.ai') ||
        parsed.hostname === 'claude.com' ||
        parsed.hostname.endsWith('.claude.com'))
    ) {
      return { typ: 'mcp_client', name: 'Claude', redirect_uris: [redirectUri] };
    }
  } catch {
    /* noop */
  }
  return null;
}

export function createAuthCode({ clientId, redirectUri, codeChallenge, email }) {
  const now = Math.floor(Date.now() / 1000);
  return signOauthPayload({
    typ: 'mcp_code',
    cid: clientId,
    ru: redirectUri,
    cc: codeChallenge,
    email,
    iat: now,
    exp: now + CODE_TTL_SECONDS,
  });
}

export function createTokenPair({ clientId, email }) {
  const now = Math.floor(Date.now() / 1000);
  const access_token = signOauthPayload({
    typ: 'mcp_access',
    cid: clientId,
    sub: email,
    scope: 'mcp:tools',
    iat: now,
    exp: now + ACCESS_TTL_SECONDS,
  });
  const refresh_token = signOauthPayload({
    typ: 'mcp_refresh',
    cid: clientId,
    sub: email,
    scope: 'mcp:tools',
    iat: now,
    exp: now + REFRESH_TTL_SECONDS,
  });
  return {
    access_token,
    token_type: 'Bearer',
    expires_in: ACCESS_TTL_SECONDS,
    refresh_token,
    scope: 'mcp:tools',
  };
}

export function verifyPkceS256(codeVerifier, codeChallenge) {
  if (!codeVerifier || !codeChallenge || typeof codeVerifier !== 'string') return false;
  if (codeVerifier.length < 43 || codeVerifier.length > 128) return false;
  const computed = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  const bufA = Buffer.from(computed);
  const bufB = Buffer.from(String(codeChallenge));
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export async function parseRequestBodyAny(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }

  let raw = '';
  if (typeof req.body === 'string') {
    raw = req.body;
  } else if (Buffer.isBuffer(req.body)) {
    raw = req.body.toString('utf8');
  } else {
    const chunks = [];
    let total = 0;
    for await (const chunk of req) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > 256 * 1024) {
        const err = new Error('Payload demasiado grande.');
        err.statusCode = 413;
        throw err;
      }
      chunks.push(buf);
    }
    raw = Buffer.concat(chunks).toString('utf8');
  }

  const trimmed = raw.trim();
  if (!trimmed) return {};
  const ct = String(req.headers?.['content-type'] || '').toLowerCase();
  if (ct.includes('application/x-www-form-urlencoded') || (!trimmed.startsWith('{') && trimmed.includes('='))) {
    return Object.fromEntries(new URLSearchParams(trimmed).entries());
  }
  return JSON.parse(trimmed);
}

export async function verifyAdminCredentials(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPass = String(password || '');
  if (!cleanEmail || !cleanPass) {
    return { ok: false, error: 'Ingresá tu email y contraseña.' };
  }

  if (isMockMode()) {
    return { ok: true, email: cleanEmail };
  }

  const { url } = getSupabaseConfig();
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  if (!url || !anonKey) {
    return { ok: false, error: 'Autenticación de Supabase no configurada en el servidor.' };
  }

  // 1. Verificar contraseña contra Supabase Auth
  const authRes = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: cleanEmail, password: cleanPass }),
  });

  if (!authRes.ok) {
    return { ok: false, error: 'Email o contraseña incorrectos.' };
  }

  // 2. Verificar que el usuario figure en public.equipo_admin
  const supabase = getSupabaseAdmin();
  const { data: teamRows, error: teamErr } = await supabase
    .from('equipo_admin')
    .select('email');

  if (teamErr) {
    return { ok: false, error: 'No se pudo verificar el permiso de equipo en Supabase.' };
  }

  const isTeam = (teamRows || []).some(
    (r) => String(r.email || '').trim().toLowerCase() === cleanEmail
  );
  if (!isTeam) {
    return { ok: false, error: 'Tu usuario no tiene permiso para administrar la tienda.' };
  }

  return { ok: true, email: cleanEmail };
}

export function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}
