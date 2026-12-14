import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from './env.js';

/**
 * Cliente administrativo de Supabase (Service Role) para uso exclusivo en
 * funciones serverless (/api/*). Nunca debe importarse desde el frontend.
 */

let cachedClient = null;
let cachedKey = '';

export function getSupabaseAdmin() {
  const { url, serviceRoleKey } = getSupabaseConfig();
  if (!url || !serviceRoleKey) {
    const err = new Error(
      'Base de datos y almacenamiento no configurados (faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY).'
    );
    err.statusCode = 503;
    throw err;
  }

  const cacheKey = `${url}|${serviceRoleKey}`;
  if (cachedClient && cachedKey === cacheKey) return cachedClient;

  cachedClient = createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
  cachedKey = cacheKey;
  return cachedClient;
}
