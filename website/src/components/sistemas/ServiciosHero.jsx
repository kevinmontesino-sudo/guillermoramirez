import { useRef } from 'react';
import useTerminalTypewriter from '../../hooks/useTerminalTypewriter';

export default function ServiciosHero() {
  const terminalRef = useRef(null);
  useTerminalTypewriter(terminalRef);

  return (
    <header className="hero">
      <div className="hero-container">
        <div className="hero-text-block">
          <div className="hero-titles">
            <div className="reveal-mask headline">
              <h1 className="mask-text">SISTEMAS.</h1>
            </div>
            <div className="reveal-mask subheadline">
              <h1 className="mask-text delay-1">ESCALAR.</h1>
            </div>
          </div>
          <div className="hero-desc reveal-mask delay-3">
            <p className="mask-text">No hacemos páginas de plantilla ni arrastramos bloques genéricos. Desarrollamos la arquitectura digital y el orden absoluto que duplica la capacidad operativa de tu empresa sin contratar más personal. Automatización blindada, sistemas de facturación de hierro e IA que vende sola.</p>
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
              <span className="terminal-title">TuEmpresa // Core-Engine v4.0.1</span>
            </div>
            <div className="terminal-body" id="hero-terminal-body" ref={terminalRef}>
              <div className="terminal-line"><span className="t-prompt">$</span> npm run build:infrastructure</div>
              <div className="terminal-line t-success">✓ Custom ERP Database clusters successfully synced. [12ms]</div>
              <div className="terminal-line"><span className="t-prompt">$</span> cat manifests/optimization.json</div>
              <div className="terminal-code">
{`{
  `}<span className="t-key">"empresa"</span>: <span className="t-val">"Líder en Distribución"</span>,{`
  `}<span className="t-key">"estado"</span>: <span className="t-val">"Escalando sin límites"</span>,{`
  `}<span className="t-key">"procesos_manuales"</span>: <span className="t-val">"0%"</span>,{`
  `}<span className="t-key">"orden"</span>: <span className="t-val">"100%"</span>,{`
  `}<span className="t-key">"infraestructura"</span>: <span className="t-val">"Código puro"</span>{`
}`}
              </div>
              <div className="terminal-line"><span className="t-prompt">$</span> systemctl status automated-growth</div>
              <div className="terminal-line t-success">● active (running) - Optimizing cash flows and automation pipelines...</div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
