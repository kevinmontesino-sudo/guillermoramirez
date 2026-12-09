import { Link } from 'react-router-dom';
import { hayMedicion, retirarConsentimiento } from '../lib/medicion';

function Firma() {
  return (
    <div className="footer-firma">
      <span>
        hecho por{' '}
        <a
          href="https://www.instagram.com/montesinokevin_/"
          target="_blank"
          rel="noopener"
        >
          kevinmontesino
        </a>
      </span>
    </div>
  );
}

export default function Footer({ variant = 'home' }) {
  if (variant === 'sistemas') {
    return (
      <footer className="footer bg-black">
        <div className="container">
          <div className="reveal-mask">
            <h2 className="footer-title mask-text">SISTEMATIZÁ TU EMPRESA.</h2>
          </div>
          <div className="footer-bottom mt-lg">
            <div className="reveal-mask">
              <p className="mask-text text-gray">© 2026 GUILLERMO RAMÍREZ.</p>
            </div>
            <div className="social-links">
              <div className="reveal-mask"><a href="https://www.instagram.com/guillermoramiez95/" target="_blank" rel="noopener" className="mask-text hover-line">INSTAGRAM</a></div>
              <div className="reveal-mask"><Link to="/privacidad" className="mask-text hover-line">PRIVACIDAD</Link></div>
              {hayMedicion && (
                <div className="reveal-mask">
                  <button type="button" className="mask-text hover-line" onClick={retirarConsentimiento} style={{ background: 'none', border: 0, padding: 0, font: 'inherit', color: 'inherit', cursor: 'pointer' }}>COOKIES</button>
                </div>
              )}
            </div>
          </div>
          <Firma />
        </div>
      </footer>
    );
  }

  // Home variant (default)
  return (
    <footer className="footer bg-black">
      <div className="container">
        <div className="reveal-mask mb-md" style={{ marginBottom: '2.5rem' }}>
          <p className="mask-text text-gray" style={{ fontSize: '1.25rem', maxWidth: '700px', lineHeight: 1.4, textTransform: 'uppercase', letterSpacing: '0.02em', color: '#888' }}>Compartimos lo que vamos aprendiendo en el día a día. Tomá lo que te sirva y adaptalo a lo tuyo.</p>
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
              <div className="reveal-mask"><Link to="/privacidad" className="mask-text hover-line">PRIVACIDAD</Link></div>
              {hayMedicion && (
                <div className="reveal-mask">
                  <button type="button" className="mask-text hover-line" onClick={retirarConsentimiento} style={{ background: 'none', border: 0, padding: 0, font: 'inherit', color: 'inherit', cursor: 'pointer' }}>COOKIES</button>
                </div>
              )}
          </div>
        </div>
        <Firma />
      </div>
    </footer>
  );
}
