export default function Podcast() {
  return (
    <section id="podcast" className="section-pad bg-black">
      <div className="container">
        {/* Top Section Header */}
        <div className="podcast-header reveal-mask mb-xl">
          <span className="giant-number outline-num mask-text">03</span>
          <h2 className="section-title text-white mask-text">EL DIRECTORIO. <span className="coming-soon-badge-inline">EL PODCAST</span></h2>
        </div>

        {/* Part 1: Split Portfolio Showcase (Portrait Photo + Concept) */}
        <div className="podcast-portfolio-hero">
          {/* Left Side: Large portrait format image */}
          <div className="podcast-portfolio-portrait reveal-image">
            <div className="photo-wrapper">
              <img src="/assets/directorio_1.webp" alt="Guillermo Ramírez - El Directorio" className="zoom-out-img" loading="lazy" decoding="async" />
            </div>
            {/* Subtle clean micro equalizer */}
            <div className="audio-wave-overlay">
              <div className="wave-bar"></div>
              <div className="wave-bar"></div>
              <div className="wave-bar"></div>
              <div className="wave-bar"></div>
              <div className="wave-bar"></div>
            </div>
          </div>

          {/* Right Side: Big Typography Concept Details */}
          <div className="podcast-portfolio-details">
            <div className="reveal-mask">
              <span className="portfolio-tag">04 / EL PODCAST</span>
            </div>
            <div className="reveal-mask" style={{ marginTop: '1rem' }}>
              <h3 className="portfolio-headline mask-text text-white">EL DETRÁS DE ESCENA DEL ECOSISTEMA EMPRENDEDOR.</h3>
            </div>
            <div className="reveal-mask" style={{ marginTop: '1.5rem' }}>
              <h3 className="portfolio-subheadline mask-text" style={{ color: 'var(--color-accent)', fontSize: 'clamp(1.8rem, 3.5vw, 3rem)', fontWeight: 900, lineHeight: 1.1, textTransform: 'uppercase' }}>SIN FILTROS. SIN TEORÍA BARATA.</h3>
            </div>
            
            <div className="reveal-mask delay-1" style={{ marginTop: '1.5rem' }}>
              <div className="podcast-live-badge-clean">
                <span className="live-dot"></span>
                <span className="live-text">REC ● CONVERSACIONES REALES</span>
              </div>
            </div>

            <div className="reveal-mask delay-2" style={{ marginTop: '2rem' }}>
              <p className="portfolio-desc mask-text text-gray" style={{ fontSize: '1.15rem', fontWeight: 300, lineHeight: 1.7, color: 'var(--color-gray)' }}>
                A este podcast invitamos a emprendedores para hablar de lo que realmente importa: los desafíos, los altibajos y las decisiones difíciles. Sin filtros ni historias de éxito romantizadas. Vas a escuchar cómo se gestionan las crisis, cómo se sostiene un negocio en los momentos complicados y qué separa a los que planifican de los que se animan a ejecutar.
              </p>
            </div>
          </div>
        </div>

        {/* Part 2: Spacious Details & Secondary Image */}
        <div className="podcast-portfolio-grid">
          
          {/* Left Side: Large Spacious Pillars list in 2x2 grid */}
          <div className="podcast-pillars-portfolio">
            <div className="reveal-mask mb-lg">
              <h4 className="portfolio-subheading">EJES CLAVE DE EJECUCIÓN:</h4>
            </div>

            <div className="pillars-grid-2x2">
              {/* Pillar 1 */}
              <div className="pillar-block reveal-mask">
                <div className="pillar-meta">
                  <span className="pillar-num">01</span>
                  <h4 className="pillar-title">GESTIONAR EL RIESGO REAL</h4>
                </div>
                <p className="pillar-body">Cómo animarse a dar ese paso crucial cuando todo está en juego, minimizando la parálisis por análisis y gestionando el miedo al fracaso en el terreno comercial.</p>
              </div>

              {/* Pillar 2 */}
              <div className="pillar-block reveal-mask delay-1">
                <div className="pillar-meta">
                  <span className="pillar-num">02</span>
                  <h4 className="pillar-title">LA ANATOMÍA DE LOS ALTIBAJOS</h4>
                </div>
                <p className="pillar-body">La cruda realidad de manejar la incertidumbre y la frustración operativa sin perder el rumbo. El manejo emocional y la resiliencia detrás de una PyME en crecimiento.</p>
              </div>

              {/* Pillar 3 */}
              <div className="pillar-block reveal-mask delay-2">
                <div className="pillar-meta">
                  <span className="pillar-num">03</span>
                  <h4 className="pillar-title">SOLUCIONES DE EXPERIENCIA</h4>
                </div>
                <p className="pillar-body">Analizar problemas comunes que todo negocio enfrenta, sin importar el rubro, para encontrar respuestas prácticas y reales que ya fueron validadas con la práctica.</p>
              </div>

              {/* Pillar 4 */}
              <div className="pillar-block reveal-mask delay-3">
                <div className="pillar-meta">
                  <span className="pillar-num">04</span>
                  <h4 className="pillar-title">HISTORIAS REALES</h4>
                </div>
                <p className="pillar-body">Casos reales de aciertos y errores contados por sus propios protagonistas, extrayendo el aprendizaje directo del comercio real. Cero teoría, 100% realidad.</p>
              </div>
            </div>
          </div>

          {/* Right Side: Secondary Photo as dynamic landscape banner with custom caption */}
          <div className="podcast-portfolio-banner reveal-image">
            <div className="photo-wrapper">
              <img src="/assets/directorio_2.webp" alt="Estudio del Podcast El Directorio" className="zoom-out-img" loading="lazy" decoding="async" />
            </div>
            <div className="banner-caption">
              <span>[REGISTRO FOTOGRÁFICO // ESTUDIO DE GRABACIÓN - BUENOS AIRES]</span>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
