import { useLayoutEffect } from 'react';
import useRevealObserver from '../hooks/useRevealObserver';
import HeroOrden from '../components/sistemas/HeroOrden';
import {
  Situaciones,
  Frentes,
  Recursos,
  Comienzo,
  Detras,
  Preguntas,
} from '../components/sistemas/Secciones';
import ContactForm from '../components/sistemas/ContactForm';
import Footer from '../components/Footer';
import './Sistemas.css';

export default function Sistemas() {
  useRevealObserver();

  // antes del primer pintado, para que no asome el amarillo del resto del sitio
  useLayoutEffect(() => {
    const tituloAnterior = document.title;
    document.title = 'Sistematizá tu empresa | Guillermo Ramírez';
    document.body.classList.add('sx-tema', 'text-white');
    document.documentElement.classList.add('sx-snap');
    return () => {
      document.title = tituloAnterior;
      document.body.classList.remove('sx-tema', 'text-white');
      document.documentElement.classList.remove('sx-snap');
    };
  }, []);

  return (
    <div className="sx">
      <HeroOrden />
      <main>
        <Situaciones />
        <Frentes />
        <Recursos />
        <Comienzo />
        <Detras />
        <Preguntas />
        <ContactForm />
      </main>
      <Footer variant="sistemas" />
    </div>
  );
}
