import { useEffect, useState } from 'react';
import { WHATSAPP } from '../../data/sistemas';

export default function BotonContacto() {
  const [oculto, setOculto] = useState(false);

  useEffect(() => {
    const objetivo = document.getElementById('contacto');
    if (!objetivo) return undefined;

    const observador = new IntersectionObserver(
      ([e]) => setOculto(e.isIntersecting),
      { threshold: 0.15 }
    );
    observador.observe(objetivo);
    return () => observador.disconnect();
  }, []);

  const irAlFormulario = (e) => {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('sx:saltar-intro'));
    document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' });
  };

  const clase = `sx-burbuja${oculto ? ' is-oculta' : ''}`;

  if (WHATSAPP) {
    return (
      <a
        className={clase}
        href={`https://wa.me/${WHATSAPP}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Escribinos por WhatsApp"
      >
        <span className="sx-burbuja-punto" aria-hidden="true" />
        <span>Hablemos</span>
        <span className="sx-burbuja-flecha" aria-hidden="true">↗</span>
      </a>
    );
  }

  return (
    <a
      className={clase}
      href="#contacto"
      onClick={irAlFormulario}
      aria-label="Solicitar primera reunión"
    >
      <span className="sx-burbuja-punto" aria-hidden="true" />
      <span>Hablemos</span>
      <span className="sx-burbuja-flecha" aria-hidden="true">↓</span>
    </a>
  );
}
