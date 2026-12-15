import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useNoIndex from '../hooks/useNoIndex';
import PortadaPdf from '../components/pdfs/PortadaPdf';
import { fetchCatalogoPdfs, formatPrecioArs, formatTamanoPdf } from '../lib/tiendaPdfs';
import { hayMedicion, retirarConsentimiento } from '../lib/medicion';
import './Pdfs.css';

function extraerPuntos(descripcion = '', max = 3) {
  const bullets = String(descripcion)
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^[-•*]\s+/.test(l))
    .map((l) => l.replace(/^[-•*]\s+/, '').trim());
  return bullets.slice(0, max);
}

export default function PdfsTienda() {
  useNoIndex('Catálogo de Manuales en PDF | Guillermo Ramírez');

  const [banners, setBanners] = useState({});
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [demoPreview, setDemoPreview] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [compraGuardada, setCompraGuardada] = useState(() => {
    try {
      const raw = localStorage.getItem('gr_ultima_compra_pdf');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed?.orderId || !parsed?.token) return null;
      if (parsed.expiraEn && Date.parse(parsed.expiraEn) <= Date.now()) {
        localStorage.removeItem('gr_ultima_compra_pdf');
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    let alive = true;
    setCargando(true);
    setError('');
    fetchCatalogoPdfs()
      .then((res) => {
        if (!alive) return;
        setBanners(res.banners || {});
        setProductos(res.productos || []);
        setDemoPreview(Boolean(res.demoPreview));
      })
      .catch((err) => {
        if (!alive) return;
        setError(err.message || 'No se pudo cargar la tienda.');
      })
      .finally(() => {
        if (alive) setCargando(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const { destacado, resto, filtrados } = useMemo(() => {
    if (!productos.length) return { destacado: null, resto: [], filtrados: [] };
    const idxDest = productos.findIndex((p) => p.destacado);
    const featured = idxDest >= 0 ? productos[idxDest] : productos[0];
    const others = productos.filter((p) => p.id !== featured.id);
    const q = busqueda.trim().toLowerCase();
    const matched = q
      ? productos.filter((p) =>
          `${p.titulo || ''} ${p.descripcion_corta || ''} ${p.descripcion || ''}`
            .toLowerCase()
            .includes(q)
        )
      : others;
    return { destacado: featured, resto: others, filtrados: matched };
  }, [productos, busqueda]);

  const cinta = banners.cinta_superior?.activo ? banners.cinta_superior : null;
  const hero = banners.hero?.activo ? banners.hero : null;
  const footerCta = banners.footer_cta?.activo ? banners.footer_cta : null;
  const todosConLinkExterno = productos.length > 0 && productos.every((p) => Boolean(p.link_compra));
  const puntosDestacado = useMemo(
    () => (destacado ? extraerPuntos(destacado.descripcion, 3) : []),
    [destacado]
  );

  return (
    <div className="pdfs-store">
      {cinta && (cinta.badge || cinta.titulo) && (
        <div className="pdfs-ribbon" role="note">
          <div className="pdfs-wrap pdfs-ribbon-inner">
            {cinta.badge && <span className="pdfs-ribbon-badge">{cinta.badge}</span>}
            {cinta.titulo && <span className="pdfs-ribbon-text">{cinta.titulo}</span>}
          </div>
        </div>
      )}

      <header className="pdfs-topbar">
        <div className="pdfs-wrap pdfs-topbar-inner">
          <Link to="/" className="pdfs-brand" title="Ir al sitio principal de Guillermo Ramírez">
            GUILLERMO RAMÍREZ
          </Link>
          <div className="pdfs-topbar-right">
            <span className="pdfs-topbar-pill">Catálogo de manuales en PDF</span>
            <Link to="/" className="pdfs-topbar-home">
              Sitio principal ↗
            </Link>
          </div>
        </div>
      </header>

      {compraGuardada && (
        <div className="pdfs-wrap">
          <div className="pdfs-resume-bar" role="status">
            <span>
              Tenés una descarga disponible: <strong>{compraGuardada.titulo || 'Tu manual en PDF'}</strong>
            </span>
            <div className="pdfs-resume-actions">
              <Link
                to={`/pdfs/compra/${compraGuardada.orderId}?t=${encodeURIComponent(compraGuardada.token)}`}
                className="pdfs-btn pdfs-btn--success"
              >
                Ir a descargar →
              </Link>
              <button
                type="button"
                className="pdfs-resume-close"
                aria-label="Cerrar aviso"
                onClick={() => {
                  try {
                    localStorage.removeItem('gr_ultima_compra_pdf');
                  } catch {
                    /* noop */
                  }
                  setCompraGuardada(null);
                }}
              >
                ×
              </button>
            </div>
          </div>
        </div>
      )}

      {demoPreview && (
        <div className="pdfs-wrap">
          <div className="pdfs-demo-banner" role="status">
            Vista previa local con datos de ejemplo (el backend <code>/api/pdfs</code> no está activo en{' '}
            <code>vite dev</code>).
          </div>
        </div>
      )}

      <main>
        {/* Encabezado de catálogo compacto y claro (editable por MCP) */}
        <section
          className={`pdfs-hero${hero?.imagen_url ? ' has-bg-image' : ''}`}
          style={hero?.imagen_url ? { '--hero-bg-image': `url(${hero.imagen_url})` } : undefined}
        >
          <div className="pdfs-wrap pdfs-hero-inner">
            {hero?.badge && <span className="pdfs-eyebrow">{hero.badge}</span>}
            <h1 className="pdfs-hero-title">
              {hero?.titulo || 'Manuales accionables para diferentes tipos de actividades'}
            </h1>
            {hero?.subtitulo && <p className="pdfs-hero-sub">{hero.subtitulo}</p>}

            <div className="pdfs-hero-actions">
              {hero?.cta_texto && hero?.cta_url && (hero.cta_url !== '#destacado' || Boolean(destacado)) && (
                hero.cta_url.startsWith('/') ? (
                  <Link to={hero.cta_url} className="pdfs-btn pdfs-btn--primary">
                    {hero.cta_texto}
                  </Link>
                ) : (
                  <a href={hero.cta_url} className="pdfs-btn pdfs-btn--primary">
                    {hero.cta_texto}
                  </a>
                )
              )}
              <div className="pdfs-trust-row">
                <span className="pdfs-trust-chip">Pago seguro con Mercado Pago</span>
                <span className="pdfs-trust-chip">
                  {todosConLinkExterno ? 'Entrega automática por email' : 'Descarga inmediata en PDF'}
                </span>
                <span className="pdfs-trust-chip">Pago único en ARS</span>
              </div>
            </div>
          </div>
        </section>

        {/* Estado de carga / error / vacío */}
        {cargando && (
          <section className="pdfs-section">
            <div className="pdfs-wrap">
              <div className="pdfs-skeleton-featured" aria-label="Cargando manuales" />
              <div className="pdfs-grid">
                <div className="pdfs-skeleton-card" />
                <div className="pdfs-skeleton-card" />
                <div className="pdfs-skeleton-card" />
              </div>
            </div>
          </section>
        )}

        {!cargando && error && (
          <section className="pdfs-section">
            <div className="pdfs-wrap">
              <div className="pdfs-state-box" role="alert">
                <h2>No pudimos cargar el catálogo</h2>
                <p>{error}</p>
                <button
                  type="button"
                  className="pdfs-btn pdfs-btn--secondary"
                  onClick={() => window.location.reload()}
                >
                  Reintentar
                </button>
              </div>
            </div>
          </section>
        )}

        {!cargando && !error && !destacado && (
          <section className="pdfs-section">
            <div className="pdfs-wrap">
              <div className="pdfs-state-box">
                <h2>Todavía no hay manuales publicados</h2>
                <p>Volvé pronto o revisá el link que recibiste.</p>
              </div>
            </div>
          </section>
        )}

        {/* Libro Destacado (se oculta al buscar para mostrar resultados directos) */}
        {!cargando && !error && destacado && !busqueda.trim() && (
          <section id="destacado" className="pdfs-section pdfs-section--featured">
            <div className="pdfs-wrap">
              <div className="pdfs-section-head">
                <div>
                  <span className="pdfs-kicker">Recomendado</span>
                  <h2 className="pdfs-section-title">Libro destacado</h2>
                </div>
              </div>

              <article className="pdfs-featured-card">
                <Link to={`/pdfs/${destacado.slug}`} className="pdfs-featured-stage">
                  <div className="pdfs-featured-cover-wrap">
                    <PortadaPdf
                      titulo={destacado.titulo}
                      portadaUrl={destacado.portada_url}
                      destacado
                      priority
                      size="featured"
                    />
                  </div>
                </Link>

                <div className="pdfs-featured-body">
                  <div className="pdfs-badges-row">
                    <span className="pdfs-badge pdfs-badge--accent">Destacado</span>
                    <span className="pdfs-badge">Formato PDF</span>
                    {formatTamanoPdf(destacado.archivo_tamano_bytes) && (
                      <span className="pdfs-badge">{formatTamanoPdf(destacado.archivo_tamano_bytes)}</span>
                    )}
                  </div>

                  <h3 className="pdfs-featured-title">
                    <Link to={`/pdfs/${destacado.slug}`}>{destacado.titulo}</Link>
                  </h3>

                  <p className="pdfs-featured-desc">
                    {destacado.descripcion_corta || destacado.descripcion}
                  </p>

                  {puntosDestacado.length > 0 && (
                    <ul className="pdfs-featured-list">
                      {puntosDestacado.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  )}

                  <div className="pdfs-featured-cta-bar">
                    <div className="pdfs-price-block">
                      <span className="pdfs-price-label">Precio único</span>
                      <div className="pdfs-price-value">
                        {formatPrecioArs(destacado.precio_ars)}
                        <span className="pdfs-price-currency">ARS</span>
                      </div>
                    </div>

                    {destacado.link_compra ? (
                      <a
                        href={destacado.link_compra}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="pdfs-btn pdfs-btn--primary pdfs-btn--lg"
                      >
                        Comprar ahora →
                      </a>
                    ) : (
                      <Link to={`/pdfs/${destacado.slug}`} className="pdfs-btn pdfs-btn--primary pdfs-btn--lg">
                        Ver libro y comprar
                      </Link>
                    )}
                  </div>

                  <p className="pdfs-micro-trust">
                    {destacado.link_compra
                      ? 'Pagás de forma segura y recibís el PDF directo en tu email.'
                      : 'Pagás con tarjeta, débito o dinero en cuenta vía Mercado Pago. Apenas se acredita, se habilita tu enlace privado de descarga.'}
                  </p>
                </div>
              </article>
            </div>
          </section>
        )}

        {/* Grilla de catálogo tipo Tiendanube */}
        {!cargando && !error && (resto.length > 0 || busqueda.trim().length > 0) && (
          <section id="catalogo" className="pdfs-section">
            <div className="pdfs-wrap">
              <div className="pdfs-section-head">
                <div>
                  <span className="pdfs-kicker">Catálogo</span>
                  <h2 className="pdfs-section-title">
                    {busqueda.trim() ? 'Resultados de búsqueda' : 'Más manuales en PDF'}
                  </h2>
                </div>
                <div className="pdfs-catalog-tools">
                  {productos.length >= 2 && (
                    <input
                      type="search"
                      className="pdfs-search-input"
                      placeholder="Buscar manual..."
                      aria-label="Buscar manual en el catálogo"
                      value={busqueda}
                      onChange={(e) => setBusqueda(e.target.value)}
                    />
                  )}
                  <span className="pdfs-section-count">
                    {filtrados.length} {filtrados.length === 1 ? 'título' : 'títulos'}
                  </span>
                </div>
              </div>

              {filtrados.length === 0 ? (
                <div className="pdfs-state-box">
                  <h3>No encontramos manuales con “{busqueda.trim()}”</h3>
                  <button
                    type="button"
                    className="pdfs-btn pdfs-btn--secondary"
                    onClick={() => setBusqueda('')}
                  >
                    Ver todos los manuales
                  </button>
                </div>
              ) : (
                <div className="pdfs-grid">
                  {filtrados.map((pdf) => (
                    <article key={pdf.id} className="pdfs-card">
                      <Link to={`/pdfs/${pdf.slug}`} className="pdfs-card-link">
                        <div className="pdfs-card-media">
                          <div className="pdfs-card-book">
                            <PortadaPdf titulo={pdf.titulo} portadaUrl={pdf.portada_url} size="card" />
                          </div>
                        </div>
                        <div className="pdfs-card-body">
                          <h3 className="pdfs-card-title">{pdf.titulo}</h3>
                          <p className="pdfs-card-desc">
                            {pdf.descripcion_corta || pdf.descripcion}
                          </p>
                          <div className="pdfs-card-footer">
                            <div className="pdfs-card-price">
                              <span>{formatPrecioArs(pdf.precio_ars)}</span>
                              <small>ARS</small>
                            </div>
                            <span className="pdfs-card-cta">Ver libro →</span>
                          </div>
                        </div>
                      </Link>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Banner inferior opcional editable por MCP */}
        {footerCta && footerCta.titulo && (
          <section className="pdfs-section">
            <div className="pdfs-wrap">
              <div className="pdfs-footer-banner">
                {footerCta.badge && <span className="pdfs-eyebrow">{footerCta.badge}</span>}
                <h2>{footerCta.titulo}</h2>
                {footerCta.subtitulo && <p>{footerCta.subtitulo}</p>}
                {footerCta.cta_texto && footerCta.cta_url && (
                  footerCta.cta_url.startsWith('/') ? (
                    <Link to={footerCta.cta_url} className="pdfs-btn pdfs-btn--primary">
                      {footerCta.cta_texto}
                    </Link>
                  ) : (
                    <a href={footerCta.cta_url} className="pdfs-btn pdfs-btn--primary">
                      {footerCta.cta_texto}
                    </a>
                  )
                )}
              </div>
            </div>
          </section>
        )}

        {/* Bloque de confianza / preguntas frecuentes */}
        <section className="pdfs-section pdfs-faq-section">
          <div className="pdfs-wrap">
            <div className="pdfs-section-head">
              <div>
                <span className="pdfs-kicker">Compra segura</span>
                <h2 className="pdfs-section-title">Preguntas frecuentes</h2>
              </div>
            </div>
            <div className="pdfs-faq-grid">
              <div className="pdfs-faq-item">
                <h3>¿Cómo recibo el PDF?</h3>
                <p>
                  {todosConLinkExterno
                    ? 'Al completar el pago te enviamos el manual en PDF directamente a tu email.'
                    : 'Al terminar el pago en Mercado Pago volvés automáticamente a tu pantalla de confirmación y se habilita el botón de descarga inmediata.'}
                </p>
              </div>
              <div className="pdfs-faq-item">
                <h3>¿Con qué medios puedo pagar?</h3>
                <p>
                  Mercado Pago Checkout Pro: tarjeta de crédito, débito, dinero en cuenta o transferencia. Sin suscripciones ni cargos ocultos.
                </p>
              </div>
              <div className="pdfs-faq-item">
                <h3>¿Cuánto dura el link de descarga?</h3>
                <p>
                  Tu enlace privado es personal y vence automáticamente pasadas las 24 horas para proteger el material. Descargalo y guardalo en tu celular o compu.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="pdfs-footer">
        <div className="pdfs-wrap pdfs-footer-inner">
          <span>© 2026 Guillermo Ramírez</span>
          <div className="pdfs-footer-links">
            <Link to="/">Sitio principal</Link>
            <Link to="/privacidad">Privacidad</Link>
            {hayMedicion && (
              <button type="button" className="pdfs-link-btn" onClick={retirarConsentimiento}>
                Cookies
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
