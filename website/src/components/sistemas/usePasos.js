import { useEffect, useRef } from 'react';

/* La intro es una pantalla fija: no scrollea. Cada gesto (dedo, rueda o
   teclado) cambia de paso, y recién pasado el último la página baja. En el
   resto de la página el scroll es el normal del navegador. */

const DURACION = 700; // ms para bajar de la intro o volver
const DEDO_MINIMO = 24; // px de arrastre para contar como gesto
const RUEDA_EN_REPOSO = 200; // ms sin rueda para aceptar otro gesto
const GESTO_NUEVO = 550; // ms mínimos entre dos pasos con el trackpad

export default function usePasos(seccionRef, total, cambiarPaso, activo) {
  const paso = useRef(0);

  useEffect(() => {
    if (!activo) return undefined;
    const seccion = seccionRef.current;
    let raf = 0;
    let viajando = false;
    let ultimaFuerza = 0;
    let ultimoGesto = 0;
    let tragando = false; // inercia que sobra después de salir de la intro
    let ultimaRueda = 0;
    let toque = null;
    let reposo = 0;
    let yAnterior = window.scrollY;
    let sentido = 1;

    const alto = () => Math.round(seccion.offsetHeight);

    // Lleva la página al borde de arriba o de abajo de la intro
    const viajar = (hasta) => {
      const desde = window.scrollY;
      const inicio = performance.now();
      viajando = true;
      tragando = hasta > desde;
      cancelAnimationFrame(raf);
      const mover = (ahora) => {
        const t = Math.min(1, (ahora - inicio) / DURACION);
        const suave = 0.5 - Math.cos(Math.PI * t) / 2;
        window.scrollTo({ top: desde + (hasta - desde) * suave, behavior: 'instant' });
        if (t < 1) raf = requestAnimationFrame(mover);
        else viajando = false;
      };
      raf = requestAnimationFrame(mover);
    };

    const avanzar = (dir) => {
      if (viajando) return;
      const siguiente = paso.current + dir;
      if (siguiente >= total) {
        viajar(alto());
      } else if (siguiente >= 0) {
        paso.current = siguiente;
        cambiarPaso(siguiente);
      }
    };

    // El gesto es de la intro mientras ella esté arriba de todo
    const enIntro = () => viajando || window.scrollY < 2;

    // El menú y los campos de texto se manejan solos
    const ajeno = (e) => e.target.closest?.('nav, input, textarea, select');

    const alRodar = (e) => {
      if (e.ctrlKey || ajeno(e)) return;
      const ahora = performance.now();
      // la inercia del trackpad cuenta como el mismo gesto
      const seguido = ahora - ultimaRueda < RUEDA_EN_REPOSO;
      const fuerza = Math.abs(e.deltaY);
      // un envión solo se va apagando: si vuelve a crecer, es otro gesto
      // (o una rueda con muescas, que siempre manda la misma fuerza alta)
      const otro =
        ahora - ultimoGesto > GESTO_NUEVO &&
        ((fuerza > 10 && fuerza > ultimaFuerza * 1.4) || (fuerza >= 80 && fuerza >= ultimaFuerza));
      ultimaFuerza = fuerza;
      if (!seguido) tragando = false;
      // se anota siempre: si el envión llega arriba desde abajo, no retrocede un paso
      ultimaRueda = ahora;
      if (!enIntro() && !tragando) return;
      e.preventDefault();
      e.deIntro = true; // el scroll con inercia no lo toma
      if (!enIntro() || Math.abs(e.deltaY) < 4) return;
      if (seguido && !otro) return;
      ultimoGesto = ahora;
      avanzar(Math.sign(e.deltaY));
    };

    const alTocar = (e) => {
      clearTimeout(reposo);
      toque = e.touches.length === 1 && !ajeno(e) && enIntro()
        ? { y: e.touches[0].clientY, usado: false }
        : null;
    };

    // La intro tiene touch-action: none, así que el navegador no la mueve
    const alArrastrar = (e) => {
      if (!toque || toque.usado) return;
      const dy = toque.y - e.touches[0].clientY;
      if (Math.abs(dy) < DEDO_MINIMO) return;
      toque.usado = true;
      avanzar(Math.sign(dy));
    };

    const alSoltar = () => {
      toque = null;
      acomodar();
    };

    const alTeclear = (e) => {
      if (ajeno(e) || e.target.closest?.('a, button, summary') || !enIntro()) return;
      const dir = ['ArrowDown', 'PageDown', ' '].includes(e.key) ? 1
        : ['ArrowUp', 'PageUp'].includes(e.key) ? -1 : 0;
      if (!dir) return;
      e.preventDefault();
      avanzar(dir);
    };

    // Nunca queda media intro en pantalla: sigue hacia donde se venía
    function acomodar() {
      clearTimeout(reposo);
      reposo = setTimeout(() => {
        const y = window.scrollY;
        if (toque || viajando || y < 2 || y > alto() - 2) return;
        viajar(sentido > 0 ? alto() : 0);
      }, 160);
    }

    const alScrollear = () => {
      const y = window.scrollY;
      if (y !== yAnterior) sentido = Math.sign(y - yAnterior);
      yAnterior = y;
      acomodar();
    };

    window.addEventListener('wheel', alRodar, { passive: false });
    window.addEventListener('touchstart', alTocar, { passive: true });
    window.addEventListener('touchmove', alArrastrar, { passive: true });
    window.addEventListener('touchend', alSoltar, { passive: true });
    window.addEventListener('touchcancel', alSoltar, { passive: true });
    window.addEventListener('keydown', alTeclear);
    window.addEventListener('scroll', alScrollear, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(reposo);
      window.removeEventListener('wheel', alRodar);
      window.removeEventListener('touchstart', alTocar);
      window.removeEventListener('touchmove', alArrastrar);
      window.removeEventListener('touchend', alSoltar);
      window.removeEventListener('touchcancel', alSoltar);
      window.removeEventListener('keydown', alTeclear);
      window.removeEventListener('scroll', alScrollear);
    };
  }, [seccionRef, total, cambiarPaso, activo]);
}
