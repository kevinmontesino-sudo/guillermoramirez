/**
 * Suite de pruebas locales con mocks para Meta Conversions API (/api/meta-capi).
 * No realiza ninguna llamada de red real ni usa credenciales reales.
 *
 * Uso: node website/scripts/test-meta-capi-mock.mjs
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createMetaCapiHandler } from '../api/meta-capi.js';
import { normalizeEmail, normalizePhone, sha256Hex } from '../api/_lib/metaCapi.js';

function invokeHandler(handler, { method = 'POST', url = '/api/meta-capi', headers = {}, body = undefined } = {}) {
  return new Promise((resolve, reject) => {
    const resHeaders = {};
    let rawBody = '';
    const req = {
      method,
      url,
      headers,
      body,
      socket: { remoteAddress: '127.0.0.1' },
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

function createMockFetch({ status = 200, responseBody = { events_received: 1, fbtrace_id: 'mock-trace-1' } } = {}) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({
      url,
      method: options?.method,
      headers: options?.headers,
      rawBody: options?.body,
      jsonBody: options?.body ? JSON.parse(options.body) : null,
    });
    return {
      ok: status >= 200 && status < 300,
      status,
      async json() {
        return responseBody;
      },
    };
  };
  return { fetchImpl, calls };
}

// Configura variables falsas iniciales
process.env.META_PIXEL_ID = '999888777666555';
process.env.META_CAPI_TOKEN = 'fake-meta-capi-token-local-test-only';
process.env.META_TEST_EVENT_CODE = '';
process.env.META_GRAPH_API_VERSION = 'v21.0';

// 1. Normalización y hashing SHA-256
{
  assert.equal(normalizeEmail('  Guille.Test@Ejemplo.COM  '), 'guille.test@ejemplo.com');
  assert.equal(normalizeEmail('no-es-un-mail'), '');
  assert.equal(normalizePhone('+54 9 11 5555-1234'), '5491155551234');
  assert.equal(normalizePhone('0054 9 11 4444-3333'), '5491144443333');
  assert.equal(normalizePhone('123'), '');

  const expectedHash = crypto.createHash('sha256').update('guille.test@ejemplo.com').digest('hex');
  assert.equal(sha256Hex('guille.test@ejemplo.com'), expectedHash);
  console.log('✓ Normalización y SHA-256 de email/teléfono OK');
}

// 2. Método distinto de POST -> 405
{
  const { fetchImpl, calls } = createMockFetch();
  const handler = createMetaCapiHandler({ fetchImpl });
  const r = await invokeHandler(handler, { method: 'GET' });
  assert.equal(r.status, 405);
  assert.equal(r.headers.allow, 'POST');
  assert.equal(calls.length, 0);
  console.log('✓ GET /api/meta-capi -> 405 OK');
}

// 3. Sin consentimiento de cookies -> NO envía nada a Meta
{
  const { fetchImpl, calls } = createMockFetch();
  const handler = createMetaCapiHandler({ fetchImpl });

  const r1 = await invokeHandler(handler, {
    body: { consent: false, event_name: 'Lead', event_id: 'lead-sin-consent' },
  });
  assert.equal(r1.status, 200);
  assert.equal(r1.json.skipped, true);
  assert.equal(r1.json.reason, 'no_consent');

  const r2 = await invokeHandler(handler, {
    body: { event_name: 'Lead', event_id: 'lead-sin-campo-consent' },
  });
  assert.equal(r2.status, 200);
  assert.equal(r2.json.skipped, true);
  assert.equal(r2.json.reason, 'no_consent');
  assert.equal(calls.length, 0, 'No debe llamar a Meta sin consentimiento');
  console.log('✓ Sin consentimiento bloquea envío a Meta OK');
}

// 4. Sin variables de entorno -> skip silencioso sin llamar a Meta
{
  const prevToken = process.env.META_CAPI_TOKEN;
  process.env.META_CAPI_TOKEN = '';
  const { fetchImpl, calls } = createMockFetch();
  const handler = createMetaCapiHandler({ fetchImpl });

  const r = await invokeHandler(handler, {
    body: { consent: true, event_name: 'Lead', event_id: 'lead-sin-env' },
  });
  assert.equal(r.status, 200);
  assert.equal(r.json.skipped, true);
  assert.equal(r.json.reason, 'not_configured');
  assert.equal(calls.length, 0);

  process.env.META_CAPI_TOKEN = prevToken;
  console.log('✓ Sin configuración de entorno hace skip seguro OK');
}

// 5. Validación de event_name y event_id
{
  const { fetchImpl, calls } = createMockFetch();
  const handler = createMetaCapiHandler({ fetchImpl });

  const r1 = await invokeHandler(handler, {
    body: { consent: true, event_name: 'EventoInventado', event_id: 'evt-1' },
  });
  assert.equal(r1.status, 400);

  const r2 = await invokeHandler(handler, {
    body: { consent: true, event_name: 'Lead', event_id: '' },
  });
  assert.equal(r2.status, 400);
  assert.equal(calls.length, 0);
  console.log('✓ Validación de event_name y event_id -> 400 OK');
}

// 6. Evento Lead (/sistemas): hashing SHA-256, mismo event_id, fbp/fbc, IP, UA, sin PII cruda
{
  const { fetchImpl, calls } = createMockFetch();
  const handler = createMetaCapiHandler({ fetchImpl });
  const eventId = '7f9482e0-1111-4222-8333-abcdef012345';

  const r = await invokeHandler(handler, {
    headers: {
      'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
      'x-forwarded-for': '181.45.10.22, 10.0.0.1',
      cookie: '_fbp=fb.1.1700000000000.123456789; _fbc=fb.1.1700000000000.IwAR_TestClickId',
      referer: 'https://www.guillermoramirez.com.ar/sistemas',
    },
    body: {
      consent: true,
      event_name: 'Lead',
      event_id: eventId,
      event_source_url: 'https://www.guillermoramirez.com.ar/sistemas?utm_source=meta&utm_campaign=pymes',
      user_data: {
        email: '  Cliente.Pyme@Empresa.COM.AR ',
        telefono: '+54 9 11 5555-1234',
      },
      custom_data: {
        content_name: 'consulta_sistemas',
      },
    },
  });

  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.event_id, eventId);
  assert.equal(r.json.event_name, 'Lead');
  assert.equal(r.json.test_mode, false);
  assert.equal(r.headers['x-robots-tag'], 'noindex, nofollow, noarchive');
  assert.ok((r.headers['cache-control'] || '').includes('no-store'));

  assert.equal(calls.length, 1);
  const call = calls[0];
  assert.equal(call.url, 'https://graph.facebook.com/v21.0/999888777666555/events');
  assert.equal(call.url.includes('fake-meta-capi-token'), false, 'El token no debe viajar en la URL');
  assert.equal(call.jsonBody.access_token, 'fake-meta-capi-token-local-test-only');
  assert.equal('test_event_code' in call.jsonBody, false);

  // Verificar que no haya PII sin hashear en el cuerpo enviado a Meta
  assert.equal(call.rawBody.includes('Cliente.Pyme@Empresa.COM.AR'), false);
  assert.equal(call.rawBody.includes('cliente.pyme@empresa.com.ar'), false);
  assert.equal(call.rawBody.includes('5491155551234'), false);
  assert.equal(call.rawBody.includes('5555-1234'), false);

  const evt = call.jsonBody.data[0];
  assert.equal(evt.event_name, 'Lead');
  assert.equal(evt.event_id, eventId);
  assert.equal(evt.action_source, 'website');
  assert.equal(
    evt.event_source_url,
    'https://www.guillermoramirez.com.ar/sistemas?utm_source=meta&utm_campaign=pymes'
  );
  assert.deepEqual(evt.user_data.em, [sha256Hex('cliente.pyme@empresa.com.ar')]);
  assert.deepEqual(evt.user_data.ph, [sha256Hex('5491155551234')]);
  assert.equal(evt.user_data.fbp, 'fb.1.1700000000000.123456789');
  assert.equal(evt.user_data.fbc, 'fb.1.1700000000000.IwAR_TestClickId');
  assert.equal(evt.user_data.client_ip_address, '181.45.10.22');
  assert.equal(evt.user_data.client_user_agent, 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)');
  assert.deepEqual(evt.custom_data, { content_name: 'consulta_sistemas' });
  console.log('✓ Evento Lead (SHA-256, deduplicación, fbp/fbc, IP, UA, sin PII plana) OK');
}

// 7. Evento Purchase (tienda PDFs) con order_id como event_id + META_TEST_EVENT_CODE activo
{
  process.env.META_TEST_EVENT_CODE = 'TEST98765';
  const { fetchImpl, calls } = createMockFetch();
  const handler = createMetaCapiHandler({ fetchImpl });
  const orderId = 'c0a80101-2222-4333-8444-555566667777';

  const r = await invokeHandler(handler, {
    headers: {
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      'x-real-ip': '200.115.20.40',
    },
    body: {
      consent: true,
      event_name: 'Purchase',
      event_id: orderId,
      event_source_url: `https://www.guillermoramirez.com.ar/pdfs/compra/${orderId}`,
      fbp: 'fb.1.1700000000001.987654321',
      fbclid: 'IwAR_FromQueryParam',
      user_data: {
        email: 'comprador@ejemplo.com',
      },
      custom_data: {
        content_type: 'product',
        content_ids: ['sistema-operativo-pymes-30-dias'],
        content_name: 'Sistema Operativo PyME en 30 días',
        value: 18500,
        currency: 'ars',
        num_items: 1,
        order_id: orderId,
      },
    },
  });

  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.event_id, orderId);
  assert.equal(r.json.test_mode, true);

  assert.equal(calls.length, 1);
  const sent = calls[0].jsonBody;
  assert.equal(sent.test_event_code, 'TEST98765');

  const evt = sent.data[0];
  assert.equal(evt.event_name, 'Purchase');
  assert.equal(evt.event_id, orderId);
  assert.equal(evt.user_data.fbp, 'fb.1.1700000000001.987654321');
  assert.match(evt.user_data.fbc, /^fb\.1\.\d+\.IwAR_FromQueryParam$/);
  assert.deepEqual(evt.user_data.em, [sha256Hex('comprador@ejemplo.com')]);
  assert.deepEqual(evt.custom_data, {
    content_type: 'product',
    content_ids: ['sistema-operativo-pymes-30-dias'],
    content_name: 'Sistema Operativo PyME en 30 días',
    value: 18500,
    currency: 'ARS',
    num_items: 1,
    order_id: orderId,
  });

  process.env.META_TEST_EVENT_CODE = '';
  console.log('✓ Evento Purchase (order_id como event_id + test_event_code + fbclid->fbc) OK');
}

// 8. Error de Meta Graph API -> 502 sin filtrar el token
{
  const { fetchImpl } = createMockFetch({
    status: 400,
    responseBody: { error: { message: 'Invalid OAuth access token.', code: 190 } },
  });
  const handler = createMetaCapiHandler({ fetchImpl });

  const r = await invokeHandler(handler, {
    body: {
      consent: true,
      event_name: 'Lead',
      event_id: 'lead-meta-error',
    },
  });

  assert.equal(r.status, 502);
  assert.ok(r.json.error.includes('Invalid OAuth access token'));
  assert.equal(r.body.includes('fake-meta-capi-token-local-test-only'), false);
  console.log('✓ Error de Graph API -> 502 sin filtrar META_CAPI_TOKEN OK');
}

console.log('\n✅ Todos los tests mock de Meta CAPI pasaron sin red.');
