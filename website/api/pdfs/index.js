import { listActiveProducts, listBanners } from '../_lib/db.js';
import { sendJson, serializePublicProduct } from '../_lib/http.js';

/**
 * GET /api/pdfs
 * Devuelve banners activos y catálogo público de PDFs activos
 * (destacado primero, luego orden ascendente).
 * Nunca expone `archivo_key` ni enlaces de descarga.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { error: 'Método no permitido.' });
  }

  try {
    const [products, banners] = await Promise.all([
      listActiveProducts(),
      listBanners({ onlyActive: true }),
    ]);

    const bannerMap = {};
    for (const b of banners) {
      bannerMap[b.ubicacion] = {
        ubicacion: b.ubicacion,
        badge: b.badge || '',
        titulo: b.titulo || '',
        subtitulo: b.subtitulo || '',
        cta_texto: b.cta_texto || '',
        cta_url: b.cta_url || '',
        imagen_url: b.imagen_url || null,
        activo: Boolean(b.activo),
      };
    }

    return sendJson(
      res,
      200,
      {
        banners: bannerMap,
        productos: products.map(serializePublicProduct),
      },
      { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' }
    );
  } catch (err) {
    const status = err.statusCode || 500;
    return sendJson(res, status, {
      error: status === 503 ? err.message : 'No se pudo cargar el catálogo de PDFs.',
    });
  }
}
