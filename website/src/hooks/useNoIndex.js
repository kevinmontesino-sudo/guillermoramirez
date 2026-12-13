import { useEffect } from 'react';

/**
 * Marca la ruta actual como no indexable por buscadores (meta robots + googlebot)
 * y actualiza el título del documento mientras está montada.
 */
export default function useNoIndex(title) {
  useEffect(() => {
    const previousTitle = document.title;
    if (title) document.title = title;

    const metaRobots = document.createElement('meta');
    metaRobots.name = 'robots';
    metaRobots.content = 'noindex, nofollow, noarchive';
    document.head.appendChild(metaRobots);

    const metaGoogle = document.createElement('meta');
    metaGoogle.name = 'googlebot';
    metaGoogle.content = 'noindex, nofollow';
    document.head.appendChild(metaGoogle);

    document.body.classList.add('pdfs-body');

    return () => {
      document.title = previousTitle;
      metaRobots.remove();
      metaGoogle.remove();
      document.body.classList.remove('pdfs-body');
    };
  }, [title]);
}
