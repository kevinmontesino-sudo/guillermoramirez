-- ============================================================================
-- Tienda de PDFs — Migración inicial para Neon Postgres
-- Ejecutar manualmente en el SQL Editor de Neon (o psql) antes de abrir /pdfs.
-- NO se ejecuta automáticamente desde la aplicación.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Función auxiliar para actualizar updated_at automáticamente
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- 1. Productos PDF (catálogo)
--    NOTA DE SEGURIDAD:
--    - `portada_url` puede ser una URL pública (solo imagen de tapa).
--    - `archivo_key` apunta a un objeto PRIVADO en Cloudflare R2 / S3.
--      Nunca debe exponerse en endpoints públicos ni ser accesible sin pago.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pdf_productos (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo               TEXT NOT NULL CHECK (char_length(trim(titulo)) >= 2),
  slug                 TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  descripcion_corta    TEXT NOT NULL DEFAULT '',
  descripcion          TEXT NOT NULL DEFAULT '',
  precio_ars           NUMERIC(12, 2) NOT NULL CHECK (precio_ars > 0),
  portada_url          TEXT,
  archivo_key          TEXT NOT NULL,
  archivo_nombre       TEXT,
  archivo_tamano_bytes BIGINT CHECK (archivo_tamano_bytes IS NULL OR archivo_tamano_bytes >= 0),
  orden                INTEGER NOT NULL DEFAULT 0,
  destacado            BOOLEAN NOT NULL DEFAULT FALSE,
  activo               BOOLEAN NOT NULL DEFAULT TRUE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pdf_productos_catalogo
  ON pdf_productos (activo, destacado DESC, orden ASC, created_at DESC);

DROP TRIGGER IF EXISTS trg_pdf_productos_updated_at ON pdf_productos;
CREATE TRIGGER trg_pdf_productos_updated_at
  BEFORE UPDATE ON pdf_productos
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Banners configurables de la tienda /pdfs (editables vía MCP)
--    Ubicaciones sugeridas:
--    - 'cinta_superior': franja superior corta (ej. promo / aviso)
--    - 'hero': banner principal de la tienda /pdfs
--    - 'footer_cta': bloque inferior opcional
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tienda_banners (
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

DROP TRIGGER IF EXISTS trg_tienda_banners_updated_at ON tienda_banners;
CREATE TRIGGER trg_tienda_banners_updated_at
  BEFORE UPDATE ON tienda_banners
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- Banners iniciales por defecto (editables en cualquier momento vía MCP)
INSERT INTO tienda_banners (ubicacion, badge, titulo, subtitulo, cta_texto, cta_url, activo)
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
    'GUÍAS PRÁCTICAS · EDICIÓN 2026',
    'Manuales accionables para ordenar y escalar tu negocio sin vueltas',
    'Lo que aplicamos todos los días con negocios reales, bajado a guías en PDF listas para implementar hoy mismo.',
    'Ver guía destacada',
    '#destacado',
    TRUE
  )
ON CONFLICT (ubicacion) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Órdenes de compra y control de descargas
--    Flujo de seguridad:
--    - La orden nace en estado 'pending' con un `access_token_hash` (SHA-256
--      del token opaco que vuelve en back_urls para consultar el estado).
--    - SOLO el webhook verificado de Mercado Pago (firma + consulta a la API
--      de MP verificando estado, monto y moneda) puede pasarla a 'approved',
--      asignar `descarga_jti` y definir `descarga_expira_en`.
--    - El endpoint `/api/download` valida firma HMAC + estado 'approved' +
--      `descarga_jti` + vencimiento + `descargas_realizadas < descargas_max`
--      antes de emitir una URL prefirmada efímera (60s) de R2/S3.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pdf_ordenes (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  producto_id          UUID NOT NULL REFERENCES pdf_productos(id) ON DELETE RESTRICT,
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
  ON pdf_ordenes (estado, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pdf_ordenes_producto
  ON pdf_ordenes (producto_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pdf_ordenes_email
  ON pdf_ordenes (lower(comprador_email));

DROP TRIGGER IF EXISTS trg_pdf_ordenes_updated_at ON pdf_ordenes;
CREATE TRIGGER trg_pdf_ordenes_updated_at
  BEFORE UPDATE ON pdf_ordenes
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Registro de eventos de webhook de Mercado Pago (auditoría + idempotencia)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mp_webhook_eventos (
  id             BIGSERIAL PRIMARY KEY,
  event_key      TEXT NOT NULL UNIQUE,
  mp_payment_id  TEXT,
  topic          TEXT,
  procesado_ok   BOOLEAN NOT NULL DEFAULT FALSE,
  detalle        TEXT,
  recibido_en    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mp_webhook_eventos_payment
  ON mp_webhook_eventos (mp_payment_id, recibido_en DESC);
