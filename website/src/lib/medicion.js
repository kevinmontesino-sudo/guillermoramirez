/* Medición de la web: Píxel de Meta, Google Analytics 4 y conversiones de
   Google Ads.

   Reglas:
   - No se carga NADA de terceros hasta que la persona acepta las cookies.
   - Si faltan los IDs en las variables de entorno, todo queda apagado y la
     web funciona igual (sirve para desarrollo y para antes de tener cuentas).
   - Cada conversión lleva un event_id; más adelante la API de Conversiones
     (servidor) usa el mismo para que Meta no cuente dos veces.

   Variables (se cargan en .env.local y en Vercel):
     VITE_META_PIXEL_ID       ID del píxel de Meta
     VITE_GA4_ID              ID de medición de Analytics, formato G-XXXXXXX
     VITE_GADS_ID             ID de Google Ads, formato AW-XXXXXXXXX
     VITE_GADS_LEAD_LABEL     etiqueta de la conversión "consulta" de Google Ads
*/

const PIXEL_ID = import.meta.env.VITE_META_PIXEL_ID || '';
const GA4_ID = import.meta.env.VITE_GA4_ID || '';
const GADS_ID = import.meta.env.VITE_GADS_ID || '';
const GADS_LEAD_LABEL = import.meta.env.VITE_GADS_LEAD_LABEL || '';

const CLAVE_CONSENTIMIENTO = 'cookies-consentimiento';
const CLAVE_ATRIBUCION = 'atribucion-primera-visita';
const EVENTO_CONSENTIMIENTO = 'consentimiento-cambio';

export const hayMedicion = Boolean(PIXEL_ID || GA4_ID || GADS_ID);

/* ---------- Consentimiento ---------- */

export function leerConsentimiento() {
  try {
    return localStorage.getItem(CLAVE_CONSENTIMIENTO); // 'si' | 'no' | null
  } catch {
    return null;
  }
}

export function guardarConsentimiento(valor) {
  try {
    localStorage.setItem(CLAVE_CONSENTIMIENTO, valor);
  } catch {
    /* modo privado: se pregunta de nuevo la próxima vez */
  }
  window.dispatchEvent(new Event(EVENTO_CONSENTIMIENTO));
}

/* Retirar el consentimiento: borra la respuesta y recarga, así lo ya cargado
   de Meta y Google se va y el aviso vuelve a preguntar. */
export function retirarConsentimiento() {
  try {
    localStorage.removeItem(CLAVE_CONSENTIMIENTO);
  } catch {
    /* sin almacenamiento: nada que borrar */
  }
  window.location.reload();
}

export function alCambiarConsentimiento(fn) {
  window.addEventListener(EVENTO_CONSENTIMIENTO, fn);
  return () => window.removeEventListener(EVENTO_CONSENTIMIENTO, fn);
}

/* ---------- Origen de cada visita (UTMs, fbclid, gclid) ----------
   Se guarda solo la primera visita de la sesión y solo viaja con el
   formulario que la persona decide enviar. Va en sessionStorage, no en
   una cookie, y no depende de los anuncios. */

const PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid'];

export function capturarAtribucion() {
  try {
    if (sessionStorage.getItem(CLAVE_ATRIBUCION)) return;
    const q = new URLSearchParams(window.location.search);
    const datos = { pagina_entrada: window.location.pathname };
    PARAMS.forEach((p) => {
      const v = q.get(p);
      if (v) datos[p] = v.slice(0, 200);
    });
    if (document.referrer) {
      try {
        const ref = new URL(document.referrer);
        if (ref.host !== window.location.host) datos.referente = ref.host;
      } catch {
        /* referrer inválido: se ignora */
      }
    }
    sessionStorage.setItem(CLAVE_ATRIBUCION, JSON.stringify(datos));
  } catch {
    /* sin almacenamiento: no hay atribución, nada se rompe */
  }
}

export function leerAtribucion() {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE_ATRIBUCION) || '{}');
  } catch {
    return {};
  }
}

/* Inserta una fila sumando el origen de la visita. Si la tabla todavía no
   tiene esas columnas, reintenta sin ellas: guardar el contacto es lo
   primero, la atribución es un extra. */
export async function insertarConOrigen(supabase, tabla, fila) {
  const origen = leerAtribucion();
  if (Object.keys(origen).length > 0) {
    const res = await supabase.from(tabla).insert({ ...fila, ...origen });
    const sinColumna =
      res.error &&
      (['PGRST204', '42703'].includes(res.error.code) || /column/i.test(res.error.message || ''));
    if (!sinColumna) return res;
  }
  return supabase.from(tabla).insert(fila);
}

/* ---------- Carga de los scripts (solo con consentimiento) ---------- */

let cargado = false;

function cargarMeta() {
  if (!PIXEL_ID || window.fbq) return;
  /* Código base oficial del píxel de Meta */
  /* eslint-disable */
  (function (f, b, e, v, n, t, s) {
    if (f.fbq) return;
    n = f.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    };
    if (!f._fbq) f._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = '2.0';
    n.queue = [];
    t = b.createElement(e);
    t.async = true;
    t.src = v;
    s = b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t, s);
  })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  /* eslint-enable */
  window.fbq('init', PIXEL_ID);
}

function cargarGoogle() {
  const principal = GA4_ID || GADS_ID;
  if (!principal || window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  window.gtag('js', new Date());
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${principal}`;
  document.head.appendChild(s);
  /* GA4 y Google Ads comparten la misma etiqueta. El page_view lo mandamos
     nosotros en cada cambio de ruta (es una SPA), por eso send_page_view: false. */
  if (GA4_ID) window.gtag('config', GA4_ID, { send_page_view: false });
  if (GADS_ID) window.gtag('config', GADS_ID, { send_page_view: false });
}

/* Devuelve true si con el consentimiento actual ya está todo cargado. */
export function activarMedicion() {
  if (leerConsentimiento() !== 'si' || !hayMedicion) return false;
  if (!cargado) {
    cargarMeta();
    cargarGoogle();
    cargado = true;
  }
  return true;
}

/* ---------- Eventos ---------- */

export function paginaVista(ruta) {
  if (!activarMedicion()) return;
  if (window.fbq) window.fbq('track', 'PageView');
  if (window.gtag && GA4_ID) {
    window.gtag('event', 'page_view', {
      page_path: ruta,
      page_location: window.location.href,
      page_title: document.title,
    });
  }
}

function nuevoId() {
  return window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/* Una consulta o una descarga. Devuelve el event_id usado. */
export function rastrearLead(nombreContenido) {
  const eventId = nuevoId();
  if (!activarMedicion()) return eventId;
  if (window.fbq) {
    window.fbq('track', 'Lead', { content_name: nombreContenido }, { eventID: eventId });
  }
  if (window.gtag) {
    if (GA4_ID) window.gtag('event', 'generate_lead', { content_name: nombreContenido });
    if (GADS_ID && GADS_LEAD_LABEL) {
      window.gtag('event', 'conversion', {
        send_to: `${GADS_ID}/${GADS_LEAD_LABEL}`,
        transaction_id: eventId,
      });
    }
  }
  return eventId;
}

/* Clic en un botón de contacto (WhatsApp, cuando exista). */
export function rastrearContacto(origen) {
  const eventId = nuevoId();
  if (!activarMedicion()) return eventId;
  if (window.fbq) window.fbq('track', 'Contact', { content_name: origen }, { eventID: eventId });
  if (window.gtag && GA4_ID) window.gtag('event', 'contact', { content_name: origen });
  return eventId;
}
