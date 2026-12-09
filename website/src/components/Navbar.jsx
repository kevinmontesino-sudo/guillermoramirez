import { useLocation } from 'react-router-dom';
import PillNav from './PillNav';

export default function Navbar() {
  const location = useLocation();
  const isHome = location.pathname === '/';
  const isDirectorio =
    location.pathname === '/directorio' || location.pathname === '/el-directorio';

  // En home los anchors son locales (#about); fuera de home hay que volver a "/"
  const anchor = (hash) => (isHome ? hash : `/${hash}`);

  const items = [
    { label: 'Mi mirada', href: anchor('#about') },
    { label: 'Cómo laburo', href: anchor('#system') },
    { label: 'El Directorio', href: '/directorio' },
    { label: 'Recursos', href: '/recursos' },
    { label: 'Sistematizá', href: '/sistemas' },
    { label: 'Contactame', href: '/sistemas#contacto' },
  ];

  return (
    <PillNav
      logoText="Guillermo Ramírez"
      logoHref="/"
      items={items}
      activeHref={isDirectorio ? '/directorio' : isHome ? undefined : location.pathname}
      ease="power2.easeOut"
      baseColor="#000000"
      pillColor="#ffffff"
      pillTextColor="#000000"
      hoveredPillTextColor="#000000"
      initialLoadAnimation
    />
  );
}
