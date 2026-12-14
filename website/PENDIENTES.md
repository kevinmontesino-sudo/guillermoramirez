# Pendientes de Sistematizá

## Hecho en esta iteración (rama `tienda-pdfs`)

- [x] ~~API de Conversiones de Meta (función en `/api`) con el mismo `event_id` que ya manda el navegador.~~ Implementada en `website/api/meta-capi.js` (+ `website/api/_lib/metaCapi.js`) usando `META_PIXEL_ID`, `META_CAPI_TOKEN` y `META_TEST_EVENT_CODE` (opcional), con hashing SHA-256 en servidor de email/teléfono, `fbp`/`fbc`, URL de origen, IP y User-Agent, y bloqueo estricto sin consentimiento de cookies. Integrada en `src/lib/medicion.js` (`Lead` de `/sistemas` y guía gratis, `Contact`) y `src/lib/tiendaPdfs.js` (`InitiateCheckout` y `Purchase` usando `order_id` como `event_id`). Probada sin red con `website/scripts/test-meta-capi-mock.mjs` y documentada en `website/DOCUMENTO_MEDICION.md`.
- [x] ~~Columna "Campaña" en `/admin` (los datos de origen ya se guardan).~~ Implementada en la tabla de consultas de `src/components/admin/Consultas.jsx` + `src/pages/Admin.css` mostrando `utm_campaign`, `utm_source`, `utm_medium`, `utm_content`, `utm_term`, `fbclid`, `gclid`, `referente` y `pagina_entrada`, sin modificar permisos ni políticas de Supabase.
- [x] ~~Autoalojar las fuentes (antes Google Fonts recibía la IP antes del consentimiento).~~ Reemplazada la carga externa de `index.html` por fuentes propias instaladas con `@fontsource` (`@fontsource-variable/outfit`, `@fontsource/barlow-condensed`, `@fontsource/fira-code` y `@fontsource-variable/archivo` con ejes `wdth` y `wght`) y `font-display: swap` en `src/fonts.css` + `src/main.jsx`. **Pendiente legal:** no se editó `/privacidad`; hay que actualizar ese texto para quitar la mención a Google Fonts (ver abajo).

## Ya completados anteriormente

- [x] Supabase restaurado (09/12/2026): responde, las tablas `consultas`, `suscriptores`, `recursos` y `descargables` existen y la web en vivo usa la misma dirección.
- [x] `SUPABASE_TABLAS_CONTACTO.sql` corrido (las columnas de origen existen, verificado el 09/12). Pendiente solo revisar en Authentication → Policies que no queden permisos viejos más abiertos.
- [x] Consulta de prueba enviada desde el formulario (09/12, nombre "PRUEBA - borrar", origen `utm_source=prueba`): Supabase respondió 201. **Falta borrarla** desde Supabase → Table Editor → `consultas`.
- [x] Dominio propio `www.guillermoramirez.com.ar`: `og:url`, sitemap y robots actualizados (10/12).

## Para pensar con Kevin

- [ ] **Optimización de recursos más gráfico.** No va mal; Kevin lo piensa (anotado el 08/12/2026 para el 09/12).
- [ ] Retomar la intro (palabra gigante sobre los productos).

## Necesita a Kevin

Todo lo que sigue requiere cuentas, credenciales, aprobaciones de negocio/legales o acceso a paneles externos y **no** se puede completar solo desde código local:

- [ ] **CRÍTICO — Desactivar "Allow new users to sign up" en Supabase:** en el panel de Supabase (Authentication → Sign In / Providers). Hoy cualquiera podría crearse una cuenta, confirmar su mail y leer `consultas`/`suscriptores` o editar `recursos`/`descargables` (verificado el 09/12). También revisar Policies, borrar la consulta de prueba `"PRUEBA - borrar"` en `consultas` y evaluar correr `SUPABASE_SOLO_EQUIPO.sql` cambiando los mails del equipo. *Por qué necesita a Kevin:* requiere acceso al panel real de Supabase.
- [ ] **Cargar IDs y credenciales reales de medición (`.env.local` y Vercel):** cargar `VITE_META_PIXEL_ID`, `VITE_GA4_ID`, `VITE_GADS_ID`, `VITE_GADS_LEAD_LABEL` y, solo del lado servidor (sin prefijo `VITE_`), `META_PIXEL_ID`, `META_CAPI_TOKEN` y temporalmente `META_TEST_EVENT_CODE` para validar la deduplicación Navegador + Servidor en Events Manager (guía paso a paso en `website/DOCUMENTO_MEDICION.md`). Sin IDs cargados no se dispara nada. *Por qué necesita a Kevin:* requiere cuentas reales de Meta/Google y permisos en Vercel.
- [ ] **Portafolio comercial de Meta (Business Manager) y verificación de dominio:** crear/ordenar el portafolio comercial, cuenta publicitaria, dataset/píxel y verificar el dominio `www.guillermoramirez.com.ar` en Meta (DNS en DonWeb o meta-tag). *Por qué necesita a Kevin:* requiere titularidad y acceso de administrador en Meta Business Manager y DonWeb.
- [ ] **Vincular Meta con `surglobaltrading`:** definir y ejecutar la vinculación de activos/cuentas en Business Manager. *Por qué necesita a Kevin:* acción administrativa sobre cuentas comerciales reales de Meta.
- [ ] **Número de WhatsApp (`src/data/sistemas.js`):** cargar el número real en `WHATSAPP` (hoy los botones llevan al formulario de contacto). *Por qué necesita a Kevin:* falta definir/confirmar el número comercial con Guille.
- [ ] **Mail de privacidad y actualización del texto legal de `/privacidad`:** cargar un correo propio en `CORREO_PRIVACIDAD` (`src/pages/Privacidad.jsx`, hoy solo figura Instagram), **actualizar el texto legal para quitar el párrafo que menciona Google Fonts** (las tipografías ya están autoalojadas) y revisar la redacción sobre Meta CAPI / datos hasheados con consentimiento junto con Guille o un abogado, además de evaluar la inscripción de la base ante la AAIP. *Por qué necesita a Kevin:* decisión editorial/legal y correo oficial.
- [ ] **Imagen para compartir (`og:image`, 1200x630):** producir/aprobar la imagen de vista previa para WhatsApp/Instagram/redes y referenciarla en `website/index.html`. *Por qué necesita a Kevin:* requiere pieza gráfica aprobada de marca.
- [ ] **Sincronización de stock con Tiendanube:** la página `/sistemas` la ofrece, pero todavía no está construida ni conectada. *Por qué necesita a Kevin:* requiere acceso a la tienda/API de Tiendanube y definición de alcance antes de encender anuncios.
- [ ] **Decisiones con Guille y validaciones finales:**
  - Confirmar con Guille las cinco tareas de IA del panel de administración.
  - Avisarle a Guille la inconsistencia entre la home (rechaza "mentorías corporativas") y Sistematizá (ofrece mentoría).
  - Decidir si el repositorio de GitHub pasa a privado (hoy es público; sin claves en el código ni en git).
  - Probar la web desplegada en un teléfono real (Android e iPhone) antes de invertir en pauta.
