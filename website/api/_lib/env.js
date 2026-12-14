/**
 * Lectura centralizada de variables de entorno del backend serverless (/api).
 * Ninguna credencial se hardcodea en el código.
 */

export function isMockMode() {
  return process.env.TIENDA_MOCK_MODE === 'true';
}

export function getDatabaseUrl() {
  return process.env.DATABASE_URL || '';
}

export function getSiteUrl(req) {
  const configured = (process.env.SITE_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;

  const proto = req?.headers?.['x-forwarded-proto'] || 'https';
  const host = req?.headers?.['x-forwarded-host'] || req?.headers?.host;
  if (host) return `${proto}://${host}`;

  return 'https://www.guillermoramirez.com.ar';
}

export function getDownloadConfig() {
  const ttlHours = Number(process.env.DOWNLOAD_LINK_TTL_HOURS || 24);
  const maxDownloads = Number(process.env.DOWNLOAD_MAX_COUNT || 5);
  const presignedTtlSeconds = Number(process.env.STORAGE_PRESIGNED_TTL_SECONDS || 60);

  return {
    secret: process.env.DOWNLOAD_TOKEN_SECRET || '',
    ttlHours: Number.isFinite(ttlHours) && ttlHours > 0 ? ttlHours : 24,
    maxDownloads: Number.isFinite(maxDownloads) && maxDownloads > 0 ? Math.floor(maxDownloads) : 5,
    presignedTtlSeconds:
      Number.isFinite(presignedTtlSeconds) && presignedTtlSeconds >= 15 && presignedTtlSeconds <= 600
        ? Math.floor(presignedTtlSeconds)
        : 60,
  };
}

export function getMercadoPagoConfig() {
  const maxAgeSeconds = Number(process.env.MP_WEBHOOK_MAX_AGE_SECONDS || 900);
  return {
    accessToken: process.env.MP_ACCESS_TOKEN || '',
    webhookSecret: process.env.MP_WEBHOOK_SECRET || '',
    sandbox: process.env.MP_SANDBOX === 'true',
    allowUnsignedWebhook: process.env.MP_WEBHOOK_ALLOW_UNSIGNED === 'true',
    webhookMaxAgeSeconds: Number.isFinite(maxAgeSeconds) && maxAgeSeconds > 0 ? maxAgeSeconds : 900,
    statementDescriptor: (process.env.MP_STATEMENT_DESCRIPTOR || 'GUILLERMO RAMIREZ').slice(0, 22),
  };
}

export function getStorageConfig() {
  return {
    endpoint: process.env.R2_ENDPOINT || process.env.S3_ENDPOINT || '',
    region: process.env.R2_REGION || process.env.S3_REGION || 'auto',
    accessKeyId: process.env.R2_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || process.env.S3_SECRET_ACCESS_KEY || '',
    privateBucket: process.env.R2_PRIVATE_BUCKET || process.env.S3_PRIVATE_BUCKET || '',
    publicBucket: process.env.R2_PUBLIC_BUCKET || process.env.S3_PUBLIC_BUCKET || '',
    publicBaseUrl: (process.env.R2_PUBLIC_BASE_URL || process.env.S3_PUBLIC_BASE_URL || '').replace(/\/+$/, ''),
  };
}

export function getMcpToken() {
  return process.env.MCP_API_TOKEN || '';
}

export function getMetaCapiConfig() {
  const rawVersion = (process.env.META_GRAPH_API_VERSION || 'v21.0').trim();
  const apiVersion = /^v\d+\.\d+$/.test(rawVersion) ? rawVersion : 'v21.0';
  return {
    pixelId: (process.env.META_PIXEL_ID || '').trim(),
    accessToken: (process.env.META_CAPI_TOKEN || '').trim(),
    testEventCode: (process.env.META_TEST_EVENT_CODE || '').trim(),
    apiVersion,
  };
}
