export default function FilosofiaOperativa() {
  return (
    <section id="system" className="section-pad bg-dark">
      <div className="container">
        <div className="reveal-mask mb-xl">
          <span className="giant-number outline-num mask-text">02</span>
          <h2 className="section-title text-white mask-text">FILOSOFÍA OPERATIVA</h2>
        </div>

        <div className="system-grid">
          {/* Card 1 */}
          <div className="system-card">
            <div className="card-img-wrap reveal-image">
              <img src="/assets/auditoria.webp" alt="El Motor: Vender Bien" className="zoom-out-img" loading="lazy" decoding="async" />
            </div>
            <div className="card-info">
              <div className="reveal-mask">
                <h3 className="mask-text">EL MOTOR: VENDER BIEN</h3>
              </div>
              <div className="reveal-mask delay-1">
                <p className="mask-text">Las ventas son el motor de cualquier PyME. Sin ventas no hay estructura, ni equipo, ni futuro. La diferencia la hace cómo vendés: repensar el proceso es lo que te saca del montón en un mercado saturado.</p>
              </div>
            </div>
            <div className="card-number reveal-mask"><span className="mask-text">/1</span></div>
          </div>

          {/* Card 2 */}
          <div className="system-card mt-xl card-offset">
            <div className="card-img-wrap reveal-image">
              <img src="/assets/img_2420.webp" alt="El Error como Estrategia" className="zoom-out-img" loading="lazy" decoding="async" />
            </div>
            <div className="card-info">
              <div className="reveal-mask">
                <h3 className="mask-text">EL ERROR COMO ESTRATEGIA</h3>
              </div>
              <div className="reveal-mask delay-1">
                <p className="mask-text">Quien nunca se equivoca probablemente no está arriesgando lo suficiente. Animarse implica fallar a veces, pero saber gestionar esa frustración es lo que acelera el crecimiento. El error es simplemente parte del costo de innovar.</p>
              </div>
            </div>
            <div className="card-number reveal-mask"><span className="mask-text">/2</span></div>
          </div>

          {/* Card 3 */}
          <div className="system-card mt-xl">
            <div className="card-img-wrap reveal-image">
              <img src="/assets/guillermo.webp" alt="Responsabilidad Operativa" className="zoom-out-img" loading="lazy" decoding="async" style={{ objectPosition: 'top' }} />
            </div>
            <div className="card-info">
              <div className="reveal-mask">
                <h3 className="mask-text">RESPONSABILIDAD OPERATIVA</h3>
              </div>
              <div className="reveal-mask delay-1">
                <p className="mask-text">Liderar un equipo no se hace desde un escritorio. Se hace con responsabilidad, presencia diaria y procesos claros que funcionan incluso en los momentos de mayor presión.</p>
              </div>
            </div>
            <div className="card-number reveal-mask"><span className="mask-text">/3</span></div>
          </div>
        </div>
      </div>
    </section>
  );
}
