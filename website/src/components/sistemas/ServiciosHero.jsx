import { useRef } from 'react';
import useTerminalTypewriter from '../../hooks/useTerminalTypewriter';
import ThreadsBg from '../ThreadsBg';

export default function ServiciosHero() {
  const terminalRef = useRef(null);
  useTerminalTypewriter(terminalRef);

  return (
    <header className="hero">
      <ThreadsBg variant="top" />

      <div className="hero-container">
        <div className="hero-text-block">
          <div className="hero-titles">
            <div className="reveal-mask headline">
              <h1 className="mask-text">SISTEMAS, DISEÑOS</h1>
            </div>
            <div className="reveal-mask subheadline">
              <h1 className="mask-text delay-1">Y AUTOMATIZACIONES</h1>
            </div>
          </div>
          <div className="hero-desc reveal-mask delay-3">
            <p className="mask-text">Hacemos programas a medida para que tu negocio funcione mejor sin sumar gente. Automatizamos las tareas repetitivas, conectamos los sistemas que ya usás y armamos herramientas que te ahorran horas todos los días.</p>
          </div>
        </div>

        {/* CSS Network Nodes & Terminal Visual (Pure Tech, No Photos) */}
        <div className="hero-visual-tech reveal-image delay-2">
          <div className="image-wrapper tech-visual-wrapper">
            <div className="tech-grid-bg"></div>
            <div className="terminal-header">
              <span className="terminal-dot red"></span>
              <span className="terminal-dot yellow"></span>
              <span className="terminal-dot green"></span>
              <span className="terminal-title">tu-negocio // diagnóstico</span>
            </div>
            <div className="terminal-body" id="hero-terminal-body" ref={terminalRef}>
              <div className="terminal-line"><span className="t-prompt">$</span> analizar tareas repetitivas</div>
              <div className="terminal-line t-success">✓ Encontramos puntos donde un sistema puede ahorrar tiempo.</div>
              <div className="terminal-line"><span className="t-prompt">$</span> ver resumen</div>
              <div className="terminal-code">
{`{
  `}<span className="t-key">"tarea_manual"</span>: <span className="t-val">"cargar datos a mano"</span>,{`
  `}<span className="t-key">"se_puede_automatizar"</span>: <span className="t-val">"muy probable"</span>,{`
  `}<span className="t-key">"tiempo_estimado"</span>: <span className="t-val">"a definir con vos"</span>,{`
  `}<span className="t-key">"forma_de_hacerlo"</span>: <span className="t-val">"a medida, según tu caso"</span>{`
}`}
              </div>
              <div className="terminal-line"><span className="t-prompt">$</span> siguiente paso</div>
              <div className="terminal-line t-success">● charlar 15 minutos para ver qué te conviene.</div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
