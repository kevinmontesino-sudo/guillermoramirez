import { supabase } from '../../../lib/supabase';

export const BUCKET_PDFS = 'pdfs-privados';
export const BUCKET_PORTADAS = 'portadas';

export const MAX_PDF_MB = 50;
export const MAX_PDF_BYTES = MAX_PDF_MB * 1024 * 1024;

export const MAX_PORTADA_MB = 5;
export const MAX_PORTADA_BYTES = MAX_PORTADA_MB * 1024 * 1024;

export const PORTADA_MIMES = ['image/png', 'image/jpeg', 'image/webp'];
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugify(texto = '') {
  return String(texto)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);
}

export function sanitizarNombreArchivo(nombreOriginal = '', extForzada = '') {
  const limpio = String(nombreOriginal || 'archivo').trim();
  const ultimoPunto = limpio.lastIndexOf('.');
  const baseRaw = ultimoPunto > 0 ? limpio.slice(0, ultimoPunto) : limpio;
  const extRaw = ultimoPunto > 0 ? limpio.slice(ultimoPunto + 1).toLowerCase() : '';

  const base = slugify(baseRaw) || 'archivo';
  const ext = (extForzada || extRaw).replace(/[^a-z0-9]/g, '');
  return ext ? `${base}.${ext}` : base;
}

export function validarArchivoPdf(file) {
  if (!file) return 'Elegí un archivo PDF.';
  const nombre = (file.name || '').toLowerCase();
  const esPdf = file.type === 'application/pdf' || (!file.type && nombre.endsWith('.pdf'));
  if (!esPdf || !nombre.endsWith('.pdf')) {
    return 'Solo se permiten archivos en formato PDF (.pdf).';
  }
  if (file.size <= 0) {
    return 'El archivo PDF está vacío.';
  }
  if (file.size > MAX_PDF_BYTES) {
    return `El PDF pesa más de ${MAX_PDF_MB} MB. Comprimilo antes de subirlo.`;
  }
  return null;
}

export function validarArchivoPortada(file) {
  if (!file) return 'Elegí una imagen para la portada.';
  const nombre = (file.name || '').toLowerCase();
  const extValida = /\.(png|jpe?g|webp)$/.test(nombre);
  const mimeValido = PORTADA_MIMES.includes(file.type);
  if (!mimeValido || !extValida) {
    return 'La imagen tiene que ser PNG, JPG o WebP.';
  }
  if (file.size <= 0) {
    return 'La imagen seleccionada está vacía.';
  }
  if (file.size > MAX_PORTADA_BYTES) {
    return `La imagen pesa más de ${MAX_PORTADA_MB} MB. Reducí su peso antes de subirla.`;
  }
  return null;
}

export function validarUrlBanner(url) {
  const valor = String(url || '').trim();
  if (!valor) return null;
  if (valor.startsWith('#') || valor.startsWith('/')) return null;
  if (/^https?:\/\/\S+$/i.test(valor)) return null;
  return 'La URL del botón tiene que empezar con /, # o https://';
}

export function esErrorTablaFaltante(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache')
  );
}

export function esErrorPermisos(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42501' ||
    msg.includes('row-level security') ||
    msg.includes('permission denied') ||
    msg.includes('not authorized')
  );
}

export function esErrorBucketFaltante(error) {
  if (!error) return false;
  const msg = String(error.message || '').toLowerCase();
  return msg.includes('bucket not found') || (msg.includes('bucket') && msg.includes('not found'));
}

export function formatearErrorSupabase(error, fallback = 'Ocurrió un error al hablar con Supabase.') {
  if (!error) return fallback;
  if (esErrorTablaFaltante(error)) {
    return 'Falta correr SUPABASE_EJECUTAR.sql en Supabase para crear las tablas de la Tienda de PDFs.';
  }
  if (esErrorBucketFaltante(error)) {
    return 'Faltan los buckets de Storage ("pdfs-privados" / "portadas"). Corré SUPABASE_EJECUTAR.sql en Supabase.';
  }
  if (esErrorPermisos(error)) {
    return 'Sin permisos para operar en la Tienda de PDFs. Verificá que tu mail esté cargado en la tabla equipo_admin (SUPABASE_EJECUTAR.sql).';
  }
  if (String(error.code) === '23505') {
    return 'Ya existe un registro con ese identificador o slug. Elegí otro distinto.';
  }
  return error.message || fallback;
}

/**
 * Sube un archivo a Supabase Storage reportando progreso real (0-100) vía XHR,
 * usando la sesión autenticada del usuario actual en el navegador.
 */
export async function subirArchivoConProgreso({
  bucket,
  path,
  file,
  contentType,
  upsert = false,
  onProgress,
}) {
  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

  if (!supabaseUrl || !supabaseAnonKey || !supabase) {
    throw new Error('Supabase no está configurado en este entorno.');
  }

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;
  if (sessionError || !accessToken) {
    throw new Error('Tu sesión venció. Volvé a iniciar sesión para subir archivos.');
  }

  const encodedPath = path
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const endpoint = `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.setRequestHeader('apikey', supabaseAnonKey);
    xhr.setRequestHeader('Content-Type', contentType || file.type || 'application/octet-stream');
    xhr.setRequestHeader('x-upsert', upsert ? 'true' : 'false');
    xhr.setRequestHeader('cache-control', '3600');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        if (typeof onProgress === 'function') onProgress(100);
        resolve({ path });
        return;
      }

      let detalle = '';
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        detalle = parsed.message || parsed.error || '';
      } catch {
        detalle = xhr.responseText || '';
      }

      const lower = detalle.toLowerCase();
      if (lower.includes('bucket')) {
        reject(
          new Error(
            `Falta crear el bucket "${bucket}" en Supabase. Corré SUPABASE_EJECUTAR.sql.`
          )
        );
      } else if (xhr.status === 401 || xhr.status === 403 || lower.includes('row-level security')) {
        reject(
          new Error(
            'Sin permisos para subir archivos. Revisá que tu mail esté en equipo_admin (SUPABASE_EJECUTAR.sql).'
          )
        );
      } else if (xhr.status === 413 || lower.includes('size')) {
        reject(new Error('El archivo supera el tamaño máximo permitido.'));
      } else {
        reject(new Error(detalle || `Error al subir archivo (HTTP ${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('No se pudo conectar con Storage. Revisá tu conexión e intentá de nuevo.'));
    };

    xhr.onabort = () => {
      reject(new Error('La subida fue cancelada.'));
    };

    xhr.send(file);
  });
}

export function generarCsvDescarga(filas, columnas, nombreArchivo) {
  const escapar = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r;]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const encabezados = columnas.map((c) => escapar(c.label)).join(',');
  const cuerpo = filas
    .map((fila) => columnas.map((c) => escapar(c.get(fila))).join(','))
    .join('\r\n');

  const contenido = `\uFEFF${encabezados}\r\n${cuerpo}`;
  const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', nombreArchivo);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
