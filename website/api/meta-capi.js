import { getMetaCapiConfig } from './_lib/env.js';
import { parseJsonBody, sendNoStoreJson } from './_lib/http.js';
import { buildMetaCapiPayload, sendToMetaGraphApi } from './_lib/metaCapi.js';

/**
 * POST /api/meta-capi
 *
 * Recibe eventos de conversión del navegador y los reenvía a la API de Conversiones
 * de Meta (Graph API) para deduplicación con el Píxel mediante `event_id`.
 *
 * Reglas:
 * - Solo procesa eventos si `consent === true` (respeto estricto del consentimiento).
 * - Si faltan `META_PIXEL_ID` o `META_CAPI_TOKEN`, responde 200 con `skipped: true` sin error.
 * - Normaliza y hashea email y teléfono con SHA-256 en el servidor; nunca reenvía PII en texto plano.
 * - Nunca expone `META_CAPI_TOKEN` en respuestas ni logs.
 */
export function createMetaCapiHandler({ fetchImpl } = {}) {
  return async function handler(req, res) {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return sendNoStoreJson(res, 405, { error: 'Método no permitido.' });
    }

    let body;
    try {
      body = await parseJsonBody(req);
    } catch (err) {
      const status = err.statusCode || 400;
      return sendNoStoreJson(res, status, { error: 'Cuerpo JSON inválido.' });
    }

    if (body?.consent !== true) {
      return sendNoStoreJson(res, 200, {
        ok: true,
        skipped: true,
        reason: 'no_consent',
      });
    }

    const config = getMetaCapiConfig();
    if (!config.pixelId || !config.accessToken) {
      return sendNoStoreJson(res, 200, {
        ok: true,
        skipped: true,
        reason: 'not_configured',
      });
    }

    let payload;
    try {
      payload = buildMetaCapiPayload({
        body,
        req,
        testEventCode: config.testEventCode,
      });
    } catch (err) {
      const status = err.statusCode || 400;
      return sendNoStoreJson(res, status, { error: err.message });
    }

    try {
      const metaResult = await sendToMetaGraphApi({
        pixelId: config.pixelId,
        accessToken: config.accessToken,
        apiVersion: config.apiVersion,
        payload,
        fetchImpl: fetchImpl || globalThis.fetch,
      });

      return sendNoStoreJson(res, 200, {
        ok: true,
        event_id: payload.data[0].event_id,
        event_name: payload.data[0].event_name,
        test_mode: Boolean(config.testEventCode),
        events_received: metaResult.events_received,
      });
    } catch (err) {
      const status = err.statusCode || 502;
      return sendNoStoreJson(res, status, {
        error: err.message || 'Error al reenviar evento a Meta.',
      });
    }
  };
}

export default createMetaCapiHandler();
