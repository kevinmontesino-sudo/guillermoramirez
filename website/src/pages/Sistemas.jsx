import { useEffect } from 'react';
import useRevealObserver from '../hooks/useRevealObserver';
import ServiciosHero from '../components/sistemas/ServiciosHero';
import SolucionesGrid from '../components/sistemas/SolucionesGrid';
import ContactForm from '../components/sistemas/ContactForm';
import Footer from '../components/Footer';

export default function Sistemas() {
  useRevealObserver();

  // Apply tech-theme body classes (matching servicios.html's body classes)
  useEffect(() => {
    document.body.classList.add('bg-black', 'text-white', 'tech-theme');
    return () => {
      document.body.classList.remove('bg-black', 'text-white', 'tech-theme');
    };
  }, []);

  return (
    <div className="sistemas-page">
      <ServiciosHero />
      <SolucionesGrid />
      <ContactForm />
      <Footer variant="sistemas" />
    </div>
  );
}
