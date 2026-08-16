import ThreadsBg from '../ThreadsBg';

const SOLUCIONES = [
  {
    num: '01',
    etiqueta: 'Automatización',
    titulo: 'Automatizar tareas repetitivas',
    destacado: 'Se acabó cargar todo a mano.',
    texto:
      'Si alguien de tu equipo pasa el día copiando datos de un lado a otro, o actualizando lo mismo en varios sistemas, hay una buena probabilidad de que se pueda automatizar. Conectamos las herramientas que ya usás para que la información viaje sola, sin errores de tipeo.',
    visual: (
      <div className="card-tech-display">
        <div className="terminal-header">
          <span className="terminal-title">sincronizar-datos</span>
        </div>
        <div className="terminal-body monospace">
          <p className="t-muted"># Cuando algo cambia en un lugar, se actualiza en el resto</p>
          <p>
            <span className="t-key">FUENTE:</span> tu planilla, tu tienda o tu sistema actual
          </p>
          <p>
            <span className="t-key">ACCIÓN:</span> avisar a todos los sistemas conectados
          </p>
          <p className="t-success">➔ Datos actualizados, sin copiar y pegar</p>
          <div className="flow-chart">
            <div className="flow-node">Origen</div>
            <div className="flow-arrow">→</div>
            <div className="flow-node highlight">Sistema central</div>
            <div className="flow-arrow">→</div>
            <div className="flow-node">Destino</div>
          </div>
        </div>
      </div>
    ),
  },
  {
    num: '02',
    etiqueta: 'Web',
    titulo: 'Páginas web que cargan rápido',
    destacado: 'Tu cara visible, bien hecha.',
    texto:
      'Sitios programados a mano, no armados con plantillas. Eso normalmente significa que cargan rápido, se ven bien en el celular y aguantan mejor cuando entra mucha gente. Pensados para que el que entra entienda qué hacés y sepa cómo contactarte.',
    visual: (
      <div className="card-tech-display">
        <div className="mock-browser">
          <div className="browser-header">
            <span className="browser-dots">
              <span />
              <span />
              <span />
            </span>
            <span className="browser-url">tunegocio.com</span>
          </div>
          <div className="browser-body">
            <div className="wireframe-grid">
              <div className="w-box header-mock" />
              <div className="w-flex">
                <div className="w-box sidebar-mock" />
                <div className="w-box content-mock">
                  <div className="mock-speedometer">
                    <div className="speed-dial">
                      <span className="speed-num">rápida</span>
                    </div>
                    <span className="speed-label">carga en el celular</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
  },
  {
    num: '03',
    etiqueta: 'Gestión',
    titulo: 'Sistemas de gestión a medida',
    destacado: 'Cuando el Excel ya no alcanza.',
    texto:
      'Para empresas que crecieron y necesitan ver todo en un solo lugar: stock, sucursales, ventas, equipo. Armamos el sistema de gestión que tu negocio necesita, con los permisos y las pantallas que cada persona del equipo tiene que ver, pensado para aguantar el uso de todos los días.',
    visual: (
      <div className="card-tech-display">
        <div className="terminal-header">
          <span className="terminal-title">estado-del-sistema</span>
        </div>
        <div className="terminal-body monospace">
          <p>
            <span className="t-key">STOCK, VENTAS, SUCURSALES:</span> conectados
          </p>
          <p>
            ● <span className="t-success">EQUIPO:</span> cada uno ve solo lo que le corresponde
          </p>
          <p>
            ● <span className="t-success">DATOS:</span> guardados y respaldados
          </p>
          <div className="visual-server-racks">
            <div className="rack-unit active">
              <span />
              <span />
              <span />
            </div>
            <div className="rack-unit active">
              <span />
              <span />
              <span />
            </div>
            <div className="rack-unit active">
              <span />
              <span />
              <span />
            </div>
          </div>
        </div>
      </div>
    ),
  },
  {
    num: '04',
    etiqueta: 'Facturación',
    titulo: 'Facturación y cobros automáticos',
    destacado: 'Menos papeleo, menos errores.',
    texto:
      'Conectamos tu sistema con ARCA (ex AFIP) y con Mercado Pago o Stripe. Cuando entra una venta, la factura se emite sola, le llega por mail al cliente y queda registrada. Vos dejás de facturar a mano y de cruzar los pagos del banco uno por uno.',
    visual: (
      <div className="card-tech-display">
        <div className="terminal-header">
          <span className="terminal-title">factura-automatica</span>
        </div>
        <div className="terminal-body monospace">
          <p className="t-muted">// Cuando entra una venta</p>
          <div className="json-code">
            {`{
  `}
            <span className="t-key">"factura"</span>: <span className="t-val">"se emite sola"</span>,
            {`
  `}
            <span className="t-key">"organismo"</span>: <span className="t-val">"ARCA (ex AFIP)"</span>,
            {`
  `}
            <span className="t-key">"le_llega_al_cliente"</span>: <span className="t-val">"por mail"</span>,
            {`
  `}
            <span className="t-key">"estado"</span>: <span className="t-success">"registrada"</span>
            {`
}`}
          </div>
          <p className="t-success">✓ Menos cruce manual de pagos y facturas.</p>
        </div>
      </div>
    ),
  },
  {
    num: '05',
    etiqueta: 'Atención',
    titulo: 'Atención al cliente con IA',
    destacado: 'Alguien que contesta siempre, también a las 3 de la mañana.',
    texto:
      'No es el chatbot de "presioná 1, presioná 2" que hace renegar a todo el mundo. Es un asistente que entiende lo que le preguntan, habla con el tono de tu negocio, consulta el stock real, agenda reuniones y manda el link de pago. Trabaja por WhatsApp, Instagram o desde tu web.',
    visual: (
      <div className="card-tech-display">
        <div className="terminal-header">
          <span className="terminal-title">whatsapp</span>
        </div>
        <div className="terminal-body monospace">
          <p className="t-muted">[Mensaje entrante]</p>
          <p>
            <span className="t-key">Cliente:</span> "hola, ¿tenés stock/turno/info para mí?"
          </p>
          <p className="t-muted">// El asistente consulta tu sistema en tiempo real</p>
          <p className="t-success">➔ Encuentra la respuesta correcta, no una genérica</p>
          <p>
            <span className="t-success">Respuesta:</span> "¡Hola! Sí, te cuento cómo seguimos..."
          </p>
        </div>
      </div>
    ),
  },
];

export default function SolucionesGrid() {
  return (
    <section className="section-pad soluciones-section">
      <ThreadsBg variant="mid" />

      <div className="container">
        <header className="soluciones-head">
          <div className="reveal-mask">
            <span className="soluciones-eyebrow mask-text">01 — Qué hacemos</span>
          </div>
          <div className="reveal-mask">
            <h2 className="section-title text-white mask-text">Nuestras soluciones</h2>
          </div>
          <div className="reveal-mask delay-1">
            <p className="soluciones-intro mask-text">
              Cada negocio es distinto, así que no vendemos un paquete cerrado. Estas son las
              cinco cosas que más nos piden.
            </p>
          </div>
        </header>

        <div className="system-grid">
          {SOLUCIONES.map((s, i) => (
            <article
              key={s.num}
              className={`system-card${i % 2 === 1 ? ' card-offset' : ''}`}
            >
              <div className="card-img-wrap reveal-image">{s.visual}</div>

              <div className="card-info">
                <div className="reveal-mask">
                  <span className="card-eyebrow mask-text">
                    <span className="card-eyebrow-num">{s.num}</span>
                    <span className="card-eyebrow-sep" />
                    {s.etiqueta}
                  </span>
                </div>
                <div className="reveal-mask">
                  <h3 className="mask-text">{s.titulo}</h3>
                </div>
                <div className="reveal-mask delay-1">
                  <p className="mask-text">
                    <strong>{s.destacado}</strong> {s.texto}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
