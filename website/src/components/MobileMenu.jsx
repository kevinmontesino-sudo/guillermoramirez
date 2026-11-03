import { Link, useLocation } from 'react-router-dom';

export default function MobileMenu({ isOpen, onClose }) {
  const location = useLocation();
  const isSistemas = location.pathname === '/sistemas';

  return (
    <div className={`mobile-menu-overlay${isOpen ? ' active' : ''}`}>
      <div className="mobile-menu-links">
        {isSistemas ? (
          <>
            <Link to="/#about" className="mobile-link" onClick={onClose}>01. MI MIRADA</Link>
            <Link to="/#system" className="mobile-link" onClick={onClose}>02. CÓMO LABURO</Link>
            <Link to="/directorio" className="mobile-link mobile-btn-podcast" onClick={onClose}>EL DIRECTORIO</Link>
            <Link to="/sistemas" className="mobile-link mobile-btn-systems active" onClick={onClose}>SISTEMAS [INVERSIÓN]</Link>
          </>
        ) : (
          <>
            <a href="#about" className="mobile-link" onClick={onClose}>01. MI MIRADA</a>
            <a href="#system" className="mobile-link" onClick={onClose}>02. CÓMO LABURO</a>
            <Link to="/directorio" className="mobile-link mobile-btn-podcast" onClick={onClose}>EL DIRECTORIO</Link>
            <Link to="/sistemas" className="mobile-link mobile-btn-systems" onClick={onClose}>SISTEMAS [INVERSIÓN]</Link>
          </>
        )}
      </div>
    </div>
  );
}
