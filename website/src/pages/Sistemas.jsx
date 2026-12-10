import { useLayoutEffect } from 'react';
import useRevealObserver from '../hooks/useRevealObserver';
import useScrollSuave from '../hooks/useScrollSuave';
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
import BotonContacto from '../components/sistemas/BotonContacto';
import Footer from '../components/Footer';
import './Sistemas.css';

export default function Sistemas() {
  useRevealObserver();
  useScrollSuave();

  // antes del primer pintado, para que no asome el amarillo del resto del sitio
  useLayoutEffect(() => {
    const tituloAnterior = document.title;
    document.title = 'Sistematizá tu empresa | Guillermo Ramírez';
    document.body.classList.add('sx-tema', 'text-white');
    return () => {
      document.title = tituloAnterior;
      document.body.classList.remove('sx-tema', 'text-white');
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
      <BotonContacto />
    </div>
  );
}
