import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { copiarAlPortapapeles } from '../../lib/clipboard';

function formatearFecha(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export default function Suscriptores() {
  const [lista, setLista] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [copiado, setCopiado] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    const { data, error: dbError } = await supabase
      .from('suscriptores')
      .select('*')
      .order('created_at', { ascending: false });
    if (dbError) {
      setError(
        dbError.message.includes('does not exist')
          ? 'Falta crear la tabla de suscriptores. Corré el SQL que te pasó Claude en Supabase.'
          : dbError.message
      );
    } else {
      setLista(data || []);
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const copiarTodos = async () => {
    const unicos = [...new Set(lista.map((s) => s.email))];
    const ok = await copiarAlPortapapeles(unicos.join(', '));
    if (ok) {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    }
  };

  const unicos = new Set(lista.map((s) => s.email)).size;

  return (
    <div className="admin-box">
      <h2>
        Mails de la guía ({unicos})
        {lista.length !== unicos && (
          <span className="admin-badge">{lista.length} descargas</span>
        )}
      </h2>

      {error && <p className="admin-error">{error}</p>}

      {cargando ? (
        <p className="admin-sub">Cargando…</p>
      ) : lista.length === 0 ? (
        <p className="admin-sub">Todavía no descargó nadie.</p>
      ) : (
        <>
          <div className="admin-actions" style={{ marginBottom: '1.2rem' }}>
            <button type="button" className="admin-btn" onClick={copiarTodos}>
              {copiado ? 'Copiados ✓' : 'Copiar todos los mails'}
            </button>
          </div>
          <ul className="admin-lista">
            {lista.map((s) => (
              <li key={s.id}>
                <div>
                  <strong>{s.email}</strong>
                  <span className="admin-lista-meta">
                    {formatearFecha(s.created_at)}
                    {s.recurso ? ` · ${s.recurso}` : ''}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
