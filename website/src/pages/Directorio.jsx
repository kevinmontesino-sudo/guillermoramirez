import { useEffect, useRef } from 'react';
import useRevealObserver from '../hooks/useRevealObserver';
import Footer from '../components/Footer';
import './Directorio.css';

const ASSETS = '/assets/directorio';

const PLATFORMS = [
  {
    key: 'youtube',
    href: 'https://www.youtube.com',
    label: 'Ver en YouTube',
    icon: 'youtube',
    primary: true,
  },
  {
    key: 'instagram',
    href: 'https://www.instagram.com/eldirectorio.podcast/',
    label: 'Instagram',
    icon: 'links',
  },
];

const FACTS = [
  { label: 'Formato', value: 'Conversación en video' },
  { label: 'Invitados', value: 'Empresarios y emprendedores' },
  { label: 'Dónde', value: 'YouTube · Instagram' },
];

const PILLARS = [
  {
    num: '01',
    title: 'Gestionar el riesgo real',
    body: 'Cómo animarse a dar ese paso crucial cuando todo está en juego, minimizando la parálisis por análisis y el miedo al fracaso.',
  },
  {
    num: '02',
    title: 'La anatomía de los altibajos',
    body: 'Manejar la incertidumbre y la frustración operativa sin perder el rumbo. La resiliencia detrás de una PyME en crecimiento.',
  },
  {
    num: '03',
    title: 'Soluciones de experiencia',
    body: 'Problemas comunes a todo negocio, sin importar el rubro, con respuestas prácticas que ya fueron validadas en la calle.',
  },
  {
    num: '04',
    title: 'Historias reales',
    body: 'Aciertos y errores contados por sus protagonistas. El aprendizaje directo del comercio real.',
  },
];

/* Doble corte: los dos trazos del isotipo a 32,5°, relación 14 : 15, el segundo 12% más corto */
function DobleCorte({ className = '' }) {
  return (
    <svg
      className={`dir-corte ${className}`}
      viewBox="0 0 534.27 380.1"
      aria-hidden="true"
      focusable="false"
    >
      <g stroke="currentColor" strokeWidth="28" strokeLinecap="round">
        <line x1="14" y1="336" x2="520.27" y2="14" />
        <line x1="74.75" y1="366.1" x2="520.27" y2="82.74" />
      </g>
    </svg>
  );
}

function PlatformLinks() {
  return (
    <div className="dir-platforms">
      {PLATFORMS.map((p) => (
        <a
          key={p.key}
          href={p.href}
          target="_blank"
          rel="noopener noreferrer"
          className={`dir-btn ${p.primary ? 'dir-btn--lime' : 'dir-btn--ghost'}`}
        >
          <span className={`dir-icon dir-icon--${p.icon}`} aria-hidden="true" />
          <span>{p.label}</span>
        </a>
      ))}
    </div>
  );
}

function ScreenLabel({ index, name }) {
  return (
    <p className="dir-label dir-in">
      <span className="dir-label-index">{index} / 04</span>
      <span>{name}</span>
    </p>
  );
}

export default function Directorio() {
  const pageRef = useRef(null);
  useRevealObserver();

  useEffect(() => {
    document.body.classList.add('bg-black', 'text-white', 'directorio-theme');
    const prevTitle = document.title;
    document.title = 'El Directorio — Guillermo Ramírez';
    return () => {
      document.body.classList.remove('bg-black', 'text-white', 'directorio-theme');
      document.title = prevTitle;
    };
  }, []);

  /* Cada pantalla entra completa cuando llega al centro del viewport */
  useEffect(() => {
    const screens = pageRef.current.querySelectorAll('.dir-screen');
    screens.forEach((s) => {
      s.querySelectorAll('.dir-in').forEach((el, i) => {
        el.style.transitionDelay = `${i * 90}ms`;
      });
    });
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.3 }
    );
    screens.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  /* En táctiles no hay hover: fotos y tarjetas se encienden mientras ocupan el centro de la pantalla */
  useEffect(() => {
    if (!window.matchMedia('(hover: none)').matches) return undefined;
    const photos = pageRef.current.querySelectorAll(
      '.dir-hero-photo, .dir-about-photo, .dir-pillar'
    );
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle('is-lit', entry.isIntersecting);
        });
      },
      { rootMargin: '-35% 0px -35% 0px' }
    );
    photos.forEach((p) => observer.observe(p));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="directorio-page" ref={pageRef}>
      <main>
        {/* 01 — Portada */}
        <section className="dir-screen dir-screen--hero">
          <div className="dir-grid">
            <div className="dir-hero-copy">
              {/* En el celu el zócalo ya trae el isotipo justo arriba: va el logo solo texto */}
              <picture className="dir-logo dir-in">
                <source
                  media="(max-width: 900px)"
                  srcSet={`${ASSETS}/eldirectorio-logo-solo-texto-color.svg`}
                  width="663"
                  height="211"
                />
                <img
                  src={`${ASSETS}/eldirectorio-logo-horizontal-color.svg`}
                  alt="El Directorio Podcast"
                  width="953"
                  height="332"
                />
              </picture>

              <h1 className="dir-title dir-in">
                El detrás de escena del ecosistema emprendedor.{' '}
                <span className="dir-accent">Sin filtros.</span>
              </h1>

              <p className="dir-lead dir-in">
                Conversaciones con empresarios y emprendedores sobre lo que realmente
                importa: los desafíos, los altibajos y las decisiones difíciles.
              </p>

              <div className="dir-in">
                <PlatformLinks />
              </div>
            </div>

            <figure className="dir-hero-photo dir-in">
              <img
                src="/assets/directorio_1.webp"
                alt="Guillermo Ramírez en El Directorio"
                loading="eager"
                decoding="async"
              />
              <figcaption className="dir-zocalo">
                <span className="dir-zocalo-placa">
                  <img src={`${ASSETS}/eldirectorio-isotipo-tinta.svg`} alt="" />
                </span>
                <span className="dir-zocalo-box">
                  <strong>Guillermo Ramírez</strong>
                  <span>Conducción</span>
                </span>
              </figcaption>
            </figure>
          </div>

          <p className="dir-scroll-cue" aria-hidden="true">
            <span>01 / 04</span>
            <span>Deslizá</span>
          </p>
        </section>

        {/* 02 — Qué es */}
        <section className="dir-screen dir-screen--about">
          <div className="dir-grid">
            <figure className="dir-about-photo dir-in">
              <img
                src="/assets/directorio_2.webp"
                alt="Estudio de grabación El Directorio"
                loading="lazy"
                decoding="async"
              />
            </figure>

            <div className="dir-about-copy">
              <ScreenLabel index="02" name="Qué es" />
              <p className="dir-statement dir-in">
                Invitamos a empresarios y emprendedores a hablar de lo que realmente
                importa.{' '}
                <span className="dir-statement-muted">
                  Cómo se gestionan las crisis, cómo se sostiene una empresa en los
                  momentos complejos y qué separa a los que planifican de los que se
                  animan a ejecutar.
                </span>
              </p>

              <dl className="dir-facts dir-in">
                {FACTS.map((f) => (
                  <div key={f.label} className="dir-fact">
                    <dt>{f.label}</dt>
                    <dd>{f.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        {/* 03 — Ejes */}
        <section className="dir-screen dir-screen--pillars">
          <div className="dir-grid">
            <div className="dir-pillars-head">
              <ScreenLabel index="03" name="Ejes de conversación" />
              <h2 className="dir-subtitle dir-in">De qué hablamos.</h2>
            </div>

            <ol className="dir-pillars">
              {PILLARS.map((pillar) => (
                <li key={pillar.num} className="dir-pillar dir-in">
                  <svg
                    className="dir-pillar-corte"
                    viewBox="0 0 534.27 380.1"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <g stroke="currentColor" strokeWidth="28" strokeLinecap="round" fill="none">
                      <line x1="14" y1="336" x2="520.27" y2="14" pathLength="1" />
                      <line x1="74.75" y1="366.1" x2="520.27" y2="82.74" pathLength="1" />
                    </g>
                  </svg>
                  <span className="dir-pillar-num">{pillar.num}</span>
                  <h3 className="dir-pillar-title">{pillar.title}</h3>
                  <p className="dir-pillar-text">{pillar.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 04 — Cierre */}
        <section className="dir-screen dir-screen--closing">
          <div className="dir-grid">
            <div className="dir-closing-copy">
              <ScreenLabel index="04" name="Seguinos" />
              <h2 className="dir-title dir-title--closing dir-in">
                Cero teoría.
                <br />
                100% realidad.
              </h2>
              <div className="dir-in">
                <PlatformLinks />
              </div>
            </div>
            <DobleCorte className="dir-corte--closing dir-in" />
          </div>
        </section>
      </main>

      <Footer variant="home" />
    </div>
  );
}
