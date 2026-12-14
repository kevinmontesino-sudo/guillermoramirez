import {
  activarMedicion,
  enviarEventoMetaCapi,
  leerAtribucion,
  leerConsentimiento,
} from './medicion';
import { MOCK_BANNERS, MOCK_PRODUCTOS } from '../data/tiendaPdfsMock';

const ARS_FORMATTER = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatPrecioArs(monto) {
  const num = Number(monto || 0);
  if (!Number.isFinite(num)) return '$0';
  const hasCents = Math.round(num * 100) % 100 !== 0;
  if (hasCents) {
    return `$${new Intl.NumberFormat('es-AR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num)}`;
  }
  return `$${ARS_FORMATTER.format(Math.round(num))}`;
}

export function formatTamanoPdf(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export function formatFechaHoraAr(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

async function parseApiJson(res) {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return null;
  }
  return res.json().catch(() => null);
}

export async function fetchCatalogoPdfs() {
  try {
    const res = await fetch('/api/pdfs', { headers: { Accept: 'application/json' } });
    const data = await parseApiJson(res);
    if (res.ok && data && Array.isArray(data.productos)) {
      return {
        banners: data.banners || {},
        productos: data.productos,
        demoPreview: false,
      };
    }

    // En `vite dev` sin `vercel dev`, `/api/pdfs` devuelve 404/HTML: mostramos vista previa mock
    if (import.meta.env.DEV && (!data || res.status === 404)) {
      return {
        banners: MOCK_BANNERS,
        productos: MOCK_PRODUCTOS,
        demoPreview: true,
      };
    }

    throw new Error(data?.error || 'No se pudo cargar el catálogo de guías.');
  } catch (err) {
    if (import.meta.env.DEV && err instanceof TypeError) {
      return {
        banners: MOCK_BANNERS,
        productos: MOCK_PRODUCTOS,
        demoPreview: true,
      };
    }
    throw err;
  }
}

export async function fetchDetallePdf(slug) {
  try {
    const res = await fetch(`/api/pdfs/${encodeURIComponent(slug)}`, {
      headers: { Accept: 'application/json' },
    });
    const data = await parseApiJson(res);

    if (res.ok && data && data.producto) {
      return {
        producto: data.producto,
        cinta_superior: data.cinta_superior || null,
        demoPreview: false,
      };
    }

    if (import.meta.env.DEV && (!data || res.status === 404)) {
      const mock = MOCK_PRODUCTOS.find((p) => p.slug === slug);
      if (mock) {
        return {
          producto: mock,
          cinta_superior: MOCK_BANNERS.cinta_superior,
          demoPreview: true,
        };
      }
    }

    const error = new Error(data?.error || 'No encontramos este PDF.');
    error.status = res.status;
    throw error;
  } catch (err) {
    if (import.meta.env.DEV && err instanceof TypeError) {
      const mock = MOCK_PRODUCTOS.find((p) => p.slug === slug);
      if (mock) {
        return {
          producto: mock,
          cinta_superior: MOCK_BANNERS.cinta_superior,
          demoPreview: true,
        };
      }
    }
    throw err;
  }
}

export async function iniciarCheckoutPdf({ slug, email, nombre }) {
  const atribucion = leerAtribucion();
  const res = await fetch('/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      slug,
      email: email?.trim() || undefined,
      nombre: nombre?.trim() || undefined,
      atribucion,
    }),
  });

  const data = await parseApiJson(res);
  if (!res.ok || !data?.checkout_url) {
    throw new Error(
      data?.error ||
        'No pudimos conectar con Mercado Pago en este momento. Probá nuevamente en unos segundos.'
    );
  }
  if (data.order_id && email?.trim() && leerConsentimiento() === 'si') {
    try {
      sessionStorage.setItem(`pdf-checkout-email-${data.order_id}`, email.trim());
    } catch {
      /* sin sessionStorage */
    }
  }
  return data;
}

export async function consultarEstadoOrden({ orderId, token }) {
  const qs = new URLSearchParams({ order_id: orderId, t: token });
  const res = await fetch(`/api/orders/status?${qs.toString()}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  const data = await parseApiJson(res);
  if (!res.ok || !data) {
    const err = new Error(data?.error || 'No se pudo consultar el estado de tu compra.');
    err.status = res.status;
    throw err;
  }
  return data;
}

/**
 * Eventos de embudo para Meta Pixel, Meta CAPI (/api/meta-capi) y GA4.
 * Respeta estrictamente el consentimiento de cookies.
 * Para Purchase utiliza el id de la orden (`orderId`) como `event_id` en ambos canales.
 */
export function rastrearEventoTienda(
  tipo,
  { slug, titulo, precioArs, orderId, email, telefono } = {}
) {
  if (!activarMedicion()) return;

  const value = Number(precioArs || 0);
  const eventId =
    tipo === 'Purchase' && orderId
      ? String(orderId)
      : orderId
        ? `${tipo}-${orderId}`
        : `${tipo}-${slug || 'store'}-${Date.now()}`;

  if (tipo === 'ViewContent') {
    if (window.fbq) {
      window.fbq(
        'track',
        'ViewContent',
        {
          content_type: 'product',
          content_ids: slug ? [slug] : [],
          content_name: titulo || slug,
          value,
          currency: 'ARS',
        },
        { eventID: eventId }
      );
    }
    if (window.gtag) {
      window.gtag('event', 'view_item', {
        currency: 'ARS',
        value,
        items: [{ item_id: slug, item_name: titulo, price: value, quantity: 1 }],
      });
    }
  } else if (tipo === 'InitiateCheckout') {
    const customData = {
      content_type: 'product',
      content_ids: slug ? [slug] : [],
      content_name: titulo || slug,
      value,
      currency: 'ARS',
      num_items: 1,
    };
    if (window.fbq) {
      window.fbq('track', 'InitiateCheckout', customData, { eventID: eventId });
    }
    enviarEventoMetaCapi({
      eventName: 'InitiateCheckout',
      eventId,
      customData,
      userData: { email, telefono },
    });
    if (window.gtag) {
      window.gtag('event', 'begin_checkout', {
        currency: 'ARS',
        value,
        items: [{ item_id: slug, item_name: titulo, price: value, quantity: 1 }],
      });
    }
  } else if (tipo === 'Purchase') {
    const dedupKey = orderId ? `pdf-purchase-tracked-${orderId}` : null;
    let buyerEmail = email;
    try {
      if (dedupKey && sessionStorage.getItem(dedupKey)) return;
      if (dedupKey) sessionStorage.setItem(dedupKey, '1');
      if (!buyerEmail && orderId) {
        const storedEmail = sessionStorage.getItem(`pdf-checkout-email-${orderId}`);
        if (storedEmail) {
          buyerEmail = storedEmail;
          sessionStorage.removeItem(`pdf-checkout-email-${orderId}`);
        }
      }
    } catch {
      /* sin sessionStorage */
    }

    const customData = {
      content_type: 'product',
      content_ids: slug ? [slug] : [],
      content_name: titulo || slug,
      value,
      currency: 'ARS',
      num_items: 1,
      ...(orderId ? { order_id: String(orderId) } : {}),
    };

    if (window.fbq) {
      window.fbq('track', 'Purchase', customData, { eventID: eventId });
    }
    enviarEventoMetaCapi({
      eventName: 'Purchase',
      eventId,
      customData,
      userData: { email: buyerEmail, telefono },
    });
    if (window.gtag) {
      window.gtag('event', 'purchase', {
        transaction_id: orderId || eventId,
        currency: 'ARS',
        value,
        items: [{ item_id: slug, item_name: titulo, price: value, quantity: 1 }],
      });
    }
  }
}
