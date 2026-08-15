import { useState } from 'react';
import { Link } from 'react-router-dom';
import { copiarAlPortapapeles } from '../../lib/clipboard';

/* Fila editorial de un recurso: número de índice, título, bajada y acciones.
   Al abrirla muestra el prompt completo y los pasos para usarlo. */
export default function PromptCard({ recurso, index }) {
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [open, setOpen] = useState(false);

  const handleCopy = async (e) => {
    e.stopPropagation();
    if (await copiarAlPortapapeles(recurso.prompt)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleCopyLink = async (e) => {
    e.stopPropagation();
    const url = `${window.location.origin}/recursos/${recurso.id}`;
    if (await copiarAlPortapapeles(url)) {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    }
  };

  return (
    <article className={`recurso-row reveal-mask${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="recurso-main"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span className="recurso-num">{String(index + 1).padStart(2, '0')}</span>

        <span className="recurso-body">
          <span className="recurso-title">{recurso.titulo}</span>
          <span className="recurso-problema-corto">{recurso.problema}</span>
          <span className="recurso-meta">
            {recurso.categoria}
            {recurso.herramienta ? ` · ${recurso.herramienta}` : ''}
            {recurso.tiempo ? ` · ${recurso.tiempo}` : ''}
          </span>
        </span>

        <span className="recurso-chevron" aria-hidden="true" />
      </button>

      <div className="recurso-actions">
        <button type="button" className="recurso-action is-primary" onClick={handleCopy}>
          {copied ? 'Copiado ✓' : 'Copiar'}
        </button>
        <button type="button" className="recurso-action" onClick={() => setOpen((o) => !o)}>
          {open ? 'Cerrar' : 'Leerlo entero'}
        </button>
        <button type="button" className="recurso-action" onClick={handleCopyLink}>
          {linkCopied ? 'Link copiado ✓' : 'Copiar link'}
        </button>
        <Link
          to={`/recursos/${recurso.id}`}
          className="recurso-action"
          onClick={(e) => e.stopPropagation()}
        >
          Abrir ↗
        </Link>
        {recurso.reel && (
          <a
            href={recurso.reel}
            target="_blank"
            rel="noopener noreferrer"
            className="recurso-action"
            onClick={(e) => e.stopPropagation()}
          >
            Ver el reel
          </a>
        )}
      </div>

      {open && (
        <div className="recurso-detalle">
          <div className="recurso-prompt">{recurso.prompt}</div>

          {recurso.comoUsarlo?.length > 0 && (
            <div className="recurso-pasos">
              <h4>Cómo usarlo</h4>
              <ol>
                {recurso.comoUsarlo.map((paso, i) => (
                  <li key={i}>{paso}</li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
