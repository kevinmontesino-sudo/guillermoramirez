import { getStorageConfig, getDownloadConfig, isMockMode } from './env.js';
import { sanitizeFilename } from './http.js';
import { getSupabaseAdmin } from './supabaseAdmin.js';

/**
 * Almacenamiento de PDFs y portadas sobre Supabase Storage.
 *
 * Arquitectura:
 * - Bucket privado (`PDF_PRIVATE_BUCKET`, por defecto `pdfs-privados`):
 *   sin acceso público. Ningún PDF tiene URL pública permanente.
 * - Descargas: tras verificar pago aprobado y token HMAC en `/api/download`,
 *   se genera una URL firmada (`createSignedUrl`) con expiración corta (60 s por defecto)
 *   y `download: <nombre>` para forzar descarga con el nombre correcto.
 * - Subida de PDFs grandes: `createSignedUploadUrl` permite subir directo al bucket
 *   privado evitando el límite de 4.5 MB de body de Vercel Serverless Functions.
 * - Portadas: bucket público (`PDF_PUBLIC_BUCKET`, por defecto `portadas`) para
 *   mostrar tapas en la tienda antes de comprar.
 */

export function buildPrivatePdfKey(slug, filename) {
  const safeName = sanitizeFilename(filename, slug);
  const stamp = Date.now();
  return `pdfs/${slug}/${stamp}-${safeName}`;
}

export function assertPdfBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) {
    const err = new Error('El archivo enviado está vacío o es inválido.');
    err.statusCode = 400;
    throw err;
  }
  const header = buffer.subarray(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    const err = new Error('El archivo no parece ser un PDF válido (falta cabecera %PDF-).');
    err.statusCode = 400;
    throw err;
  }
}

export async function uploadPrivatePdf({ key, buffer, filename }) {
  assertPdfBuffer(buffer);
  const safeName = sanitizeFilename(filename);

  if (isMockMode()) {
    return {
      key,
      bytes: buffer.length,
      filename: safeName,
      mock: true,
    };
  }

  const { privateBucket } = getStorageConfig();
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.storage.from(privateBucket).upload(key, buffer, {
    contentType: 'application/pdf',
    cacheControl: '0',
    upsert: true,
  });

  if (error) {
    const err = new Error(`No se pudo subir el PDF al almacenamiento: ${error.message}`);
    err.statusCode = 502;
    throw err;
  }

  return {
    key,
    bytes: buffer.length,
    filename: safeName,
    mock: false,
  };
}

/**
 * URL firmada PUT para subir PDFs grandes (> 3 MB) directamente al almacenamiento
 * privado evitando el límite de 4.5 MB de body en Vercel Serverless Functions.
 */
export async function createPresignedUploadUrl({ key, expiresInSeconds = 900 }) {
  if (isMockMode()) {
    return {
      upload_url: `https://mock-storage.invalid/upload/${encodeURIComponent(key)}?expires=${expiresInSeconds}`,
      expires_in_seconds: expiresInSeconds,
      method: 'PUT',
      headers: { 'Content-Type': 'application/pdf' },
      mock: true,
    };
  }

  const { privateBucket } = getStorageConfig();
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.storage
    .from(privateBucket)
    .createSignedUploadUrl(key, { upsert: true });

  if (error || !data?.signedUrl) {
    const err = new Error(
      `No se pudo generar la URL firmada de subida en el almacenamiento: ${error?.message || 'sin respuesta'}`
    );
    err.statusCode = 502;
    throw err;
  }

  return {
    upload_url: data.signedUrl,
    token: data.token,
    path: data.path,
    expires_in_seconds: expiresInSeconds,
    method: 'PUT',
    headers: { 'Content-Type': 'application/pdf' },
    mock: false,
  };
}

/**
 * URL firmada GET de vida muy corta (60 s por defecto) para entregar el PDF
 * privado únicamente después de validar pago aprobado + token firmado en /api/download.
 */
export async function createPresignedDownloadUrl({ key, filename }) {
  const { presignedTtlSeconds } = getDownloadConfig();
  const safeName = sanitizeFilename(filename);

  if (isMockMode()) {
    return {
      url: `https://mock-storage.invalid/private-download/${encodeURIComponent(key)}?filename=${encodeURIComponent(safeName)}&expires=${presignedTtlSeconds}`,
      expires_in_seconds: presignedTtlSeconds,
      mock: true,
    };
  }

  const { privateBucket } = getStorageConfig();
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.storage
    .from(privateBucket)
    .createSignedUrl(key, presignedTtlSeconds, { download: safeName });

  if (error || !data?.signedUrl) {
    const err = new Error(
      `No se pudo generar la URL firmada de descarga en el almacenamiento: ${error?.message || 'sin respuesta'}`
    );
    err.statusCode = 502;
    throw err;
  }

  return {
    url: data.signedUrl,
    expires_in_seconds: presignedTtlSeconds,
    mock: false,
  };
}

/**
 * Subida opcional de imagen de portada al bucket público (`portadas`).
 */
export async function uploadPublicCover({ slug, buffer, contentType = 'image/webp' }) {
  const extMap = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  };
  const ext = extMap[contentType] || 'webp';
  const key = `portadas/${slug}/${Date.now()}.${ext}`;

  if (isMockMode()) {
    return {
      key,
      url: `https://mock-storage.invalid/${key}`,
      mock: true,
    };
  }

  const { publicBucket } = getStorageConfig();
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.storage.from(publicBucket).upload(key, buffer, {
    contentType,
    cacheControl: '31536000',
    upsert: true,
  });

  if (error) {
    const err = new Error(`No se pudo subir la portada al almacenamiento: ${error.message}`);
    err.statusCode = 502;
    throw err;
  }

  const { data } = supabase.storage.from(publicBucket).getPublicUrl(key);
  return {
    key,
    url: data.publicUrl,
    mock: false,
  };
}
