import crypto from 'node:crypto';
import { isMockMode } from './env.js';
import { getSupabaseAdmin } from './supabaseAdmin.js';

/**
 * Capa de datos sobre Supabase Postgres (@supabase/supabase-js con Service Role).
 * Las operaciones atómicas (consumo de descargas, aprobación/actualización desde
 * webhooks, idempotencia de eventos y upserts condicionales) se ejecutan como
 * funciones SQL RPC (plpgsql, SECURITY DEFINER) vía `supabase.rpc()`.
 * Incluye modo mock en memoria únicamente cuando TIENDA_MOCK_MODE=true para
 * pruebas locales sin credenciales reales.
 */

function unwrapSupabaseError(error, contextMessage) {
  if (!error) return;
  const err = new Error(error.message || contextMessage || 'Error en la base de datos.');
  err.code = error.code;
  err.statusCode = error.code === '23505' ? 409 : 500;
  throw err;
}

function firstRow(data) {
  if (Array.isArray(data)) return data[0] || null;
  return data || null;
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
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('pdf_productos')
    .select(
      'id, titulo, slug, descripcion_corta, descripcion, precio_ars, portada_url, archivo_nombre, archivo_tamano_bytes, link_compra, orden, destacado, activo, created_at, updated_at'
    )
    .eq('activo', true)
    .order('destacado', { ascending: false })
    .order('orden', { ascending: true })
    .order('created_at', { ascending: false });

  unwrapSupabaseError(error, 'Error listando productos activos.');
  return data || [];
}

export async function listAllProducts() {
  if (isMockMode()) {
    return sortProducts(mockState.products);
  }
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('pdf_productos')
    .select(
      'id, titulo, slug, descripcion_corta, descripcion, precio_ars, portada_url, archivo_key, archivo_nombre, archivo_tamano_bytes, link_compra, orden, destacado, activo, created_at, updated_at'
    )
    .order('destacado', { ascending: false })
    .order('orden', { ascending: true })
    .order('created_at', { ascending: false });

  unwrapSupabaseError(error, 'Error listando productos.');
  return data || [];
}

export async function getProductBySlug(slug, { onlyActive = true } = {}) {
  if (isMockMode()) {
    return (
      mockState.products.find((p) => p.slug === slug && (!onlyActive || p.activo)) || null
    );
  }
  const supabase = getSupabaseAdmin();
  let query = supabase
    .from('pdf_productos')
    .select(
      'id, titulo, slug, descripcion_corta, descripcion, precio_ars, portada_url, archivo_key, archivo_nombre, archivo_tamano_bytes, link_compra, orden, destacado, activo, created_at, updated_at'
    )
    .eq('slug', slug);

  if (onlyActive) {
    query = query.eq('activo', true);
  }

  const { data, error } = await query.limit(1).maybeSingle();
  unwrapSupabaseError(error, 'Error consultando producto por slug.');
  return data || null;
}

export async function getProductByIdOrSlug({ id, slug }) {
  if (isMockMode()) {
    return (
      mockState.products.find((p) => (id && p.id === id) || (slug && p.slug === slug)) || null
    );
  }
  const supabase = getSupabaseAdmin();
  const query = id
    ? supabase.from('pdf_productos').select('*').eq('id', id)
    : supabase.from('pdf_productos').select('*').eq('slug', slug);

  const { data, error } = await query.limit(1).maybeSingle();
  unwrapSupabaseError(error, 'Error consultando producto.');
  return data || null;
}

export async function upsertProduct({
  titulo,
  slug,
  descripcionCorta = '',
  descripcion = '',
  precioArs,
  portadaUrl = null,
  archivoKey = '',
  archivoNombre = null,
  archivoTamanoBytes = null,
  linkCompra = undefined,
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
        ...(linkCompra !== undefined ? { link_compra: linkCompra || null } : {}),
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
      link_compra: linkCompra || null,
      orden,
      destacado,
      activo,
      created_at: now,
      updated_at: now,
    };
    mockState.products.push(created);
    return created;
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc('rpc_upsert_pdf_producto', {
    p_titulo: titulo,
    p_slug: slug,
    p_descripcion_corta: descripcionCorta,
    p_descripcion: descripcion,
    p_precio_ars: precioArs,
    p_portada_url: portadaUrl,
    p_archivo_key: archivoKey || '',
    p_archivo_nombre: archivoNombre,
    p_archivo_tamano_bytes: archivoTamanoBytes,
    p_orden: orden,
    p_destacado: destacado,
    p_activo: activo,
  });

  unwrapSupabaseError(error, 'Error guardando producto PDF.');
  const saved = firstRow(data);

  if (saved?.id && linkCompra !== undefined) {
    const { data: patched, error: patchErr } = await supabase
      .from('pdf_productos')
      .update({ link_compra: linkCompra || null })
      .eq('id', saved.id)
      .select('*')
      .maybeSingle();
    unwrapSupabaseError(patchErr, 'Error guardando link_compra del producto PDF.');
    return patched || saved;
  }

  return saved;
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
    if (Object.prototype.hasOwnProperty.call(patch, 'link_compra')) {
      prod.link_compra = patch.link_compra ?? null;
    }
    if (patch.orden !== undefined) prod.orden = patch.orden;
    if (patch.destacado !== undefined) prod.destacado = patch.destacado;
    if (patch.activo !== undefined) prod.activo = patch.activo;
    prod.updated_at = new Date().toISOString();
    return prod;
  }

  const updates = {};
  if (patch.titulo !== undefined) updates.titulo = patch.titulo;
  if (patch.slug !== undefined) updates.slug = patch.slug;
  if (patch.descripcion_corta !== undefined) updates.descripcion_corta = patch.descripcion_corta;
  if (patch.descripcion !== undefined) updates.descripcion = patch.descripcion;
  if (patch.precio_ars !== undefined) updates.precio_ars = patch.precio_ars;
  if (Object.prototype.hasOwnProperty.call(patch, 'portada_url')) {
    updates.portada_url = patch.portada_url ?? null;
  }
  if (patch.archivo_nombre !== undefined) updates.archivo_nombre = patch.archivo_nombre;
  if (Object.prototype.hasOwnProperty.call(patch, 'link_compra')) {
    updates.link_compra = patch.link_compra ?? null;
  }
  if (patch.orden !== undefined) updates.orden = patch.orden;
  if (patch.destacado !== undefined) updates.destacado = patch.destacado;
  if (patch.activo !== undefined) updates.activo = patch.activo;

  if (Object.keys(updates).length === 0) {
    return getProductByIdOrSlug({ id: productId });
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('pdf_productos')
    .update(updates)
    .eq('id', productId)
    .select('*')
    .maybeSingle();

  unwrapSupabaseError(error, 'Error actualizando producto PDF.');
  return data || null;
}

export async function clearOtherFeatured(keepProductId) {
  if (isMockMode()) {
    mockState.products.forEach((p) => {
      if (p.id !== keepProductId) p.destacado = false;
    });
    return;
  }
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('pdf_productos')
    .update({ destacado: false })
    .neq('id', keepProductId)
    .eq('destacado', true);

  unwrapSupabaseError(error, 'Error limpiando productos destacados.');
}

// ---------------------------------------------------------------------------
// Banners
// ---------------------------------------------------------------------------

export async function listBanners({ onlyActive = false } = {}) {
  if (isMockMode()) {
    return onlyActive ? mockState.banners.filter((b) => b.activo) : [...mockState.banners];
  }
  const supabase = getSupabaseAdmin();
  let query = supabase.from('tienda_banners').select('*').order('ubicacion', { ascending: true });
  if (onlyActive) {
    query = query.eq('activo', true);
  }
  const { data, error } = await query;
  unwrapSupabaseError(error, 'Error listando banners.');
  return data || [];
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

  const supabase = getSupabaseAdmin();
  const hasImagen = imagenUrl !== undefined;
  const { data, error } = await supabase.rpc('rpc_upsert_tienda_banner', {
    p_ubicacion: ubicacion,
    p_badge: badge ?? null,
    p_titulo: titulo ?? null,
    p_subtitulo: subtitulo ?? null,
    p_cta_texto: ctaTexto ?? null,
    p_cta_url: ctaUrl ?? null,
    p_has_imagen: hasImagen,
    p_imagen_url: imagenUrl ?? null,
    p_activo: activo ?? null,
  });

  unwrapSupabaseError(error, 'Error guardando banner.');
  return firstRow(data);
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

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('pdf_ordenes')
    .insert({
      producto_id: productoId,
      producto_titulo: productoTitulo,
      producto_slug: productoSlug,
      monto_ars: montoArs,
      moneda: 'ARS',
      comprador_email: compradorEmail,
      comprador_nombre: compradorNombre,
      estado: 'pending',
      access_token_hash: accessTokenHash,
      descargas_max: descargasMax,
      utm_source: atribucion.utm_source || null,
      utm_medium: atribucion.utm_medium || null,
      utm_campaign: atribucion.utm_campaign || null,
      utm_content: atribucion.utm_content || null,
      fbclid: atribucion.fbclid || null,
    })
    .select('*')
    .single();

  unwrapSupabaseError(error, 'Error creando orden de compra.');
  return data;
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
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('pdf_ordenes')
    .update({ mp_preference_id: preferenceId })
    .eq('id', orderId)
    .select('*')
    .maybeSingle();

  unwrapSupabaseError(error, 'Error guardando preferencia de Mercado Pago en la orden.');
  return data || null;
}

export async function getOrderById(orderId) {
  if (isMockMode()) {
    return mockState.orders.find((o) => o.id === orderId) || null;
  }
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('pdf_ordenes')
    .select('*')
    .eq('id', orderId)
    .limit(1)
    .maybeSingle();

  unwrapSupabaseError(error, 'Error consultando orden.');
  return data || null;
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
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('pdf_ordenes')
    .select('*, pdf_productos!inner(archivo_key, archivo_nombre, portada_url)')
    .eq('id', orderId)
    .limit(1)
    .maybeSingle();

  unwrapSupabaseError(error, 'Error consultando orden y producto.');
  if (!data) return null;

  const { pdf_productos: prod, ...orderFields } = data;
  const prodObj = Array.isArray(prod) ? prod[0] : prod;
  if (!prodObj) return null;

  return {
    ...orderFields,
    archivo_key: prodObj.archivo_key,
    archivo_nombre: prodObj.archivo_nombre,
    portada_url: prodObj.portada_url,
  };
}

/**
 * Marca la orden como aprobada de forma atómica e idempotente tras verificación real con MP.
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

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc('rpc_approve_order_from_webhook', {
    p_order_id: orderId,
    p_mp_payment_id: String(mpPaymentId),
    p_mp_status: mpStatus,
    p_mp_status_detail: mpStatusDetail || null,
    p_buyer_email: buyerEmail || null,
    p_mp_raw_event: mpRawSummary ?? null,
    p_new_jti: newJti,
    p_expires_at: expiresAt,
  });

  unwrapSupabaseError(error, 'Error aprobando orden desde webhook.');
  return firstRow(data);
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

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc('rpc_update_order_status_from_webhook', {
    p_order_id: orderId,
    p_estado: estado,
    p_mp_payment_id: String(mpPaymentId),
    p_mp_status: mpStatus,
    p_mp_status_detail: mpStatusDetail || null,
    p_mp_raw_event: mpRawSummary ?? null,
  });

  unwrapSupabaseError(error, 'Error actualizando estado de orden desde webhook.');
  return firstRow(data);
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

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc('rpc_consume_download_slot', {
    p_order_id: orderId,
    p_jti: jti,
  });

  unwrapSupabaseError(error, 'Error consumiendo intento de descarga.');
  return firstRow(data);
}

export async function recordWebhookEvent({ eventKey, mpPaymentId, topic, procesadoOk, detalle }) {
  if (isMockMode()) {
    mockState.webhookEvents.add(eventKey);
    return;
  }
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.rpc('rpc_record_webhook_event', {
    p_event_key: eventKey,
    p_mp_payment_id: mpPaymentId ? String(mpPaymentId) : null,
    p_topic: topic || null,
    p_procesado_ok: Boolean(procesadoOk),
    p_detalle: detalle || null,
  });

  unwrapSupabaseError(error, 'Error registrando evento de webhook.');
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

  const supabase = getSupabaseAdmin();
  let query = supabase
    .from('pdf_ordenes')
    .select(
      'id, producto_id, producto_titulo, producto_slug, monto_ars, moneda, comprador_email, comprador_nombre, estado, mp_payment_id, mp_status, mp_status_detail, utm_source, utm_medium, utm_campaign, utm_content, descargas_realizadas, descargas_max, descarga_expira_en, pagado_en, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(safeLimit);

  if (estado && estado !== 'all') {
    query = query.eq('estado', estado);
  }
  if (slug) {
    query = query.eq('producto_slug', slug);
  }
  if (desde) {
    query = query.gte('created_at', desde);
  }
  if (hasta) {
    query = query.lte('created_at', hasta);
  }

  const { data, error } = await query;
  unwrapSupabaseError(error, 'Error consultando órdenes de venta.');
  return data || [];
}
