import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, supabaseReady } from '../../lib/supabase';
import { insertarConOrigen, rastrearLead } from '../../lib/medicion';
import { useRegalo } from '../../hooks/useRegalo';

/* El crédito se guarda como texto plano desde el panel; si trae una URL
   la convertimos en link para no obligar a escribir HTML. */
function ConCredito({ texto }) {
  if (!texto) return null;
  const partes = texto.split(/(https?:\/\/[^\s)]+)/g);
  return (
    <p className="regalo-credito">
      {partes.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noopener noreferrer">
            {p.replace(/^https?:\/\//, '')}
          </a>
        ) : (
          p
        )
      )}
    </p>
  );
}

export default function RegaloGuia() {
  const regalo = useRegalo();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);

  const descargar = () => {
    const a = document.createElement('a');
    a.href = regalo.archivo_url;
    a.download = regalo.nombre_archivo;
    a.target = '_blank';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const limpio = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpio)) {
      setError('Revisá el mail, parece que falta algo.');
      return;
    }

    setEnviando(true);

    /* El mail se guarda, pero la descarga nunca depende de eso: si Supabase
       falla o no está configurado, la persona igual se lleva la guía. */
    if (supabaseReady) {
      try {
        const { error: dbError } = await insertarConOrigen(supabase, 'suscriptores', {
          email: limpio,
          recurso: regalo.slug,
        });
        if (!dbError) rastrearLead(regalo.slug, { email: limpio });
      } catch {
        /* sin ruido: no es problema de quien descarga */
      }
    }

    setEnviando(false);
    setListo(true);
    descargar();
  };

  return (
    <section className="regalo">
      <div className="container">
        <div className="regalo-caja">
          <div className="reveal-mask">
            <span className="regalo-eyebrow mask-text">Gratis</span>
          </div>

          <div className="reveal-mask">
            <h2 className="regalo-titulo mask-text">{regalo.titulo}</h2>
          </div>

          {regalo.descripcion && (
            <div className="reveal-mask delay-1">
              <p className="regalo-texto mask-text">{regalo.descripcion}</p>
            </div>
          )}

          {listo ? (
            <div className="regalo-listo">
              <p className="regalo-gracias">Listo, la guía ya se está descargando.</p>
              <a
                href={regalo.archivo_url}
                download={regalo.nombre_archivo}
                target="_blank"
                rel="noopener noreferrer"
                className="regalo-relink"
              >
                ¿No arrancó? Descargala de nuevo acá
              </a>
            </div>
          ) : (
            <form className="regalo-form" onSubmit={handleSubmit}>
              <label htmlFor="regalo-email" className="regalo-label">
                Dejanos tu mail y es tuya
              </label>
              <div className="regalo-fila">
                <input
                  id="regalo-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="tumail@ejemplo.com"
                  className="regalo-input"
                  autoComplete="email"
                />
                <button type="submit" className="regalo-btn" disabled={enviando}>
                  {enviando ? 'Un segundo…' : 'Descargar'}
                </button>
              </div>
              {error && <p className="regalo-error">{error}</p>}
              <p className="regalo-chico">
                Es un regalo, no una lista de spam. Te escribimos solo si sacamos algo
                que valga la pena. Al descargar aceptás nuestra{' '}
                <Link to="/privacidad">política de privacidad</Link>.
              </p>
            </form>
          )}

          <ConCredito texto={regalo.credito} />
        </div>
      </div>
    </section>
  );
}
