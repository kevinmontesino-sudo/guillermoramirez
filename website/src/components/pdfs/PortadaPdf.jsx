import { useState } from 'react';

/**
 * Portada 3:4 de un PDF con estética de libro real apoyado sobre fondo limpio.
 * Si hay `portadaUrl` válida la muestra con acabado editorial; si no,
 * genera una tapa tipográfica sobria de librería para que ningún libro se vea roto.
 */
export default function PortadaPdf({
  titulo,
  portadaUrl,
  destacado = false,
  priority = false,
  size = 'card',
}) {
  const [imgError, setImgError] = useState(false);
  const showImage = Boolean(portadaUrl) && !imgError;

  return (
    <div className={`pdf-cover pdf-cover--${size}${destacado ? ' is-featured' : ''}`}>
      {showImage ? (
        <img
          src={portadaUrl}
          alt={`Portada de ${titulo}`}
          className="pdf-cover-img"
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setImgError(true)}
        />
      ) : (
        <div className="pdf-cover-fallback" aria-hidden="true">
          <div className="pdf-cover-spine" />
          <div className="pdf-cover-inner">
            <span className="pdf-cover-kicker">Guillermo Ramírez</span>
            <strong className="pdf-cover-title">{titulo}</strong>
            <div className="pdf-cover-footer">
              <span className="pdf-cover-tag">Manual digital</span>
              <span className="pdf-cover-format">PDF</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
