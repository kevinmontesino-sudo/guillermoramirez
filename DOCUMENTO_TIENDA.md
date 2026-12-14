# Tienda de PDFs (`/pdfs`) — Documentación técnica y guía de puesta en marcha

Documentación completa de la tienda privada de PDFs construida sobre el sitio de Guillermo Ramírez (`website/`), diseñada para recibir tráfico directo desde anuncios de Meta sin aparecer en el menú ni en buscadores.

---

## 1. Arquitectura elegida

El sitio actual es una SPA en **Vite + React + react-router** desplegada en **Vercel** (con raíz del proyecto en `website/`). Para no mantener un servidor separado ni duplicar despliegues, todo el backend se implementó como **Vercel Serverless Functions (ESM)** en `website/api/` (7 endpoints activos — dentro del límite de 12 funciones del plan Hobby de Vercel):

| Capa | Tecnología | Motivo |
|---|---|---|
| Frontend | React 18 + react-router (`website/src/pages/Pdfs*.jsx`) | Carga diferida (`lazy`), diseño mobile-first aislado bajo `.pdfs-store`, sin `<Navbar />` del sitio principal |
| Backend HTTP | Vercel Serverless Functions (`website/api/`) | Cero infraestructura extra; `website/vercel.json` excluye `/api/` del rewrite a `index.html` |
| Base de datos | **Supabase Postgres** (`@supabase/supabase-js` con `service_role` solo en servidor) | Unifica toda la web en el mismo proyecto de Supabase; las operaciones atómicas (descargas, webhooks, upserts) corren como funciones SQL RPC (`SECURITY DEFINER`). Script único listo en `website/sql/SUPABASE_EJECUTAR.sql` |
| Pagos | **Mercado Pago Checkout Pro** + Webhook verificado | Preferencia creada en servidor con precio leído de la base de datos; aprobación **solo** vía webhook con verificación de firma HMAC (`x-signature`) y consulta directa a `GET /v1/payments/{id}` |
| Almacenamiento privado | **Supabase Storage** (`pdfs-privados` privado + `portadas` público) | **Sin acceso público** a los PDFs (tope 50 MB, solo `application/pdf`), entregas con URL firmada efímera de 60 s (`createSignedUrl`) que evita el límite de 4.5 MB de Vercel, y bucket público `portadas` (tope 5 MB) para las tapas |
| Gestión por IA | **Servidor MCP** (`POST /api/mcp`, Streamable HTTP JSON-RPC 2.0) | Protegido con `MCP_API_TOKEN` (comparación timing-safe), stateless, compatible con Claude Code y Claude Desktop |

---

## 2. Privacidad, ocultamiento y seguridad

### Sección `/pdfs` oculta (anuncios de Meta)
- **Fuera del menú:** no se agregó ningún enlace en `Navbar.jsx` ni en `Footer.jsx`. Además, en `/pdfs` y `/pdfs/*` se oculta la barra de navegación principal para evitar fugas de tráfico pago.
- **Fuera del sitemap:** `website/public/sitemap.xml` no incluye `/pdfs`.
- **Triple protección `noindex`:**
  1. `website/public/robots.txt` bloquea `/pdfs` y `/api/`.
  2. `website/vercel.json` envía el header HTTP `X-Robots-Tag: noindex, nofollow, noarchive` en `/pdfs`, `/pdfs/(.*)` y `/api/(.*)`.
  3. El hook `useNoIndex` inyecta `<meta name="robots" content="noindex, nofollow, noarchive" />` y `<meta name="googlebot" content="noindex, nofollow" />`.

### Entrega segura de PDFs (imposible bajar sin pagar)
1. Los archivos PDF se guardan únicamente en el bucket **privado** `R2_PRIVATE_BUCKET` (`pdfs/<slug>/<timestamp>-<archivo>.pdf`). Los endpoints públicos (`GET /api/pdfs` y `GET /api/pdfs/:slug`) **nunca** devuelven `archivo_key`.
2. Al iniciar una compra (`POST /api/checkout`), se crea una orden `pending` con un `access_token_hash` (SHA-256) y se crea la preferencia de Mercado Pago con `external_reference = order.id`.
3. Al volver de Mercado Pago a `/pdfs/compra/:orderId?t=<token>`, el frontend **nunca confía en `mp_result=success`** de la URL: consulta periódicamente `GET /api/orders/status?order_id=...&t=...`.
4. **Únicamente** `POST /api/webhooks/mercadopago` puede marcar una orden como `approved`, después de:
   - Verificar la firma HMAC-SHA256 de Mercado Pago (`x-signature`, `x-request-id`, `data.id`) usando `MP_WEBHOOK_SECRET`.
   - Consultar el pago real en `https://api.mercadopago.com/v1/payments/{id}` con `MP_ACCESS_TOKEN`.
   - Validar que `status === 'approved'`, `currency_id === 'ARS'` y `transaction_amount >= orden.monto_ars`.
   - Guardar `descarga_jti` (UUID) y `descarga_expira_en` (`NOW() + DOWNLOAD_LINK_TTL_HOURS`, 24 h por defecto).
5. Cuando el comprador hace clic en **Descargar PDF ahora**, pega a `GET /api/download?token=<token_hmac>`:
   - Valida firma HMAC (`DOWNLOAD_TOKEN_SECRET`) y vencimiento.
   - En una operación atómica en Neon verifica `estado = 'approved'`, `mp_payment_id IS NOT NULL`, `descarga_jti` coincidente, no vencido y `descargas_realizadas < descargas_max` (defecto 5), e incrementa `descargas_realizadas`.
   - Genera una URL prefirmada de R2 válida solo por **60 segundos** (`STORAGE_PRESIGNED_TTL_SECONDS`) con `Content-Disposition: attachment` y responde `302` con `Cache-Control: no-store`.
6. Si Mercado Pago notifica un reembolso (`refunded`) o cancelación (`cancelled`), el webhook borra `descarga_jti` y revoca inmediatamente el enlace.

---

## 3. Elección de almacenamiento privado (Supabase Storage)

Se usa **Supabase Storage** dentro del mismo proyecto que ya aloja la web y el panel `/admin`:
1. **Privacidad estricta:** el bucket `pdfs-privados` (`public = false`, tope 50 MB, solo `application/pdf`) es inaccesible desde internet; solo `/api/download` genera URLs firmadas efímeras de 60 s (`createSignedUrl` con descarga forzada) después de verificar pago y token.
2. **Sin tope de 4.5 MB de Vercel:** tanto las descargas (`createSignedUrl`) como las subidas de PDFs grandes (`createSignedUploadUrl`) van directo contra Supabase Storage sin pasar el binario por la función serverless.
3. **Cero infraestructura extra:** no requiere crear ni mantener cuentas separadas de Neon ni Cloudflare R2; el mismo script `website/sql/SUPABASE_EJECUTAR.sql` crea las tablas, las funciones RPC, las políticas RLS y los dos buckets.

> **Portadas vs. PDFs:** las imágenes de portada (`portada_url`) van en el bucket **público** `portadas` (`public = true`, tope 5 MB, solo PNG/JPEG/WebP) o en cualquier URL HTTPS externa. **Nunca** mezcles PDFs en `portadas`.

---

## 4. Variables de entorno que faltan cargar

Todas las credenciales van en **Vercel → Project Settings → Environment Variables** (y en `website/.env.local` para pruebas locales con `vercel dev`). Los nombres de referencia están en `website/.env.example`.

| Variable | Obligatoria | Ejemplo / Formato | Para qué sirve y dónde obtenerla |
|---|---|---|---|
| `SITE_URL` | Sí | `https://www.guillermoramirez.com.ar` | URL base sin barra final para `back_urls`, `notification_url` de MP y links del MCP |
| `SUPABASE_URL` | Sí | `https://<proyecto>.supabase.co` | Project URL de **Supabase** (Project Settings → API, mismo valor que `VITE_SUPABASE_URL`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Sí | Clave `service_role` de Supabase | Clave secreta **solo servidor** (Project Settings → API → `service_role`). Nunca con prefijo `VITE_` |
| `PDF_PRIVATE_BUCKET` | No | `pdfs-privados` | Nombre del bucket **PRIVADO** de PDFs en Supabase Storage (por defecto `pdfs-privados`) |
| `PDF_PUBLIC_BUCKET` | No | `portadas` | Nombre del bucket **PÚBLICO** de portadas en Supabase Storage (por defecto `portadas`) |
| `MP_ACCESS_TOKEN` | Sí | `APP_USR-...` | Access Token de **Mercado Pago** (Developers → Tus integraciones → Credenciales de prueba o producción) |
| `MP_WEBHOOK_SECRET` | Sí | Clave secreta de Webhooks | Firma secreta de **Mercado Pago → Webhooks → Clave secreta** para validar `x-signature` |
| `MP_SANDBOX` | Sí | `true` (pruebas) / `false` (prod) | Si es `true`, redirige a `sandbox_init_point` de Checkout Pro |
| `MP_STATEMENT_DESCRIPTOR` | No | `GUILLERMO RAMIREZ` | Texto en el resumen de tarjeta del comprador (máx. 22 caracteres) |
| `MP_WEBHOOK_MAX_AGE_SECONDS` | No | `900` | Ventana de validez en segundos del timestamp `ts` del webhook |
| `DOWNLOAD_TOKEN_SECRET` | Sí | `openssl rand -hex 32` | Clave secreta HMAC (≥ 16 chars, recomendado 64 hex) para firmar los tokens de descarga |
| `DOWNLOAD_LINK_TTL_HOURS` | No | `24` | Horas de vigencia del enlace de descarga desde la aprobación del pago |
| `DOWNLOAD_MAX_COUNT` | No | `5` | Cantidad máxima de descargas permitidas por orden aprobada |
| `STORAGE_PRESIGNED_TTL_SECONDS` | No | `60` | Segundos de vida de la URL firmada interna de Supabase Storage |
| `MCP_API_TOKEN` | Sí | `openssl rand -hex 32` | Token Bearer secreto (≥ 16 chars, recomendado 64 hex) que protege `/api/mcp` |
| `TIENDA_MOCK_MODE` | No | `false` | Dejar siempre en `false` (o sin definir) en producción; solo para pruebas offline con mocks |

> **Generar secretos seguros en Mac/Linux:**
> ```bash
> openssl rand -hex 32
> ```
> Ejecutalo dos veces: uno para `DOWNLOAD_TOKEN_SECRET` y otro distinto para `MCP_API_TOKEN`.

---

## 5. Paso a paso para dejar la infraestructura lista

1. **Supabase (Postgres + Storage + RLS):**
   - Abrí el proyecto existente de Supabase → **SQL Editor → New query**.
   - Pegá completo el archivo `website/sql/SUPABASE_EJECUTAR.sql`, **reemplazá `'CAMBIAR-ESTE-MAIL@ejemplo.com'`** por los mails reales del equipo en `public.equipo_admin` y ejecutá (**Run**).
   - Eso crea en un solo paso las 4 tablas de la tienda, las funciones RPC atómicas, las políticas RLS (sin tocar `consultas`/`suscriptores`/`recursos`/`descargables`) y los buckets `pdfs-privados` y `portadas`.
   - Copiá **Project URL** (`SUPABASE_URL`) y **service_role** (`SUPABASE_SERVICE_ROLE_KEY`) desde **Project Settings → API** a Vercel.
2. **Mercado Pago Developers:**
   - Ir a [mercadopago.com.ar/developers](https://www.mercadopago.com.ar/developers) → **Tus integraciones** → crear aplicación tipo **Pagos online / Checkout Pro**.
   - En **Webhooks → Configurar notificaciones**:
     - URL de producción / pruebas: `https://www.guillermoramirez.com.ar/api/webhooks/mercadopago`
     - Eventos a suscribir: **Pagos (`payment`)**.
     - Guardar y copiar la **Clave secreta** a `MP_WEBHOOK_SECRET`.
3. **Cargar variables en Vercel y desplegar** (cuando decidan mergear `tienda-pdfs` a `main` o hacer un preview deploy).

---

## 6. Cómo conectar el servidor MCP desde Claude

El servidor MCP vive en:
```
https://www.guillermoramirez.com.ar/api/mcp
```
Implementa el transporte **Streamable HTTP (JSON-RPC 2.0)** protegido por `Authorization: Bearer <MCP_API_TOKEN>` (también acepta el header `X-MCP-Token`).

### Opción A — Claude Code (CLI)
Ejecutá una sola vez en tu terminal (reemplazando `TU_MCP_API_TOKEN` por el mismo valor cargado en Vercel):

```bash
claude mcp add --transport http tienda-pdfs https://www.guillermoramirez.com.ar/api/mcp \
  --header "Authorization: Bearer TU_MCP_API_TOKEN"
```

Verificá la conexión con:
```bash
claude mcp list
```

### Opción B — Claude Desktop (`claude_desktop_config.json`)
Si usás Claude Desktop en macOS (`~/Library/Application Support/Claude/claude_desktop_config.json`) o Windows (`%APPDATA%\Claude\claude_desktop_config.json`):

1. **Vía puente estándar `mcp-remote`** (funciona en todas las versiones de Claude Desktop):
```json
{
  "mcpServers": {
    "tienda-pdfs": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://www.guillermoramirez.com.ar/api/mcp",
        "--header",
        "Authorization: Bearer TU_MCP_API_TOKEN"
      ]
    }
  }
}
```
2. **O vía Connectors / Remote MCP en la app de Claude** (si tu plan tiene conectores remotos por URL):
   - URL del servidor: `https://www.guillermoramirez.com.ar/api/mcp`
   - Header de autenticación: `Authorization: Bearer TU_MCP_API_TOKEN`

Reiniciá Claude Desktop después de guardar el archivo.

### Herramientas disponibles en el MCP

| Herramienta | Qué hace |
|---|---|
| `listar_pdfs` | Lista todos los PDFs (activos e inactivos), precios, orden, destacado y links directos |
| `subir_pdf` | Crea/actualiza un PDF y sube el archivo al bucket privado (`pdf_base64` hasta ~2.8 MB, `pdf_source_url`, o `solo_generar_url_subida: true` para PDFs más grandes con URL prefirmada PUT de 15 min) |
| `editar_pdf` | Edita precio en ARS, título, slug, descripciones, portada o nombre sugerido de archivo |
| `ordenar_y_destacar_pdf` | Cambia el orden de uno o varios PDFs (`orden_lista`) y/o marca el PDF destacado principal |
| `activar_o_desactivar_pdf` | Publica (`activo: true`) u oculta (`activo: false`) un PDF en `/pdfs` |
| `listar_banners` | Muestra los banners actuales (`cinta_superior`, `hero`, `footer_cta`) |
| `cambiar_banner` | Actualiza textos, badge, CTA, imagen o visibilidad de cualquier banner |
| `listar_ventas` | Lista órdenes con filtros (`estado`, `slug`, `desde`, `hasta`), facturación ARS, descargas y resumen por `utm_campaign` |
| `obtener_links_pdfs` | Devuelve los links directos `/pdfs/<slug>` y `/pdfs`, con opción de armar UTMs listos para anuncios de Meta |

### Tip para subir PDFs pesados (> 3 MB)
Vercel limita el body HTTP a 4.5 MB. Para archivos grandes:
1. Pedile a Claude que llame a `subir_pdf` con `solo_generar_url_subida: true` (el producto se crea inactivo y devuelve una `upload_url` firmada por 15 minutos).
2. Subí el PDF directo a Cloudflare R2 desde tu computadora:
   ```bash
   curl -X PUT -H "Content-Type: application/pdf" --upload-file ./mi-guia.pdf "UPLOAD_URL_AQUI"
   ```
3. Pedile a Claude que ejecute `activar_o_desactivar_pdf` con `activo: true`.

### Prueba rápida del MCP con `curl`
```bash
curl -X POST https://www.guillermoramirez.com.ar/api/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer TU_MCP_API_TOKEN" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

---

## 7. Cómo probar una compra en modo prueba (Mercado Pago Sandbox)

### A. Prueba end-to-end con Sandbox real de Mercado Pago (en Vercel Preview o `vercel dev` + túnel HTTPS)

1. **Crear cuentas de prueba en Mercado Pago Developers:**
   - En [mercadopago.com.ar/developers](https://www.mercadopago.com.ar/developers) → **Cuentas de prueba**, creá **dos** cuentas:
     - **Vendedor de prueba** (desde esta cuenta obtené el `MP_ACCESS_TOKEN` de prueba y configurá el Webhook apuntando a tu URL HTTPS `/api/webhooks/mercadopago`).
     - **Comprador de prueba** (guardá el email y contraseña generados por MP).
2. **Configurar variables de entorno en modo Sandbox:**
   - `MP_ACCESS_TOKEN` = Access Token de prueba (`APP_USR-...` de la cuenta vendedor de prueba)
   - `MP_WEBHOOK_SECRET` = clave secreta del webhook de la app
   - `MP_SANDBOX=true`
   - `SITE_URL` = URL HTTPS pública donde está corriendo la web (Preview de Vercel o túnel HTTPS como Cloudflare Tunnel / ngrok si probás local)
   - `TIENDA_MOCK_MODE=false`
3. **Cargar un PDF de prueba vía MCP:**
   - Desde Claude (o `curl` a `/api/mcp`), llamá a `subir_pdf` con un PDF de prueba y precio ej. `100` ARS.
4. **Ejecutar la compra de prueba:**
   - Abrí una ventana de incógnito en `https://<TU_URL>/pdfs` (con UTMs si querés verificar atribución: `?utm_source=meta&utm_medium=paid&utm_campaign=test_sandbox`).
   - Entrá al PDF, ingresá el email de tu **comprador de prueba** y tocá **Comprar ahora**.
   - Te redirige al Checkout Pro de Mercado Pago (`sandbox_init_point`).
   - Iniciá sesión con la cuenta **comprador de prueba** (o pagá como invitado con tarjeta de prueba oficial de Mercado Pago Argentina, titular `APRO` para aprobado, `OTHE` para rechazado, `CONT` para pendiente).
5. **Verificar webhook y entrega segura:**
   - Al terminar, Mercado Pago te devuelve a `/pdfs/compra/<orderId>?t=<token>&mp_result=success`.
   - En paralelo, Mercado Pago envía el `POST /api/webhooks/mercadopago` firmado con `x-signature`.
   - El servidor verifica la firma, consulta `GET /v1/payments/{id}`, valida monto/moneda y aprueba la orden en Neon.
   - La pantalla cambia automáticamente a **PAGO CONFIRMADO** y muestra el botón **Descargar PDF ahora ↓** junto con la fecha de vencimiento.
   - Verificá que:
     - Al hacer clic se descarga el PDF desde R2 privado.
     - Si intentás abrir `/api/download?token=invalido` responde `403`.
     - Si consultás `listar_ventas` en Claude aparece la orden `approved` con `descargas_realizadas: 1` y el `utm_campaign`.
6. **Pasar a producción:**
   - Reemplazar `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET` por las credenciales de **Producción** y cambiar `MP_SANDBOX=false`.

### B. Prueba local offline con mocks (sin credenciales reales)
El repositorio incluye una suite automatizada en `website/scripts/test-tienda-mock.mjs` que ejercita todos los endpoints serverless (`pdfs`, `checkout`, rechazo de webhook sin firma o con firma alterada, rechazo de monto menor, aprobación con firma HMAC válida, descarga privada, límite de descargas, vencimiento de token y todas las herramientas MCP + seguridad de token) usando `TIENDA_MOCK_MODE=true`:

```bash
node website/scripts/test-tienda-mock.mjs
```

---

## 8. Pendiente / no pude hacer

Por alcance y reglas de seguridad de esta tarea (no hacer deploy, no usar credenciales reales ni crear recursos externos), queda pendiente para ejecutar con cuentas reales:

1. **Ejecutar `website/sql/SUPABASE_EJECUTAR.sql` en Supabase** (cambiando antes `'CAMBIAR-ESTE-MAIL@ejemplo.com'` por los mails reales del equipo).
2. **Crear/configurar la aplicación de Mercado Pago Checkout Pro** (credenciales de prueba y producción + webhook apuntando a `/api/webhooks/mercadopago` con su `MP_WEBHOOK_SECRET`).
3. **Cargar las variables de entorno en Vercel** (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, credenciales de MP, `DOWNLOAD_TOKEN_SECRET`, `MCP_API_TOKEN`; lista completa en la sección 4 y en `website/.env.example`).
4. **Hacer push/merge de la rama `tienda-pdfs` y desplegar en Vercel** para habilitar `/pdfs` y `/api/*` en vivo.
5. **Probar una compra real en Sandbox de Mercado Pago** siguiendo la sección 7A y conectar el MCP en Claude Code / Claude Desktop siguiendo la sección 6.
6. **Opcional futuro:** sumar envío de email transaccional (ej. Resend) con el link de respaldo `/pdfs/compra/:orderId?t=...` por si un comprador cierra la pestaña antes de descargar el PDF.
