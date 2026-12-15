import { getQueryParam } from '../_lib/http.js';
import {
  createAuthCode,
  isOauthConfigured,
  parseRequestBodyAny,
  resolveClient,
  verifyAdminCredentials,
} from '../_lib/mcpOauth.js';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sendHtml(res, status, html) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.end(html);
}

function renderLoginPage({
  clientId,
  redirectUri,
  state,
  codeChallenge,
  codeChallengeMethod,
  clientName,
  email = '',
  errorMsg = '',
}) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex,nofollow" />
  <title>Conectar Tienda de PDFs — Guillermo Ramírez</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 20px;
      background: #f7f7f5; color: #141418;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    .card {
      width: 100%; max-width: 420px; background: #fff; border: 1px solid #e5e5e0;
      border-radius: 10px; padding: 28px; box-shadow: 0 12px 32px rgba(20, 20, 24, 0.06);
    }
    .kicker {
      display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: 0.08em;
      text-transform: uppercase; color: #c92a1a; margin-bottom: 8px;
    }
    h1 { margin: 0 0 8px; font-size: 20px; line-height: 1.25; }
    p { margin: 0 0 20px; font-size: 14px; line-height: 1.5; color: #5a5a66; }
    label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
    input[type="email"], input[type="password"] {
      width: 100%; height: 42px; padding: 0 12px; margin-bottom: 14px;
      border: 1px solid #d4d4ce; border-radius: 6px; font-size: 15px;
    }
    input:focus { outline: 2px solid #141418; border-color: transparent; }
    .err {
      padding: 10px 12px; margin-bottom: 16px; border-radius: 6px;
      background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; font-size: 13px;
    }
    button {
      width: 100%; height: 46px; border: 0; border-radius: 6px; cursor: pointer;
      background: #141418; color: #fff; font-size: 15px; font-weight: 600;
    }
    button:hover { background: #26262e; }
    .foot { margin-top: 14px; font-size: 12px; color: #71717a; text-align: center; }
  </style>
</head>
<body>
  <main class="card">
    <span class="kicker">Conector MCP · Guillermo Ramírez</span>
    <h1>Autorizar acceso a ${escapeHtml(clientName || 'Claude')}</h1>
    <p>Iniciá sesión con tu cuenta de <strong>/admin</strong> para habilitar la gestión de PDFs, portadas, precios, orden y ventas.</p>
    ${errorMsg ? `<div class="err" role="alert">${escapeHtml(errorMsg)}</div>` : ''}
    <form method="POST" action="/api/oauth/authorize">
      <input type="hidden" name="client_id" value="${escapeHtml(clientId)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}" />
      <input type="hidden" name="state" value="${escapeHtml(state)}" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="${escapeHtml(codeChallengeMethod)}" />
      <label for="email">Email del equipo</label>
      <input id="email" name="email" type="email" autocomplete="email" required value="${escapeHtml(email)}" placeholder="tu@email.com" />
      <label for="password">Contraseña</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required />
      <button type="submit">Autorizar y conectar</button>
    </form>
    <p class="foot">Solo usuarios autorizados en el equipo pueden otorgar acceso.</p>
  </main>
</body>
</html>`;
}

/**
 * GET & POST /api/oauth/authorize
 * Flujo OAuth 2.1 + PKCE con login real contra Supabase Auth + equipo_admin.
 */
export default async function handler(req, res) {
  if (!isOauthConfigured()) {
    return sendHtml(res, 503, '<h1>OAuth no configurado en el servidor.</h1>');
  }

  if (req.method === 'GET') {
    const clientId = getQueryParam(req, 'client_id') || '';
    const redirectUri = getQueryParam(req, 'redirect_uri') || '';
    const responseType = getQueryParam(req, 'response_type') || '';
    const state = getQueryParam(req, 'state') || '';
    const codeChallenge = getQueryParam(req, 'code_challenge') || '';
    const codeChallengeMethod = getQueryParam(req, 'code_challenge_method') || 'S256';

    const client = resolveClient(clientId, redirectUri);
    if (!client || responseType !== 'code' || !codeChallenge || codeChallengeMethod !== 'S256') {
      return sendHtml(
        res,
        400,
        '<h1>Solicitud OAuth inválida</h1><p>Verificá client_id, redirect_uri y PKCE (S256).</p>'
      );
    }

    return sendHtml(
      res,
      200,
      renderLoginPage({
        clientId,
        redirectUri,
        state,
        codeChallenge,
        codeChallengeMethod,
        clientName: client.name,
      })
    );
  }

  if (req.method === 'POST') {
    let body;
    try {
      body = await parseRequestBodyAny(req);
    } catch {
      return sendHtml(res, 400, '<h1>Solicitud inválida.</h1>');
    }

    const clientId = String(body.client_id || '');
    const redirectUri = String(body.redirect_uri || '');
    const state = String(body.state || '');
    const codeChallenge = String(body.code_challenge || '');
    const codeChallengeMethod = String(body.code_challenge_method || 'S256');
    const email = String(body.email || '');
    const password = String(body.password || '');

    const client = resolveClient(clientId, redirectUri);
    if (!client || !codeChallenge || codeChallengeMethod !== 'S256') {
      return sendHtml(res, 400, '<h1>Sesión OAuth inválida o expirada. Volvé a conectar desde Claude.</h1>');
    }

    const auth = await verifyAdminCredentials(email, password);
    if (!auth.ok) {
      return sendHtml(
        res,
        401,
        renderLoginPage({
          clientId,
          redirectUri,
          state,
          codeChallenge,
          codeChallengeMethod,
          clientName: client.name,
          email,
          errorMsg: auth.error,
        })
      );
    }

    const code = createAuthCode({
      clientId,
      redirectUri,
      codeChallenge,
      email: auth.email,
    });

    const target = new URL(redirectUri);
    target.searchParams.set('code', code);
    if (state) target.searchParams.set('state', state);

    res.statusCode = 302;
    res.setHeader('Location', target.toString());
    res.setHeader('Cache-Control', 'no-store');
    return res.end();
  }

  res.setHeader('Allow', 'GET, POST');
  return sendHtml(res, 405, '<h1>Método no permitido.</h1>');
}
