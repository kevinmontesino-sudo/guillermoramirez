import { parseJsonBody, sendNoStoreJson } from '../_lib/http.js';
import { createClientId, isAllowedRedirectUri, isOauthConfigured, setCorsHeaders } from '../_lib/mcpOauth.js';

/**
 * POST /api/oauth/register
 * Dynamic Client Registration (RFC 7591) stateless para conectores MCP (claude.ai).
 */
export default async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return sendNoStoreJson(res, 405, { error: 'Método no permitido.' });
  }

  if (!isOauthConfigured()) {
    return sendNoStoreJson(res, 503, { error: 'oauth_not_configured' });
  }

  let body;
  try {
    body = await parseJsonBody(req);
  } catch {
    return sendNoStoreJson(res, 400, { error: 'invalid_client_metadata' });
  }

  const rawUris = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];
  const redirectUris = rawUris.filter(isAllowedRedirectUri);

  if (redirectUris.length === 0) {
    return sendNoStoreJson(res, 400, {
      error: 'invalid_redirect_uri',
      error_description: 'Debe incluir al menos una redirect_uri HTTPS válida.',
    });
  }

  const clientName = String(body.client_name || 'Claude Connector').slice(0, 80);
  const clientId = createClientId({ clientName, redirectUris });

  return sendNoStoreJson(res, 201, {
    client_id: clientId,
    client_name: clientName,
    redirect_uris: redirectUris,
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
    scope: 'mcp:tools',
  });
}
