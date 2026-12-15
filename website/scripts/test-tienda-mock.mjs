/**
 * Suite de pruebas locales con mocks (TIENDA_MOCK_MODE=true).
 * Verifica todos los endpoints serverless y el servidor MCP sin tocar
 * servicios externos ni credenciales reales.
 *
 * Uso: node website/scripts/test-tienda-mock.mjs
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';

// Configura variables falsas solo para el proceso de test
process.env.TIENDA_MOCK_MODE = 'true';
process.env.SITE_URL = 'https://www.guillermoramirez.com.ar';
process.env.DOWNLOAD_TOKEN_SECRET = 'test-download-secret-only-for-local-mock-tests-123456';
process.env.DOWNLOAD_LINK_TTL_HOURS = '24';
process.env.DOWNLOAD_MAX_COUNT = '2';
process.env.MP_WEBHOOK_SECRET = 'test-mp-webhook-secret-local-only';
process.env.MCP_API_TOKEN = 'test-mcp-token-local-only-abcdef1234567890';

const { __resetMockDbForTests } = await import('../api/_lib/db.js');
const { signDownloadToken } = await import('../api/_lib/crypto.js');
const listPdfsHandler = (await import('../api/pdfs/index.js')).default;
const pdfDetailHandler = (await import('../api/pdfs/[slug].js')).default;
const checkoutHandler = (await import('../api/checkout.js')).default;
const webhookHandler = (await import('../api/webhooks/mercadopago.js')).default;
const orderStatusHandler = (await import('../api/orders/status.js')).default;
const downloadHandler = (await import('../api/download.js')).default;
const mcpHandler = (await import('../api/mcp.js')).default;
const oauthMetaHandler = (await import('../api/oauth/metadata.js')).default;
const oauthRegisterHandler = (await import('../api/oauth/register.js')).default;
const oauthAuthorizeHandler = (await import('../api/oauth/authorize.js')).default;
const oauthTokenHandler = (await import('../api/oauth/token.js')).default;

function invokeHandler(handler, { method = 'GET', url = '/', query = {}, headers = {}, body = undefined } = {}) {
  return new Promise((resolve, reject) => {
    const resHeaders = {};
    let rawBody = '';
    const req = {
      method,
      url,
      query,
      headers,
      body,
    };
    const res = {
      statusCode: 200,
      setHeader(k, v) {
        resHeaders[k.toLowerCase()] = v;
      },
      getHeader(k) {
        return resHeaders[k.toLowerCase()];
      },
      end(chunk = '') {
        rawBody += typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
        let json = null;
        try {
          json = rawBody ? JSON.parse(rawBody) : null;
        } catch {
          json = null;
        }
        resolve({ status: res.statusCode, headers: resHeaders, body: rawBody, json });
      },
    };

    Promise.resolve(handler(req, res)).catch(reject);
  });
}

function buildMpSignature({ dataId, requestId, ts, secret }) {
  const manifest = `id:${String(dataId).toLowerCase()};request-id:${requestId};ts:${ts};`;
  const v1 = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  return `ts=${ts},v1=${v1}`;
}

__resetMockDbForTests();

// 1. Catálogo público NO expone archivo_key y trae destacado primero
{
  const r = await invokeHandler(listPdfsHandler, { method: 'GET', url: '/api/pdfs' });
  assert.equal(r.status, 200);
  assert.equal(r.headers['x-robots-tag'], 'noindex, nofollow, noarchive');
  assert.ok(r.json.banners.hero);
  assert.equal(r.json.productos.length, 2);
  assert.equal(r.json.productos[0].destacado, true);
  assert.equal('archivo_key' in r.json.productos[0], false, 'archivo_key no debe exponerse');
  console.log('✓ GET /api/pdfs OK (destacado primero, sin archivo_key, X-Robots-Tag noindex)');
}

// 2. Detalle por slug
{
  const slug = 'sistema-operativo-pymes-30-dias';
  const r = await invokeHandler(pdfDetailHandler, {
    method: 'GET',
    url: `/api/pdfs/${slug}`,
    query: { slug },
  });
  assert.equal(r.status, 200);
  assert.equal(r.json.producto.slug, slug);
  assert.equal('archivo_key' in r.json.producto, false);
  console.log('✓ GET /api/pdfs/:slug OK');
}

// 3. Checkout crea orden pending + token de consulta
let orderId;
let orderAccessToken;
{
  const r = await invokeHandler(checkoutHandler, {
    method: 'POST',
    url: '/api/checkout',
    body: {
      slug: 'sistema-operativo-pymes-30-dias',
      email: 'comprador@test.invalid',
      nombre: 'Lucas',
      atribucion: { utm_source: 'meta', utm_campaign: 'test_lanzamiento' },
    },
  });
  assert.equal(r.status, 200);
  assert.ok(r.json.order_id);
  assert.ok(r.json.checkout_url.includes('/pdfs/compra/'));
  orderId = r.json.order_id;
  const parsed = new URL(r.json.checkout_url);
  orderAccessToken = parsed.searchParams.get('t');
  assert.ok(orderAccessToken && orderAccessToken.length >= 32);
  console.log('✓ POST /api/checkout OK (orden pending creada)');
}

// 4. Antes del webhook NO hay link de descarga
{
  const r = await invokeHandler(orderStatusHandler, {
    method: 'GET',
    url: `/api/orders/status?order_id=${orderId}&t=${orderAccessToken}`,
    query: { order_id: orderId, t: orderAccessToken },
  });
  assert.equal(r.status, 200);
  assert.equal(r.json.estado, 'pending');
  assert.equal(r.json.descarga_disponible, false);
  assert.equal(r.json.descarga_url, null);

  // Token de orden incorrecto -> 403
  const bad = await invokeHandler(orderStatusHandler, {
    method: 'GET',
    query: { order_id: orderId, t: 'token-invalido-1234567890abcdef' },
  });
  assert.equal(bad.status, 403);
  console.log('✓ GET /api/orders/status bloquea descarga antes del webhook y rechaza token ajeno');
}

// 5. Webhook sin firma o con firma inválida -> 401
{
  const r = await invokeHandler(webhookHandler, {
    method: 'POST',
    url: '/api/webhooks/mercadopago?data.id=999001&type=payment',
    query: { 'data.id': '999001', type: 'payment' },
    headers: { 'x-signature': 'ts=123,v1=bad', 'x-request-id': 'req-1' },
    body: { type: 'payment', data: { id: '999001' } },
  });
  assert.equal(r.status, 401);
  console.log('✓ POST /api/webhooks/mercadopago rechaza firma HMAC inválida (401)');
}

// 6. Webhook con firma válida pero monto inferior -> 422 (no aprueba)
{
  const ts = Math.floor(Date.now() / 1000);
  const reqId = 'req-underpay';
  const payId = '999002';
  const sig = buildMpSignature({ dataId: payId, requestId: reqId, ts, secret: process.env.MP_WEBHOOK_SECRET });
  const r = await invokeHandler(webhookHandler, {
    method: 'POST',
    query: { 'data.id': payId, type: 'payment' },
    headers: { 'x-signature': sig, 'x-request-id': reqId },
    body: {
      type: 'payment',
      data: { id: payId },
      __mock_payment: {
        id: payId,
        status: 'approved',
        status_detail: 'accredited',
        external_reference: orderId,
        currency_id: 'ARS',
        transaction_amount: 100, // menor a 19900
      },
    },
  });
  assert.equal(r.status, 422);
  console.log('✓ POST /api/webhooks/mercadopago rechaza monto menor al precio real (422)');
}

// 7. Webhook con firma válida y pago verificado -> aprueba orden y habilita descarga
let downloadToken;
{
  const ts = Math.floor(Date.now() / 1000);
  const reqId = 'req-ok-1';
  const payId = '999003';
  const sig = buildMpSignature({ dataId: payId, requestId: reqId, ts, secret: process.env.MP_WEBHOOK_SECRET });
  const r = await invokeHandler(webhookHandler, {
    method: 'POST',
    query: { 'data.id': payId, type: 'payment' },
    headers: { 'x-signature': sig, 'x-request-id': reqId },
    body: {
      type: 'payment',
      data: { id: payId },
      __mock_payment: {
        id: payId,
        status: 'approved',
        status_detail: 'accredited',
        external_reference: orderId,
        currency_id: 'ARS',
        transaction_amount: 19900,
        payer: { email: 'comprador@test.invalid' },
      },
    },
  });
  assert.equal(r.status, 200);
  assert.equal(r.json.estado, 'approved');

  const st = await invokeHandler(orderStatusHandler, {
    method: 'GET',
    query: { order_id: orderId, t: orderAccessToken },
  });
  assert.equal(st.status, 200);
  assert.equal(st.json.estado, 'approved');
  assert.equal(st.json.descarga_disponible, true);
  assert.ok(st.json.descarga_url.includes('/api/download?token='));
  downloadToken = new URL(st.json.descarga_url).searchParams.get('token');
  console.log('✓ Webhook válido aprueba la orden y genera link de descarga temporal');
}

// 8. Descarga privada: respeta límite máximo, rechaza token inválido y token vencido
{
  // Sin token -> 401
  const noTok = await invokeHandler(downloadHandler, { method: 'GET' });
  assert.equal(noTok.status, 401);

  // Token manipulado -> 403
  const badTok = await invokeHandler(downloadHandler, { method: 'GET', query: { token: `${downloadToken}x` } });
  assert.equal(badTok.status, 403);

  // Token expirado -> 410
  const expiredTok = signDownloadToken(
    { oid: orderId, jti: '11111111-1111-4111-8111-111111111111', exp: Math.floor(Date.now() / 1000) - 60 },
    process.env.DOWNLOAD_TOKEN_SECRET
  );
  const expRes = await invokeHandler(downloadHandler, { method: 'GET', query: { token: expiredTok } });
  assert.equal(expRes.status, 410);

  // 1ra y 2da descarga OK (DOWNLOAD_MAX_COUNT=2)
  const dl1 = await invokeHandler(downloadHandler, { method: 'GET', query: { token: downloadToken } });
  assert.equal(dl1.status, 302);
  assert.ok(dl1.headers.location.includes('mock-storage.invalid/private-download/'));

  const dl2 = await invokeHandler(downloadHandler, { method: 'GET', query: { token: downloadToken } });
  assert.equal(dl2.status, 302);

  // 3ra descarga supera el límite -> 410
  const dl3 = await invokeHandler(downloadHandler, { method: 'GET', query: { token: downloadToken } });
  assert.equal(dl3.status, 410);
  console.log('✓ GET /api/download entrega URL prefirmada privada, controla vencimiento y tope de descargas');
}

// 9. Servidor MCP: seguridad con token + todas las herramientas
{
  // Sin token -> 401
  const unauth = await invokeHandler(mcpHandler, {
    method: 'POST',
    body: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
  });
  assert.equal(unauth.status, 401);

  const authHeaders = { authorization: `Bearer ${process.env.MCP_API_TOKEN}` };

  // initialize
  const init = await invokeHandler(mcpHandler, {
    method: 'POST',
    headers: authHeaders,
    body: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } },
  });
  assert.equal(init.status, 200);
  assert.equal(init.json.result.serverInfo.name, 'guillermo-ramirez-tienda-pdfs');

  // tools/list
  const listTools = await invokeHandler(mcpHandler, {
    method: 'POST',
    headers: authHeaders,
    body: { jsonrpc: '2.0', id: 2, method: 'tools/list' },
  });
  assert.equal(listTools.status, 200);
  assert.equal(listTools.json.result.tools.length, 9);

  // subir_pdf (con PDF válido en base64)
  const fakePdfBase64 = Buffer.from('%PDF-1.4\n%Mock PDF content for unit test\n%%EOF').toString('base64');
  const uploaded = await invokeHandler(mcpHandler, {
    method: 'POST',
    headers: authHeaders,
    body: {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'subir_pdf',
        arguments: {
          titulo: 'Guía de Ventas B2B',
          precio_ars: 24900,
          descripcion_corta: 'Proceso comercial de punta a punta.',
          descripcion: 'Contenido de prueba completo.',
          pdf_base64: fakePdfBase64,
          orden: 5,
        },
      },
    },
  });
  assert.equal(uploaded.status, 200);
  assert.equal(uploaded.json.result.isError, false);
  assert.equal(uploaded.json.result.structuredContent.producto.slug, 'guia-de-ventas-b2b');

  // editar_pdf
  const edited = await invokeHandler(mcpHandler, {
    method: 'POST',
    headers: authHeaders,
    body: {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'editar_pdf',
        arguments: { slug: 'guia-de-ventas-b2b', precio_ars: 27900, titulo: 'Guía de Ventas B2B (2026)' },
      },
    },
  });
  assert.equal(edited.json.result.structuredContent.producto.precio_ars, 27900);

  // ordenar_y_destacar_pdf
  const featured = await invokeHandler(mcpHandler, {
    method: 'POST',
    headers: authHeaders,
    body: {
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: {
        name: 'ordenar_y_destacar_pdf',
        arguments: { slug: 'guia-de-ventas-b2b', orden: 0, destacado: true },
      },
    },
  });
  assert.equal(featured.json.result.structuredContent.actualizados[0].destacado, true);

  // activar_o_desactivar_pdf
  const deactivated = await invokeHandler(mcpHandler, {
    method: 'POST',
    headers: authHeaders,
    body: {
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: {
        name: 'activar_o_desactivar_pdf',
        arguments: { slug: 'guia-de-ventas-b2b', activo: false },
      },
    },
  });
  assert.equal(deactivated.json.result.structuredContent.producto.activo, false);

  // cambiar_banner
  const banner = await invokeHandler(mcpHandler, {
    method: 'POST',
    headers: authHeaders,
    body: {
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: {
        name: 'cambiar_banner',
        arguments: { ubicacion: 'hero', titulo: 'Nuevo titular de campaña Meta' },
      },
    },
  });
  assert.equal(banner.json.result.structuredContent.banner.titulo, 'Nuevo titular de campaña Meta');

  // listar_ventas
  const sales = await invokeHandler(mcpHandler, {
    method: 'POST',
    headers: authHeaders,
    body: {
      jsonrpc: '2.0',
      id: 8,
      method: 'tools/call',
      params: { name: 'listar_ventas', arguments: { estado: 'approved' } },
    },
  });
  assert.equal(sales.json.result.structuredContent.resumen.ordenes_aprobadas, 1);
  assert.equal(sales.json.result.structuredContent.resumen.facturacion_ars, 19900);
  assert.equal(sales.json.result.structuredContent.resumen.por_campana.test_lanzamiento.ventas, 1);

  // obtener_links_pdfs
  const links = await invokeHandler(mcpHandler, {
    method: 'POST',
    headers: authHeaders,
    body: {
      jsonrpc: '2.0',
      id: 9,
      method: 'tools/call',
      params: {
        name: 'obtener_links_pdfs',
        arguments: { utm_campaign: 'meta_pdfs_dic' },
      },
    },
  });
  assert.equal(links.json.result.structuredContent.tienda_url, 'https://www.guillermoramirez.com.ar/pdfs');
  assert.ok(links.json.result.structuredContent.pdfs[0].link_meta_ads.includes('utm_campaign=meta_pdfs_dic'));

  // subir_pdf solo con link_compra (flujo n8n / entrega por email, sin archivo PDF)
  const extCreate = await invokeHandler(mcpHandler, {
    method: 'POST',
    headers: authHeaders,
    body: {
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: {
        name: 'subir_pdf',
        arguments: {
          titulo: 'Manual entregado por n8n',
          slug: 'manual-n8n-email',
          precio_ars: 9900,
          link_compra: 'https://mpago.la/test-n8n-link',
        },
      },
    },
  });
  assert.equal(extCreate.json.result.isError, false);
  assert.equal(extCreate.json.result.structuredContent.producto.link_compra, 'https://mpago.la/test-n8n-link');

  const extDetail = await invokeHandler(pdfDetailHandler, {
    method: 'GET',
    url: '/api/pdfs/manual-n8n-email',
    query: { slug: 'manual-n8n-email' },
  });
  assert.equal(extDetail.status, 200);
  assert.equal(extDetail.json.producto.link_compra, 'https://mpago.la/test-n8n-link');

  console.log('✓ POST /api/mcp OK (token obligatorio + 9 herramientas + link_compra verificados)');
}

// 9. Flujo OAuth 2.1 + PKCE completo para conectores de claude.ai
{
  const metaRes = await invokeHandler(oauthMetaHandler, {
    method: 'GET',
    url: '/.well-known/oauth-authorization-server?type=authorization-server',
    query: { type: 'authorization-server' },
  });
  assert.equal(metaRes.status, 200);
  assert.ok(metaRes.json.authorization_endpoint.endsWith('/api/oauth/authorize'));
  assert.ok(metaRes.json.token_endpoint.endsWith('/api/oauth/token'));

  const regRes = await invokeHandler(oauthRegisterHandler, {
    method: 'POST',
    url: '/api/oauth/register',
    body: {
      client_name: 'Claude Web Test',
      redirect_uris: ['https://claude.ai/api/mcp/auth_callback'],
    },
  });
  assert.equal(regRes.status, 201);
  const clientId = regRes.json.client_id;
  assert.ok(clientId);

  const codeVerifier = 'a'.repeat(48);
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

  const authPost = await invokeHandler(oauthAuthorizeHandler, {
    method: 'POST',
    url: '/api/oauth/authorize',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      state: 'xyz123',
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      email: 'cesar@ejemplo.com',
      password: 'demo-password',
    }).toString(),
  });
  assert.equal(authPost.status, 302);
  const loc = new URL(authPost.headers.location);
  const code = loc.searchParams.get('code');
  assert.equal(loc.searchParams.get('state'), 'xyz123');
  assert.ok(code);

  const tokRes = await invokeHandler(oauthTokenHandler, {
    method: 'POST',
    url: '/api/oauth/token',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
      client_id: clientId,
      code_verifier: codeVerifier,
    }).toString(),
  });
  assert.equal(tokRes.status, 200);
  assert.ok(tokRes.json.access_token);
  assert.ok(tokRes.json.refresh_token);

  const mcpWithOauth = await invokeHandler(mcpHandler, {
    method: 'POST',
    url: '/api/mcp',
    headers: { Authorization: `Bearer ${tokRes.json.access_token}` },
    body: { jsonrpc: '2.0', id: 11, method: 'tools/list' },
  });
  assert.equal(mcpWithOauth.status, 200);
  assert.equal(mcpWithOauth.json.result.tools.length, 9);

  console.log('✓ OAuth 2.1 + PKCE para claude.ai OK');
}

console.log('\nTodas las pruebas mock pasaron correctamente.');
