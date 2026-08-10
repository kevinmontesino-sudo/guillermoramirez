import { useLocation } from 'react-router-dom';
import PillNav from './PillNav';

export default function Navbar() {
  const location = useLocation();
  const isSistemas = location.pathname === '/sistemas';

  // En home los anchors son locales (#about); desde /sistemas hay que volver a "/"
  const anchor = (hash) => (isSistemas ? `/${hash}` : hash);

  const items = [
    { label: '01. Manifiesto', href: anchor('#about') },
    { label: '02. Cómo laburo', href: anchor('#system') },
    { label: 'El Directorio', href: anchor('#podcast') },
    { label: 'Sistemas', href: '/sistemas' },
  ];

  return (
    <PillNav
      logoText="Guillermo Ramírez"
      logoHref="/"
      items={items}
      activeHref={isSistemas ? '/sistemas' : undefined}
      ease="power2.easeOut"
      baseColor="#000000"
      pillColor="#ffffff"
      pillTextColor="#000000"
      hoveredPillTextColor="#000000"
      initialLoadAnimation
    />
  );
}
