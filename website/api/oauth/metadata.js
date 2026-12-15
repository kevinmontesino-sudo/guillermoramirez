import { getSiteUrl } from '../_lib/env.js';
import { getQueryParam, sendNoStoreJson } from '../_lib/http.js';
import { setCorsHeaders } from '../_lib/mcpOauth.js';

/**
 * GET /.well-known/oauth-protected-resource (y /api/mcp)
 * GET /.well-known/oauth-authorization-server
 * Rewritten desde vercel.json hacia /api/oauth/metadata?type=...
 */
export default async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, OPTIONS');
    return sendNoStoreJson(res, 405, { error: 'Método no permitido.' });
  }

  const siteUrl = getSiteUrl(req);
  const type = getQueryParam(req, 'type') || (req.url?.includes('authorization-server') ? 'authorization-server' : 'protected-resource');

  if (type === 'authorization-server') {
    return sendNoStoreJson(res, 200, {
      issuer: siteUrl,
      authorization_endpoint: `${siteUrl}/api/oauth/authorize`,
      token_endpoint: `${siteUrl}/api/oauth/token`,
      registration_endpoint: `${siteUrl}/api/oauth/register`,
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post'],
      scopes_supported: ['mcp:tools'],
    });
  }

  return sendNoStoreJson(res, 200, {
    resource: `${siteUrl}/api/mcp`,
    authorization_servers: [siteUrl],
    bearer_methods_supported: ['header'],
    scopes_supported: ['mcp:tools'],
    resource_name: 'Tienda de PDFs — Guillermo Ramírez',
  });
}
