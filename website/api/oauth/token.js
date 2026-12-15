import { sendNoStoreJson } from '../_lib/http.js';
import {
  createTokenPair,
  isOauthConfigured,
  parseRequestBodyAny,
  setCorsHeaders,
  verifyOauthPayload,
  verifyPkceS256,
} from '../_lib/mcpOauth.js';

/**
 * POST /api/oauth/token
 * Canjea `authorization_code` (con validación PKCE S256) o `refresh_token` por Bearer access_token.
 */
export default async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return sendNoStoreJson(res, 405, { error: 'invalid_request' });
  }

  if (!isOauthConfigured()) {
    return sendNoStoreJson(res, 503, { error: 'temporarily_unavailable' });
  }

  let body;
  try {
    body = await parseRequestBodyAny(req);
  } catch {
    return sendNoStoreJson(res, 400, { error: 'invalid_request' });
  }

  const grantType = String(body.grant_type || '');

  if (grantType === 'authorization_code') {
    const code = String(body.code || '');
    const redirectUri = String(body.redirect_uri || '');
    const clientId = String(body.client_id || '');
    const codeVerifier = String(body.code_verifier || '');

    const payload = verifyOauthPayload(code, 'mcp_code');
    if (!payload) {
      return sendNoStoreJson(res, 400, {
        error: 'invalid_grant',
        error_description: 'Código de autorización inválido o expirado.',
      });
    }

    if (payload.ru !== redirectUri || (clientId && payload.cid !== clientId)) {
      return sendNoStoreJson(res, 400, {
        error: 'invalid_grant',
        error_description: 'redirect_uri o client_id no coinciden.',
      });
    }

    if (!verifyPkceS256(codeVerifier, payload.cc)) {
      return sendNoStoreJson(res, 400, {
        error: 'invalid_grant',
        error_description: 'Verificación PKCE fallida.',
      });
    }

    return sendNoStoreJson(res, 200, createTokenPair({ clientId: payload.cid, email: payload.email }));
  }

  if (grantType === 'refresh_token') {
    const refreshToken = String(body.refresh_token || '');
    const payload = verifyOauthPayload(refreshToken, 'mcp_refresh');
    if (!payload) {
      return sendNoStoreJson(res, 400, {
        error: 'invalid_grant',
        error_description: 'Refresh token inválido o expirado.',
      });
    }

    return sendNoStoreJson(res, 200, createTokenPair({ clientId: payload.cid, email: payload.sub }));
  }

  return sendNoStoreJson(res, 400, { error: 'unsupported_grant_type' });
}
