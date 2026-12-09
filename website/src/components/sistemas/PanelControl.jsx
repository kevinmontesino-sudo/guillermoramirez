import { CAJA, INDICADORES, PUESTOS, AVISOS } from '../../data/sistemas';

/* Pantallas de ejemplo con el lenguaje de un tablero de tiempos de carrera:
   números grandes, filas finas y una traza en vez de barras. Todo se enciende
   al entrar en pantalla (data-luz). */

const EJEMPLO = 'Pantalla ilustrativa con datos de ejemplo.';

// Ventas por hora (de ejemplo), de 9 a 20 h
const VENTAS = [22, 34, 30, 48, 62, 54, 40, 58, 76, 92, 70, 46];
const ANCHO = 120;
const ALTO = 40;
const PICO = VENTAS.indexOf(Math.max(...VENTAS));
const punto = (v, i) => [
  Math.round((i / (VENTAS.length - 1)) * ANCHO * 10) / 10,
  Math.round((ALTO - 3 - (v / 100) * (ALTO - 8)) * 10) / 10,
];
const TRAZA = VENTAS.map((v, i) => `${i ? 'L' : 'M'}${punto(v, i).join(' ')}`).join(' ');
const X_PICO = punto(VENTAS[PICO], PICO)[0];

// Administración: orden y control de un vistazo
export function Tablero() {
  return (
    <figure className="sx-tiempos" data-luz>
      <div className="sx-tiempos-cab">
        <span>Tu empresa, hoy</span>
        <span className="sx-vivo">En vivo</span>
      </div>

      <p className="sx-gran-rotulo">{CAJA.nombre}</p>
      <p className="sx-gran">
        {CAJA.valor} <small>{CAJA.delta}</small>
      </p>

      <ol className="sx-tabla">
        {INDICADORES.map((d, i) => (
          <li key={d.codigo} style={{ '--i': i }}>
            <b>{d.codigo}</b>
            <span>{d.nombre}</span>
            <strong>{d.valor}</strong>
            <em>{d.delta}</em>
          </li>
        ))}
      </ol>

      <div className="sx-traza" aria-hidden="true">
        <p className="sx-gran-rotulo">Ventas por hora</p>
        <div className="sx-lienzo">
          <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} preserveAspectRatio="none">
            <line className="base" x1="0" y1={ALTO - 1} x2={ANCHO} y2={ALTO - 1} />
            <line className="pico" x1={X_PICO} y1="0" x2={X_PICO} y2={ALTO} />
            <path className="linea" d={TRAZA} />
          </svg>
        </div>
        <div className="sx-horas">
          <span>9 h</span>
          <span>14 h</span>
          <span>20 h</span>
        </div>
      </div>

      <figcaption>{EJEMPLO}</figcaption>
    </figure>
  );
}

// Equipo: los cinco puestos de la IA y la "radio" donde llegan los avisos
export function EquipoIA() {
  return (
    <figure className="sx-tiempos" data-luz>
      <div className="sx-equipo-grid">
        <div>
          <div className="sx-tiempos-cab">
            <span>Equipo IA</span>
            <span className="sx-vivo">En línea</span>
          </div>
          <ol className="sx-tabla sx-puestos">
            {PUESTOS.map((p, i) => (
              <li key={p.codigo} style={{ '--i': i }}>
                <b>{p.codigo}</b>
                <span className="sx-txt">
                  <strong>{p.nombre}</strong>
                  <em>{p.tarea}</em>
                </span>
                <i className="sx-ok">OK</i>
              </li>
            ))}
          </ol>
        </div>

        <div className="sx-radio">
          <div className="sx-tiempos-cab">
            <span>Radio</span>
            <span className="sx-vivo">Tu teléfono</span>
          </div>
          <ul>
            {AVISOS.map((a, i) => (
              <li key={a.texto} className={a.propio ? 'is-propio' : ''} style={{ '--i': i }}>
                <b>{a.de}</b>
                <span>{a.texto}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption>{EJEMPLO}</figcaption>
    </figure>
  );
}
