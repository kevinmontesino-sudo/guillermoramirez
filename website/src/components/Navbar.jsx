import { useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import useScrollNavbar from '../hooks/useScrollNavbar';

export default function Navbar({ onMenuToggle, isMenuOpen }) {
  const navRef = useRef(null);
  const location = useLocation();
  const isSistemas = location.pathname === '/sistemas';

  useScrollNavbar(navRef, { skipScrollToggle: isSistemas });

  return (
    <nav className={`navbar reveal-mask${isSistemas ? ' scrolled' : ''}`} ref={navRef}>
      <div className="nav-brand">
        {isSistemas ? (
          <Link to="/" className="mask-text" style={{ color: 'inherit', textDecoration: 'none' }}>GUILLERMO RAMÍREZ</Link>
        ) : (
          <span className="mask-text">GUILLERMO RAMÍREZ</span>
        )}
      </div>
      <div className="nav-links">
        {isSistemas ? (
          <>
            <Link to="/#about" className="mask-text">01. MANIFIESTO</Link>
            <Link to="/#system" className="mask-text delay-1">02. CÓMO LABURO</Link>
            <Link to="/#podcast" className="mask-text delay-2 nav-btn-podcast">EL DIRECTORIO</Link>
            <Link to="/sistemas" className="mask-text delay-3 nav-btn-systems active">SISTEMAS</Link>
          </>
        ) : (
          <>
            <a href="#about" className="mask-text">01. MANIFIESTO</a>
            <a href="#system" className="mask-text delay-1">02. CÓMO LABURO</a>
            <a href="#podcast" className="mask-text delay-2 nav-btn-podcast">EL DIRECTORIO</a>
            <Link to="/sistemas" className="mask-text delay-3 nav-btn-systems">SISTEMAS</Link>
          </>
        )}
      </div>
      <button className={`menu-toggle${isMenuOpen ? ' active' : ''}`} aria-label="Abrir menú" onClick={onMenuToggle}>
        <span className="menu-bar"></span>
        <span className="menu-bar"></span>
      </button>
    </nav>
  );
}
