import { useState, useEffect } from 'react';
import recursosEstaticos from '../data/recursos';
import { supabase, supabaseReady } from '../lib/supabase';

function normalizar(r) {
  return {
    ...r,
    comoUsarlo: r.como_usarlo
      ? r.como_usarlo.split('\n').map((p) => p.trim()).filter(Boolean)
      : r.comoUsarlo || [],
  };
}

/* Trae todos los recursos del panel de admin (Supabase). Si todavía no está
   configurado, o si falla la conexión, no rompe la página: sigue mostrando
   los recursos que están escritos a mano en src/data/recursos.js. */
export function useRecursos() {
  const [recursos, setRecursos] = useState(recursosEstaticos);
  const [cargando, setCargando] = useState(supabaseReady);

  useEffect(() => {
    if (!supabaseReady) return;
    let cancelado = false;

    supabase
      .from('recursos')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (cancelado) return;
        if (!error && data && data.length > 0) {
          setRecursos(data.map(normalizar));
        }
        setCargando(false);
      })
      .catch(() => {
        if (!cancelado) setCargando(false);
      });

    return () => {
      cancelado = true;
    };
  }, []);

  return { recursos, cargando };
}

/* Trae un solo recurso por id, para la página de detalle compartible.
   Mismo criterio de respaldo: si Supabase no responde, busca en el archivo
   local antes de mostrar "no encontrado". */
export function useRecurso(id) {
  const [recurso, setRecurso] = useState(() =>
    recursosEstaticos.find((r) => r.id === id) || null
  );
  const [cargando, setCargando] = useState(supabaseReady);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    setNotFound(false);
    if (!supabaseReady) {
      const local = recursosEstaticos.find((r) => r.id === id);
      setRecurso(local || null);
      setNotFound(!local);
      return;
    }

    let cancelado = false;
    setCargando(true);

    supabase
      .from('recursos')
      .select('*')
      .eq('id', id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelado) return;
        if (!error && data) {
          setRecurso(normalizar(data));
        } else {
          const local = recursosEstaticos.find((r) => r.id === id);
          if (local) {
            setRecurso(local);
          } else {
            setNotFound(true);
          }
        }
        setCargando(false);
      })
      .catch(() => {
        if (cancelado) return;
        const local = recursosEstaticos.find((r) => r.id === id);
        if (local) setRecurso(local);
        else setNotFound(true);
        setCargando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [id]);

  return { recurso, cargando, notFound };
}
