import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/* Mientras no exista un proyecto de Supabase configurado (variables de
   entorno vacías) el resto de la app tiene que poder seguir funcionando
   mostrando los recursos que ya están escritos en src/data/recursos.js. */
export const supabaseReady = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = supabaseReady
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
