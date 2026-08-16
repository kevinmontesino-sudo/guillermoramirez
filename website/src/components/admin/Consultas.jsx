import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';

function formatearFecha(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function Consultas() {
  const [consultas, setConsultas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    const { data, error: dbError } = await supabase
      .from('consultas')
      .select('*')
      .order('created_at', { ascending: false });
    if (dbError) {
      setError(
        dbError.message.includes('does not exist')
          ? 'Falta crear la tabla de consultas. Corré el SQL que te pasó Claude en Supabase.'
          : dbError.message
      );
    } else {
      setConsultas(data || []);
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const toggleAtendida = async (consulta) => {
    const { error: dbError } = await supabase
      .from('consultas')
      .update({ atendida: !consulta.atendida })
      .eq('id', consulta.id);
    if (!dbError) cargar();
  };

  const sinAtender = consultas.filter((c) => !c.atendida).length;

  return (
    <div className="admin-box">
      <h2>
        Consultas recibidas ({consultas.length})
        {sinAtender > 0 && <span className="admin-badge">{sinAtender} sin responder</span>}
      </h2>

      {error && <p className="admin-error">{error}</p>}

      {cargando ? (
        <p className="admin-sub">Cargando…</p>
      ) : consultas.length === 0 ? (
        <p className="admin-sub">Todavía no llegó ninguna consulta.</p>
      ) : (
        <ul className="consultas-lista">
          {consultas.map((c) => (
            <li key={c.id} className={c.atendida ? 'is-atendida' : ''}>
              <div className="consulta-head">
                <div>
                  <strong>{c.nombre}</strong>
                  {c.empresa && <span className="consulta-empresa"> · {c.empresa}</span>}
                  <a href={`mailto:${c.email}`} className="consulta-mail">
                    {c.email}
                  </a>
                </div>
                <span className="consulta-fecha">{formatearFecha(c.created_at)}</span>
              </div>

              <p className="consulta-mensaje">{c.mensaje}</p>

              <div className="consulta-actions">
                <a href={`mailto:${c.email}`} className="admin-btn">
                  Responder por mail
                </a>
                <button type="button" className="admin-btn" onClick={() => toggleAtendida(c)}>
                  {c.atendida ? 'Marcar sin responder' : 'Marcar como atendida'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
