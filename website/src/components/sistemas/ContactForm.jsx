import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, supabaseReady } from '../../lib/supabase';
import { insertarConOrigen, rastrearLead } from '../../lib/medicion';

const VACIO = { nombre: '', empresa: '', email: '', mensaje: '' };

export default function ContactForm() {
  const [form, setForm] = useState(VACIO);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState('');

  const set = (campo) => (e) => {
    setForm((f) => ({ ...f, [campo]: e.target.value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.nombre.trim() || !form.email.trim() || !form.mensaje.trim()) {
      setError('Completá tu nombre, tu mail y contanos qué necesitás.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('Revisá el mail, parece que falta algo.');
      return;
    }

    setEnviando(true);

    if (!supabaseReady) {
      setEnviando(false);
      setError('No pudimos enviar el mensaje. Escribinos por Instagram y lo vemos.');
      return;
    }

    const emailLimpio = form.email.trim();
    const { error: dbError } = await insertarConOrigen(supabase, 'consultas', {
      nombre: form.nombre.trim(),
      empresa: form.empresa.trim() || null,
      email: emailLimpio,
      mensaje: form.mensaje.trim(),
    });

    setEnviando(false);

    if (dbError) {
      setError('No pudimos enviar el mensaje. Probá de nuevo o escribinos por Instagram.');
      return;
    }

    rastrearLead('consulta_sistemas', { email: emailLimpio });
    setEnviado(true);
    setForm(VACIO);
  };

  return (
    <section id="contacto" className="sx-seccion sx-pantalla sx-contacto">
      <div className="sx-ancho sx-dos">
        <div>
          <span className="sx-etiqueta">Primera reunión</span>
          <h2 className="sx-titulo">Sistematizá tu empresa</h2>
          <p>
            Contanos cómo trabaja hoy tu empresa. La primera reunión es con Guillermo
            Ramírez y la primera charla no tiene costo.
          </p>
        </div>

        {enviado ? (
          <div className="sx-form" role="status">
            <h3>Recibimos tu mensaje</h3>
            <p>
              Te vamos a escribir al mail que dejaste. Si es algo urgente, mandanos un
              mensaje por Instagram y lo vemos más rápido.
            </p>
            <button type="button" className="sx-btn" onClick={() => setEnviado(false)}>
              Enviar otra consulta
            </button>
          </div>
        ) : (
          <form className="sx-form" onSubmit={handleSubmit} noValidate>
            <label htmlFor="name">Tu nombre</label>
            <input id="name" type="text" autoComplete="name" value={form.nombre} onChange={set('nombre')} />

            <label htmlFor="company">Tu negocio (opcional)</label>
            <input id="company" type="text" autoComplete="organization" value={form.empresa} onChange={set('empresa')} />

            <label htmlFor="email">Tu mail</label>
            <input id="email" type="email" inputMode="email" autoComplete="email" value={form.email} onChange={set('email')} />

            <label htmlFor="msg">¿Qué querés ordenar en tu empresa?</label>
            <textarea
              id="msg"
              rows="3"
              value={form.mensaje}
              onChange={set('mensaje')}
              placeholder="Ej. El stock de las sucursales no coincide con el sistema."
            />

            {error && <p className="sx-error" role="alert">{error}</p>}

            <p className="sx-consentimiento">
              Al enviar, aceptás que usemos tus datos para responderte. Más información en
              la <Link to="/privacidad">política de privacidad</Link>.
            </p>

            <button type="submit" className="sx-btn" disabled={enviando}>
              {enviando ? 'Enviando…' : 'Solicitar reunión'}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
