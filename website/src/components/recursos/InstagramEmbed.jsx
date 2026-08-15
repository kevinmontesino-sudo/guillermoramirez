import { useEffect, useRef, useState } from 'react';

let scriptPromise = null;

/* El embed oficial de Instagram (embed.js) expone window.instgrm.Embeds.process()
   que escanea el DOM buscando <blockquote class="instagram-media"> y los
   convierte en el reproductor real. Como esto es una SPA, el script solo se
   carga una vez para toda la sesión — en cada recurso nuevo solo hay que
   volver a llamar a process(). */
function cargarEmbedScript() {
  if (window.instgrm) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const existente = document.querySelector('script[src*="instagram.com/embed.js"]');
    if (existente) {
      existente.addEventListener('load', resolve, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://www.instagram.com/embed.js';
    script.async = true;
    script.onload = resolve;
    script.onerror = reject;
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export default function InstagramEmbed({ url }) {
  const containerRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelado = false;
    setFailed(false);

    cargarEmbedScript()
      .then(() => {
        if (cancelado) return;
        window.instgrm?.Embeds?.process();
      })
      .catch(() => {
        if (!cancelado) setFailed(true);
      });

    return () => {
      cancelado = true;
    };
  }, [url]);

  if (!url) return null;

  if (failed) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="recurso-action">
        Ver el reel en Instagram ↗
      </a>
    );
  }

  return (
    <div className="ig-embed-wrap" ref={containerRef}>
      <blockquote
        className="instagram-media"
        data-instgrm-permalink={url}
        data-instgrm-version="14"
        style={{ margin: '0 auto', maxWidth: 400 }}
      />
    </div>
  );
}
