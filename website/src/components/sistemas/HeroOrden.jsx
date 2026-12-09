import { useEffect, useRef, useState } from 'react';
import { PASOS } from '../../data/sistemas';
import BotonContacto from './BotonContacto';

const TOTAL = 61;
// Cuadros con el fondo recortado, para que la palabra quede detrás de los objetos
const cuadro = (i) => `/assets/sistemas/orden-recorte/${String(i).padStart(3, '0')}.webp`;

// Cinco paradas (promesa + 4 pasos), una por scroll.
// [avance, cuadro]: las conexiones aparecen recién en "Conectar".
const RECORRIDO = [
  [0, 0], [0.25, 9], [0.5, 32], [0.75, 52], [1, 60],
];
// A partir de qué avance se muestra cada panel: a mitad de camino entre paradas
const CORTES = [0, 0.125, 0.375, 0.625, 0.875];

// Una palabra gigante por momento (promesa + 4 pasos)
const PALABRAS = ['Sistematizá', ...PASOS.map((p) => p.nombre)];

// La palabra va detrás de los objetos. Donde la cruzan, el lienzo dibuja solo
// el contorno de cada letra encima: el objeto se ve entero y la palabra se
// sigue leyendo (efecto de presentación de Fórmula 1).
// Dos pasadas: sombra oscura y línea blanca, para que se lea también sobre claro.
const TRAZOS = [
  { color: 'rgba(0, 0, 0, 0.45)', grosor: 4.6 },
  { color: '#fff', grosor: 2 },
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

// Letras que se ven en este momento, en las coordenadas del lienzo
function letrasVisibles(visual, origen) {
  const letras = [];
  visual.querySelectorAll('.sx-gigante.is-on, .sx-gigante.is-ida').forEach((palabra) => {
    const cuerpo = parseFloat(palabra.style.fontSize);
    if (!cuerpo) return;
    const estira = parseFloat(getComputedStyle(palabra).getPropertyValue('--estira')) || 1;
    for (const span of palabra.children) {
      const opacidad = parseFloat(getComputedStyle(span).opacity);
      if (opacidad < 0.02) continue;
      const r = span.getBoundingClientRect();
      letras.push({
        texto: span.textContent.toLocaleUpperCase('es'),
        x: r.left - origen.left,
        y: r.top - origen.top,
        cuerpo,
        estira,
        opacidad,
      });
    }
  });
  return letras;
}

function cuadroEn(p) {
  for (let i = 1; i < RECORRIDO.length; i++) {
    const [p1, f1] = RECORRIDO[i];
    if (p <= p1) {
      const [p0, f0] = RECORRIDO[i - 1];
      return f0 + ((p - p0) / (p1 - p0)) * (f1 - f0);
    }
  }
  return TOTAL - 1;
}

export default function HeroOrden() {
  const seccionRef = useRef(null);
  const canvasRef = useRef(null);
  const visualRef = useRef(null);
  const [panel, setPanel] = useState(0);
  const [quieto] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const visual = visualRef.current;
    const ctx = canvas.getContext('2d');
    const imagenes = [];
    let actual = quieto ? TOTAL - 1 : 0;
    let objetivo = actual;
    let huella = '';
    let raf = 0;

    const lista = (i) => imagenes[i]?.complete && imagenes[i].naturalWidth > 0;

    const dibujar = () => {
      // Si el cuadro pedido todavía no bajó, usa el anterior más cercano
      let i = Math.round(actual);
      while (i > 0 && !lista(i)) i--;
      if (!lista(i)) return;

      const origen = canvas.getBoundingClientRect();
      const letras = letrasVisibles(visual, origen);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nueva = `${i}|${origen.width}x${origen.height}|${document.fonts?.status}|${letras
        .map((l) => `${l.x.toFixed(1)},${l.y.toFixed(1)},${l.opacidad.toFixed(2)}`)
        .join(';')}`;
      if (nueva === huella) return;
      huella = nueva;

      const ancho = Math.round(origen.width * dpr);
      const alto = Math.round(origen.height * dpr);
      if (canvas.width !== ancho || canvas.height !== alto) {
        canvas.width = ancho;
        canvas.height = alto;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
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

      // Contorno de la palabra, solo donde hay un objeto
      ctx.globalCompositeOperation = 'source-atop';
      ctx.miterLimit = 3;
      TRAZOS.forEach(({ color, grosor }) => {
        ctx.strokeStyle = color;
        letras.forEach((l) => {
          ctx.setTransform(dpr, 0, 0, dpr * l.estira, l.x * dpr, l.y * dpr);
          ctx.font = `900 expanded ${l.cuerpo}px Archivo, "Arial Black", sans-serif`;
          const m = ctx.measureText(l.texto);
          const sube = m.fontBoundingBoxAscent;
          const baja = m.fontBoundingBoxDescent;
          ctx.globalAlpha = l.opacidad;
          // compensa el estirado para que la línea no engorde en horizontal
          ctx.lineWidth = grosor / Math.sqrt(l.estira);
          // 0.14em es el espacio para la tilde que tiene cada letra
          ctx.strokeText(l.texto, 0, l.cuerpo * 0.14 + (l.cuerpo - sube - baja) / 2 + sube);
        });
      });
    };

    const animar = () => {
      actual += (objetivo - actual) * 0.18;
      if (Math.abs(objetivo - actual) < 0.05) actual = objetivo;
      dibujar();
      raf = requestAnimationFrame(animar);
    };

    const alScrollear = () => {
      const seccion = seccionRef.current;
      // el recorrido termina en la última parada; después sube la tarjeta
      const largo = seccion.querySelector('.sx-parada:last-of-type').offsetTop;
      const p = Math.min(1, Math.max(0, -seccion.getBoundingClientRect().top / largo));
      objetivo = cuadroEn(p);
      setPanel(CORTES.reduce((n, corte, i) => (p >= corte ? i : n), 0));
    };

    const pedir = quieto ? [TOTAL - 1] : [...Array(TOTAL).keys()];
    pedir.forEach((i) => {
      const img = new Image();
      img.onload = () => {
        huella = '';
        dibujar();
      };
      img.src = cuadro(i);
      imagenes[i] = img;
    });

    // Solo redibuja mientras la intro está en pantalla
    const observador = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) raf = requestAnimationFrame(animar);
    });
    observador.observe(seccionRef.current);

    if (!quieto) {
      window.addEventListener('scroll', alScrollear, { passive: true });
      window.addEventListener('resize', alScrollear);
      alScrollear();
    }

    return () => {
      window.removeEventListener('scroll', alScrollear);
      window.removeEventListener('resize', alScrollear);
      observador.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [quieto]);

  // Cada palabra se ajusta para ocupar todo el ancho, sea corta o larga
  useEffect(() => {
    const ajustar = () => {
      const visual = visualRef.current;
      if (!visual) return;
      visual.querySelectorAll('.sx-gigante').forEach((el) => {
        el.style.fontSize = '100px';
        const justo = (visual.clientWidth * 0.92 * 100) / el.offsetWidth;
        el.style.fontSize = `${Math.min(justo, window.innerHeight * 0.2)}px`;
      });
    };
    ajustar();
    document.fonts?.load('900 100px Archivo').then(ajustar, () => {});
    document.fonts?.ready.then(ajustar);
    window.addEventListener('resize', ajustar);
    return () => window.removeEventListener('resize', ajustar);
  }, []);

  const clase = (i) => `sx-panel${quieto || panel === i ? ' is-on' : ''}`;
  const visible = quieto ? 0 : panel;

  return (
    <header ref={seccionRef} className={`sx-historia${quieto ? ' is-quieto' : ''}`}>
      {!quieto &&
        CORTES.map((corte, i) => (
          <i key={corte} className="sx-parada" style={{ top: `${i * 100}vh` }} aria-hidden="true" />
        ))}
      <div className="sx-escena">
        <div className="sx-visual" ref={visualRef}>
          <Palabras visible={visible} />
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="Celular, cuaderno, tickets, calculadora, cajas y computadora sueltos que se ordenan y quedan conectados a un mismo centro"
          />
        </div>

        <div className="sx-textos">
          <div className={clase(0)}>
            <h1 className="sx-promesa">
              No te adaptes al sistema. <em>Adaptá el sistema a tu empresa.</em>
            </h1>
            <p className="sx-bajada">
              Primero diagnosticamos y ordenamos. Después conectamos y automatizamos.
            </p>
          </div>

          {PASOS.map((paso, i) => (
            <div key={paso.nombre} className={clase(i + 1)}>
              <span className="sx-paso-num">
                Paso {i + 1} de {PASOS.length} · {paso.nombre}
              </span>
              <p className="sx-paso-texto">{paso.texto}</p>
            </div>
          ))}
        </div>

        <div className="sx-acciones">
          <BotonContacto />
          <div className="sx-avance" aria-hidden="true">
            {CORTES.map((_, i) => (
              <span key={i} className={i <= panel ? 'is-on' : ''} />
            ))}
          </div>
          <span className={`sx-pista${panel === 0 ? ' is-on' : ''}`}>Deslizá para ver cómo</span>
        </div>
      </div>
    </header>
  );
}
