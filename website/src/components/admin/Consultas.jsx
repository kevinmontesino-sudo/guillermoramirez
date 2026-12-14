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

function obtenerOrigenConsulta(c) {
  const source = (c.utm_source || '').trim();
  const medium = (c.utm_medium || '').trim();
  const campaign = (c.utm_campaign || '').trim();
  const content = (c.utm_content || '').trim();
  const term = (c.utm_term || '').trim();
  const fbclid = (c.fbclid || '').trim();
  const gclid = (c.gclid || '').trim();
  const referente = (c.referente || '').trim();
  const entrada = (c.pagina_entrada || '').trim();

  let campana = 'Directo';
  let esDirecto = true;

  if (campaign) {
    campana = campaign;
    esDirecto = false;
  } else if (source) {
    campana = source;
    esDirecto = false;
  } else if (fbclid) {
    campana = 'Meta Ads';
    esDirecto = false;
  } else if (gclid) {
    campana = 'Google Ads';
    esDirecto = false;
  } else if (referente) {
    campana = referente;
    esDirecto = false;
  }

  const partesFuente = [];
  if (source && source !== campana) partesFuente.push(source);
  if (medium) partesFuente.push(medium);
  const fuente = partesFuente.join(' / ');

  const detalles = [];
  if (content) detalles.push(`creativo: ${content}`);
  if (term) detalles.push(`término: ${term}`);
  if (referente && referente !== campana) detalles.push(`ref: ${referente}`);
  if (entrada) detalles.push(`entrada: ${entrada}`);

  const clicks = [];
  if (fbclid) clicks.push({ etiqueta: 'fbclid', valor: fbclid });
  if (gclid) clicks.push({ etiqueta: 'gclid', valor: gclid });

  return { campana, esDirecto, fuente, detalles, clicks };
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
    <div className="admin-box admin-box--wide">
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
        <div className="consultas-tabla-wrap">
          <table className="consultas-tabla">
            <thead>
              <tr>
                <th>Contacto</th>
                <th>Mensaje</th>
                <th>Campaña</th>
                <th>Fecha</th>
              </tr>
            </thead>
            <tbody>
              {consultas.map((c) => {
                const origen = obtenerOrigenConsulta(c);
                return (
                  <tr key={c.id} className={c.atendida ? 'is-atendida' : ''}>
                    <td data-label="Contacto" className="consulta-col-contacto">
                      <strong>{c.nombre}</strong>
                      {c.empresa && <span className="consulta-empresa">{c.empresa}</span>}
                      <a href={`mailto:${c.email}`} className="consulta-mail">
                        {c.email}
                      </a>
                    </td>

                    <td data-label="Mensaje" className="consulta-col-mensaje">
                      <p className="consulta-mensaje">{c.mensaje}</p>
                    </td>

                    <td data-label="Campaña" className="consulta-col-campana">
                      <div className="consulta-origen">
                        <span
                          className={`consulta-campana-pill${
                            origen.esDirecto ? ' is-directo' : ''
                          }`}
                        >
                          {origen.campana}
                        </span>
                        {origen.fuente && (
                          <span className="consulta-origen-fuente">{origen.fuente}</span>
                        )}
                        {origen.detalles.length > 0 && (
                          <div className="consulta-origen-detalles">
                            {origen.detalles.map((d) => (
                              <span key={d}>{d}</span>
                            ))}
                          </div>
                        )}
                        {origen.clicks.length > 0 && (
                          <div className="consulta-origen-tags">
                            {origen.clicks.map((clk) => (
                              <span
                                key={clk.etiqueta}
                                className="consulta-origen-tag"
                                title={clk.valor}
                              >
                                {clk.etiqueta}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>

                    <td data-label="Fecha" className="consulta-col-fecha">
                      <span className="consulta-fecha">{formatearFecha(c.created_at)}</span>
                      <div className="consulta-actions">
                        <a href={`mailto:${c.email}`} className="admin-btn">
                          Responder
                        </a>
                        <button
                          type="button"
                          className="admin-btn"
                          onClick={() => toggleAtendida(c)}
                        >
                          {c.atendida ? 'Sin responder' : 'Atendida'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
