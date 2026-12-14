# CONTEXTO para Antigravity — Página de Guillermo Ramírez

Leé esto primero. Es el punto de partida para seguir trabajando en la rama `tienda-pdfs`.

## Reglas (obligatorias)
- Trabajá **solo en la rama `tienda-pdfs`**. **Nada en `main`** y **ningún deploy a producción**.
- No hagas `git push` salvo que Kevin lo pida. No uses el CLI de Vercel.
- No abras ni escribas archivos `.env*` con valores reales: solo agregá **nombres** de variables a `website/.env.example`. Probá con mocks.
- Antes de cerrar un trabajo: `npm --prefix website run build` y los tests mock (`node website/scripts/test-tienda-mock.mjs`, `node website/scripts/test-meta-capi-mock.mjs`) deben pasar.
- No hay README: usá este archivo, `website/PENDIENTES.md`, `DOCUMENTO_TIENDA.md` y `website/DOCUMENTO_MEDICION.md`.

## Qué es la página
Sitio de **Guillermo Ramírez** (www.guillermoramirez.com.ar). Incluye la home, **Sistematizá** (`/sistemas`, producto de sistemas con formulario de contacto), un panel interno `/admin` y la tienda oculta de PDFs. Repo: `kevinmontesino-sudo/guillermoramirez`. El código del sitio está en `website/`.

## Stack
Vite + React 18 + react-router (SPA), Supabase (base, auth y Storage), funciones serverless en `website/api/` desplegadas en Vercel, fuentes autoalojadas (`@fontsource`). Medición: Pixel de Meta + API de Conversiones (`/api/meta-capi`).

## Qué hay en la rama `tienda-pdfs` (sobre `main`)
1. **Tienda de PDFs en `/pdfs`** (mobile first): banner, PDF destacado primero, grilla, página por PDF (`/pdfs/:slug`) con portada, título, descripción, precio en ARS y botón de compra, y estado de compra (`/pdfs/compra/:orderId`).
2. **Pagos con Mercado Pago Checkout Pro**: `/api/checkout` crea la orden con el precio de la base; el webhook (`/api/webhooks/mercadopago`) valida firma y consulta el pago real antes de entregar.
3. **Descarga protegida**: al aprobarse el pago, link de descarga que **vence** (24 h por defecto, 5 descargas). Los PDFs están en un bucket **privado** de Supabase Storage; nada se baja sin pagar.
4. **Backend pasado a Supabase** (antes Neon/R2): tablas, políticas y buckets con un único SQL: `website/sql/SUPABASE_EJECUTAR.sql`.
5. **Servidor MCP** (`POST /api/mcp`, token `MCP_API_TOKEN`) con 9 herramientas: listar/subir/editar PDFs, ordenar y destacar, activar/desactivar, banners, ventas y links. Cómo conectarlo desde Claude: ver `DOCUMENTO_TIENDA.md`.
6. **Panel `/admin` → pestaña "Tienda de PDFs"**: productos, banners y ventas (ver más abajo).
7. **Meta Conversions API** (`/api/meta-capi`) con el mismo `event_id` que el navegador y consentimiento de cookies; **columna "Campaña"** en las consultas del admin; **fuentes autoalojadas**.

## `/pdfs` es OCULTA
Sin enlace en el menú ni en el pie, **fuera del sitemap**, con `noindex` (meta, header `X-Robots-Tag` y `robots.txt`), y se entra **solo por link directo** (para los anuncios de Meta). No la enlaces desde ningún lado.

## Cómo César carga PDFs desde `/admin`
1. Entrar a `/admin` con un mail del equipo (el mismo que figura en `equipo_admin`).
2. Abrir la pestaña **"Tienda de PDFs"**. Si dice "Falta correr SUPABASE_EJECUTAR.sql", todavía no se instaló el SQL.
3. En **Productos**: crear/editar, subir el **archivo PDF privado** (máx. 50 MB) y la **portada pública** (PNG/JPG/WebP, máx. 5 MB), y cargar título, descripción y precio en ARS.
4. Marcar **Destacado** (sale primero), ordenar y activar/desactivar. Las ventas se ven en la pestaña de ventas. También se puede hacer todo por el MCP.

## SQL de Supabase (hacer ANTES de usar la tienda)
Supabase → SQL Editor → New query → pegar `website/sql/SUPABASE_EJECUTAR.sql` → Run. **Antes de correrlo, cambiar los mails de ejemplo** `CAMBIAR-ESTE-MAIL@ejemplo.com` (bloque "(e) Tabla equipo_admin") por los mails reales del equipo. Es idempotente: se puede volver a correr para agregar mails.

## Variables de entorno que faltan (nombres en `website/.env.example`; valores reales solo en `.env.local` y en Vercel)
- **Supabase:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (solo servidor), `PDF_PRIVATE_BUCKET`, `PDF_PUBLIC_BUCKET`.
- **Mercado Pago:** `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `MP_SANDBOX` (`true` para pruebas), `SITE_URL`.
- **Descargas y MCP:** `DOWNLOAD_TOKEN_SECRET`, `MCP_API_TOKEN` (generar con `openssl rand -hex 32`); opcionales `DOWNLOAD_LINK_TTL_HOURS`, `DOWNLOAD_MAX_COUNT`.
- **Medición:** `VITE_META_PIXEL_ID`, `VITE_GADS_ID`, `VITE_GADS_LEAD_LABEL`, `META_PIXEL_ID`, `META_CAPI_TOKEN`, `META_TEST_EVENT_CODE` (opcional).
- `TIENDA_MOCK_MODE` debe quedar en `false` (solo para pruebas locales).

## Pendientes (resumen; el detalle está en `website/PENDIENTES.md`, sección "Necesita a Kevin")
- Supabase: **desactivar "Allow new users to sign up"** (crítico), revisar políticas, borrar la consulta "PRUEBA - borrar", correr `SUPABASE_EJECUTAR.sql` con los mails reales.
- Cargar IDs de medición y token de Meta; probar la deduplicación con `META_TEST_EVENT_CODE`.
- Mercado Pago: credenciales, webhook hacia `/api/webhooks/mercadopago`, probar una compra en modo prueba.
- Número de WhatsApp (`src/data/sistemas.js`), mail de privacidad y **actualizar el texto legal de `/privacidad`** (se quitó Google Fonts).
- `og:image` 1200×630, sincronización de stock con Tiendanube.
- Portafolio comercial de Meta, verificación de dominio y vinculación con surglobaltrading (**lo hace Kevin**; no tocar).
- Decisiones con Guille: cinco tareas de IA del panel, contradicción "mentorías corporativas" (home) vs. mentoría (Sistematizá), repo público o privado.
- Probar la web en un celular real antes de pautar.
