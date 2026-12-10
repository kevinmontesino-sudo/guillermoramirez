import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  SITUACIONES,
  FRENTES,
  ADMINISTRACION,
  EQUIPO,
  RECURSOS,
  COMIENZO,
  PREGUNTAS,
} from '../../data/sistemas';
import Escena from './Escena';
import { Tablero, EquipoIA } from './PanelControl';

const imagen = (nombre) => `/assets/sistemas/frentes/${nombre}.webp`;

// Enciende los elementos [data-luz] al entrar en pantalla.
// Apagados igual se leen: la animación nunca esconde texto.
function useEncender() {
  const ref = useRef(null);

  useEffect(() => {
    const observador = new IntersectionObserver(
      (entradas) =>
        entradas.forEach((e) => e.isIntersecting && e.target.classList.add('is-on')),
      { rootMargin: '0px 0px -4% 0px', threshold: 0.25 }
    );
    ref.current.querySelectorAll('[data-luz]').forEach((el) => observador.observe(el));
    return () => observador.disconnect();
  }, []);

  return ref;
}

export function Situaciones() {
  const ref = useEncender();

  return (
    <section className="sx-seccion sx-pantalla sx-clara" ref={ref}>
      <div className="sx-ancho">
        <span className="sx-etiqueta">Situaciones frecuentes</span>
        <ul className="sx-situaciones">
          {SITUACIONES.map((s, i) => (
            <li key={s} data-luz style={{ '--i': i }}>
              {s}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// Cada bloque ocupa una pantalla: un scroll, una idea
export function Frentes() {
  const ref = useEncender();

  return (
    <section className="sx-frentes" ref={ref}>
      {FRENTES.map((f, i) => (
        <div key={f.titulo} className="sx-seccion sx-pantalla">
          <div className="sx-ancho">
            {i === 0 && (
              <>
                <span className="sx-etiqueta">Qué conectamos</span>
                <h2 className="sx-titulo">Toda la empresa, en un mismo sistema</h2>
              </>
            )}
            <article className={`sx-frente${i % 2 ? ' is-par' : ''}`} data-luz>
              <Escena nombre={f.video} alt={f.alt} unaVez={f.unaVez} velocidad={f.velocidad} />
              <div>
                <h3>{f.titulo}</h3>
                <p>{f.texto}</p>
                <ul className="sx-chips">
                  {f.etiquetas.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </div>
            </article>
          </div>
        </div>
      ))}

      <div className="sx-seccion sx-pantalla">
        <div className="sx-ancho sx-admin">
          <div>
            <span className="sx-etiqueta">{ADMINISTRACION.etiqueta}</span>
            <h3 className="sx-titulo">{ADMINISTRACION.titulo}</h3>
            <p className="sx-sub">{ADMINISTRACION.texto}</p>
          </div>
          <Tablero />
        </div>
      </div>

      <div className="sx-seccion sx-pantalla">
        <div className="sx-ancho sx-equipo">
          <h3 className="sx-titulo">{EQUIPO.titulo}</h3>
          <EquipoIA />
        </div>
      </div>
    </section>
  );
}

export function Recursos() {
  const ref = useEncender();

  return (
    <section className="sx-seccion sx-pantalla sx-recursos" ref={ref}>
      <div className="sx-ancho sx-centrado">
        <h2 className="sx-titulo">Optimización de recursos</h2>
        <p className="sx-sub">Ingresos, costos, equipo y procesos, medidos en un mismo lugar.</p>
        <img
          src={imagen('recursos')}
          alt="Cuatro columnas de distinta altura conectadas a un cubo de luz"
          width="1200"
          height="896"
          loading="lazy"
          decoding="async"
          draggable={false}
          onContextMenu={(e) => e.preventDefault()}
          data-luz
        />
        <dl className="sx-cuatro">
          {RECURSOS.map((r, i) => (
            <div key={r.nombre} data-luz style={{ '--i': i }}>
              <dt>
                <b>{`S${i + 1}`}</b>
                {r.nombre}
              </dt>
              <dd>{r.texto}</dd>
            </div>
          ))}
        </dl>
        <p className="sx-claude">
          <b>En tu teléfono</b>
          <span>Consultás cómo cerró el día y tenés la respuesta, con tus datos, en el momento.</span>
        </p>
      </div>
    </section>
  );
}

export function Comienzo() {
  const ref = useEncender();

  return (
    <section className="sx-seccion sx-pantalla sx-roja" ref={ref}>
      <div className="sx-ancho">
        <span className="sx-etiqueta">Cómo empezamos</span>
        <h2 className="sx-titulo">Primero el orden, después el sistema</h2>
        <ol className="sx-comienzo">
          {COMIENZO.map((c, i) => (
            <li key={c.nombre} data-luz>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <h3>{c.nombre}</h3>
              <p>{c.texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Detras() {
  return (
    <section className="sx-seccion sx-pantalla">
      <div className="sx-ancho sx-dos">
        <img
          className="sx-foto"
          src="/assets/guillermo.webp"
          alt="Dos personas del equipo sentadas entre fardos de mercadería de X Menos Más Prendas"
          width="3999"
          height="2999"
          loading="lazy"
          decoding="async"
          draggable={false}
          onContextMenu={(e) => e.preventDefault()}
        />
        <div>
          <span className="sx-etiqueta">Quién está detrás</span>
          <h2 className="sx-titulo">Probado en nuestra propia operación</h2>
          <p>
            Guillermo Ramírez dirige X Menos Más Prendas: tres sucursales, un depósito de
            distribución y un equipo en funcionamiento todos los días. Ofrecemos lo que
            aplicamos.
          </p>
          <blockquote>
            En nuestros locales, el talle lo sabe el vendedor. Por eso el sistema no lo pide.
          </blockquote>
          <Link to="/#about" className="sx-link">
            Conocé su mirada
          </Link>
        </div>
      </div>
    </section>
  );
}

export function Preguntas() {
  return (
    <section className="sx-seccion sx-pantalla">
      <div className="sx-ancho sx-angosto">
        <span className="sx-etiqueta">Preguntas frecuentes</span>
        {PREGUNTAS.map(({ p, r }) => (
          <details key={p} className="sx-pregunta">
            <summary>{p}</summary>
            <p>{r}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
