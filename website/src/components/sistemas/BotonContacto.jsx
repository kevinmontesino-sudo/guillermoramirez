import { WHATSAPP } from '../../data/sistemas';

export default function BotonContacto({ className = '' }) {
  const irAlFormulario = (e) => {
    e.preventDefault();
    document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' });
  };

  if (WHATSAPP) {
    return (
      <a className={`sx-btn ${className}`} href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener">
        Escribinos por WhatsApp
      </a>
    );
  }

  return (
    <a className={`sx-btn ${className}`} href="#contacto" onClick={irAlFormulario}>
      Agendá tu primera reunión
    </a>
  );
}
