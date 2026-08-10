export default function SolucionesGrid() {
  return (
    <section className="section-pad bg-dark">
      <div className="container">
        <div className="reveal-mask mb-xl">
          <span className="giant-number outline-num mask-text">03</span>
          <h2 className="section-title text-white mask-text">NUESTRAS SOLUCIONES</h2>
        </div>

        <div className="system-grid">
          {/* Card 1: AUTOMATIZACIONES A MEDIDA */}
          <div className="system-card">
            <div className="card-img-wrap reveal-image">
              <div className="card-tech-display">
                <div className="terminal-header"><span className="terminal-title">pipeline.sh</span></div>
                <div className="terminal-body monospace">
                  <p className="t-muted"># Sincronización automática de inventario</p>
                  <p><span className="t-key">WATCHING:</span> WooCommerce, Shopify, MercadoLibre</p>
                  <p><span className="t-key">ACTION:</span> Sync stock &amp; price changes to ERP Database</p>
                  <p className="t-success">➔ Stock updated on 1450 products [Success]</p>
                  <p className="t-success">➔ Discord Notification Sent (3ms)</p>
                  <div className="flow-chart">
                    <div className="flow-node">Ventas</div>
                    <div className="flow-arrow">→</div>
                    <div className="flow-node highlight">ERP Central</div>
                    <div className="flow-arrow">→</div>
                    <div className="flow-node">Logística</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="card-info">
              <div className="reveal-mask">
                <h3 className="mask-text">AUTOMATIZACIONES A MEDIDA</h3>
              </div>
              <div className="reveal-mask delay-1">
                <p className="mask-text"><strong>El fin de la carga manual.</strong> Conectamos tu ERP, depósitos y pasarelas de venta en tiempo real. Si tus empleados pasan más de 5 minutos al día copiando y pegando datos entre planillas o sistemas, estás tirando plata a la basura. Creamos flujos de datos automáticos, blindados y listos para procesar miles de transacciones por segundo sin un solo error.</p>
              </div>
            </div>
            <div className="card-number reveal-mask"><span className="mask-text">/1</span></div>
          </div>

          {/* Card 2: WEB DESIGN PREMIUM */}
          <div className="system-card mt-xl card-offset">
            <div className="card-img-wrap reveal-image">
              <div className="card-tech-display">
                <div className="mock-browser">
                  <div className="browser-header">
                    <span className="browser-dots"></span>
                    <span className="browser-url">tuempresa.com/premium-engine</span>
                  </div>
                  <div className="browser-body">
                    <div className="wireframe-grid">
                      <div className="w-box header-mock"></div>
                      <div className="w-flex">
                        <div className="w-box sidebar-mock"></div>
                        <div className="w-box content-mock">
                          <div className="mock-speedometer">
                            <div className="speed-num">100</div>
                            <div className="speed-label">Lighthouse score</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="card-info">
              <div className="reveal-mask">
                <h3 className="mask-text">WEB DESIGN PREMIUM</h3>
              </div>
              <div className="reveal-mask delay-1">
                <p className="mask-text"><strong>Tu trinchera de ventas.</strong> Sitios web programados a mano, optimizados hasta el último byte para cargar en milisegundos. Sin plantillas pesadas de WordPress ni cargadores lentos. Estética premium que grita autoridad en tu sector, estructurada milimétricamente para capturar la atención y convertir visitas frías en clientes de alto valor.</p>
              </div>
            </div>
            <div className="card-number reveal-mask"><span className="mask-text">/2</span></div>
          </div>

          {/* Card 3: SISTEMAS COMPLEJOS Y ERP */}
          <div className="system-card mt-xl">
            <div className="card-img-wrap reveal-image">
              <div className="card-tech-display">
                <div className="terminal-header"><span className="terminal-title">cluster-status.log</span></div>
                <div className="terminal-body monospace">
                  <p><span className="t-key">CLUSTER_STATUS:</span> HEALTHY</p>
                  <p><span className="t-key">LOAD_BALANCER:</span> NGINX v1.25 -&gt; active</p>
                  <p>● <span className="t-success">NODE 01:</span> ONLINE (CPU 14%, RAM 32%)</p>
                  <p>● <span className="t-success">NODE 02:</span> ONLINE (CPU 11%, RAM 29%)</p>
                  <p>● <span className="t-success">POSTGRES_DB:</span> REPLICATED [0.15ms lag]</p>
                  <div className="visual-server-racks">
                    <div className="rack-unit active"><span></span><span></span><span></span></div>
                    <div className="rack-unit active"><span></span><span></span><span></span></div>
                    <div className="rack-unit active"><span></span><span></span><span></span></div>
                  </div>
                </div>
              </div>
            </div>
            <div className="card-info">
              <div className="reveal-mask">
                <h3 className="mask-text">SISTEMAS COMPLEJOS Y ERP</h3>
              </div>
              <div className="reveal-mask delay-1">
                <p className="mask-text"><strong>Infraestructura de hierro.</strong> Para empresas que ya juegan en ligas mayores. Programamos software de gestión distribuido, bases de datos optimizadas a nivel de bit y paneles de administración multi-inquilino. Construido en código puro para soportar picos masivos de operaciones diarias sin inmutarse ni ralentizarse jamás.</p>
              </div>
            </div>
            <div className="card-number reveal-mask"><span className="mask-text">/3</span></div>
          </div>

          {/* Card 4: SISTEMAS DE FACTURACIÓN */}
          <div className="system-card mt-xl card-offset">
            <div className="card-img-wrap reveal-image">
              <div className="card-tech-display">
                <div className="terminal-header"><span className="terminal-title">billing_api.json</span></div>
                <div className="terminal-body monospace">
                  <p className="t-muted">// Response payload from AFIP/Stripe Hook</p>
                  <div className="json-code">
{`{
  `}<span className="t-key">"factura"</span>: <span className="t-val">"FAC-A-0002891"</span>,{`
  `}<span className="t-key">"cuit_emisor"</span>: <span className="t-val">"30712345678"</span>,{`
  `}<span className="t-key">"monto"</span>: <span className="t-val">"$845,900.00"</span>,{`
  `}<span className="t-key">"cae"</span>: <span className="t-val">"74218903456782"</span>,{`
  `}<span className="t-key">"estado"</span>: <span className="t-success">"APPROVED_AND_SENT"</span>{`
}`}
                  </div>
                  <p className="t-success">✓ Conciliación bancaria automática completada.</p>
                </div>
              </div>
            </div>
            <div className="card-info">
              <div className="reveal-mask">
                <h3 className="mask-text">SISTEMAS DE FACTURACIÓN</h3>
              </div>
              <div className="reveal-mask delay-1">
                <p className="mask-text"><strong>Caja y cobros automáticos.</strong> Integraciones fiscales directas con entes de regulación (AFIP) y pasarelas de cobro líderes (Stripe, Mercado Pago). Desarrollamos motores que emiten facturas automáticamente tras una venta, las envían por mail al cliente y actualizan la conciliación bancaria al instante. Olvidate del papeleo y de los errores de tipeo manual.</p>
              </div>
            </div>
            <div className="card-number reveal-mask"><span className="mask-text">/4</span></div>
          </div>

          {/* Card 5: ATENCIÓN AL CLIENTE MEDIANTE IA */}
          <div className="system-card mt-xl">
            <div className="card-img-wrap reveal-image">
              <div className="card-tech-display">
                <div className="terminal-header"><span className="terminal-title">agent_whatsapp_engine.log</span></div>
                <div className="terminal-body monospace">
                  <p className="t-muted">[Incoming Webhook WhatsApp API]</p>
                  <p><span className="t-key">Client:</span> "Hola, tenés stock de camperas inflables talle L?"</p>
                  <p><span className="t-key">IA-Intent:</span> CHECK_STOCK &amp; RECOMMEND</p>
                  <p className="t-muted">// Querying Database: SELECT quantity FROM products WHERE ...</p>
                  <p className="t-success">➔ Stock found: 14 units. Triggering autonomous close...</p>
                  <p><span className="t-success">IA-Response:</span> "¡Hola! Sí, nos quedan las últimas 14 camperas en L. ¿Querés que te genere el link de pago y te las reserve ahora?"</p>
                </div>
              </div>
            </div>
            <div className="card-info">
              <div className="reveal-mask">
                <h3 className="mask-text">ATENCIÓN AL CLIENTE CON IA</h3>
              </div>
              <div className="reveal-mask delay-1">
                <p className="mask-text"><strong>Vendedores autónomos 24/7.</strong> No son los chatbots rígidos de arbolito de opciones que frustran a la gente. Implementamos modelos avanzados de procesamiento de lenguaje natural entrenados con la base de conocimiento y el tono de tu negocio. Responden dudas técnicas, chequean stock real en tu base de datos, agendan reuniones y envían enlaces de pago automáticamente por WhatsApp, Instagram o web.</p>
              </div>
            </div>
            <div className="card-number reveal-mask"><span className="mask-text">/5</span></div>
          </div>
        </div>
      </div>
    </section>
  );
}
