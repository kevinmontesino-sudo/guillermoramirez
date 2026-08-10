export default function ContactForm() {
  const handleSubmit = (e) => {
    e.preventDefault();
    alert('Consultoría solicitada. En breve analizaremos tu arquitectura.');
  };

  return (
    <section className="section-pad bg-black">
      <div className="container">
        <div className="reveal-mask">
          <span className="giant-number mask-text">04</span>
          <h2 className="section-title text-white mask-text">HABLEMOS DE NÚMEROS</h2>
        </div>
        
        <div className="contact-layout mt-lg">
          <div className="contact-info-block reveal-mask">
            <p className="mask-text text-gray text-large">Cada día sin automatizar es un día de ineficiencia y dinero perdido. Analizamos tu estructura de procesos actual y diseñamos la arquitectura exacta que tu empresa necesita para multiplicarse.</p>
            <div className="tech-metric mt-md">
              <span className="metric-num text-white">+80%</span>
              <span className="metric-label text-gray">Eficiencia operativa promedio en clientes implementados</span>
            </div>
          </div>

          <form className="contact-form reveal-mask delay-1" onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="name">TU NOMBRE</label>
              <input type="text" id="name" required placeholder="Ej. Carlos Gómez" />
            </div>
            <div className="form-group">
              <label htmlFor="company">TU EMPRESA</label>
              <input type="text" id="company" required placeholder="Ej. Logística Distribuidora S.A." />
            </div>
            <div className="form-group">
              <label htmlFor="email">EMAIL CORPORATIVO</label>
              <input type="email" id="email" required placeholder="Ej. carlos@empresa.com" />
            </div>
            <div className="form-group">
              <label htmlFor="msg">PROCESO QUE NECESITÁS RESOLVER / SISTEMA</label>
              <textarea id="msg" required rows="3" placeholder="Ej. Sincronizar stock automático y cobros con AFIP..."></textarea>
            </div>
            <button type="submit" className="btn-submit">
              <span>AGENDAR CONSULTORÍA MISIL</span>
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
