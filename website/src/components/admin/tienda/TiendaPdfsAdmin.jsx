import { useState } from 'react';
import ProductosTienda from './ProductosTienda';
import BannersTienda from './BannersTienda';
import VentasTienda from './VentasTienda';
import AyudaTienda from './AyudaTienda';
import './TiendaAdmin.css';

const SUBTABS = [
  { id: 'productos', label: 'Productos' },
  { id: 'banners', label: 'Banners' },
  { id: 'ventas', label: 'Ventas' },
  { id: 'ayuda', label: 'Ayuda (4 pasos)' },
];

export default function TiendaPdfsAdmin() {
  const [subtab, setSubtab] = useState('productos');

  return (
    <section aria-label="Administración de la Tienda de PDFs">
      <nav className="tienda-subnav" aria-label="Secciones de la Tienda de PDFs">
        {SUBTABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`tienda-subtab${subtab === t.id ? ' is-active' : ''}`}
            onClick={() => setSubtab(t.id)}
            aria-current={subtab === t.id ? 'page' : undefined}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {subtab === 'productos' && <ProductosTienda />}
      {subtab === 'banners' && <BannersTienda />}
      {subtab === 'ventas' && <VentasTienda />}
      {subtab === 'ayuda' && <AyudaTienda />}
    </section>
  );
}
