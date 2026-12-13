# Tienda de PDFs (`/pdfs`) — Documentación técnica y guía de puesta en marcha

Documentación completa de la tienda privada de PDFs construida sobre el sitio de Guillermo Ramírez (`website/`), diseñada para recibir tráfico directo desde anuncios de Meta sin aparecer en el menú ni en buscadores.

---

## 1. Arquitectura elegida

El sitio actual es una SPA en **Vite + React + react-router** desplegada en **Vercel** (con raíz del proyecto en `website/`). Para no mantener un servidor separado ni duplicar despliegues, todo el backend se implementó como **Vercel Serverless Functions (ESM)** en `website/api/` (7 endpoints activos — dentro del límite de 12 funciones del plan Hobby de Vercel):

| Capa | Tecnología | Motivo |
|---|---|---|
| Frontend | React 18 + react-router (`website/src/pages/Pdfs*.jsx`) | Carga diferida (`lazy`), diseño mobile-first aislado bajo `.pdfs-store`, sin `<Navbar />` del sitio principal |
| Backend HTTP | Vercel Serverless Functions (`website/api/`) | Cero infraestructura extra; `website/vercel.json` excluye `/api/` del rewrite a `index.html` |
| Base de datos | **Neon Postgres** (`@neondatabase/serverless`) | Driver HTTP serverless sin agotamiento de conexiones; migración SQL lista en `website/sql/001_tienda_pdfs.sql` |
| Pagos | **Mercado Pago Checkout Pro** + Webhook verificado | Preferencia creada en servidor con precio leído de Neon; aprobación **solo** vía webhook con verificación de firma HMAC (`x-signature`) y consulta directa a `GET /v1/payments/{id}` |
| Almacenamiento privado | **Cloudflare R2 (bucket privado S3-compatible)** | **Sin acceso público** (ningún PDF tiene URL pública), **$0 de costo de transferencia (egress)**, y entregas con URL prefirmada efímera (60 s) que evita el límite de 4.5 MB de respuesta de Vercel |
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

## 3. Elección de almacenamiento privado (Cloudflare R2)

Se eligió **Cloudflare R2 (compatible con S3)** por cuatro razones prácticas:
1. **Privacidad estricta:** un bucket sin dominio `r2.dev` ni políticas públicas es inaccesible desde internet salvo mediante firma AWS Signature V4 generada por el servidor.
2. **Cero costo de salida (egress):** a diferencia de AWS S3 estándar, R2 no cobra tráfico saliente por descargas de PDFs (capa gratuita: 10 GB almacenamiento y millones de operaciones/mes).
3. **Sin tope de 4.5 MB de Vercel:** al redirigir `/api/download` a una URL prefirmada de 60 segundos, los compradores pueden bajar PDFs de 10 MB, 50 MB o más sin pasar el binario por la función serverless.
4. **Portabilidad:** usa el SDK estándar `@aws-sdk/client-s3`, por lo que cambiando `R2_ENDPOINT`, `R2_REGION` y las claves también funciona sin cambios en AWS S3, Backblaze B2 o Supabase Storage (S3).

> **Portadas vs. PDFs:** las imágenes de portada (`portada_url`) sí deben ser públicas para mostrarse antes de comprar. Podés alojarlas en un **segundo bucket público** (`R2_PUBLIC_BUCKET` + `R2_PUBLIC_BASE_URL`) o pasar cualquier URL HTTPS externa. **Nunca** mezcles PDFs en el bucket público.

---

## 4. Variables de entorno que faltan cargar

Todas las credenciales van en **Vercel → Project Settings → Environment Variables** (y en `website/.env.local` para pruebas locales con `vercel dev`). Los nombres de referencia están en `website/.env.example`.

| Variable | Obligatoria | Ejemplo / Formato | Para qué sirve y dónde obtenerla |
|---|---|---|---|
| `SITE_URL` | Sí | `https://www.guillermoramirez.com.ar` | URL base sin barra final para `back_urls`, `notification_url` de MP y links del MCP |
| `DATABASE_URL` | Sí | `postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require` | Connection string de **Neon Postgres** (Neon Console → Connection Details) |
| `MP_ACCESS_TOKEN` | Sí | `APP_USR-...` | Access Token de **Mercado Pago** (Developers → Tus integraciones → Credenciales de prueba o producción) |
| `MP_WEBHOOK_SECRET` | Sí | Clave secreta de Webhooks | Firma secreta de **Mercado Pago → Webhooks → Clave secreta** para validar `x-signature` |
| `MP_SANDBOX` | Sí | `true` (pruebas) / `false` (prod) | Si es `true`, redirige a `sandbox_init_point` de Checkout Pro |
| `MP_STATEMENT_DESCRIPTOR` | No | `GUILLERMO RAMIREZ` | Texto en el resumen de tarjeta del comprador (máx. 22 caracteres) |
| `MP_WEBHOOK_MAX_AGE_SECONDS` | No | `900` | Ventana de validez en segundos del timestamp `ts` del webhook |
| `R2_ENDPOINT` | Sí | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` | Endpoint S3 de **Cloudflare R2** (Dashboard → R2 → Manage R2 API Tokens) |
| `R2_REGION` | No | `auto` | Región del cliente S3 (`auto` para R2; región AWS si usás S3) |
| `R2_ACCESS_KEY_ID` | Sí | Access Key ID de R2 | Token de API R2 con permisos Object Read & Write sobre el bucket privado |
| `R2_SECRET_ACCESS_KEY` | Sí | Secret Access Key de R2 | Secreto del token de API R2 |
| `R2_PRIVATE_BUCKET` | Sí | `guillermo-pdfs-privados` | Nombre del bucket **PRIVADO** de PDFs (sin acceso público) |
| `R2_PUBLIC_BUCKET` | No | `guillermo-pdfs-portadas` | Solo si querés subir portadas por base64 desde el MCP |
| `R2_PUBLIC_BASE_URL` | No | `https://cdn.guillermoramirez.com.ar` | URL pública del bucket de portadas (sin barra final) |
| `DOWNLOAD_TOKEN_SECRET` | Sí | `openssl rand -hex 32` | Clave secreta HMAC (≥ 16 chars, recomendado 64 hex) para firmar los tokens de descarga |
| `DOWNLOAD_LINK_TTL_HOURS` | No | `24` | Horas de vigencia del enlace de descarga desde la aprobación del pago |
| `DOWNLOAD_MAX_COUNT` | No | `5` | Cantidad máxima de descargas permitidas por orden aprobada |
| `STORAGE_PRESIGNED_TTL_SECONDS` | No | `60` | Segundos de vida de la URL prefirmada interna de R2 |
| `MCP_API_TOKEN` | Sí | `openssl rand -hex 32` | Token Bearer secreto (≥ 16 chars, recomendado 64 hex) que protege `/api/mcp` |
| `TIENDA_MOCK_MODE` | No | `false` | Dejar siempre en `false` (o sin definir) en producción; solo para pruebas offline con mocks |

> **Generar secretos seguros en Mac/Linux:**
> ```bash
> openssl rand -hex 32
> ```
> Ejecutalo dos veces: uno para `DOWNLOAD_TOKEN_SECRET` y otro distinto para `MCP_API_TOKEN`.

---

## 5. Paso a paso para dejar la infraestructura lista

1. **Neon Postgres:**
   - Crear proyecto en [neon.tech](https://neon.tech).
   - Abrir **SQL Editor** y ejecutar completo el archivo `website/sql/001_tienda_pdfs.sql`.
   - Copiar `DATABASE_URL` a Vercel.
2. **Cloudflare R2:**
   - Crear bucket **privado** (ej. `guillermo-pdfs-privados`). Verificar que **Public Development URL** y **Custom Domains** estén **desactivados**.
   - Crear un API Token en R2 → Manage R2 API Tokens con permiso **Object Read & Write** limitado a ese bucket (y opcionalmente al bucket público de portadas).
   - Cargar `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PRIVATE_BUCKET` en Vercel.
3. **Mercado Pago Developers:**
   - Ir a [mercadopago.com.ar/developers](https://www.mercadopago.com.ar/developers) → **Tus integraciones** → crear aplicación tipo **Pagos online / Checkout Pro**.
   - En **Webhooks → Configurar notificaciones**:
     - URL de producción / pruebas: `https://www.guillermoramirez.com.ar/api/webhooks/mercadopago`
     - Eventos a suscribir: **Pagos (`payment`)**.
     - Guardar y copiar la **Clave secreta** a `MP_WEBHOOK_SECRET`.
4. **Cargar variables en Vercel y desplegar** (cuando decidan mergear `tienda-pdfs` a `main` o hacer un preview deploy).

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

1. **Crear el proyecto en Neon Postgres** y ejecutar manualmente la migración `website/sql/001_tienda_pdfs.sql`.
2. **Crear el bucket privado en Cloudflare R2** (y opcionalmente el público de portadas) y generar el API Token S3.
3. **Crear/configurar la aplicación de Mercado Pago Checkout Pro** (credenciales de prueba y producción + webhook apuntando a `/api/webhooks/mercadopago` con su `MP_WEBHOOK_SECRET`).
4. **Cargar las variables de entorno en Vercel** (lista completa en la sección 4 y en `website/.env.example`).
5. **Hacer push/merge de la rama `tienda-pdfs` y desplegar en Vercel** para habilitar `/pdfs` y `/api/*` en vivo.
6. **Probar una compra real en Sandbox de Mercado Pago** siguiendo la sección 7A y conectar el MCP en Claude Code / Claude Desktop siguiendo la sección 6.
7. **Opcional futuro:** sumar envío de email transaccional (ej. Resend) con el link de respaldo `/pdfs/compra/:orderId?t=...` por si un comprador cierra la pestaña antes de descargar el PDF, y deduplicación de `Purchase` vía Meta Conversions API (CAPI) en `/api`.
