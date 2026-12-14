import { getProductBySlug, createOrder, setOrderPreferenceId } from './_lib/db.js';
import { createCheckoutPreference } from './_lib/mercadopago.js';
import { randomTokenHex, sha256Hex } from './_lib/crypto.js';
import { getDownloadConfig, getSiteUrl } from './_lib/env.js';
import { isValidSlug, parseJsonBody, sendNoStoreJson } from './_lib/http.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * POST /api/checkout
 * Crea una orden en estado `pending` en la base de datos y genera una preferencia de
 * Mercado Pago Checkout Pro usando SIEMPRE el precio real de la base de datos.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendNoStoreJson(res, 405, { error: 'Método no permitido.' });
  }

  let body;
  try {
    body = await parseJsonBody(req);
  } catch (err) {
    return sendNoStoreJson(res, err.statusCode || 400, { error: 'Cuerpo JSON inválido.' });
  }

  const slug = String(body.slug || '').trim().toLowerCase();
  if (!isValidSlug(slug)) {
    return sendNoStoreJson(res, 400, { error: 'Slug de PDF inválido.' });
  }

  const email = body.email ? String(body.email).trim().toLowerCase().slice(0, 200) : null;
  if (email && !EMAIL_REGEX.test(email)) {
    return sendNoStoreJson(res, 400, { error: 'Ingresá un correo electrónico válido.' });
  }

  const nombre = body.nombre ? String(body.nombre).trim().slice(0, 120) : null;
  const rawAttr = body.atribucion && typeof body.atribucion === 'object' ? body.atribucion : {};
  const atribucion = {
    utm_source: rawAttr.utm_source ? String(rawAttr.utm_source).slice(0, 200) : null,
    utm_medium: rawAttr.utm_medium ? String(rawAttr.utm_medium).slice(0, 200) : null,
    utm_campaign: rawAttr.utm_campaign ? String(rawAttr.utm_campaign).slice(0, 200) : null,
    utm_content: rawAttr.utm_content ? String(rawAttr.utm_content).slice(0, 200) : null,
    fbclid: rawAttr.fbclid ? String(rawAttr.fbclid).slice(0, 200) : null,
  };

  try {
    const product = await getProductBySlug(slug, { onlyActive: true });
    if (!product) {
      return sendNoStoreJson(res, 404, { error: 'Este PDF no existe o no está activo para la venta.' });
    }

    const { maxDownloads } = getDownloadConfig();
    const orderAccessToken = randomTokenHex(32);
    const accessTokenHash = sha256Hex(orderAccessToken);

    const order = await createOrder({
      productoId: product.id,
      productoTitulo: product.titulo,
      productoSlug: product.slug,
      montoArs: Number(product.precio_ars),
      compradorEmail: email,
      compradorNombre: nombre,
      accessTokenHash,
      descargasMax: maxDownloads,
      atribucion,
    });

    const siteUrl = getSiteUrl(req);
    const pref = await createCheckoutPreference({
      orderId: order.id,
      orderAccessToken,
      product,
      siteUrl,
      buyerEmail: email,
      buyerName: nombre,
    });

    await setOrderPreferenceId(order.id, pref.id);

    return sendNoStoreJson(res, 200, {
      order_id: order.id,
      preference_id: pref.id,
      checkout_url: pref.checkout_url,
      mock: Boolean(pref.mock),
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return sendNoStoreJson(res, status, {
      error: status < 500 || status === 502 || status === 503 ? err.message : 'No se pudo iniciar el pago.',
    });
  }
}
