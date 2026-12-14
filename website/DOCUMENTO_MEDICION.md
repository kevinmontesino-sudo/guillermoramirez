# Medición y API de Conversiones de Meta (CAPI)

Documentación técnica y guía de activación para la medición del sitio (`website/`): **Meta Pixel + Meta Conversions API (`/api/meta-capi`)**, deduplicación por `event_id`, consentimiento de cookies y atribución UTM en `/admin`.

---

## 1. Cómo funciona

El sitio mide conversiones en **dos canales en paralelo** usando exactamente el **mismo `event_id`**:

1. **Navegador (`website/src/lib/medicion.js` y `website/src/lib/tiendaPdfs.js`):**
   - Carga `fbevents.js` (Meta Pixel) y `gtag.js` (GA4 / Google Ads) **solo si la persona aceptó las cookies** (`localStorage['cookies-consentimiento'] === 'si'`) y existen los IDs en las variables `VITE_*`.
   - Dispara `fbq('track', <Evento>, <customData>, { eventID: eventId })`.
2. **Servidor (`POST /api/meta-capi` → `website/api/meta-capi.js` + `website/api/_lib/metaCapi.js`):**
   - Recibe el evento con el **mismo `event_id`**, `consent: true`, `event_source_url`, `fbp`/`fbc` y los datos de contacto opcionales (`email`, `telefono`).
   - Verifica en el servidor que `consent === true` (si no hay consentimiento, **no reenvía nada** y responde `{ ok: true, skipped: true, reason: 'no_consent' }`).
   - Normaliza y hashea **en el servidor con SHA-256** el email (`em`: trim + minúsculas) y el teléfono (`ph`: solo dígitos sin ceros iniciales). Nunca envía PII en texto plano a Meta.
   - Agrega `client_ip_address` (desde `x-forwarded-for` / `x-real-ip`), `client_user_agent` (desde `User-Agent`) y lee las cookies `_fbp` y `_fbc` si no vinieron en el body (o construye `fbc` a partir de `fbclid`).
   - Reenvía el evento a `https://graph.facebook.com/<META_GRAPH_API_VERSION>/<META_PIXEL_ID>/events` enviando `access_token` en el cuerpo JSON (nunca en la URL ni en el frontend).

---

## 2. Eventos integrados y deduplicación

| Origen | Evento Meta | `event_id` usado (Pixel + CAPI) | Datos enviados (servidor hashea PII) |
|---|---|---|---|
| Formulario de contacto `/sistemas` (`ContactForm.jsx`) | `Lead` | UUID generado por envío | `content_name: 'consulta_sistemas'`, `em` (SHA-256) |
| Descarga de guía gratuita (`RegaloGuia.jsx`) | `Lead` | UUID generado por descarga | `content_name: <slug>`, `em` (SHA-256) |
| Botón de contacto / WhatsApp (`rastrearContacto`) | `Contact` | UUID generado por clic | `content_name: <origen>` |
| Inicio de compra de PDF (`/pdfs/:slug`) | `InitiateCheckout` | `InitiateCheckout-<slug>-<ts>` | `content_ids`, `content_name`, `value`, `currency: 'ARS'`, `em` si completó mail |
| Compra aprobada de PDF (`/pdfs/compra/:orderId`) | `Purchase` | **`order_id` (UUID de la orden)** | `content_ids`, `content_name`, `value`, `currency: 'ARS'`, `order_id`, `em` si lo completó |

> **Regla de consentimiento:** si la persona rechaza las cookies o todavía no eligió, no se carga ningún script de Meta/Google y `/api/meta-capi` no se invoca (y además el endpoint rechaza cualquier envío sin `consent: true`).

---

## 3. Variables de entorno

Agregar en **Vercel → Project Settings → Environment Variables** (y en `website/.env.local` para desarrollo local, nunca en git). Los nombres de referencia están en `website/.env.example`:

| Variable | Alcance | Obligatoria | Descripción |
|---|---|---|---|
| `VITE_META_PIXEL_ID` | Frontend | Sí (para activar Meta) | ID del Píxel/Dataset de Meta |
| `META_PIXEL_ID` | Solo servidor | Sí (para CAPI) | Mismo ID del Píxel de Meta |
| `META_CAPI_TOKEN` | Solo servidor | Sí (para CAPI) | Token de acceso de la API de Conversiones (Events Manager → Configuración → Generar token de acceso) |
| `META_TEST_EVENT_CODE` | Solo servidor | No (solo pruebas) | Código de eventos de prueba de Events Manager (ej. `TEST12345`). **Dejar vacío en producción.** |
| `META_GRAPH_API_VERSION` | Solo servidor | No | Versión de Graph API (por defecto `v21.0`) |

Si `META_PIXEL_ID` o `META_CAPI_TOKEN` no están cargadas, `/api/meta-capi` responde `200` con `{ ok: true, skipped: true, reason: 'not_configured' }` y la web sigue funcionando sin errores.

---

## 4. Cómo activar y probar con el código de evento de prueba de Meta

1. **Obtener el Pixel ID y el token CAPI:**
   - Entrá a **Meta Events Manager** → **Orígenes de datos** → seleccioná el Dataset/Píxel.
   - Copiá el **ID del conjunto de datos / píxel**.
   - En la pestaña **Configuración** → sección **API de conversiones** → **Configurar manualmente** → hacé clic en **Generar token de acceso** y guardalo en un lugar seguro.
2. **Obtener el código de evento de prueba:**
   - En Events Manager, abrí la pestaña **Probar eventos** (*Test Events*) → sección **Confirmar que los eventos del servidor estén configurados correctamente**.
   - Copiá el código con formato `TESTXXXXX`.
3. **Cargar variables en Vercel (entorno Preview o temporalmente en Production):**
   - `VITE_META_PIXEL_ID=<tu_pixel_id>`
   - `META_PIXEL_ID=<tu_pixel_id>`
   - `META_CAPI_TOKEN=<tu_token>`
   - `META_TEST_EVENT_CODE=<TESTXXXXX>`
   - Redesplegá el sitio para que tome las variables.
4. **Probar deduplicación en vivo:**
   - Abrí la web (en ventana normal, sin bloqueador para ver ambos canales), **aceptá el aviso de cookies**.
   - Enviá una consulta de prueba en `/sistemas` (o completá una compra de prueba en `/pdfs`).
   - En **Events Manager → Probar eventos** deberían aparecer **dos filas para el mismo evento** (`Lead` o `Purchase`):
     - Una con origen **Navegador** (Píxel) y otra con origen **Servidor** (API de Conversiones).
     - Ambas deben mostrar el **mismo Identificador de evento (`event_id`)** y la segunda debe quedar marcada como **Deduplicado**.
   - Repetí la prueba con bloqueador de anuncios activado: el evento de navegador quedará bloqueado, pero el de **Servidor** debe seguir llegando.
   - Repetí la prueba **rechazando cookies** (desde el botón `COOKIES` del pie): no debe llegar ningún evento ni de navegador ni de servidor.
5. **Pasar a producción:**
   - **Borrá o dejá vacía `META_TEST_EVENT_CODE`** en Vercel y volvé a desplegar. Si queda cargada, Meta sigue enrutando los eventos de servidor a la pestaña de pruebas en lugar del tráfico normal.

---

## 5. Pruebas locales automatizadas (sin red ni credenciales)

El repositorio incluye una suite mock que verifica hashing SHA-256, deduplicación de `Lead` y `Purchase`, respeto al consentimiento, `META_TEST_EVENT_CODE`, cookies `_fbp`/`_fbc` y manejo de errores sin hacer llamadas reales a internet:

```bash
node website/scripts/test-meta-capi-mock.mjs
```
