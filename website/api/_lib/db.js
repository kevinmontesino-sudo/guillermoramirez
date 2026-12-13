import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { getDatabaseUrl, isMockMode } from './env.js';

/**
 * Capa de datos sobre Neon Postgres (@neondatabase/serverless).
 * Incluye modo mock en memoria únicamente cuando TIENDA_MOCK_MODE=true
 * para pruebas locales sin credenciales reales.
 */

let cachedSql = null;
let cachedUrl = '';

function getSql() {
  const url = getDatabaseUrl();
  if (!url) {
    const err = new Error('Base de datos Neon no configurada (falta DATABASE_URL).');
    err.statusCode = 503;
    throw err;
  }
  if (cachedSql && cachedUrl === url) return cachedSql;
  cachedSql = neon(url);
  cachedUrl = url;
  return cachedSql;
}

// ---------------------------------------------------------------------------
// Estado mock en memoria (SOLO cuando TIENDA_MOCK_MODE=true)
// ---------------------------------------------------------------------------
function createInitialMockState() {
  const now = new Date().toISOString();
  return {
    products: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        titulo: 'Sistema Operativo para PyMEs en 30 Días',
        slug: 'sistema-operativo-pymes-30-dias',
        descripcion_corta:
          'El paso a paso completo para dejar de depender de planillas rotas y ordenar ventas, stock y caja.',
        descripcion:
          'Guía práctica de 68 páginas con el método exacto que aplicamos en empresas reales.\n\nQué incluye:\n- Diagnóstico rápido de cuellos de botella operativos\n- Mapa de procesos esenciales (ventas, cobros, stock y administración)\n- Plantillas y checklists listos para implementar con tu equipo\n- Casos reales de automatización sin contratar más personal',
        precio_ars: 19900,
        portada_url: null,
        archivo_key: 'pdfs/sistema-operativo-pymes-30-dias/guia-demo.pdf',
        archivo_nombre: 'sistema-operativo-pymes-30-dias.pdf',
        archivo_tamano_bytes: 2450000,
        orden: 1,
        destacado: true,
        activo: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        titulo: 'Manual de Automatización con Agentes de IA',
        slug: 'manual-automatizacion-agentes-ia',
        descripcion_corta:
          'Cómo delegar atención al cliente, reportes diarios y seguimiento comercial usando agentes de IA.',
        descripcion:
          'Playbook directo al grano para dueños y equipos chicos que quieren implementar IA con retorno real.\n\nQué incluye:\n- 5 flujos productivos probados en negocios argentinos\n- Prompts estructurados y arquitectura de conexión con tus herramientas\n- Errores frecuentes que queman tiempo y plata',
        precio_ars: 14900,
        portada_url: null,
        archivo_key: 'pdfs/manual-automatizacion-agentes-ia/manual-ia-demo.pdf',
        archivo_nombre: 'manual-automatizacion-agentes-ia.pdf',
        archivo_tamano_bytes: 1820000,
        orden: 2,
        destacado: false,
        activo: true,
        created_at: now,
        updated_at: now,
      },
    ],
    banners: [
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        ubicacion: 'cinta_superior',
        badge: 'DESCARGA INMEDIATA',
        titulo: 'Pagás con Mercado Pago y descargás el PDF al instante',
        subtitulo: '',
        cta_texto: '',
        cta_url: '',
        imagen_url: null,
        activo: true,
        updated_at: now,
      },
      {
        id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        ubicacion: 'hero',
        badge: 'GUÍAS PRÁCTICAS · EDICIÓN 2026',
        titulo: 'Manuales accionables para ordenar y escalar tu negocio sin vueltas',
        subtitulo:
          'Lo que aplicamos todos los días con negocios reales, bajado a guías en PDF listas para implementar hoy mismo.',
        cta_texto: 'Ver guía destacada',
        cta_url: '#destacado',
        imagen_url: null,
        activo: true,
        updated_at: now,
      },
    ],
    orders: [],
    webhookEvents: new Set(),
  };
}

let mockState = createInitialMockState();

export function __resetMockDbForTests() {
  mockState = createInitialMockState();
}

function sortProducts(list) {
  return [...list].sort((a, b) => {
    if (Boolean(b.destacado) !== Boolean(a.destacado)) return b.destacado ? 1 : -1;
    if ((a.orden ?? 0) !== (b.orden ?? 0)) return (a.orden ?? 0) - (b.orden ?? 0);
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });
}

// ---------------------------------------------------------------------------
// Productos PDF
// ---------------------------------------------------------------------------

export async function listActiveProducts() {
  if (isMockMode()) {
    return sortProducts(mockState.products.filter((p) => p.activo));
  }
  const sql = getSql();
  return sql`
    SELECT id, titulo, slug, descripcion_corta, descripcion, precio_ars,
           portada_url, archivo_nombre, archivo_tamano_bytes,
           orden, destacado, activo, created_at, updated_at
    FROM pdf_productos
    WHERE activo = TRUE
    ORDER BY destacado DESC, orden ASC, created_at DESC
  `;
}

export async function listAllProducts() {
  if (isMockMode()) {
    return sortProducts(mockState.products);
  }
  const sql = getSql();
  return sql`
    SELECT id, titulo, slug, descripcion_corta, descripcion, precio_ars,
           portada_url, archivo_key, archivo_nombre, archivo_tamano_bytes,
           orden, destacado, activo, created_at, updated_at
    FROM pdf_productos
    ORDER BY destacado DESC, orden ASC, created_at DESC
  `;
}

export async function getProductBySlug(slug, { onlyActive = true } = {}) {
  if (isMockMode()) {
    return (
      mockState.products.find((p) => p.slug === slug && (!onlyActive || p.activo)) || null
    );
  }
  const sql = getSql();
  const rows = onlyActive
    ? await sql`
        SELECT id, titulo, slug, descripcion_corta, descripcion, precio_ars,
               portada_url, archivo_key, archivo_nombre, archivo_tamano_bytes,
               orden, destacado, activo, created_at, updated_at
        FROM pdf_productos
        WHERE slug = ${slug} AND activo = TRUE
        LIMIT 1
      `
    : await sql`
        SELECT id, titulo, slug, descripcion_corta, descripcion, precio_ars,
               portada_url, archivo_key, archivo_nombre, archivo_tamano_bytes,
               orden, destacado, activo, created_at, updated_at
        FROM pdf_productos
        WHERE slug = ${slug}
        LIMIT 1
      `;
  return rows[0] || null;
}

export async function getProductByIdOrSlug({ id, slug }) {
  if (isMockMode()) {
    return (
      mockState.products.find((p) => (id && p.id === id) || (slug && p.slug === slug)) || null
    );
  }
  const sql = getSql();
  const rows = id
    ? await sql`SELECT * FROM pdf_productos WHERE id = ${id} LIMIT 1`
    : await sql`SELECT * FROM pdf_productos WHERE slug = ${slug} LIMIT 1`;
  return rows[0] || null;
}

export async function upsertProduct({
  titulo,
  slug,
  descripcionCorta = '',
  descripcion = '',
  precioArs,
  portadaUrl = null,
  archivoKey,
  archivoNombre = null,
  archivoTamanoBytes = null,
  orden = 0,
  destacado = false,
  activo = true,
}) {
  if (isMockMode()) {
    const now = new Date().toISOString();
    if (destacado) {
      mockState.products.forEach((p) => {
        p.destacado = false;
      });
    }
    const existing = mockState.products.find((p) => p.slug === slug);
    if (existing) {
      Object.assign(existing, {
        titulo,
        descripcion_corta: descripcionCorta,
        descripcion,
        precio_ars: precioArs,
        portada_url: portadaUrl ?? existing.portada_url,
        archivo_key: archivoKey,
        archivo_nombre: archivoNombre ?? existing.archivo_nombre,
        archivo_tamano_bytes: archivoTamanoBytes ?? existing.archivo_tamano_bytes,
        orden,
        destacado,
        activo,
        updated_at: now,
      });
      return existing;
    }
    const created = {
      id: crypto.randomUUID(),
      titulo,
      slug,
      descripcion_corta: descripcionCorta,
      descripcion,
      precio_ars: precioArs,
      portada_url: portadaUrl,
      archivo_key: archivoKey,
      archivo_nombre: archivoNombre,
      archivo_tamano_bytes: archivoTamanoBytes,
      orden,
      destacado,
      activo,
      created_at: now,
      updated_at: now,
    };
    mockState.products.push(created);
    return created;
  }

  const sql = getSql();
  if (destacado) {
    await sql`UPDATE pdf_productos SET destacado = FALSE WHERE slug <> ${slug} AND destacado = TRUE`;
  }

  const rows = await sql`
    INSERT INTO pdf_productos (
      titulo, slug, descripcion_corta, descripcion, precio_ars,
      portada_url, archivo_key, archivo_nombre, archivo_tamano_bytes,
      orden, destacado, activo
    )
    VALUES (
      ${titulo}, ${slug}, ${descripcionCorta}, ${descripcion}, ${precioArs},
      ${portadaUrl}, ${archivoKey}, ${archivoNombre}, ${archivoTamanoBytes},
      ${orden}, ${destacado}, ${activo}
    )
    ON CONFLICT (slug) DO UPDATE SET
      titulo = EXCLUDED.titulo,
      descripcion_corta = EXCLUDED.descripcion_corta,
      descripcion = EXCLUDED.descripcion,
      precio_ars = EXCLUDED.precio_ars,
      portada_url = COALESCE(EXCLUDED.portada_url, pdf_productos.portada_url),
      archivo_key = EXCLUDED.archivo_key,
      archivo_nombre = COALESCE(EXCLUDED.archivo_nombre, pdf_productos.archivo_nombre),
      archivo_tamano_bytes = COALESCE(EXCLUDED.archivo_tamano_bytes, pdf_productos.archivo_tamano_bytes),
      orden = EXCLUDED.orden,
      destacado = EXCLUDED.destacado,
      activo = EXCLUDED.activo
    RETURNING *
  `;
  return rows[0];
}

export async function updateProductFields(productId, patch) {
  if (isMockMode()) {
    const prod = mockState.products.find((p) => p.id === productId);
    if (!prod) return null;
    if (patch.titulo !== undefined) prod.titulo = patch.titulo;
    if (patch.slug !== undefined) prod.slug = patch.slug;
    if (patch.descripcion_corta !== undefined) prod.descripcion_corta = patch.descripcion_corta;
    if (patch.descripcion !== undefined) prod.descripcion = patch.descripcion;
    if (patch.precio_ars !== undefined) prod.precio_ars = patch.precio_ars;
    if (patch.portada_url !== undefined) prod.portada_url = patch.portada_url;
    if (patch.archivo_nombre !== undefined) prod.archivo_nombre = patch.archivo_nombre;
    if (patch.orden !== undefined) prod.orden = patch.orden;
    if (patch.destacado !== undefined) prod.destacado = patch.destacado;
    if (patch.activo !== undefined) prod.activo = patch.activo;
    prod.updated_at = new Date().toISOString();
    return prod;
  }

  const sql = getSql();
  const hasPortada = Object.prototype.hasOwnProperty.call(patch, 'portada_url');
  const rows = await sql`
    UPDATE pdf_productos
    SET
      titulo = COALESCE(${patch.titulo ?? null}, titulo),
      slug = COALESCE(${patch.slug ?? null}, slug),
      descripcion_corta = COALESCE(${patch.descripcion_corta ?? null}, descripcion_corta),
      descripcion = COALESCE(${patch.descripcion ?? null}, descripcion),
      precio_ars = COALESCE(${patch.precio_ars ?? null}, precio_ars),
      portada_url = CASE WHEN ${hasPortada} THEN ${patch.portada_url ?? null} ELSE portada_url END,
      archivo_nombre = COALESCE(${patch.archivo_nombre ?? null}, archivo_nombre),
      orden = COALESCE(${patch.orden ?? null}, orden),
      destacado = COALESCE(${patch.destacado ?? null}, destacado),
      activo = COALESCE(${patch.activo ?? null}, activo)
    WHERE id = ${productId}
    RETURNING *
  `;
  return rows[0] || null;
}

export async function clearOtherFeatured(keepProductId) {
  if (isMockMode()) {
    mockState.products.forEach((p) => {
      if (p.id !== keepProductId) p.destacado = false;
    });
    return;
  }
  const sql = getSql();
  await sql`
    UPDATE pdf_productos
    SET destacado = FALSE
    WHERE id <> ${keepProductId} AND destacado = TRUE
  `;
}

// ---------------------------------------------------------------------------
// Banners
// ---------------------------------------------------------------------------

export async function listBanners({ onlyActive = false } = {}) {
  if (isMockMode()) {
    return onlyActive ? mockState.banners.filter((b) => b.activo) : [...mockState.banners];
  }
  const sql = getSql();
  return onlyActive
    ? sql`SELECT * FROM tienda_banners WHERE activo = TRUE ORDER BY ubicacion ASC`
    : sql`SELECT * FROM tienda_banners ORDER BY ubicacion ASC`;
}

export async function upsertBanner({
  ubicacion = 'hero',
  badge,
  titulo,
  subtitulo,
  ctaTexto,
  ctaUrl,
  imagenUrl,
  activo,
}) {
  if (isMockMode()) {
    const now = new Date().toISOString();
    let banner = mockState.banners.find((b) => b.ubicacion === ubicacion);
    if (!banner) {
      banner = {
        id: crypto.randomUUID(),
        ubicacion,
        badge: badge ?? '',
        titulo: titulo ?? '',
        subtitulo: subtitulo ?? '',
        cta_texto: ctaTexto ?? '',
        cta_url: ctaUrl ?? '',
        imagen_url: imagenUrl ?? null,
        activo: activo ?? true,
        updated_at: now,
      };
      mockState.banners.push(banner);
    } else {
      if (badge !== undefined) banner.badge = badge;
      if (titulo !== undefined) banner.titulo = titulo;
      if (subtitulo !== undefined) banner.subtitulo = subtitulo;
      if (ctaTexto !== undefined) banner.cta_texto = ctaTexto;
      if (ctaUrl !== undefined) banner.cta_url = ctaUrl;
      if (imagenUrl !== undefined) banner.imagen_url = imagenUrl;
      if (activo !== undefined) banner.activo = activo;
      banner.updated_at = now;
    }
    return banner;
  }

  const sql = getSql();
  const hasImagen = imagenUrl !== undefined;
  const rows = await sql`
    INSERT INTO tienda_banners (ubicacion, badge, titulo, subtitulo, cta_texto, cta_url, imagen_url, activo)
    VALUES (
      ${ubicacion},
      ${badge ?? ''},
      ${titulo ?? ''},
      ${subtitulo ?? ''},
      ${ctaTexto ?? ''},
      ${ctaUrl ?? ''},
      ${imagenUrl ?? null},
      ${activo ?? true}
    )
    ON CONFLICT (ubicacion) DO UPDATE SET
      badge = COALESCE(${badge ?? null}, tienda_banners.badge),
      titulo = COALESCE(${titulo ?? null}, tienda_banners.titulo),
      subtitulo = COALESCE(${subtitulo ?? null}, tienda_banners.subtitulo),
      cta_texto = COALESCE(${ctaTexto ?? null}, tienda_banners.cta_texto),
      cta_url = COALESCE(${ctaUrl ?? null}, tienda_banners.cta_url),
      imagen_url = CASE WHEN ${hasImagen} THEN ${imagenUrl ?? null} ELSE tienda_banners.imagen_url END,
      activo = COALESCE(${activo ?? null}, tienda_banners.activo)
    RETURNING *
  `;
  return rows[0];
}

// ---------------------------------------------------------------------------
// Órdenes y descargas
// ---------------------------------------------------------------------------

export async function createOrder({
  productoId,
  productoTitulo,
  productoSlug,
  montoArs,
  compradorEmail = null,
  compradorNombre = null,
  accessTokenHash,
  descargasMax = 5,
  atribucion = {},
}) {
  if (isMockMode()) {
    const now = new Date().toISOString();
    const order = {
      id: crypto.randomUUID(),
      producto_id: productoId,
      producto_titulo: productoTitulo,
      producto_slug: productoSlug,
      monto_ars: montoArs,
      moneda: 'ARS',
      comprador_email: compradorEmail,
      comprador_nombre: compradorNombre,
      estado: 'pending',
      access_token_hash: accessTokenHash,
      mp_preference_id: null,
      mp_payment_id: null,
      mp_status: null,
      mp_status_detail: null,
      mp_raw_event: null,
      utm_source: atribucion.utm_source || null,
      utm_medium: atribucion.utm_medium || null,
      utm_campaign: atribucion.utm_campaign || null,
      utm_content: atribucion.utm_content || null,
      fbclid: atribucion.fbclid || null,
      descarga_jti: null,
      descarga_expira_en: null,
      descargas_realizadas: 0,
      descargas_max: descargasMax,
      pagado_en: null,
      created_at: now,
      updated_at: now,
    };
    mockState.orders.push(order);
    return order;
  }

  const sql = getSql();
  const rows = await sql`
    INSERT INTO pdf_ordenes (
      producto_id, producto_titulo, producto_slug, monto_ars, moneda,
      comprador_email, comprador_nombre, estado, access_token_hash, descargas_max,
      utm_source, utm_medium, utm_campaign, utm_content, fbclid
    )
    VALUES (
      ${productoId}, ${productoTitulo}, ${productoSlug}, ${montoArs}, 'ARS',
      ${compradorEmail}, ${compradorNombre}, 'pending', ${accessTokenHash}, ${descargasMax},
      ${atribucion.utm_source || null}, ${atribucion.utm_medium || null},
      ${atribucion.utm_campaign || null}, ${atribucion.utm_content || null},
      ${atribucion.fbclid || null}
    )
    RETURNING *
  `;
  return rows[0];
}

export async function setOrderPreferenceId(orderId, preferenceId) {
  if (isMockMode()) {
    const order = mockState.orders.find((o) => o.id === orderId);
    if (order) {
      order.mp_preference_id = preferenceId;
      order.updated_at = new Date().toISOString();
    }
    return order || null;
  }
  const sql = getSql();
  const rows = await sql`
    UPDATE pdf_ordenes
    SET mp_preference_id = ${preferenceId}
    WHERE id = ${orderId}
    RETURNING *
  `;
  return rows[0] || null;
}

export async function getOrderById(orderId) {
  if (isMockMode()) {
    return mockState.orders.find((o) => o.id === orderId) || null;
  }
  const sql = getSql();
  const rows = await sql`SELECT * FROM pdf_ordenes WHERE id = ${orderId} LIMIT 1`;
  return rows[0] || null;
}

export async function getOrderWithProductById(orderId) {
  if (isMockMode()) {
    const order = mockState.orders.find((o) => o.id === orderId);
    if (!order) return null;
    const prod = mockState.products.find((p) => p.id === order.producto_id);
    if (!prod) return null;
    return {
      ...order,
      archivo_key: prod.archivo_key,
      archivo_nombre: prod.archivo_nombre,
      portada_url: prod.portada_url,
    };
  }
  const sql = getSql();
  const rows = await sql`
    SELECT o.*, p.archivo_key, p.archivo_nombre, p.portada_url
    FROM pdf_ordenes o
    INNER JOIN pdf_productos p ON p.id = o.producto_id
    WHERE o.id = ${orderId}
    LIMIT 1
  `;
  return rows[0] || null;
}

/**
 * Marca la orden como aprobada de forma idempotente tras verificación real con MP.
 * Si ya estaba aprobada con descarga_jti, conserva el jti y vencimiento actuales.
 */
export async function approveOrderFromWebhook({
  orderId,
  mpPaymentId,
  mpStatus,
  mpStatusDetail,
  buyerEmail,
  mpRawSummary,
  ttlHours,
}) {
  const newJti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + ttlHours * 3600 * 1000).toISOString();

  if (isMockMode()) {
    const order = mockState.orders.find((o) => o.id === orderId);
    if (!order) return null;
    order.estado = 'approved';
    order.mp_payment_id = String(mpPaymentId);
    order.mp_status = mpStatus;
    order.mp_status_detail = mpStatusDetail || null;
    if (buyerEmail && !order.comprador_email) order.comprador_email = buyerEmail;
    order.mp_raw_event = mpRawSummary;
    if (!order.descarga_jti) {
      order.descarga_jti = newJti;
      order.descarga_expira_en = expiresAt;
      order.pagado_en = new Date().toISOString();
    }
    order.updated_at = new Date().toISOString();
    return order;
  }

  const sql = getSql();
  const rows = await sql`
    UPDATE pdf_ordenes
    SET
      estado = 'approved',
      mp_payment_id = ${String(mpPaymentId)},
      mp_status = ${mpStatus},
      mp_status_detail = ${mpStatusDetail || null},
      comprador_email = COALESCE(comprador_email, ${buyerEmail || null}),
      mp_raw_event = ${JSON.stringify(mpRawSummary)}::jsonb,
      descarga_jti = COALESCE(descarga_jti, ${newJti}::uuid),
      descarga_expira_en = COALESCE(descarga_expira_en, ${expiresAt}::timestamptz),
      pagado_en = COALESCE(pagado_en, NOW())
    WHERE id = ${orderId}
    RETURNING *
  `;
  return rows[0] || null;
}

export async function updateOrderStatusFromWebhook({
  orderId,
  estado,
  mpPaymentId,
  mpStatus,
  mpStatusDetail,
  mpRawSummary,
}) {
  if (isMockMode()) {
    const order = mockState.orders.find((o) => o.id === orderId);
    if (!order) return null;
    // Si ya fue aprobada y llega un evento tardío pending/in_process, no la degradamos;
    // solo refunded/cancelled revoca una orden aprobada.
    if (order.estado === 'approved' && estado !== 'refunded' && estado !== 'cancelled') {
      return order;
    }
    order.estado = estado;
    order.mp_payment_id = String(mpPaymentId);
    order.mp_status = mpStatus;
    order.mp_status_detail = mpStatusDetail || null;
    order.mp_raw_event = mpRawSummary;
    if (estado === 'refunded' || estado === 'cancelled') {
      order.descarga_jti = null;
      order.descarga_expira_en = null;
    }
    order.updated_at = new Date().toISOString();
    return order;
  }

  const sql = getSql();
  const revoke = estado === 'refunded' || estado === 'cancelled';
  const rows = await sql`
    UPDATE pdf_ordenes
    SET
      estado = CASE
        WHEN estado = 'approved' AND NOT ${revoke} THEN estado
        ELSE ${estado}
      END,
      mp_payment_id = COALESCE(mp_payment_id, ${String(mpPaymentId)}),
      mp_status = ${mpStatus},
      mp_status_detail = ${mpStatusDetail || null},
      mp_raw_event = ${JSON.stringify(mpRawSummary)}::jsonb,
      descarga_jti = CASE WHEN ${revoke} THEN NULL ELSE descarga_jti END,
      descarga_expira_en = CASE WHEN ${revoke} THEN NULL ELSE descarga_expira_en END
    WHERE id = ${orderId}
    RETURNING *
  `;
  return rows[0] || null;
}

/**
 * Consume atómicamente 1 intento de descarga únicamente si la orden está aprobada,
 * tiene mp_payment_id, el jti coincide, no venció y no superó el tope de descargas.
 */
export async function consumeDownloadSlot({ orderId, jti }) {
  if (isMockMode()) {
    const order = mockState.orders.find((o) => o.id === orderId);
    if (!order) return null;
    const now = Date.now();
    const exp = order.descarga_expira_en ? Date.parse(order.descarga_expira_en) : 0;
    if (
      order.estado !== 'approved' ||
      !order.mp_payment_id ||
      order.descarga_jti !== jti ||
      exp <= now ||
      order.descargas_realizadas >= order.descargas_max
    ) {
      return null;
    }
    order.descargas_realizadas += 1;
    order.updated_at = new Date().toISOString();
    const prod = mockState.products.find((p) => p.id === order.producto_id);
    if (!prod) return null;
    return {
      ...order,
      archivo_key: prod.archivo_key,
      archivo_nombre: prod.archivo_nombre,
    };
  }

  const sql = getSql();
  const rows = await sql`
    UPDATE pdf_ordenes o
    SET descargas_realizadas = o.descargas_realizadas + 1
    FROM pdf_productos p
    WHERE o.id = ${orderId}
      AND p.id = o.producto_id
      AND o.estado = 'approved'
      AND o.mp_payment_id IS NOT NULL
      AND o.descarga_jti = ${jti}::uuid
      AND o.descarga_expira_en > NOW()
      AND o.descargas_realizadas < o.descargas_max
    RETURNING o.*, p.archivo_key, p.archivo_nombre
  `;
  return rows[0] || null;
}

export async function recordWebhookEvent({ eventKey, mpPaymentId, topic, procesadoOk, detalle }) {
  if (isMockMode()) {
    mockState.webhookEvents.add(eventKey);
    return;
  }
  const sql = getSql();
  await sql`
    INSERT INTO mp_webhook_eventos (event_key, mp_payment_id, topic, procesado_ok, detalle)
    VALUES (${eventKey}, ${mpPaymentId ? String(mpPaymentId) : null}, ${topic || null}, ${Boolean(procesadoOk)}, ${detalle || null})
    ON CONFLICT (event_key) DO UPDATE SET
      procesado_ok = EXCLUDED.procesado_ok,
      detalle = EXCLUDED.detalle,
      recibido_en = NOW()
  `;
}

export async function listSalesOrders({ estado = 'all', slug = null, desde = null, hasta = null, limite = 50 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limite) || 50, 1), 200);

  if (isMockMode()) {
    let rows = [...mockState.orders];
    if (estado && estado !== 'all') rows = rows.filter((o) => o.estado === estado);
    if (slug) rows = rows.filter((o) => o.producto_slug === slug);
    if (desde) rows = rows.filter((o) => o.created_at >= desde);
    if (hasta) rows = rows.filter((o) => o.created_at <= hasta);
    rows.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    return rows.slice(0, safeLimit);
  }

  const sql = getSql();
  const filterEstado = estado && estado !== 'all' ? estado : null;
  return sql`
    SELECT id, producto_id, producto_titulo, producto_slug, monto_ars, moneda,
           comprador_email, comprador_nombre, estado, mp_payment_id, mp_status,
           mp_status_detail, utm_source, utm_medium, utm_campaign, utm_content,
           descargas_realizadas, descargas_max, descarga_expira_en, pagado_en, created_at
    FROM pdf_ordenes
    WHERE (${filterEstado}::text IS NULL OR estado = ${filterEstado})
      AND (${slug}::text IS NULL OR producto_slug = ${slug})
      AND (${desde}::timestamptz IS NULL OR created_at >= ${desde}::timestamptz)
      AND (${hasta}::timestamptz IS NULL OR created_at <= ${hasta}::timestamptz)
    ORDER BY created_at DESC
    LIMIT ${safeLimit}
  `;
}
