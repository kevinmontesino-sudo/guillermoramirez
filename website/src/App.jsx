import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import ScrollProgress from './components/ScrollProgress';
import MobileMenu from './components/MobileMenu';
import Navbar from './components/Navbar';
import useMobileMenu from './hooks/useMobileMenu';
import Home from './pages/Home';
import Sistemas from './pages/Sistemas';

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
  const { isOpen, toggleMenu, closeMenu } = useMobileMenu();

  return (
    <>
      <ScrollToTop />
      <ScrollProgress />
      <MobileMenu isOpen={isOpen} onClose={closeMenu} />
      <Navbar onMenuToggle={toggleMenu} isMenuOpen={isOpen} />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/sistemas" element={<Sistemas />} />
      </Routes>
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
