import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import ScrollProgress from './components/ScrollProgress';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Sistemas from './pages/Sistemas';
import Recursos from './pages/Recursos';
import RecursoDetalle from './pages/RecursoDetalle';
import Directorio from './pages/Directorio';
import Admin from './pages/Admin';
import Privacidad from './pages/Privacidad';
import AvisoCookies from './components/AvisoCookies';

// ScrollToTop: ensures page starts at top on route change, and handles hash scrolling
function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      // Wait for DOM to render, then scroll to the hash target
      setTimeout(() => {
        const el = document.querySelector(hash);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);

  return null;
}

function AppContent() {
  return (
    <>
      <ScrollToTop />
      <ScrollProgress />
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/directorio" element={<Directorio />} />
        <Route path="/el-directorio" element={<Directorio />} />
        <Route path="/sistemas" element={<Sistemas />} />
        <Route path="/recursos" element={<Recursos />} />
        <Route path="/recursos/:id" element={<RecursoDetalle />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/privacidad" element={<Privacidad />} />
      </Routes>
      <AvisoCookies />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
