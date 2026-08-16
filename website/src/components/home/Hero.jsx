import { lazy, Suspense, useState, useEffect } from 'react';

const Lanyard = lazy(() => import('./Lanyard'));

function useShouldRender3D() {
  const [shouldRender, setShouldRender] = useState(false);

  useEffect(() => {
    // Enable 3D badge on desktop (width >= 760px) and when prefers-reduced-motion is false
    const isDesktop = window.innerWidth >= 760;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setShouldRender(isDesktop && !prefersReducedMotion);
  }, []);

  return shouldRender;
}

export default function Hero() {
  const shouldRender3D = useShouldRender3D();
  const [badgeClosed, setBadgeClosed] = useState(false);

  return (
    <header className="hero">
      <div className="hero-container" style={{ position: 'relative' }}>
        <div className="hero-titles">
          <div className="reveal-mask headline">
            <h1 className="mask-text" style={{ fontSize: 'clamp(3rem, 9vw, 9.5rem)' }}>VISION.</h1>
          </div>
          <div className="reveal-mask subheadline">
            <h1 className="mask-text delay-1" style={{ fontSize: 'clamp(3rem, 9vw, 9.5rem)' }}>EJECUCION.</h1>
          </div>
        </div>

        <div className="hero-visual reveal-image delay-2">
          <div className="image-wrapper">
            <img src="/assets/img_2420.webp" alt="Guillermo" className="zoom-out-img" />
          </div>
        </div>

        {shouldRender3D && !badgeClosed && (
          <Suspense fallback={null}>
            <Lanyard
              position={[0, 0, 20]}
              gravity={[0, -40, 0]}
              fov={20}
              frontImage="/assets/lanyard/card-front.png"
              backImage="/assets/lanyard/card-back.png"
              imageFit="cover"
              lanyardImage="/assets/lanyard/band.png"
              lanyardWidth={1.2}
              onClose={() => setBadgeClosed(true)}
            />
          </Suspense>
        )}

        <div className="hero-desc reveal-mask delay-3">
          <p className="mask-text">En un mercado saturado, diferenciarse no es un lujo estético: es lo que define si un negocio crece o se estanca. Acá no vas a encontrar fórmulas mágicas ni consultoría de manual. Vas a ver cómo funciona el comercio real: con errores, decisiones difíciles y resultados que se construyen día a día.</p>
        </div>
      </div>
    </header>
  );
}
