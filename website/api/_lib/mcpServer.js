import {
  clearOtherFeatured,
  getProductByIdOrSlug,
  listAllProducts,
  listBanners,
  listSalesOrders,
  updateProductFields,
  upsertBanner,
  upsertProduct,
} from './db.js';
import {
  isSafeHttpUrl,
  isValidSlug,
  normalizePriceArs,
  sanitizeFilename,
  slugify,
} from './http.js';
import {
  buildPrivatePdfKey,
  createPresignedUploadUrl,
  uploadPrivatePdf,
  uploadPublicCover,
} from './storage.js';

const SERVER_INFO = {
  name: 'guillermo-ramirez-tienda-pdfs',
  version: '1.0.0',
};

const SUPPORTED_PROTOCOL_VERSIONS = ['2025-03-26', '2024-11-05'];

export const MCP_TOOLS = [
  {
    name: 'listar_pdfs',
    description:
      'Lista todos los PDFs de la tienda (activos e inactivos), ordenados con el destacado primero, incluyendo precio en ARS, orden, estado y link directo de venta.',
    inputSchema: {
      type: 'object',
      properties: {
        solo_activos: {
          type: 'boolean',
          description: 'Si es true devuelve únicamente los PDFs activos.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'subir_pdf',
    description:
      'Crea un nuevo producto PDF (o actualiza un slug existente) y sube el archivo al almacenamiento privado. Acepta el PDF en base64 (<= 3 MB), desde una URL HTTPS, o puede devolver una URL prefirmada PUT para subir PDFs más grandes sin pasar por el límite de 4.5 MB de Vercel.',
    inputSchema: {
      type: 'object',
      required: ['titulo', 'precio_ars'],
      properties: {
        titulo: { type: 'string', description: 'Título vendedor del PDF.' },
        slug: {
          type: 'string',
          description: 'Slug opcional para la URL /pdfs/<slug>. Si se omite se genera desde el título.',
        },
        descripcion_corta: {
          type: 'string',
          description: 'Resumen corto (1-2 líneas) para las tarjetas de la grilla.',
        },
        descripcion: {
          type: 'string',
          description: 'Descripción completa que se muestra en la página del PDF.',
        },
        precio_ars: {
          type: 'number',
          description: 'Precio en pesos argentinos (ARS), mayor a 0.',
        },
        portada_url: {
          type: 'string',
          description: 'URL HTTPS pública de la imagen de portada (3:4 recomendada).',
        },
        portada_base64: {
          type: 'string',
          description: 'Imagen de portada en base64 (se sube al bucket público de portadas en el almacenamiento).',
        },
        portada_content_type: {
          type: 'string',
          enum: ['image/webp', 'image/jpeg', 'image/png'],
          description: 'Tipo MIME de portada_base64 (por defecto image/webp).',
        },
        archivo_nombre: {
          type: 'string',
          description: 'Nombre sugerido del archivo al descargar (ej. guia-sistemas.pdf).',
        },
        pdf_base64: {
          type: 'string',
          description: 'Contenido del PDF en base64 (ideal para PDFs de hasta ~2.8 MB).',
        },
        pdf_source_url: {
          type: 'string',
          description: 'URL HTTPS desde donde descargar el PDF para guardarlo en el bucket privado.',
        },
        solo_generar_url_subida: {
          type: 'boolean',
          description:
            'Si es true (para PDFs grandes > 3 MB), registra el producto y devuelve una URL prefirmada PUT para subir el archivo directo al almacenamiento privado.',
        },
        link_compra: {
          type: ['string', 'null'],
          description:
            'Link externo opcional de compra (ej. flujo n8n / Mercado Pago). Si está completo, los botones Comprar redirigen a este link, la entrega es por email y no hace falta subir archivo PDF ni usar /api/checkout.',
        },
        orden: { type: 'integer', description: 'Posición numérica en la grilla (menor aparece primero).' },
        destacado: { type: 'boolean', description: 'Si es true pasa a ser el PDF destacado principal.' },
        activo: { type: 'boolean', description: 'Si es true se publica en /pdfs (por defecto true).' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'editar_pdf',
    description:
      'Edita precio en ARS, título, slug, descripciones, portada o nombre de archivo de un PDF existente.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'UUID del PDF.' },
        slug: { type: 'string', description: 'Slug actual del PDF (alternativa a id).' },
        titulo: { type: 'string', description: 'Nuevo título.' },
        nuevo_slug: { type: 'string', description: 'Nuevo slug para /pdfs/<nuevo_slug>.' },
        descripcion_corta: { type: 'string', description: 'Nueva descripción corta.' },
        descripcion: { type: 'string', description: 'Nueva descripción completa.' },
        precio_ars: { type: 'number', description: 'Nuevo precio en ARS (> 0).' },
        portada_url: {
          type: ['string', 'null'],
          description: 'Nueva URL HTTPS de portada, o null para quitarla.',
        },
        archivo_nombre: { type: 'string', description: 'Nuevo nombre sugerido de descarga (.pdf).' },
        link_compra: {
          type: ['string', 'null'],
          description: 'Nuevo link externo de compra (URL HTTP/HTTPS pública), o null para quitarlo.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'ordenar_y_destacar_pdf',
    description:
      'Cambia el orden de aparición de uno o varios PDFs y/o define cuál es el PDF destacado que aparece primero en /pdfs.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'UUID del PDF a modificar.' },
        slug: { type: 'string', description: 'Slug del PDF a modificar (alternativa a id).' },
        orden: { type: 'integer', description: 'Nuevo orden numérico (menor = más arriba).' },
        destacado: { type: 'boolean', description: 'true para destacar este PDF, false para quitar destacado.' },
        unico_destacado: {
          type: 'boolean',
          description:
            'Si es true (por defecto) y destacado=true, quita el destacado de los demás PDFs automáticamente.',
        },
        orden_lista: {
          type: 'array',
          description: 'Reordenamiento masivo: lista de { slug, orden }.',
          items: {
            type: 'object',
            required: ['slug', 'orden'],
            properties: {
              slug: { type: 'string' },
              orden: { type: 'integer' },
            },
            additionalProperties: false,
          },
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'activar_o_desactivar_pdf',
    description: 'Activa o desactiva un PDF en la tienda /pdfs (si está inactivo no se muestra ni se puede comprar).',
    inputSchema: {
      type: 'object',
      required: ['activo'],
      properties: {
        id: { type: 'string', description: 'UUID del PDF.' },
        slug: { type: 'string', description: 'Slug del PDF (alternativa a id).' },
        activo: { type: 'boolean', description: 'true para activar, false para desactivar.' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'listar_banners',
    description: 'Devuelve todos los banners configurados de la tienda /pdfs (cinta_superior, hero, footer_cta).',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'cambiar_banner',
    description:
      'Crea o actualiza un banner de la tienda /pdfs (hero principal, cinta_superior o footer_cta).',
    inputSchema: {
      type: 'object',
      properties: {
        ubicacion: {
          type: 'string',
          enum: ['hero', 'cinta_superior', 'footer_cta'],
          description: 'Ubicación del banner (por defecto hero).',
        },
        badge: { type: 'string', description: 'Etiqueta superior corta (ej. LANZAMIENTO · 2026).' },
        titulo: { type: 'string', description: 'Titular principal del banner.' },
        subtitulo: { type: 'string', description: 'Bajada o texto de apoyo.' },
        cta_texto: { type: 'string', description: 'Texto del botón CTA (opcional).' },
        cta_url: { type: 'string', description: 'Link o ancla del CTA (ej. #destacado o /pdfs/mi-guia).' },
        imagen_url: {
          type: ['string', 'null'],
          description: 'URL HTTPS de imagen de fondo/banner, o null para quitarla.',
        },
        activo: { type: 'boolean', description: 'Mostrar u ocultar este banner.' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'listar_ventas',
    description:
      'Lista las órdenes de compra registradas en la base de datos con resumen de facturación en ARS, descargas y atribución UTM para campañas de Meta.',
    inputSchema: {
      type: 'object',
      properties: {
        estado: {
          type: 'string',
          enum: ['all', 'approved', 'pending', 'in_process', 'rejected', 'cancelled', 'refunded'],
          description: 'Filtrar por estado de orden (por defecto all).',
        },
        slug: { type: 'string', description: 'Filtrar por slug de un PDF específico.' },
        desde: { type: 'string', description: 'Fecha ISO mínima (ej. 2026-12-01T00:00:00Z).' },
        hasta: { type: 'string', description: 'Fecha ISO máxima.' },
        limite: { type: 'integer', description: 'Cantidad máxima de resultados (1 a 200, defecto 50).' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'obtener_links_pdfs',
    description:
      'Devuelve el link directo de venta (/pdfs/<slug>) de cada PDF y el link principal de la tienda /pdfs, con opción de agregar UTMs listos para anuncios de Meta.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Opcional: filtrar a un único PDF por slug.' },
        utm_campaign: {
          type: 'string',
          description: 'Opcional: nombre de campaña para generar URLs con UTMs de Meta Ads.',
        },
        utm_content: {
          type: 'string',
          description: 'Opcional: nombre del creativo para utm_content.',
        },
      },
      additionalProperties: false,
    },
  },
];

function buildProductLinks(siteUrl, slug, utmCampaign, utmContent) {
  const direct = `${siteUrl}/pdfs/${slug}`;
  if (!utmCampaign) {
    return { link_directo: direct };
  }
  const params = new URLSearchParams({
    utm_source: 'meta',
    utm_medium: 'paid',
    utm_campaign: utmCampaign,
  });
  if (utmContent) params.set('utm_content', utmContent);
  return {
    link_directo: direct,
    link_meta_ads: `${direct}?${params.toString()}`,
  };
}

function summarizeProductForMcp(product, siteUrl) {
  return {
    id: product.id,
    titulo: product.titulo,
    slug: product.slug,
    descripcion_corta: product.descripcion_corta || '',
    descripcion: product.descripcion || '',
    precio_ars: Number(product.precio_ars),
    portada_url: product.portada_url || null,
    archivo_key: product.archivo_key,
    archivo_nombre: product.archivo_nombre || null,
    archivo_tamano_bytes: product.archivo_tamano_bytes != null ? Number(product.archivo_tamano_bytes) : null,
    link_compra: product.link_compra || null,
    orden: Number(product.orden || 0),
    destacado: Boolean(product.destacado),
    activo: Boolean(product.activo),
    link_directo: `${siteUrl}/pdfs/${product.slug}`,
    updated_at: product.updated_at || null,
  };
}

async function resolveProductTarget(args) {
  const id = args.id ? String(args.id).trim() : null;
  const slug = args.slug ? String(args.slug).trim().toLowerCase() : null;
  if (!id && !slug) {
    throw new Error('Debés indicar `id` o `slug` del PDF.');
  }
  const product = await getProductByIdOrSlug({ id, slug });
  if (!product) {
    throw new Error(`No se encontró ningún PDF con ${id ? `id="${id}"` : `slug="${slug}"`}.`);
  }
  return product;
}

async function executeTool(name, args = {}, { siteUrl }) {
  switch (name) {
    case 'listar_pdfs': {
      const all = await listAllProducts();
      const items = args.solo_activos ? all.filter((p) => p.activo) : all;
      return {
        tienda_url: `${siteUrl}/pdfs`,
        total: items.length,
        productos: items.map((p) => summarizeProductForMcp(p, siteUrl)),
      };
    }

    case 'subir_pdf': {
      const titulo = String(args.titulo || '').trim();
      if (titulo.length < 2) {
        throw new Error('El campo `titulo` es obligatorio (mínimo 2 caracteres).');
      }

      const precioArs = normalizePriceArs(args.precio_ars);
      if (!precioArs) {
        throw new Error('El campo `precio_ars` debe ser un número mayor a 0.');
      }

      const slug = args.slug ? slugify(args.slug) : slugify(titulo);
      if (!isValidSlug(slug)) {
        throw new Error('No se pudo generar un slug válido. Usá solo letras minúsculas, números y guiones.');
      }

      if (args.portada_url && !isSafeHttpUrl(args.portada_url)) {
        throw new Error('`portada_url` debe ser una URL HTTP/HTTPS pública válida.');
      }

      let linkCompra = undefined;
      if (Object.prototype.hasOwnProperty.call(args, 'link_compra')) {
        if (args.link_compra === null || String(args.link_compra).trim() === '') {
          linkCompra = null;
        } else {
          const cleanLink = String(args.link_compra).trim();
          if (!isSafeHttpUrl(cleanLink)) {
            throw new Error('`link_compra` debe ser una URL HTTP/HTTPS pública válida.');
          }
          linkCompra = cleanLink;
        }
      }

      let archivoNombre = args.archivo_nombre ? sanitizeFilename(args.archivo_nombre, slug) : null;
      let archivoKey = '';
      let archivoTamanoBytes = null;
      let uploadInstructions = null;

      if (args.pdf_base64) {
        archivoNombre = archivoNombre || sanitizeFilename(null, slug);
        archivoKey = buildPrivatePdfKey(slug, archivoNombre);
        const cleanB64 = String(args.pdf_base64).replace(/^data:application\/pdf;base64,/i, '').trim();
        const buffer = Buffer.from(cleanB64, 'base64');
        const uploaded = await uploadPrivatePdf({ key: archivoKey, buffer, filename: archivoNombre });
        archivoTamanoBytes = uploaded.bytes;
      } else if (args.pdf_source_url) {
        if (!isSafeHttpUrl(args.pdf_source_url)) {
          throw new Error('`pdf_source_url` debe ser una URL HTTP/HTTPS pública válida.');
        }
        archivoNombre = archivoNombre || sanitizeFilename(null, slug);
        archivoKey = buildPrivatePdfKey(slug, archivoNombre);
        const fetched = await fetch(args.pdf_source_url);
        if (!fetched.ok) {
          throw new Error(`No se pudo descargar el PDF desde pdf_source_url (HTTP ${fetched.status}).`);
        }
        const arrayBuf = await fetched.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);
        const uploaded = await uploadPrivatePdf({ key: archivoKey, buffer, filename: archivoNombre });
        archivoTamanoBytes = uploaded.bytes;
      } else if (args.solo_generar_url_subida) {
        archivoNombre = archivoNombre || sanitizeFilename(null, slug);
        archivoKey = buildPrivatePdfKey(slug, archivoNombre);
        uploadInstructions = await createPresignedUploadUrl({ key: archivoKey, expiresInSeconds: 900 });
      } else if (!linkCompra) {
        throw new Error(
          'Indicá `pdf_base64`, `pdf_source_url`, `solo_generar_url_subida: true` o un `link_compra` externo.'
        );
      }

      let portadaUrl = args.portada_url ? String(args.portada_url).trim() : null;
      if (!portadaUrl && args.portada_base64) {
        const rawCover = String(args.portada_base64).replace(/^data:image\/[a-z+]+;base64,/i, '').trim();
        const coverBuf = Buffer.from(rawCover, 'base64');
        const coverUploaded = await uploadPublicCover({
          slug,
          buffer: coverBuf,
          contentType: args.portada_content_type || 'image/webp',
        });
        portadaUrl = coverUploaded.url;
      }

      const saved = await upsertProduct({
        titulo,
        slug,
        descripcionCorta: String(args.descripcion_corta || '').trim(),
        descripcion: String(args.descripcion || '').trim(),
        precioArs,
        portadaUrl,
        archivoKey,
        archivoNombre,
        archivoTamanoBytes,
        linkCompra,
        orden: Number.isInteger(args.orden) ? args.orden : 0,
        destacado: Boolean(args.destacado),
        activo: args.activo === undefined ? !args.solo_generar_url_subida : Boolean(args.activo),
      });

      const result = {
        ok: true,
        producto: summarizeProductForMcp(saved, siteUrl),
      };

      if (uploadInstructions) {
        result.subida_pendiente = {
          ...uploadInstructions,
          nota:
            'Subí el archivo binario con HTTP PUT a `upload_url` (Content-Type: application/pdf) antes de 15 minutos y luego activá el producto si quedó en activo=false.',
        };
      }

      return result;
    }

    case 'editar_pdf': {
      const target = await resolveProductTarget(args);
      const patch = {};

      if (args.titulo !== undefined) {
        const cleanTitle = String(args.titulo).trim();
        if (cleanTitle.length < 2) throw new Error('`titulo` debe tener al menos 2 caracteres.');
        patch.titulo = cleanTitle;
      }
      if (args.nuevo_slug !== undefined) {
        const cleanSlug = slugify(args.nuevo_slug);
        if (!isValidSlug(cleanSlug)) throw new Error('`nuevo_slug` inválido.');
        patch.slug = cleanSlug;
      }
      if (args.descripcion_corta !== undefined) {
        patch.descripcion_corta = String(args.descripcion_corta).trim();
      }
      if (args.descripcion !== undefined) {
        patch.descripcion = String(args.descripcion).trim();
      }
      if (args.precio_ars !== undefined) {
        const price = normalizePriceArs(args.precio_ars);
        if (!price) throw new Error('`precio_ars` debe ser mayor a 0.');
        patch.precio_ars = price;
      }
      if (Object.prototype.hasOwnProperty.call(args, 'portada_url')) {
        if (args.portada_url === null || args.portada_url === '') {
          patch.portada_url = null;
        } else {
          if (!isSafeHttpUrl(args.portada_url)) {
            throw new Error('`portada_url` debe ser una URL HTTP/HTTPS pública válida.');
          }
          patch.portada_url = String(args.portada_url).trim();
        }
      }
      if (args.archivo_nombre !== undefined) {
        patch.archivo_nombre = sanitizeFilename(args.archivo_nombre, target.slug);
      }
      if (Object.prototype.hasOwnProperty.call(args, 'link_compra')) {
        if (args.link_compra === null || String(args.link_compra).trim() === '') {
          patch.link_compra = null;
        } else {
          const cleanLink = String(args.link_compra).trim();
          if (!isSafeHttpUrl(cleanLink)) {
            throw new Error('`link_compra` debe ser una URL HTTP/HTTPS pública válida.');
          }
          patch.link_compra = cleanLink;
        }
      }

      if (Object.keys(patch).length === 0) {
        throw new Error('No enviaste ningún campo para actualizar.');
      }

      const updated = await updateProductFields(target.id, patch);
      return {
        ok: true,
        producto: summarizeProductForMcp(updated, siteUrl),
      };
    }

    case 'ordenar_y_destacar_pdf': {
      const updatedItems = [];

      if (Array.isArray(args.orden_lista) && args.orden_lista.length > 0) {
        for (const entry of args.orden_lista) {
          const item = await getProductByIdOrSlug({ slug: String(entry.slug || '').trim().toLowerCase() });
          if (!item) {
            throw new Error(`No existe el PDF con slug "${entry.slug}".`);
          }
          const ordenNum = Number(entry.orden);
          if (!Number.isInteger(ordenNum)) {
            throw new Error(`El orden para "${entry.slug}" debe ser un entero.`);
          }
          const saved = await updateProductFields(item.id, { orden: ordenNum });
          updatedItems.push(summarizeProductForMcp(saved, siteUrl));
        }
      }

      if (args.id || args.slug) {
        const target = await resolveProductTarget(args);
        const patch = {};
        if (args.orden !== undefined) {
          if (!Number.isInteger(Number(args.orden))) {
            throw new Error('`orden` debe ser un número entero.');
          }
          patch.orden = Number(args.orden);
        }
        if (args.destacado !== undefined) {
          patch.destacado = Boolean(args.destacado);
        }
        if (Object.keys(patch).length === 0 && updatedItems.length === 0) {
          throw new Error('Indicá `orden`, `destacado` o `orden_lista`.');
        }
        if (patch.destacado === true && args.unico_destacado !== false) {
          await clearOtherFeatured(target.id);
        }
        if (Object.keys(patch).length > 0) {
          const saved = await updateProductFields(target.id, patch);
          updatedItems.push(summarizeProductForMcp(saved, siteUrl));
        }
      }

      if (updatedItems.length === 0) {
        throw new Error('Indicá `id`/`slug` o `orden_lista` para ordenar o destacar.');
      }

      return {
        ok: true,
        actualizados: updatedItems,
      };
    }

    case 'activar_o_desactivar_pdf': {
      const target = await resolveProductTarget(args);
      if (typeof args.activo !== 'boolean') {
        throw new Error('El campo `activo` es obligatorio y debe ser booleano (true/false).');
      }
      const updated = await updateProductFields(target.id, { activo: args.activo });
      return {
        ok: true,
        producto: summarizeProductForMcp(updated, siteUrl),
      };
    }

    case 'listar_banners': {
      const banners = await listBanners({ onlyActive: false });
      return {
        total: banners.length,
        banners,
      };
    }

    case 'cambiar_banner': {
      const ubicacion = args.ubicacion || 'hero';
      if (!['hero', 'cinta_superior', 'footer_cta'].includes(ubicacion)) {
        throw new Error('`ubicacion` debe ser hero, cinta_superior o footer_cta.');
      }
      if (args.imagen_url && !isSafeHttpUrl(args.imagen_url)) {
        throw new Error('`imagen_url` debe ser una URL HTTP/HTTPS pública válida.');
      }
      if (args.cta_url) {
        const cleanCta = String(args.cta_url).trim();
        const isAllowed =
          cleanCta.startsWith('#') || cleanCta.startsWith('/') || isSafeHttpUrl(cleanCta);
        if (!isAllowed) {
          throw new Error('`cta_url` debe empezar con #, / o https://.');
        }
      }

      const saved = await upsertBanner({
        ubicacion,
        badge: args.badge,
        titulo: args.titulo,
        subtitulo: args.subtitulo,
        ctaTexto: args.cta_texto,
        ctaUrl: args.cta_url,
        imagenUrl: Object.prototype.hasOwnProperty.call(args, 'imagen_url') ? args.imagen_url : undefined,
        activo: args.activo,
      });

      return { ok: true, banner: saved };
    }

    case 'listar_ventas': {
      const orders = await listSalesOrders({
        estado: args.estado || 'all',
        slug: args.slug ? String(args.slug).trim().toLowerCase() : null,
        desde: args.desde || null,
        hasta: args.hasta || null,
        limite: args.limite || 50,
      });

      const approved = orders.filter((o) => o.estado === 'approved');
      const facturacionArs = approved.reduce((acc, o) => acc + Number(o.monto_ars || 0), 0);
      const descargasTotales = orders.reduce((acc, o) => acc + Number(o.descargas_realizadas || 0), 0);

      const porCampana = {};
      for (const o of approved) {
        const key = o.utm_campaign || '(directo / sin utm_campaign)';
        if (!porCampana[key]) {
          porCampana[key] = { ventas: 0, facturacion_ars: 0 };
        }
        porCampana[key].ventas += 1;
        porCampana[key].facturacion_ars += Number(o.monto_ars || 0);
      }

      return {
        resumen: {
          total_ordenes: orders.length,
          ordenes_aprobadas: approved.length,
          facturacion_ars: Math.round(facturacionArs * 100) / 100,
          descargas_totales: descargasTotales,
          por_campana: porCampana,
        },
        ordenes: orders.map((o) => ({
          id: o.id,
          estado: o.estado,
          producto_titulo: o.producto_titulo,
          producto_slug: o.producto_slug,
          monto_ars: Number(o.monto_ars),
          comprador_email: o.comprador_email || null,
          comprador_nombre: o.comprador_nombre || null,
          mp_payment_id: o.mp_payment_id || null,
          descargas_realizadas: Number(o.descargas_realizadas || 0),
          descargas_max: Number(o.descargas_max || 5),
          descarga_expira_en: o.descarga_expira_en || null,
          utm_source: o.utm_source || null,
          utm_campaign: o.utm_campaign || null,
          utm_content: o.utm_content || null,
          pagado_en: o.pagado_en || null,
          created_at: o.created_at,
        })),
      };
    }

    case 'obtener_links_pdfs': {
      const all = await listAllProducts();
      const filtered = args.slug
        ? all.filter((p) => p.slug === String(args.slug).trim().toLowerCase())
        : all;

      const storeUrl = `${siteUrl}/pdfs`;
      const storeMetaUrl = args.utm_campaign
        ? `${storeUrl}?${new URLSearchParams({
            utm_source: 'meta',
            utm_medium: 'paid',
            utm_campaign: args.utm_campaign,
            ...(args.utm_content ? { utm_content: args.utm_content } : {}),
          }).toString()}`
        : undefined;

      return {
        tienda_url: storeUrl,
        ...(storeMetaUrl ? { tienda_meta_ads_url: storeMetaUrl } : {}),
        nota: 'Estos son los links directos de venta (la sección /pdfs es noindex y oculta del menú). Los PDFs nunca tienen link de descarga pública.',
        pdfs: filtered.map((p) => ({
          titulo: p.titulo,
          slug: p.slug,
          precio_ars: Number(p.precio_ars),
          activo: Boolean(p.activo),
          destacado: Boolean(p.destacado),
          ...buildProductLinks(siteUrl, p.slug, args.utm_campaign, args.utm_content),
        })),
      };
    }

    default: {
      const err = new Error(`Herramienta desconocida: ${name}`);
      err.rpcCode = -32601;
      throw err;
    }
  }
}

/**
 * Procesa un único mensaje JSON-RPC 2.0 del protocolo MCP (Streamable HTTP).
 * Devuelve `null` si es una notificación (sin `id`).
 */
export async function handleMcpRpcMessage(message, context) {
  if (!message || typeof message !== 'object' || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    return {
      jsonrpc: '2.0',
      id: message?.id ?? null,
      error: { code: -32600, message: 'Solicitud JSON-RPC 2.0 inválida.' },
    };
  }

  const isNotification = !Object.prototype.hasOwnProperty.call(message, 'id');
  const id = message.id;

  if (message.method === 'notifications/initialized' || message.method === 'notifications/cancelled') {
    return null;
  }

  if (message.method === 'initialize') {
    const requestedVersion = message.params?.protocolVersion;
    const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requestedVersion)
      ? requestedVersion
      : SUPPORTED_PROTOCOL_VERSIONS[0];

    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion,
        capabilities: {
          tools: { listChanged: false },
        },
        serverInfo: SERVER_INFO,
        instructions:
          'Servidor MCP de la tienda de PDFs de Guillermo Ramírez. Usá estas herramientas para subir PDFs privados, editar precios/textos, ordenar y destacar, activar/desactivar, cambiar banners, revisar ventas y obtener links directos para anuncios de Meta.',
      },
    };
  }

  if (message.method === 'ping') {
    return isNotification ? null : { jsonrpc: '2.0', id, result: {} };
  }

  if (message.method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        tools: MCP_TOOLS,
      },
    };
  }

  if (message.method === 'tools/call') {
    const toolName = message.params?.name;
    const toolArgs = message.params?.arguments || {};

    if (!toolName || typeof toolName !== 'string') {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: 'Falta `params.name` en tools/call.' },
      };
    }

    try {
      const data = await executeTool(toolName, toolArgs, context);
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          structuredContent: data,
          isError: false,
        },
      };
    } catch (err) {
      if (err.rpcCode) {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: err.rpcCode, message: err.message },
        };
      }
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify({ ok: false, error: err.message }, null, 2) }],
          isError: true,
        },
      };
    }
  }

  if (isNotification) return null;

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Método MCP no soportado: ${message.method}` },
  };
}
