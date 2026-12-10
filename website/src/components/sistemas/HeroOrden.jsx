import { useEffect, useRef, useState } from 'react';
import { PASOS } from '../../data/sistemas';
import usePasos from './usePasos';

const TOTAL = 121;
// Cuadros con fondo transparente. AVIF en dos tamaños; WebP solo si el
// navegador no lee AVIF.
const cuadro = (carpeta, i, tipo = 'avif') =>
  `/assets/sistemas/intro-v2/${carpeta}/${String(i).padStart(3, '0')}.${tipo}`;

// Cinco paradas (promesa + 4 pasos)
// Cuadro de cada parada: las conexiones aparecen recién en "Conectar".
const PARADAS = [0, 18, 64, 104, 120];
// La animación persigue la parada con un resorte sin rebote: tiene su propio
// ritmo y, si se sigue deslizando, cambia de destino sin frenar en seco
const FUERZA = 4.2; // más alto = más rápido
const MAX_CUADROS_POR_SEGUNDO = 42;

// Una palabra gigante por momento (promesa + 4 pasos)
const PALABRAS = ['Sistematizá', ...PASOS.map((p) => p.nombre)];
const BAJADAS = [
  'No te adaptes al sistema. Adaptá el sistema a tu empresa.',
  ...PASOS.map((p) => p.texto),
];

function Palabras({ visible }) {
  return (
    <div className="sx-palabras">
      {PALABRAS.map((texto, i) => {
        const Etiqueta = i === 0 ? 'p' : 'h2';
        const estado = i === visible ? ' is-on' : i < visible ? ' is-ida' : '';
        return (
          <Etiqueta key={texto} className={`sx-gigante${estado}`} aria-label={texto}>
            {[...texto].map((letra, k) => (
              <span key={k} style={{ '--i': k }} aria-hidden="true">
                {letra}
              </span>
            ))}
          </Etiqueta>
        );
      })}
    </div>
  );
}

export default function HeroOrden() {
  const seccionRef = useRef(null);
  const canvasRef = useRef(null);
  const visualRef = useRef(null);
  const [panel, setPanel] = useState(0);
  const [quieto] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  // cuadro hacia el que va la animación
  const objetivoRef = useRef(quieto ? TOTAL - 1 : 0);
  // un deslizamiento, un paso
  usePasos(seccionRef, PARADAS.length, setPanel, !quieto);

  useEffect(() => {
    if (!quieto) objetivoRef.current = PARADAS[panel];
  }, [panel, quieto]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const imagenes = [];
    let actual = quieto ? TOTAL - 1 : 0;
    let velocidad = 0;
    let antes = 0;
    let huella = '';
    let raf = 0;

    const lista = (i) => imagenes[i]?.complete && imagenes[i].naturalWidth > 0;

    const dibujar = () => {
      // Si el cuadro pedido todavía no bajó, usa el anterior más cercano
      let i = Math.round(actual);
      while (i > 0 && !lista(i)) i--;
      if (!lista(i)) return;

      const origen = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nueva = `${i}|${origen.width}x${origen.height}`;
      if (nueva === huella) return;
      huella = nueva;

      const ancho = Math.round(origen.width * dpr);
      const alto = Math.round(origen.height * dpr);
      if (canvas.width !== ancho || canvas.height !== alto) {
        canvas.width = ancho;
        canvas.height = alto;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, origen.width, origen.height);

      // Dónde van los objetos dentro de la escena (se define en el CSS)
      const estilo = getComputedStyle(canvas);
      const parte = (nombre) => parseFloat(estilo.getPropertyValue(nombre));
      const cajaAlto = origen.height * parte('--alto');
      const lado = Math.min(origen.width * parte('--ancho'), cajaAlto);
      ctx.drawImage(
        imagenes[i],
        (origen.width - lado) / 2,
        origen.height * parte('--arriba') + (cajaAlto - lado) / 2,
        lado,
        lado
      );

    };

    // Se calcula con el tiempo real: se ve igual a 60 o a 120 Hz
    const animar = (ahora) => {
      const dt = Math.min(0.05, antes ? (ahora - antes) / 1000 : 0);
      antes = ahora;
      const objetivo = objetivoRef.current;
      velocidad += (FUERZA * FUERZA * (objetivo - actual) - 2 * FUERZA * velocidad) * dt;
      velocidad = Math.max(-MAX_CUADROS_POR_SEGUNDO, Math.min(MAX_CUADROS_POR_SEGUNDO, velocidad));
      actual += velocidad * dt;
      if (Math.abs(objetivo - actual) < 0.4 && Math.abs(velocidad) < 1) {
        actual = objetivo;
        velocidad = 0;
      }
      dibujar();
      // prepara los cuadros que vienen, para que no traben al mostrarse
      const sentido = Math.sign(velocidad);
      if (sentido) {
        for (let k = 1; k <= 4; k++) {
          imagenes[Math.round(actual) + k * sentido]?.decode().catch(() => {});
        }
      }
      raf = requestAnimationFrame(animar);
    };

    // En celular alcanza con la versión chica
    const carpeta = window.innerWidth < 700 ? '720' : '1200';
    // Primero los cuadros donde frena cada palabra, después uno cada 8, 4, 2
    // y al final todos: la animación sirve enseguida y se va afinando sola.
    const todos = [...Array(TOTAL).keys()];
    const pedir = quieto
      ? [TOTAL - 1]
      : [...new Set([...PARADAS, ...[8, 4, 2, 1].flatMap((c) => todos.filter((i) => i % c === 0))])];
    let vigente = true;
    const bajar = () => {
      const i = pedir.shift();
      if (!vigente || i === undefined) return;
      const img = new Image();
      img.onload = () => {
        huella = '';
        dibujar();
        bajar();
      };
      img.onerror = () => {
        img.onerror = bajar;
        img.src = cuadro('webp', i, 'webp');
      };
      img.src = cuadro(carpeta, i);
      imagenes[i] = img;
    };
    for (let n = 0; n < 8; n++) bajar(); // de a 8, para no ahogar la conexión

    // Solo redibuja mientras la intro está en pantalla
    const observador = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      antes = 0;
      if (e.isIntersecting) raf = requestAnimationFrame(animar);
    });
    observador.observe(seccionRef.current);

    return () => {
      vigente = false;
      observador.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [quieto]);

  // Todas las palabras usan el mismo tamaño: el que hace entrar a la más larga
  useEffect(() => {
    const ajustar = () => {
      const visual = visualRef.current;
      if (!visual) return;
      const palabras = [...visual.querySelectorAll('.sx-gigante')];
      palabras.forEach((el) => (el.style.fontSize = '100px'));
      const ancha = Math.max(...palabras.map((el) => el.offsetWidth));
      const justo = (visual.clientWidth * 0.92 * 100) / ancha;
      // que entre en su franja, sin llegar a los objetos
      const estira = parseFloat(getComputedStyle(palabras[0]).getPropertyValue('--estira')) || 1;
      const alto = palabras[0].parentElement.clientHeight / (estira * 1.14);
      const cuerpo = `${Math.min(justo, alto)}px`;
      palabras.forEach((el) => (el.style.fontSize = cuerpo));
    };
    ajustar();
    document.fonts?.load('900 100px Archivo').then(ajustar, () => {});
    document.fonts?.ready.then(ajustar);
    window.addEventListener('resize', ajustar);
    return () => window.removeEventListener('resize', ajustar);
  }, []);

  const visible = quieto ? 0 : panel;
  const enUltimo = visible === PALABRAS.length - 1;

  const irAPaso = (i) => {
    window.dispatchEvent(new CustomEvent('sx:ir-paso', { detail: i }));
  };

  return (
    <header
      ref={seccionRef}
      className={`sx-historia${quieto ? ' is-quieto' : ''}${enUltimo ? ' is-fin' : ''}`}
    >
      <div className="sx-escena">
        <div className="sx-visual" ref={visualRef}>
          <Palabras visible={visible} />
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="Celular, cuaderno, tickets, calculadora, cajas y computadora sueltos que se ordenan y quedan conectados a un mismo centro"
            onContextMenu={(e) => e.preventDefault()}
          />
        </div>

        <div className="sx-hero-pie">
          <p className="sx-hero-bajada" key={visible}>
            {BAJADAS[visible]}
          </p>

          {!quieto && (
            <div className="sx-hero-guia" aria-label="Progreso de la introducción">
              <span className={`sx-hero-pista${visible > 0 ? ' is-oculta' : ''}`}>
                Deslizá
              </span>
              <div className="sx-hero-barras" role="tablist">
                {PALABRAS.map((nombre, i) => (
                  <button
                    key={nombre}
                    type="button"
                    role="tab"
                    aria-selected={i === visible}
                    aria-label={`Paso ${i + 1}: ${nombre}`}
                    className={`sx-hero-barra${i === visible ? ' is-activa' : i < visible ? ' is-hecha' : ''}`}
                    onClick={() => irAPaso(i)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* el título de la página queda para buscadores y lectores de pantalla */}
        <h1 className="sx-oculto">
          Sistematizá: no te adaptes al sistema, adaptá el sistema a tu empresa.
        </h1>
      </div>
    </header>
  );
}
