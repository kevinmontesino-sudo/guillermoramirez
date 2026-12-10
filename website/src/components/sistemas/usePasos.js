import { useEffect, useRef } from 'react';

/* La intro avanza paso a paso mientras estás arriba del todo (scrollY === 0).
   Apenas llegás al último paso ("Automatizar"), el siguiente gesto hacia abajo
   libera el scroll normal del navegador/Lenis sin saltos ni efecto solapa. */

const DEDO_MINIMO = 24; // px de arrastre para contar como gesto
const RUEDA_EN_REPOSO = 200; // ms sin rueda para aceptar otro gesto
const GESTO_NUEVO = 550; // ms mínimos entre dos pasos con el trackpad

export default function usePasos(seccionRef, total, cambiarPaso, activo) {
  const paso = useRef(0);

  useEffect(() => {
    if (!activo) return undefined;
    let ultimaFuerza = 0;
    let ultimoGesto = 0;
    let ultimaRueda = 0;
    let toque = null;

    const avanzar = (dir) => {
      const siguiente = paso.current + dir;
      if (siguiente >= 0 && siguiente < total) {
        paso.current = siguiente;
        cambiarPaso(siguiente);
      }
    };

    const enIntro = () => window.scrollY < 2;

    // El menú y los campos de texto se manejan solos
    const ajeno = (e) => e.target.closest?.('nav, input, textarea, select');

    const alRodar = (e) => {
      if (e.ctrlKey || ajeno(e)) return;
      const ahora = performance.now();
      const seguido = ahora - ultimaRueda < RUEDA_EN_REPOSO;
      const fuerza = Math.abs(e.deltaY);
      const otro =
        ahora - ultimoGesto > GESTO_NUEVO &&
        ((fuerza > 10 && fuerza > ultimaFuerza * 1.4) || (fuerza >= 80 && fuerza >= ultimaFuerza));
      ultimaFuerza = fuerza;
      ultimaRueda = ahora;

      if (!enIntro()) return;

      const bajando = e.deltaY > 0;
      const subiendo = e.deltaY < 0;

      // Ya en el último paso: si es un gesto nuevo hacia abajo, dejamos scrollear libre
      if (bajando && paso.current === total - 1) {
        if (seguido && !otro) {
          e.preventDefault();
          e.deIntro = true;
        }
        return;
      }

      // En el primer paso hacia arriba no hace falta bloquear
      if (subiendo && paso.current === 0) return;

      e.preventDefault();
      e.deIntro = true;
      if (Math.abs(e.deltaY) < 4) return;
      if (seguido && !otro) return;
      ultimoGesto = ahora;
      avanzar(Math.sign(e.deltaY));
    };

    const alTocar = (e) => {
      toque =
        e.touches.length === 1 && !ajeno(e) && enIntro()
          ? { y: e.touches[0].clientY, usado: false }
          : null;
    };

    const alArrastrar = (e) => {
      if (!toque || toque.usado) return;
      const dy = toque.y - e.touches[0].clientY;
      if (Math.abs(dy) < DEDO_MINIMO) return;
      // En el último paso, deslizar hacia abajo deja scrollear naturalmente
      if (dy > 0 && paso.current === total - 1) {
        toque.usado = true;
        return;
      }
      if (dy < 0 && paso.current === 0) {
        toque.usado = true;
        return;
      }
      toque.usado = true;
      avanzar(Math.sign(dy));
    };

    const alSoltar = () => {
      toque = null;
    };

    const alTeclear = (e) => {
      if (ajeno(e) || e.target.closest?.('a, button, summary') || !enIntro()) return;
      const dir = ['ArrowDown', 'PageDown', ' '].includes(e.key)
        ? 1
        : ['ArrowUp', 'PageUp'].includes(e.key)
          ? -1
          : 0;
      if (!dir) return;
      if (dir > 0 && paso.current === total - 1) return;
      if (dir < 0 && paso.current === 0) return;
      e.preventDefault();
      avanzar(dir);
    };

    const alIrPaso = (e) => {
      const idx = e.detail;
      if (typeof idx === 'number' && idx >= 0 && idx < total) {
        paso.current = idx;
        cambiarPaso(idx);
      }
    };

    window.addEventListener('wheel', alRodar, { passive: false });
    window.addEventListener('touchstart', alTocar, { passive: true });
    window.addEventListener('touchmove', alArrastrar, { passive: true });
    window.addEventListener('touchend', alSoltar, { passive: true });
    window.addEventListener('touchcancel', alSoltar, { passive: true });
    window.addEventListener('keydown', alTeclear);
    window.addEventListener('sx:ir-paso', alIrPaso);

    return () => {
      window.removeEventListener('wheel', alRodar);
      window.removeEventListener('touchstart', alTocar);
      window.removeEventListener('touchmove', alArrastrar);
      window.removeEventListener('touchend', alSoltar);
      window.removeEventListener('touchcancel', alSoltar);
      window.removeEventListener('keydown', alTeclear);
      window.removeEventListener('sx:ir-paso', alIrPaso);
    };
  }, [seccionRef, total, cambiarPaso, activo]);
}
