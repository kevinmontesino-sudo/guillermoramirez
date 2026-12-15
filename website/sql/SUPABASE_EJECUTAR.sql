-- ============================================================================
-- TIENDA DE PDFs — Script único de instalación para Supabase (Postgres + Storage)
-- ============================================================================
--
-- ****************************************************************************
-- *** ¡ATENCIÓN! CAMBIAR ANTES DE CORRER                                   ***
-- *** Buscá más abajo el bloque "(e) Tabla equipo_admin" y reemplazá los   ***
-- *** mails de ejemplo 'CAMBIAR-ESTE-MAIL@ejemplo.com' por los mails       ***
-- *** reales del equipo (los mismos con los que entran a /admin).          ***
-- ****************************************************************************
--
-- Cómo usarlo:
--   1. Abrí Supabase → SQL Editor → New query.
--   2. Cambiá los mails de ejemplo en el bloque (e).
--   3. Pegá todo este archivo y tocá Run.
--
-- Es IDEMPOTENTE: podés volver a correrlo las veces que necesites (por ejemplo
-- si después querés agregar otro mail al equipo) sin perder datos ni romper
-- las tablas/políticas que ya existen (`consultas`, `suscriptores`, `recursos`,
-- `descargables`).
-- ============================================================================


-- ============================================================================
-- (a) EXTENSIONES
-- ============================================================================
-- Habilitamos pgcrypto para generar UUIDs aleatorios con gen_random_uuid().
CREATE EXTENSION IF NOT EXISTS pgcrypto;


-- ============================================================================
-- (b) FUNCIÓN set_updated_at()
-- ============================================================================
-- Cada vez que se actualiza una fila en las tablas de la tienda, este trigger
-- actualiza automáticamente la columna updated_at con la fecha/hora actual.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


-- ============================================================================
-- (c) TABLAS DE LA TIENDA DE PDFs
-- ============================================================================

-- ----------------------------------------------------------------------------
-- c.1. Productos PDF (catálogo)
--   - `portada_url`: URL pública de la tapa (bucket público `portadas` o HTTPS).
--   - `archivo_key`: ruta del PDF dentro del bucket PRIVADO `pdfs-privados`.
--     Nunca se expone en los endpoints públicos ni es accesible sin pago.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pdf_productos (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo               TEXT NOT NULL CHECK (char_length(trim(titulo)) >= 2),
  slug                 TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  descripcion_corta    TEXT NOT NULL DEFAULT '',
  descripcion          TEXT NOT NULL DEFAULT '',
  precio_ars           NUMERIC(12, 2) NOT NULL CHECK (precio_ars > 0),
  portada_url          TEXT,
  archivo_key          TEXT NOT NULL DEFAULT '',
  archivo_nombre       TEXT,
  archivo_tamano_bytes BIGINT CHECK (archivo_tamano_bytes IS NULL OR archivo_tamano_bytes >= 0),
  link_compra          TEXT,
  orden                INTEGER NOT NULL DEFAULT 0,
  destacado            BOOLEAN NOT NULL DEFAULT FALSE,
  activo               BOOLEAN NOT NULL DEFAULT TRUE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.pdf_productos
  ADD COLUMN IF NOT EXISTS link_compra TEXT;

ALTER TABLE public.pdf_productos
  ALTER COLUMN archivo_key SET DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_pdf_productos_catalogo
  ON public.pdf_productos (activo, destacado DESC, orden ASC, created_at DESC);

DROP TRIGGER IF EXISTS trg_pdf_productos_updated_at ON public.pdf_productos;
CREATE TRIGGER trg_pdf_productos_updated_at
  BEFORE UPDATE ON public.pdf_productos
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- c.2. Banners configurables de la tienda /pdfs
--   Ubicaciones válidas:
--   - 'cinta_superior': franja superior corta (promo / aviso)
--   - 'hero': banner principal de /pdfs
--   - 'footer_cta': bloque inferior opcional
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tienda_banners (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ubicacion   TEXT NOT NULL UNIQUE CHECK (ubicacion IN ('cinta_superior', 'hero', 'footer_cta')),
  badge       TEXT NOT NULL DEFAULT '',
  titulo      TEXT NOT NULL DEFAULT '',
  subtitulo   TEXT NOT NULL DEFAULT '',
  cta_texto   TEXT NOT NULL DEFAULT '',
  cta_url     TEXT NOT NULL DEFAULT '',
  imagen_url  TEXT,
  activo      BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_tienda_banners_updated_at ON public.tienda_banners;
CREATE TRIGGER trg_tienda_banners_updated_at
  BEFORE UPDATE ON public.tienda_banners
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Banners iniciales por defecto (no pisa si ya los editaste).
INSERT INTO public.tienda_banners (ubicacion, badge, titulo, subtitulo, cta_texto, cta_url, activo)
VALUES
  (
    'cinta_superior',
    'DESCARGA INMEDIATA',
    'Pagás con Mercado Pago y descargás el PDF al instante',
    '',
    '',
    '',
    TRUE
  ),
  (
    'hero',
    'CATÁLOGO DIGITAL · PDF',
    'Manuales accionables para diferentes tipos de actividades',
    'Guías prácticas en PDF, claras y directas, para descargar y aplicar hoy mismo.',
    'Ver manual destacado',
    '#destacado',
    TRUE
  )
ON CONFLICT (ubicacion) DO NOTHING;

-- ----------------------------------------------------------------------------
-- c.3. Órdenes de compra y control de descargas
--   - Nace en estado 'pending' con `access_token_hash` (SHA-256).
--   - SOLO el webhook verificado de Mercado Pago puede pasarla a 'approved',
--     asignar `descarga_jti` y definir `descarga_expira_en`.
--   - `/api/download` consume cada intento atómicamente vía RPC antes de emitir
--     la URL firmada de 60 segundos del bucket privado `pdfs-privados`.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pdf_ordenes (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  producto_id          UUID NOT NULL REFERENCES public.pdf_productos(id) ON DELETE RESTRICT,
  producto_titulo      TEXT NOT NULL,
  producto_slug        TEXT NOT NULL,
  monto_ars            NUMERIC(12, 2) NOT NULL CHECK (monto_ars > 0),
  moneda               TEXT NOT NULL DEFAULT 'ARS',
  comprador_email      TEXT,
  comprador_nombre     TEXT,
  estado               TEXT NOT NULL DEFAULT 'pending'
                       CHECK (estado IN ('pending', 'in_process', 'approved', 'rejected', 'cancelled', 'refunded')),
  access_token_hash    TEXT NOT NULL,
  mp_preference_id     TEXT,
  mp_payment_id        TEXT UNIQUE,
  mp_status            TEXT,
  mp_status_detail     TEXT,
  mp_raw_event         JSONB,
  utm_source           TEXT,
  utm_medium           TEXT,
  utm_campaign         TEXT,
  utm_content          TEXT,
  fbclid               TEXT,
  descarga_jti         UUID,
  descarga_expira_en   TIMESTAMPTZ,
  descargas_realizadas INTEGER NOT NULL DEFAULT 0 CHECK (descargas_realizadas >= 0),
  descargas_max        INTEGER NOT NULL DEFAULT 5 CHECK (descargas_max > 0),
  pagado_en            TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pdf_ordenes_estado_fecha
  ON public.pdf_ordenes (estado, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pdf_ordenes_producto
  ON public.pdf_ordenes (producto_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pdf_ordenes_email
  ON public.pdf_ordenes (lower(comprador_email));

DROP TRIGGER IF EXISTS trg_pdf_ordenes_updated_at ON public.pdf_ordenes;
CREATE TRIGGER trg_pdf_ordenes_updated_at
  BEFORE UPDATE ON public.pdf_ordenes
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- c.4. Registro de eventos de webhook de Mercado Pago (auditoría + idempotencia)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.mp_webhook_eventos (
  id             BIGSERIAL PRIMARY KEY,
  event_key      TEXT NOT NULL UNIQUE,
  mp_payment_id  TEXT,
  topic          TEXT,
  procesado_ok   BOOLEAN NOT NULL DEFAULT FALSE,
  detalle        TEXT,
  recibido_en    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mp_webhook_eventos_payment
  ON public.mp_webhook_eventos (mp_payment_id, recibido_en DESC);


-- ============================================================================
-- (d) FUNCIONES RPC ATÓMICAS (solo ejecutables por `service_role`)
-- ============================================================================
-- ¿Por qué estas funciones son RPC en plpgsql?
-- Porque operaciones críticas como descontar un intento de descarga, aprobar
-- una orden desde el webhook o registrar eventos idempotentes NO pueden hacerse
-- en dos pasos (leer y después escribir): si llegan dos requests al mismo
-- tiempo habría condiciones de carrera. Con RPC cada operación corre atómica
-- dentro de Postgres. Todas son SECURITY DEFINER y SOLO `service_role` tiene
-- permiso EXECUTE (`anon` y `authenticated` NO pueden invocarlas).

-- ----------------------------------------------------------------------------
-- d.1. Upsert atómico de producto PDF (y desmarque de otros destacados)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_upsert_pdf_producto(
  p_titulo               TEXT,
  p_slug                 TEXT,
  p_descripcion_corta    TEXT DEFAULT '',
  p_descripcion          TEXT DEFAULT '',
  p_precio_ars           NUMERIC DEFAULT NULL,
  p_portada_url          TEXT DEFAULT NULL,
  p_archivo_key          TEXT DEFAULT NULL,
  p_archivo_nombre       TEXT DEFAULT NULL,
  p_archivo_tamano_bytes BIGINT DEFAULT NULL,
  p_orden                INTEGER DEFAULT 0,
  p_destacado            BOOLEAN DEFAULT FALSE,
  p_activo               BOOLEAN DEFAULT TRUE
)
RETURNS SETOF public.pdf_productos
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_destacado THEN
    UPDATE public.pdf_productos
    SET destacado = FALSE
    WHERE slug <> p_slug AND destacado = TRUE;
  END IF;

  RETURN QUERY
  INSERT INTO public.pdf_productos (
    titulo, slug, descripcion_corta, descripcion, precio_ars,
    portada_url, archivo_key, archivo_nombre, archivo_tamano_bytes,
    orden, destacado, activo
  )
  VALUES (
    p_titulo, p_slug, COALESCE(p_descripcion_corta, ''), COALESCE(p_descripcion, ''), p_precio_ars,
    p_portada_url, p_archivo_key, p_archivo_nombre, p_archivo_tamano_bytes,
    COALESCE(p_orden, 0), COALESCE(p_destacado, FALSE), COALESCE(p_activo, TRUE)
  )
  ON CONFLICT (slug) DO UPDATE SET
    titulo               = EXCLUDED.titulo,
    descripcion_corta    = EXCLUDED.descripcion_corta,
    descripcion          = EXCLUDED.descripcion,
    precio_ars           = EXCLUDED.precio_ars,
    portada_url          = COALESCE(EXCLUDED.portada_url, public.pdf_productos.portada_url),
    archivo_key          = EXCLUDED.archivo_key,
    archivo_nombre       = COALESCE(EXCLUDED.archivo_nombre, public.pdf_productos.archivo_nombre),
    archivo_tamano_bytes = COALESCE(EXCLUDED.archivo_tamano_bytes, public.pdf_productos.archivo_tamano_bytes),
    orden                = EXCLUDED.orden,
    destacado            = EXCLUDED.destacado,
    activo               = EXCLUDED.activo
  RETURNING *;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_upsert_pdf_producto(
  TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, BIGINT, INTEGER, BOOLEAN, BOOLEAN
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_upsert_pdf_producto(
  TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, BIGINT, INTEGER, BOOLEAN, BOOLEAN
) TO service_role;

-- ----------------------------------------------------------------------------
-- d.2. Upsert atómico de banner (actualiza solo los campos enviados)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_upsert_tienda_banner(
  p_ubicacion  TEXT,
  p_badge      TEXT DEFAULT NULL,
  p_titulo     TEXT DEFAULT NULL,
  p_subtitulo  TEXT DEFAULT NULL,
  p_cta_texto  TEXT DEFAULT NULL,
  p_cta_url    TEXT DEFAULT NULL,
  p_has_imagen BOOLEAN DEFAULT FALSE,
  p_imagen_url TEXT DEFAULT NULL,
  p_activo     BOOLEAN DEFAULT NULL
)
RETURNS SETOF public.tienda_banners
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  INSERT INTO public.tienda_banners (
    ubicacion, badge, titulo, subtitulo, cta_texto, cta_url, imagen_url, activo
  )
  VALUES (
    p_ubicacion,
    COALESCE(p_badge, ''),
    COALESCE(p_titulo, ''),
    COALESCE(p_subtitulo, ''),
    COALESCE(p_cta_texto, ''),
    COALESCE(p_cta_url, ''),
    CASE WHEN p_has_imagen THEN p_imagen_url ELSE NULL END,
    COALESCE(p_activo, TRUE)
  )
  ON CONFLICT (ubicacion) DO UPDATE SET
    badge      = COALESCE(p_badge, public.tienda_banners.badge),
    titulo     = COALESCE(p_titulo, public.tienda_banners.titulo),
    subtitulo  = COALESCE(p_subtitulo, public.tienda_banners.subtitulo),
    cta_texto  = COALESCE(p_cta_texto, public.tienda_banners.cta_texto),
    cta_url    = COALESCE(p_cta_url, public.tienda_banners.cta_url),
    imagen_url = CASE WHEN p_has_imagen THEN p_imagen_url ELSE public.tienda_banners.imagen_url END,
    activo     = COALESCE(p_activo, public.tienda_banners.activo)
  RETURNING *;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_upsert_tienda_banner(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, BOOLEAN
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_upsert_tienda_banner(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, BOOLEAN
) TO service_role;

-- ----------------------------------------------------------------------------
-- d.3. Aprobación atómica e idempotente de una orden desde el webhook de MP
--   Si ya tenía descarga_jti / vencimiento / pagado_en, los conserva sin
--   pisarlos si Mercado Pago reenvía la misma notificación.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_approve_order_from_webhook(
  p_order_id         UUID,
  p_mp_payment_id    TEXT,
  p_mp_status        TEXT,
  p_mp_status_detail TEXT,
  p_buyer_email      TEXT,
  p_mp_raw_event     JSONB,
  p_new_jti          UUID,
  p_expires_at       TIMESTAMPTZ
)
RETURNS SETOF public.pdf_ordenes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  UPDATE public.pdf_ordenes
  SET
    estado             = 'approved',
    mp_payment_id      = p_mp_payment_id,
    mp_status          = p_mp_status,
    mp_status_detail   = p_mp_status_detail,
    comprador_email    = COALESCE(public.pdf_ordenes.comprador_email, p_buyer_email),
    mp_raw_event       = p_mp_raw_event,
    descarga_jti       = COALESCE(public.pdf_ordenes.descarga_jti, p_new_jti),
    descarga_expira_en = COALESCE(public.pdf_ordenes.descarga_expira_en, p_expires_at),
    pagado_en          = COALESCE(public.pdf_ordenes.pagado_en, NOW())
  WHERE id = p_order_id
  RETURNING *;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_approve_order_from_webhook(
  UUID, TEXT, TEXT, TEXT, TEXT, JSONB, UUID, TIMESTAMPTZ
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_approve_order_from_webhook(
  UUID, TEXT, TEXT, TEXT, TEXT, JSONB, UUID, TIMESTAMPTZ
) TO service_role;

-- ----------------------------------------------------------------------------
-- d.4. Actualización atómica de estado no-aprobado desde el webhook de MP
--   Si la orden ya estaba aprobada, un evento tardío pending/in_process NO la
--   degrada; solo refunded/cancelled revoca el enlace de descarga al instante.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_update_order_status_from_webhook(
  p_order_id         UUID,
  p_estado           TEXT,
  p_mp_payment_id    TEXT,
  p_mp_status        TEXT,
  p_mp_status_detail TEXT,
  p_mp_raw_event     JSONB
)
RETURNS SETOF public.pdf_ordenes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_revoke BOOLEAN := p_estado IN ('refunded', 'cancelled');
BEGIN
  RETURN QUERY
  UPDATE public.pdf_ordenes
  SET
    estado = CASE
      WHEN public.pdf_ordenes.estado = 'approved' AND NOT v_revoke THEN public.pdf_ordenes.estado
      ELSE p_estado
    END,
    mp_payment_id      = COALESCE(public.pdf_ordenes.mp_payment_id, p_mp_payment_id),
    mp_status          = p_mp_status,
    mp_status_detail   = p_mp_status_detail,
    mp_raw_event       = p_mp_raw_event,
    descarga_jti       = CASE WHEN v_revoke THEN NULL ELSE public.pdf_ordenes.descarga_jti END,
    descarga_expira_en = CASE WHEN v_revoke THEN NULL ELSE public.pdf_ordenes.descarga_expira_en END
  WHERE id = p_order_id
  RETURNING *;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_update_order_status_from_webhook(
  UUID, TEXT, TEXT, TEXT, TEXT, JSONB
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_update_order_status_from_webhook(
  UUID, TEXT, TEXT, TEXT, TEXT, JSONB
) TO service_role;

-- ----------------------------------------------------------------------------
-- d.5. Consumo atómico de 1 intento de descarga
--   Verifica en un solo UPDATE que la orden esté aprobada, tenga pago de MP,
--   coincida el jti, no haya vencido y esté debajo del tope de descargas.
--   Si cumple todo, suma 1 y devuelve la orden junto con archivo_key/nombre.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_consume_download_slot(
  p_order_id UUID,
  p_jti      UUID
)
RETURNS TABLE (
  id                   UUID,
  producto_id          UUID,
  producto_titulo      TEXT,
  producto_slug        TEXT,
  monto_ars            NUMERIC(12, 2),
  moneda               TEXT,
  comprador_email      TEXT,
  comprador_nombre     TEXT,
  estado               TEXT,
  access_token_hash    TEXT,
  mp_preference_id     TEXT,
  mp_payment_id        TEXT,
  mp_status            TEXT,
  mp_status_detail     TEXT,
  mp_raw_event         JSONB,
  utm_source           TEXT,
  utm_medium           TEXT,
  utm_campaign         TEXT,
  utm_content          TEXT,
  fbclid               TEXT,
  descarga_jti         UUID,
  descarga_expira_en   TIMESTAMPTZ,
  descargas_realizadas INTEGER,
  descargas_max        INTEGER,
  pagado_en            TIMESTAMPTZ,
  created_at           TIMESTAMPTZ,
  updated_at           TIMESTAMPTZ,
  archivo_key          TEXT,
  archivo_nombre       TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  UPDATE public.pdf_ordenes AS o
  SET descargas_realizadas = o.descargas_realizadas + 1
  FROM public.pdf_productos AS p
  WHERE o.id = p_order_id
    AND p.id = o.producto_id
    AND o.estado = 'approved'
    AND o.mp_payment_id IS NOT NULL
    AND o.descarga_jti = p_jti
    AND o.descarga_expira_en > NOW()
    AND o.descargas_realizadas < o.descargas_max
  RETURNING
    o.id, o.producto_id, o.producto_titulo, o.producto_slug, o.monto_ars, o.moneda,
    o.comprador_email, o.comprador_nombre, o.estado, o.access_token_hash,
    o.mp_preference_id, o.mp_payment_id, o.mp_status, o.mp_status_detail,
    o.mp_raw_event, o.utm_source, o.utm_medium, o.utm_campaign, o.utm_content,
    o.fbclid, o.descarga_jti, o.descarga_expira_en, o.descargas_realizadas,
    o.descargas_max, o.pagado_en, o.created_at, o.updated_at,
    p.archivo_key, p.archivo_nombre;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_consume_download_slot(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_consume_download_slot(UUID, UUID) TO service_role;

-- ----------------------------------------------------------------------------
-- d.6. Registro idempotente de eventos de webhook de Mercado Pago
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_record_webhook_event(
  p_event_key     TEXT,
  p_mp_payment_id TEXT DEFAULT NULL,
  p_topic         TEXT DEFAULT NULL,
  p_procesado_ok  BOOLEAN DEFAULT FALSE,
  p_detalle       TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.mp_webhook_eventos (
    event_key, mp_payment_id, topic, procesado_ok, detalle
  )
  VALUES (
    p_event_key, p_mp_payment_id, p_topic, COALESCE(p_procesado_ok, FALSE), p_detalle
  )
  ON CONFLICT (event_key) DO UPDATE SET
    procesado_ok = EXCLUDED.procesado_ok,
    detalle      = EXCLUDED.detalle,
    recibido_en  = NOW();
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_record_webhook_event(
  TEXT, TEXT, TEXT, BOOLEAN, TEXT
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_record_webhook_event(
  TEXT, TEXT, TEXT, BOOLEAN, TEXT
) TO service_role;


-- ============================================================================
-- (e) TABLA equipo_admin Y FUNCIÓN public.es_equipo()
-- ============================================================================
-- Guardamos los mails autorizados del equipo en la tabla `public.equipo_admin`
-- en lugar de hardcodearlos dentro de la función. Así podés sumar o sacar
-- gente con un simple INSERT/DELETE sin tocar políticas.
--
-- IMPORTANTE: este script NO borra ni pisa ninguna política existente de
-- `consultas`, `suscriptores`, `recursos` ni `descargables`. Solo crea las
-- políticas de las tablas nuevas de la tienda.

CREATE TABLE IF NOT EXISTS public.equipo_admin (
  email TEXT PRIMARY KEY CHECK (char_length(trim(email)) >= 5)
);

-- RLS activada en equipo_admin SIN políticas para anon/authenticated:
-- nadie puede leer ni modificar la lista de mails desde la web; solo se edita
-- desde el SQL Editor de Supabase (o con service_role).
ALTER TABLE public.equipo_admin ENABLE ROW LEVEL SECURITY;

-- ****************************************************************************
-- *** CAMBIAR ANTES DE CORRER: reemplazá el mail de ejemplo por el/los     ***
-- *** mails reales del equipo (los mismos con los que entran a /admin).    ***
-- *** Si hay más de uno, agregá otra fila separada por coma.               ***
-- ****************************************************************************
INSERT INTO public.equipo_admin (email)
VALUES
  ('CAMBIAR-ESTE-MAIL@ejemplo.com')
  ('xmenosmasprendasbb@gmail.com'),
  ('gerencia@xmenosmasprendas.com')
ON CONFLICT (email) DO NOTHING;

-- Devuelve TRUE solo si el usuario logueado en Supabase Auth tiene su email
-- cargado en `public.equipo_admin` (compara en minúsculas, sin espacios).
-- Es SECURITY DEFINER para poder consultar `equipo_admin` aunque tenga RLS.
CREATE OR REPLACE FUNCTION public.es_equipo()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.equipo_admin AS ea
    WHERE lower(trim(ea.email)) = lower(trim(coalesce(auth.jwt() ->> 'email', '')))
  );
$$;

REVOKE ALL ON FUNCTION public.es_equipo() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.es_equipo() TO anon, authenticated, service_role;


-- ============================================================================
-- (f) ROW LEVEL SECURITY (RLS) EN TODAS LAS TABLAS NUEVAS
-- ============================================================================
-- La tienda pública `/pdfs` lee y opera a través de `/api/*` en Vercel usando
-- `SUPABASE_SERVICE_ROLE_KEY` (que saltea RLS en el servidor). Por eso el rol
-- `anon` NO tiene acceso directo a ninguna de estas tablas.
-- El equipo logueado en `/admin` (`public.es_equipo()`):
--   - `pdf_productos` y `tienda_banners`: acceso total (ver, crear, editar, borrar).
--   - `pdf_ordenes` y `mp_webhook_eventos`: SOLO lectura (las órdenes y eventos
--     los escribe únicamente el backend con service_role).

ALTER TABLE public.pdf_productos      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tienda_banners     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pdf_ordenes        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mp_webhook_eventos ENABLE ROW LEVEL SECURITY;

-- pdf_productos: equipo gestiona todo; anon sin acceso
DROP POLICY IF EXISTS "equipo gestiona pdf_productos" ON public.pdf_productos;
CREATE POLICY "equipo gestiona pdf_productos"
  ON public.pdf_productos
  FOR ALL
  TO authenticated
  USING (public.es_equipo())
  WITH CHECK (public.es_equipo());

-- tienda_banners: equipo gestiona todo; anon sin acceso
DROP POLICY IF EXISTS "equipo gestiona tienda_banners" ON public.tienda_banners;
CREATE POLICY "equipo gestiona tienda_banners"
  ON public.tienda_banners
  FOR ALL
  TO authenticated
  USING (public.es_equipo())
  WITH CHECK (public.es_equipo());

-- pdf_ordenes: equipo SOLO lee; anon sin acceso
DROP POLICY IF EXISTS "equipo lee pdf_ordenes" ON public.pdf_ordenes;
CREATE POLICY "equipo lee pdf_ordenes"
  ON public.pdf_ordenes
  FOR SELECT
  TO authenticated
  USING (public.es_equipo());

-- mp_webhook_eventos: equipo SOLO lee; anon sin acceso
DROP POLICY IF EXISTS "equipo lee mp_webhook_eventos" ON public.mp_webhook_eventos;
CREATE POLICY "equipo lee mp_webhook_eventos"
  ON public.mp_webhook_eventos
  FOR SELECT
  TO authenticated
  USING (public.es_equipo());


-- ============================================================================
-- (g) BUCKETS DE STORAGE Y POLÍTICAS EN storage.objects
-- ============================================================================
-- Dos buckets bien separados:
--   1. `pdfs-privados`: PRIVADO (public = false), tope 50 MB, solo PDF.
--      Nadie puede bajar nada sin una URL firmada temporal de 60 s generada
--      por `/api/download` después de confirmar el pago.
--   2. `portadas`: PÚBLICO (public = true), tope 5 MB, solo PNG/JPEG/WebP.
--      Sirve para mostrar las tapas en la tienda antes de comprar.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'pdfs-privados',
    'pdfs-privados',
    FALSE,
    52428800, -- 50 MB
    ARRAY['application/pdf']
  ),
  (
    'portadas',
    'portadas',
    TRUE,
    5242880, -- 5 MB
    ARRAY['image/png', 'image/jpeg', 'image/webp']
  )
ON CONFLICT (id) DO UPDATE SET
  public             = EXCLUDED.public,
  file_size_limit    = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Lectura pública ÚNICAMENTE del bucket `portadas` (jamás de `pdfs-privados`)
DROP POLICY IF EXISTS "lectura publica portadas" ON storage.objects;
CREATE POLICY "lectura publica portadas"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'portadas');

-- El equipo puede ver, subir, actualizar y borrar objetos en AMBOS buckets
DROP POLICY IF EXISTS "equipo lee storage tienda" ON storage.objects;
CREATE POLICY "equipo lee storage tienda"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id IN ('pdfs-privados', 'portadas') AND public.es_equipo());

DROP POLICY IF EXISTS "equipo sube storage tienda" ON storage.objects;
CREATE POLICY "equipo sube storage tienda"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id IN ('pdfs-privados', 'portadas') AND public.es_equipo());

DROP POLICY IF EXISTS "equipo edita storage tienda" ON storage.objects;
CREATE POLICY "equipo edita storage tienda"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id IN ('pdfs-privados', 'portadas') AND public.es_equipo())
  WITH CHECK (bucket_id IN ('pdfs-privados', 'portadas') AND public.es_equipo());

DROP POLICY IF EXISTS "equipo borra storage tienda" ON storage.objects;
CREATE POLICY "equipo borra storage tienda"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id IN ('pdfs-privados', 'portadas') AND public.es_equipo());


-- ============================================================================
-- (h) VERIFICACIÓN (descomentá y corré estas consultas para confirmar todo)
-- ============================================================================
/*
-- 1. Confirmar tablas creadas y que RLS esté activada (rowsecurity = true)
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('equipo_admin', 'pdf_productos', 'tienda_banners', 'pdf_ordenes', 'mp_webhook_eventos')
ORDER BY tablename;

-- 2. Confirmar banners iniciales cargados
SELECT ubicacion, badge, titulo, activo
FROM public.tienda_banners
ORDER BY ubicacion;

-- 3. Confirmar mails cargados en equipo_admin (que NO quede el de ejemplo)
SELECT email FROM public.equipo_admin ORDER BY email;

-- 4. Confirmar políticas RLS en las tablas nuevas
SELECT tablename, policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('equipo_admin', 'pdf_productos', 'tienda_banners', 'pdf_ordenes', 'mp_webhook_eventos')
ORDER BY tablename, policyname;

-- 5. Confirmar funciones RPC creadas y que anon/authenticated NO tengan EXECUTE
SELECT
  p.proname AS funcion,
  has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_puede,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_puede,
  has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role_puede
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname LIKE 'rpc_%'
ORDER BY p.proname;

-- 6. Confirmar buckets de Storage y sus límites
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id IN ('pdfs-privados', 'portadas')
ORDER BY id;

-- 7. Confirmar políticas de storage.objects para la tienda
SELECT policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects'
  AND policyname IN (
    'lectura publica portadas',
    'equipo lee storage tienda',
    'equipo sube storage tienda',
    'equipo edita storage tienda',
    'equipo borra storage tienda'
  )
ORDER BY policyname;
*/

-- ============================================================================
-- RESUMEN — QUÉ TIENE QUE HACER KEVIN DESPUÉS DE CORRER ESTE SCRIPT
-- ============================================================================
-- 1. Cambiar los mails de ejemplo en `public.equipo_admin`:
--    - Si corriste el script antes de editarlo, borrá el mail de ejemplo y
--      cargá los reales en SQL Editor:
--        DELETE FROM public.equipo_admin WHERE email = 'CAMBIAR-ESTE-MAIL@ejemplo.com';
--        INSERT INTO public.equipo_admin (email) VALUES ('tu-mail@real.com') ON CONFLICT DO NOTHING;
-- 2. Cargar las 2 variables nuevas del servidor en Vercel
--    (Vercel → Project Settings → Environment Variables — SIN prefijo VITE_):
--    - `SUPABASE_URL`: el mismo Project URL que ya usás en `VITE_SUPABASE_URL`
--      (Supabase → Project Settings → API → Project URL).
--    - `SUPABASE_SERVICE_ROLE_KEY`: la clave secreta `service_role`
--      (Supabase → Project Settings → API → Project API keys → service_role).
--      NUNCA la pongas con prefijo VITE_ ni en el frontend.
--    - Opcionales (si no las cargás, ya usa estos valores por defecto):
--      `PDF_PRIVATE_BUCKET=pdfs-privados`
--      `PDF_PUBLIC_BUCKET=portadas`
-- 3. Si todavía estaban en Vercel las variables viejas `DATABASE_URL` o `R2_*`,
--    ya se pueden borrar.
-- 4. Redesplegar en Vercel para que las funciones `/api/*` tomen las variables.
-- ============================================================================
