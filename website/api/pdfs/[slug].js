import { getProductBySlug, listBanners } from '../_lib/db.js';
import { getQueryParam, isValidSlug, sendJson, serializePublicProduct } from '../_lib/http.js';

/**
 * GET /api/pdfs/:slug
 * Devuelve el detalle público de un PDF activo por slug.
 * Nunca expone `archivo_key`.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { error: 'Método no permitido.' });
  }

  const slug = (getQueryParam(req, 'slug') || '').trim().toLowerCase();
  if (!isValidSlug(slug)) {
    return sendJson(res, 400, { error: 'Slug de producto inválido.' });
  }

  try {
    const [product, banners] = await Promise.all([
      getProductBySlug(slug, { onlyActive: true }),
      listBanners({ onlyActive: true }),
    ]);

    if (!product) {
      return sendJson(res, 404, { error: 'No encontramos este PDF o ya no está disponible.' });
    }

    const cinta = banners.find((b) => b.ubicacion === 'cinta_superior') || null;

    return sendJson(
      res,
      200,
      {
        producto: serializePublicProduct(product),
        cinta_superior: cinta
          ? {
              badge: cinta.badge || '',
              titulo: cinta.titulo || '',
              activo: Boolean(cinta.activo),
            }
          : null,
      },
      { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' }
    );
  } catch (err) {
    const status = err.statusCode || 500;
    return sendJson(res, status, {
      error: status === 503 ? err.message : 'No se pudo cargar el detalle del PDF.',
    });
  }
}
