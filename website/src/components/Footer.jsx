export default function Footer({ variant = 'home' }) {
  if (variant === 'sistemas') {
    return (
      <footer className="footer bg-black">
        <div className="container">
          <div className="reveal-mask">
            <h2 className="footer-title mask-text">SUBÍ A OTRO NIVEL. AUTOMATIZÁ Y GANÁ.</h2>
          </div>
          <div className="footer-bottom mt-lg">
            <div className="reveal-mask">
              <p className="mask-text text-gray">© 2026 TUEMPRESA.COM.</p>
            </div>
            <div className="social-links">
              <div className="reveal-mask"><a href="https://www.instagram.com/guillermoramiez95/" target="_blank" rel="noopener" className="mask-text hover-line">INSTAGRAM</a></div>
              <div className="reveal-mask delay-1"><a href="#" className="mask-text hover-line">LINKEDIN</a></div>
              <div className="reveal-mask delay-2"><a href="#" className="mask-text hover-line">CONTACTO</a></div>
            </div>
          </div>
        </div>
      </footer>
    );
  }

  // Home variant (default)
  return (
    <footer className="footer bg-black">
      <div className="container">
        <div className="reveal-mask mb-md" style={{ marginBottom: '2.5rem' }}>
          <p className="mask-text text-gray" style={{ fontSize: '1.25rem', maxWidth: '700px', lineHeight: 1.4, textTransform: 'uppercase', letterSpacing: '0.02em', color: '#888' }}>No me creas a mí. Mirá los videos, analizá los procesos y fijate si te sirve. La validación está en la práctica diaria.</p>
        </div>
        <div className="reveal-mask">
          <h2 className="footer-title mask-text" style={{ fontSize: 'clamp(2rem, 5.5vw, 6.5rem)', lineHeight: 1.1, textTransform: 'uppercase' }}>"ESPERAR EL MOMENTO PERFECTO ES LA EXCUSA MÁS FÁCIL PARA NO ARRANCAR."</h2>
        </div>
        <div className="footer-bottom mt-lg">
          <div className="reveal-mask">
            <p className="mask-text text-gray">© 2026 GUILLERMO RAMÍREZ.</p>
          </div>
          <div className="social-links">
            <div className="reveal-mask"><a href="https://www.instagram.com/guillermoramiez95/" target="_blank" rel="noopener" className="mask-text hover-line">INSTAGRAM</a></div>
            <div className="reveal-mask delay-1"><a href="#" className="mask-text hover-line">LINKEDIN</a></div>
            <div className="reveal-mask delay-2"><a href="#" className="mask-text hover-line">CONTACTO</a></div>
          </div>
        </div>
      </div>
    </footer>
  );
}
