import { useEffect } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

// Lo que va apareciendo a medida que se baja (los videos tienen lo suyo)
const ENTRAN = [
  '.sx-etiqueta',
  '.sx-titulo',
  '.sx-sub',
  '.sx-situaciones li',
  '.sx-frente h3',
  '.sx-frente h3 + p',
  '.sx-chips',
  '.sx-cuatro > div',
  '.sx-claude',
  '.sx-comienzo li',
  '.sx-foto',
  '.sx-dos p',
  '.sx-dos blockquote',
  '.sx-pregunta',
  '.sx-form',
].join(',');

/* Scroll con inercia (rueda y trackpad; en el celular manda el teléfono) y
   entradas suaves de cada elemento. Con "reducir movimiento", nada de esto. */
export default function useScrollSuave() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.14, // más bajo = desliza más
      allowNestedScroll: true,
      // los gestos que usa la intro por pasos no mueven la página
      virtualScroll: ({ event }) => !event.deIntro,
    });

    const piezas = [...document.querySelectorAll(`.sx main :is(${ENTRAN})`)];
    const observador = new IntersectionObserver(
      (entradas) => {
        let orden = 0;
        entradas.forEach(({ isIntersecting, target }) => {
          if (!isIntersecting) return;
          // lo que entra junto lo hace en fila, no todo a la vez
          target.style.animationDelay = `${Math.min(orden++, 3) * 50}ms`;
          target.classList.add('sx-llego');
          observador.unobserve(target);
        });
      },
      { rootMargin: '0px 0px 12% 0px' } // arranca antes de que se vea
    );
    piezas.forEach((el) => {
      el.classList.add('sx-entra');
      observador.observe(el);
    });

    return () => {
      observador.disconnect();
      piezas.forEach((el) => el.classList.remove('sx-entra', 'sx-llego'));
      lenis.destroy();
    };
  }, []);
}
