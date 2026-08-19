import { useState, useMemo, useEffect, lazy, Suspense } from 'react';
import useRevealObserver from '../hooks/useRevealObserver';
import { useRecursos } from '../hooks/useRecursos';
import PromptCard from '../components/recursos/PromptCard';
import RegaloGuia from '../components/recursos/RegaloGuia';
import Footer from '../components/Footer';
import './Recursos.css';

const Plasma = lazy(() => import('../components/Plasma'));

/* El shader es caro: en pantallas chicas bajamos resolución interna y FPS,
   y lo desactivamos del todo si el usuario pidió menos movimiento. */
function usePlasmaSettings() {
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const isMobile = window.innerWidth < 760;
    setSettings(
      isMobile
        ? { renderScale: 0.3, targetFps: 30, iterations: 32, scale: 1.6, mouseInteractive: false }
        : { renderScale: 0.48, targetFps: 60, iterations: 50, scale: 1.3, mouseInteractive: true }
    );
  }, []);

  return settings;
}

export default function Recursos() {
  const [filtro, setFiltro] = useState('Todos');
  const plasma = usePlasmaSettings();
  const { recursos, cargando } = useRecursos();

  useEffect(() => {
    document.body.classList.add('bg-black', 'text-white', 'tech-theme');
    return () => document.body.classList.remove('bg-black', 'text-white', 'tech-theme');
  }, []);

  const categorias = useMemo(
    () => ['Todos', ...Array.from(new Set(recursos.map((r) => r.categoria)))],
    [recursos]
  );

  const visibles = useMemo(
    () => (filtro === 'Todos' ? recursos : recursos.filter((r) => r.categoria === filtro)),
    [filtro, recursos]
  );

  useRevealObserver([filtro, cargando]);

  return (
    <div className="recursos-page">
      {/* Fondo animado detrás de toda la página */}
      {plasma && (
        <div className="recursos-plasma" aria-hidden="true">
          <Suspense fallback={null}>
            <Plasma
              color="#00FF88"
              speed={0.6}
              direction="forward"
              opacity={0.5}
              maxDpr={1.5}
              {...plasma}
            />
          </Suspense>
        </div>
      )}

      <div className="recursos-content">
        <section className="recursos-hero">
          <div className="container">
            <div className="reveal-mask">
              <span className="recursos-eyebrow mask-text">Equipo Guillermo Ramírez</span>
            </div>
            <div className="reveal-mask">
              <h1 className="recursos-title mask-text">Recursos</h1>
            </div>
            <div className="reveal-mask delay-1">
              <p className="recursos-lead mask-text">
                Todo lo que compartimos en los reels, en un solo lugar. Es tuyo, agarralo.
              </p>
            </div>
            <div className="reveal-mask delay-2">
              <a
                href="https://www.instagram.com/guillermoramiez95/"
                target="_blank"
                rel="noopener noreferrer"
                className="recursos-ig mask-text"
              >
                Lo único que te pedimos: seguinos en Instagram →
              </a>
            </div>
          </div>
        </section>

        <RegaloGuia />

        <section className="recursos-body">
          <div className="container">
            <div className="recursos-filtros">
              {categorias.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`filtro-btn${filtro === cat ? ' is-active' : ''}`}
                  onClick={() => setFiltro(cat)}
                >
                  {cat}
                </button>
              ))}
              <span className="recursos-count">
                {visibles.length} {visibles.length === 1 ? 'recurso' : 'recursos'}
              </span>
            </div>

            {cargando ? (
              <p className="recursos-cargando">Cargando…</p>
            ) : (
              <div className="recursos-lista">
                {visibles.map((r, i) => (
                  <PromptCard key={r.id} recurso={r} index={i} />
                ))}
              </div>
            )}

            <p className="recursos-nota">Sumamos uno nuevo con cada reel.</p>
          </div>
        </section>

        <Footer variant="home" />
      </div>
    </div>
  );
}
