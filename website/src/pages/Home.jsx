import { useEffect } from 'react';
import useRevealObserver from '../hooks/useRevealObserver';
import Hero from '../components/home/Hero';
import Ticker from '../components/home/Ticker';
import Manifiesto from '../components/home/Manifiesto';
import FilosofiaOperativa from '../components/home/FilosofiaOperativa';
import Podcast from '../components/home/Podcast';
import Footer from '../components/Footer';

export default function Home() {
  useRevealObserver();

  // Remove tech-theme class when on home page (default yellow theme)
  useEffect(() => {
    document.body.classList.remove('bg-black', 'text-white', 'tech-theme');
    return () => {};
  }, []);

  return (
    <>
      <Hero />
      <Ticker />
      <Manifiesto />
      <FilosofiaOperativa />
      <Podcast />
      <Footer variant="home" />
    </>
  );
}
