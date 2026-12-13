import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { getStorageConfig, getDownloadConfig, isMockMode } from './env.js';
import { sanitizeFilename } from './http.js';

/**
 * Almacenamiento PRIVADO de PDFs con Cloudflare R2 (compatible con cualquier S3).
 *
 * Elección de arquitectura:
 * - Bucket privado (R2_PRIVATE_BUCKET): bloqueado al público por defecto.
 *   Ningún PDF tiene URL pública permanente.
 * - Descargas: tras verificar pago aprobado y token HMAC en `/api/download`,
 *   se genera una URL prefirmada (GetObject) con expiración corta (60 s por defecto)
 *   y `Content-Disposition: attachment`. Así se evita también el límite de 4.5 MB
 *   de respuesta de Vercel Serverless Functions para PDFs pesados y R2 tiene $0 egress.
 * - Portadas (opcional): si se configura `R2_PUBLIC_BUCKET` + `R2_PUBLIC_BASE_URL`,
 *   el MCP puede subir portadas allí; si no, se puede pasar cualquier `portada_url` HTTPS.
 */

let cachedClient = null;
let cachedKey = '';

function getS3Client() {
  const cfg = getStorageConfig();
  if (!cfg.endpoint || !cfg.accessKeyId || !cfg.secretAccessKey) {
    const err = new Error(
      'Almacenamiento privado (R2/S3) no configurado. Faltan R2_ENDPOINT, R2_ACCESS_KEY_ID o R2_SECRET_ACCESS_KEY.'
    );
    err.statusCode = 503;
    throw err;
  }

  const cacheKey = `${cfg.endpoint}|${cfg.region}|${cfg.accessKeyId}`;
  if (cachedClient && cachedKey === cacheKey) return cachedClient;

  cachedClient = new S3Client({
    region: cfg.region || 'auto',
    endpoint: cfg.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
  cachedKey = cacheKey;
  return cachedClient;
}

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

  if (isMockMode()) {
    return {
      key,
      bytes: buffer.length,
      filename: sanitizeFilename(filename),
      mock: true,
    };
  }

  const cfg = getStorageConfig();
  if (!cfg.privateBucket) {
    const err = new Error('Falta configurar R2_PRIVATE_BUCKET.');
    err.statusCode = 503;
    throw err;
  }

  const client = getS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: cfg.privateBucket,
      Key: key,
      Body: buffer,
      ContentType: 'application/pdf',
      ContentDisposition: `attachment; filename="${sanitizeFilename(filename)}"`,
      CacheControl: 'private, no-store',
    })
  );

  return {
    key,
    bytes: buffer.length,
    filename: sanitizeFilename(filename),
    mock: false,
  };
}

/**
 * URL prefirmada PUT (15 min) para subir PDFs grandes (> 3 MB) directamente a R2
 * evitando el límite de 4.5 MB de body en Vercel Serverless Functions.
 */
export async function createPresignedUploadUrl({ key, expiresInSeconds = 900 }) {
  if (isMockMode()) {
    return {
      upload_url: `https://mock-r2.invalid/upload/${encodeURIComponent(key)}?expires=${expiresInSeconds}`,
      expires_in_seconds: expiresInSeconds,
      method: 'PUT',
      headers: { 'Content-Type': 'application/pdf' },
      mock: true,
    };
  }

  const cfg = getStorageConfig();
  if (!cfg.privateBucket) {
    const err = new Error('Falta configurar R2_PRIVATE_BUCKET.');
    err.statusCode = 503;
    throw err;
  }

  const client = getS3Client();
  const cmd = new PutObjectCommand({
    Bucket: cfg.privateBucket,
    Key: key,
    ContentType: 'application/pdf',
  });
  const uploadUrl = await getSignedUrl(client, cmd, { expiresIn: expiresInSeconds });

  return {
    upload_url: uploadUrl,
    expires_in_seconds: expiresInSeconds,
    method: 'PUT',
    headers: { 'Content-Type': 'application/pdf' },
    mock: false,
  };
}

/**
 * URL prefirmada GET de vida muy corta (60 s por defecto) para entregar el PDF
 * privado únicamente después de validar pago aprobado + token firmado en /api/download.
 */
export async function createPresignedDownloadUrl({ key, filename }) {
  const { presignedTtlSeconds } = getDownloadConfig();
  const safeName = sanitizeFilename(filename);

  if (isMockMode()) {
    return {
      url: `https://mock-r2.invalid/private-download/${encodeURIComponent(key)}?filename=${encodeURIComponent(safeName)}&expires=${presignedTtlSeconds}`,
      expires_in_seconds: presignedTtlSeconds,
      mock: true,
    };
  }

  const cfg = getStorageConfig();
  if (!cfg.privateBucket) {
    const err = new Error('Falta configurar R2_PRIVATE_BUCKET.');
    err.statusCode = 503;
    throw err;
  }

  const client = getS3Client();
  const cmd = new GetObjectCommand({
    Bucket: cfg.privateBucket,
    Key: key,
    ResponseContentType: 'application/pdf',
    ResponseContentDisposition: `attachment; filename="${safeName}"`,
    ResponseCacheControl: 'private, no-store',
  });

  const url = await getSignedUrl(client, cmd, { expiresIn: presignedTtlSeconds });
  return {
    url,
    expires_in_seconds: presignedTtlSeconds,
    mock: false,
  };
}

/**
 * Subida opcional de imagen de portada al bucket público (si está configurado).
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
      url: `https://mock-cdn.invalid/${key}`,
      mock: true,
    };
  }

  const cfg = getStorageConfig();
  if (!cfg.publicBucket || !cfg.publicBaseUrl) {
    const err = new Error(
      'Para subir portadas por base64 configurá R2_PUBLIC_BUCKET y R2_PUBLIC_BASE_URL, o pasá directamente una portada_url HTTPS.'
    );
    err.statusCode = 503;
    throw err;
  }

  const client = getS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: cfg.publicBucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );

  return {
    key,
    url: `${cfg.publicBaseUrl}/${key}`,
    mock: false,
  };
}
