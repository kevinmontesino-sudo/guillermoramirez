import { useState } from 'react';
import { supabase, supabaseReady } from '../../lib/supabase';
import ThreadsBg from '../ThreadsBg';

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

    const { error: dbError } = await supabase.from('consultas').insert({
      nombre: form.nombre.trim(),
      empresa: form.empresa.trim() || null,
      email: form.email.trim(),
      mensaje: form.mensaje.trim(),
    });

    setEnviando(false);

    if (dbError) {
      setError('No pudimos enviar el mensaje. Probá de nuevo o escribinos por Instagram.');
      return;
    }

    setEnviado(true);
    setForm(VACIO);
  };

  return (
    <section id="contacto" className="section-pad contacto-section">
      <ThreadsBg variant="bottom" />

      <div className="container">
        <div className="reveal-mask">
          <span className="soluciones-eyebrow mask-text">02 — Hablemos</span>
        </div>
        <div className="reveal-mask">
          <h2 className="section-title text-white mask-text">Contanos qué necesitás</h2>
        </div>

        <div className="contact-layout mt-lg">
          <div className="contact-info-block reveal-mask">
            <p className="mask-text text-gray text-large">
              Contanos qué parte de tu día se te va en tareas repetitivas. Miramos cómo
              trabajás hoy y te decimos qué se puede automatizar y qué no vale la pena
              tocar. Esa primera charla no te cuesta nada.
            </p>
            <div className="tech-metric mt-md">
              <span className="metric-num text-white">↓</span>
              <span className="metric-label text-gray">
                En la mayoría de los negocios donde implementamos algo, baja el tiempo en tareas manuales
              </span>
            </div>
          </div>

          {enviado ? (
            <div className="contact-form reveal-mask delay-1 contact-enviado">
              <h3>Recibimos tu mensaje</h3>
              <p>
                Te vamos a escribir al mail que dejaste. Si es algo urgente, mandanos un
                mensaje por Instagram y lo vemos más rápido.
              </p>
              <button type="button" className="btn-submit" onClick={() => setEnviado(false)}>
                <span>ENVIAR OTRA CONSULTA</span>
              </button>
            </div>
          ) : (
            <form className="contact-form reveal-mask delay-1" onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="name">TU NOMBRE</label>
                <input
                  type="text"
                  id="name"
                  value={form.nombre}
                  onChange={set('nombre')}
                  placeholder="Ej. Carlos Gómez"
                />
              </div>
              <div className="form-group">
                <label htmlFor="company">TU NEGOCIO (OPCIONAL)</label>
                <input
                  type="text"
                  id="company"
                  value={form.empresa}
                  onChange={set('empresa')}
                  placeholder="Ej. Distribuidora Gómez"
                />
              </div>
              <div className="form-group">
                <label htmlFor="email">TU MAIL</label>
                <input
                  type="email"
                  id="email"
                  value={form.email}
                  onChange={set('email')}
                  placeholder="Ej. carlos@minegocio.com"
                />
              </div>
              <div className="form-group">
                <label htmlFor="msg">¿QUÉ NECESITÁS RESOLVER?</label>
                <textarea
                  id="msg"
                  rows="3"
                  value={form.mensaje}
                  onChange={set('mensaje')}
                  placeholder="Ej. Cargo el stock a mano en tres lugares distintos y siempre se desfasa."
                />
              </div>

              {error && <p className="form-error">{error}</p>}

              <button type="submit" className="btn-submit" disabled={enviando}>
                <span>{enviando ? 'ENVIANDO…' : 'ENVIAR CONSULTA'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
