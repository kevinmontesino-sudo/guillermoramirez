import { useState, useEffect, lazy, Suspense } from 'react';

const Threads = lazy(() => import('./Threads'));

/* El shader es caro, así que:
   - no se carga si el usuario pidió menos movimiento,
   - baja la intensidad y apaga el mouse en celular,
   - y el propio componente Threads se pausa cuando no está en pantalla,
     que es lo que permite tener varias capas repartidas por la página. */
function useThreadsSettings() {
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const isMobile = window.innerWidth < 760;
    setSettings(
      isMobile
        ? { amplitude: 1.1, distance: 0.35, enableMouseInteraction: false }
        : { amplitude: 1.6, distance: 0.45, enableMouseInteraction: true }
    );
  }, []);

  return settings;
}

/**
 * Capa de fondo animado.
 * variant: 'top' | 'mid' | 'bottom' — cambia el desvanecido y la intensidad
 * para que cada sección se vea distinta y dé sensación de profundidad.
 */
export default function ThreadsBg({ variant = 'top', color = [0, 1, 0.53] }) {
  const settings = useThreadsSettings();
  if (!settings) return null;

  return (
    <div className={`threads-bg threads-bg--${variant}`} aria-hidden="true">
      <Suspense fallback={null}>
        <Threads color={color} {...settings} />
      </Suspense>
    </div>
  );
}
