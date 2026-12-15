import { timingSafeEqualStr } from './_lib/crypto.js';
import { getMcpToken, getSiteUrl } from './_lib/env.js';
import { parseJsonBody, sendNoStoreJson } from './_lib/http.js';
import { verifyOauthPayload } from './_lib/mcpOauth.js';
import { handleMcpRpcMessage } from './_lib/mcpServer.js';

function extractAuthToken(req) {
  const auth = req.headers?.authorization || req.headers?.Authorization || '';
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  const custom = req.headers?.['x-mcp-token'];
  if (typeof custom === 'string' && custom.trim()) {
    return custom.trim();
  }
  return '';
}

/**
 * POST /api/mcp
 * Servidor MCP (Streamable HTTP, JSON-RPC 2.0) protegido por OAuth 2.1 + PKCE
 * (para claude.ai) o token Bearer (`MCP_API_TOKEN` para CLI/automatizaciones).
 */
export default async function handler(req, res) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Access-Control-Allow-Origin', '*');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-MCP-Token, Mcp-Session-Id, MCP-Protocol-Version');
    return res.end();
  }

  // Fail-closed: si no hay MCP_API_TOKEN configurado, nadie entra
  const expectedToken = getMcpToken();
  if (!expectedToken || expectedToken.length < 16) {
    return sendNoStoreJson(res, 503, {
      jsonrpc: '2.0',
      id: null,
      error: {
        code: -32000,
        message: 'Servidor MCP deshabilitado: falta configurar MCP_API_TOKEN (mínimo 16 caracteres).',
      },
    });
  }

  const siteUrl = getSiteUrl(req);
  const providedToken = extractAuthToken(req);
  const isStaticToken = Boolean(providedToken && timingSafeEqualStr(providedToken, expectedToken));
  const oauthPayload = !isStaticToken && providedToken ? verifyOauthPayload(providedToken, 'mcp_access') : null;

  if (!isStaticToken && !oauthPayload) {
    res.setHeader(
      'WWW-Authenticate',
      `Bearer realm="mcp", resource_metadata="${siteUrl}/.well-known/oauth-protected-resource"`
    );
    return sendNoStoreJson(res, 401, {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32001, message: 'No autorizado. Iniciá sesión por OAuth o enviá un token Bearer válido.' },
    });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return sendNoStoreJson(res, 405, {
      jsonrpc: '2.0',
      id: null,
      error: {
        code: -32000,
        message: 'Método no permitido. Este servidor MCP stateless opera vía POST /api/mcp.',
      },
    });
  }

  let body;
  try {
    body = await parseJsonBody(req);
  } catch (err) {
    return sendNoStoreJson(res, err.statusCode === 413 ? 413 : 400, {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: err.statusCode === 413 ? err.message : 'JSON mal formado.' },
    });
  }

  const context = { siteUrl };

  if (Array.isArray(body)) {
    if (body.length === 0) {
      return sendNoStoreJson(res, 400, {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: 'Lote JSON-RPC vacío.' },
      });
    }
    const responses = [];
    for (const msg of body) {
      const resp = await handleMcpRpcMessage(msg, context);
      if (resp !== null) responses.push(resp);
    }
    if (responses.length === 0) {
      res.statusCode = 202;
      return res.end();
    }
    return sendNoStoreJson(res, 200, responses);
  }

  const response = await handleMcpRpcMessage(body, context);
  if (response === null) {
    res.statusCode = 202;
    return res.end();
  }

  return sendNoStoreJson(res, 200, response);
}
