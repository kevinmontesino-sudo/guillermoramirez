import { useState, useEffect } from 'react';
import { supabase, supabaseReady } from '../lib/supabase';

/* Si todavía no hay nada cargado desde el panel, se usa el PDF que ya está
   publicado en el proyecto. Así la página nunca queda sin regalo. */
export const REGALO_POR_DEFECTO = {
  titulo: 'Cómo dirigir agentes de IA',
  descripcion:
    'Una guía de 21 páginas para pasar de usarla como buscador a que haga el trabajo. Tres escalones, en orden, con ejercicios para probar cada uno el mismo día que lo leés. Sin una línea de código.',
  credito:
    'Es una síntesis propia basada en las guías de IA 2026 de Santiago Bilinkis. Los conceptos y el recorrido en tres niveles son de él. Las originales, completas y actualizadas, están gratis en https://bilinkis.com/guia-ia',
  archivo_url: '/descargas/guia-agentes-de-ia.pdf',
  nombre_archivo: 'guia-agentes-de-ia.pdf',
  slug: 'guia-agentes-de-ia',
};

export function useRegalo() {
  const [regalo, setRegalo] = useState(REGALO_POR_DEFECTO);

  useEffect(() => {
    if (!supabaseReady) return;
    let vigente = true;

    (async () => {
      const { data, error } = await supabase
        .from('descargables')
        .select('*')
        .eq('activo', true)
        .order('created_at', { ascending: false })
        .limit(1);

      if (!vigente || error || !data || data.length === 0) return;

      const d = data[0];
      setRegalo({
        titulo: d.titulo || REGALO_POR_DEFECTO.titulo,
        descripcion: d.descripcion || '',
        credito: d.credito || '',
        archivo_url: d.archivo_url,
        nombre_archivo: (d.archivo_path || '').split('/').pop() || 'guia.pdf',
        slug: d.id,
      });
    })();

    return () => {
      vigente = false;
    };
  }, []);

  return regalo;
}
