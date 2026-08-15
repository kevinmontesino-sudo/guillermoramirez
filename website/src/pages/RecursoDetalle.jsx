import { useState, useEffect, lazy, Suspense } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useRecurso } from '../hooks/useRecursos';
import { copiarAlPortapapeles } from '../lib/clipboard';
import InstagramEmbed from '../components/recursos/InstagramEmbed';
import './Recursos.css';

const Plasma = lazy(() => import('../components/Plasma'));

function usePlasmaSettings() {
  const [settings, setSettings] = useState(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const isMobile = window.innerWidth < 760;
    setSettings(
      isMobile
        ? { renderScale: 0.3, targetFps: 30, iterations: 32, scale: 1.6, mouseInteractive: false }
        : { renderScale: 0.48, targetFps: 60, iterations: 50, scale: 1.3, mouseInteractive: true }
    );
  }, []);
  return settings;
}

export default function RecursoDetalle() {
  const { id } = useParams();
  const { recurso, cargando, notFound } = useRecurso(id);
  const plasma = usePlasmaSettings();
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    document.body.classList.add('bg-black', 'text-white', 'tech-theme');
    return () => document.body.classList.remove('bg-black', 'text-white', 'tech-theme');
  }, []);

  const handleCopyPrompt = async () => {
    if (!recurso) return;
    if (await copiarAlPortapapeles(recurso.prompt)) {
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    }
  };

  const handleCopyLink = async () => {
    if (await copiarAlPortapapeles(window.location.href)) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  return (
    <div className="recursos-page">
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
        <section className="detalle-hero">
          <div className="container">
            <Link to="/recursos" className="detalle-volver">
              ← Todos los recursos
            </Link>

            {cargando && <p className="recursos-cargando">Cargando…</p>}

            {!cargando && notFound && (
              <div className="detalle-notfound">
                <h1>No encontramos este recurso</h1>
                <p>Puede que se haya movido o borrado. Mirá el resto acá:</p>
                <Link to="/recursos" className="recurso-action is-primary">
                  Ver todos los recursos
                </Link>
              </div>
            )}

            {!cargando && recurso && (
              <>
                <span className="recursos-eyebrow mask-text">{recurso.categoria}</span>
                <h1 className="detalle-title">{recurso.titulo}</h1>
                <p className="detalle-problema">{recurso.problema}</p>

                <div className="recurso-meta detalle-meta">
                  {recurso.herramienta}
                  {recurso.tiempo ? ` · ${recurso.tiempo}` : ''}
                </div>

                <div className="recurso-actions detalle-actions">
                  <button type="button" className="recurso-action is-primary" onClick={handleCopyPrompt}>
                    {copiedPrompt ? 'Copiado ✓' : 'Copiar prompt'}
                  </button>
                  <button type="button" className="recurso-action" onClick={handleCopyLink}>
                    {copiedLink ? 'Link copiado ✓' : 'Copiar link para compartir'}
                  </button>
                  {recurso.reel && (
                    <a
                      href={recurso.reel}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="recurso-action"
                    >
                      Abrir en Instagram
                    </a>
                  )}
                </div>

                {recurso.reel && (
                  <div className="detalle-reel">
                    <a
                      href="https://www.instagram.com/guillermoramiez95/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="recursos-ig detalle-reel-ig"
                    >
                      El tutorial es este reel — si te sirve, seguinos en Instagram →
                    </a>
                    <InstagramEmbed url={recurso.reel} />
                  </div>
                )}

                <div className="recurso-prompt detalle-prompt">{recurso.prompt}</div>

                {recurso.comoUsarlo?.length > 0 && (
                  <div className="recurso-pasos detalle-pasos">
                    <h4>Cómo usarlo</h4>
                    <ol>
                      {recurso.comoUsarlo.map((paso, i) => (
                        <li key={i}>{paso}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
