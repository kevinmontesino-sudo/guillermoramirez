import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import useNoIndex from '../hooks/useNoIndex';
import PortadaPdf from '../components/pdfs/PortadaPdf';
import {
  fetchDetallePdf,
  formatPrecioArs,
  formatTamanoPdf,
  iniciarCheckoutPdf,
  rastrearEventoTienda,
} from '../lib/tiendaPdfs';
import './Pdfs.css';

function BloquesDescripcion({ texto }) {
  if (!texto) return null;
  const bloques = String(texto).split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);

  return (
    <div className="pdfs-rich-desc">
      {bloques.map((bloque, idx) => {
        const lines = bloque.split('\n').map((l) => l.trim()).filter(Boolean);
        const bulletLines = lines.filter((l) => /^[-•*]\s+/.test(l));
        const normalLines = lines.filter((l) => !/^[-•*]\s+/.test(l));

        if (bulletLines.length > 0 && normalLines.length === 0) {
          return (
            <ul key={idx} className="pdfs-rich-list">
              {bulletLines.map((l, i) => (
                <li key={i}>{l.replace(/^[-•*]\s+/, '')}</li>
              ))}
            </ul>
          );
        }

        if (bulletLines.length > 0 && normalLines.length > 0) {
          return (
            <div key={idx} className="pdfs-rich-group">
              {normalLines.map((l, i) => (
                <p key={`p-${i}`} className="pdfs-rich-heading">
                  {l}
                </p>
              ))}
              <ul className="pdfs-rich-list">
                {bulletLines.map((l, i) => (
                  <li key={`b-${i}`}>{l.replace(/^[-•*]\s+/, '')}</li>
                ))}
              </ul>
            </div>
          );
        }

        return (
          <p key={idx}>
            {lines.join(' ')}
          </p>
        );
      })}
    </div>
  );
}

export default function PdfDetalle() {
  const { slug } = useParams();
  const [producto, setProducto] = useState(null);
  const [cinta, setCinta] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [demoPreview, setDemoPreview] = useState(false);

  const [email, setEmail] = useState('');
  const [nombre, setNombre] = useState('');
  const [comprando, setComprando] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  useNoIndex(producto ? `${producto.titulo} | Manuales en PDF` : 'Manual en PDF | Guillermo Ramírez');

  useEffect(() => {
    let alive = true;
    setCargando(true);
    setError('');
    setCheckoutError('');

    fetchDetallePdf(slug)
      .then((res) => {
        if (!alive) return;
        setProducto(res.producto);
        setCinta(res.cinta_superior || null);
        setDemoPreview(Boolean(res.demoPreview));
        if (res.producto) {
          rastrearEventoTienda('ViewContent', {
            slug: res.producto.slug,
            titulo: res.producto.titulo,
            precioArs: res.producto.precio_ars,
          });
        }
      })
      .catch((err) => {
        if (!alive) return;
        setError(err.message || 'No encontramos este PDF.');
      })
      .finally(() => {
        if (alive) setCargando(false);
      });

    return () => {
      alive = false;
    };
  }, [slug]);

  const linkExterno = producto?.link_compra ? String(producto.link_compra).trim() : '';

  const handleComprarExterno = () => {
    if (!producto) return;
    rastrearEventoTienda('InitiateCheckout', {
      slug: producto.slug,
      titulo: producto.titulo,
      precioArs: producto.precio_ars,
    });
  };

  const handleComprar = async (e) => {
    if (e) e.preventDefault();
    if (!producto || comprando) return;

    setCheckoutError('');

    if (demoPreview) {
      setCheckoutError(
        'Estás en vista previa local sin backend /api activo. Para probar el checkout en modo prueba, corré la app con el backend o Vercel Dev y variables de entorno de sandbox.'
      );
      return;
    }

    setComprando(true);
    rastrearEventoTienda('InitiateCheckout', {
      slug: producto.slug,
      titulo: producto.titulo,
      precioArs: producto.precio_ars,
      email: email.trim() || undefined,
    });

    try {
      const data = await iniciarCheckoutPdf({
        slug: producto.slug,
        email,
        nombre,
      });
      window.location.assign(data.checkout_url);
    } catch (err) {
      setCheckoutError(err.message || 'No se pudo iniciar el pago con Mercado Pago.');
      setComprando(false);
    }
  };

  return (
    <div className="pdfs-store pdfs-store--detail">
      {cinta?.activo && (cinta.badge || cinta.titulo) && (
        <div className="pdfs-ribbon" role="note">
          <div className="pdfs-wrap pdfs-ribbon-inner">
            {cinta.badge && <span className="pdfs-ribbon-badge">{cinta.badge}</span>}
            {cinta.titulo && <span className="pdfs-ribbon-text">{cinta.titulo}</span>}
          </div>
        </div>
      )}

      <header className="pdfs-topbar">
        <div className="pdfs-wrap pdfs-topbar-inner">
          <Link to="/pdfs" className="pdfs-back-link">
            ← Volver al catálogo
          </Link>
          <span className="pdfs-topbar-pill">Pago seguro · Mercado Pago</span>
        </div>
      </header>

      <main className="pdfs-detail-main">
        <div className="pdfs-wrap">
          {cargando && <div className="pdfs-skeleton-featured" aria-label="Cargando PDF" />}

          {!cargando && error && (
            <div className="pdfs-state-box" role="alert">
              <h1>No encontramos este manual</h1>
              <p>{error}</p>
              <Link to="/pdfs" className="pdfs-btn pdfs-btn--primary">
                Ver catálogo completo
              </Link>
            </div>
          )}

          {!cargando && !error && producto && (
            <div className="pdfs-detail-layout">
              <div className="pdfs-detail-media">
                <div className="pdfs-detail-stage">
                  <div className="pdfs-detail-cover-wrap">
                    <PortadaPdf
                      titulo={producto.titulo}
                      portadaUrl={producto.portada_url}
                      destacado={producto.destacado}
                      priority
                      size="detail"
                    />
                  </div>
                </div>
                <div className="pdfs-detail-specs">
                  <div>
                    <span>Formato</span>
                    <strong>PDF descargable</strong>
                  </div>
                  {formatTamanoPdf(producto.archivo_tamano_bytes) && (
                    <div>
                      <span>Peso</span>
                      <strong>{formatTamanoPdf(producto.archivo_tamano_bytes)}</strong>
                    </div>
                  )}
                  <div>
                    <span>Entrega</span>
                    <strong>{linkExterno ? 'Por email' : 'Inmediata tras pago'}</strong>
                  </div>
                </div>
              </div>

              <div className="pdfs-detail-info">
                <div className="pdfs-badges-row">
                  {producto.destacado && <span className="pdfs-badge pdfs-badge--accent">Destacado</span>}
                  <span className="pdfs-badge">
                    {linkExterno ? 'Entrega por email' : 'Descarga inmediata'}
                  </span>
                  <span className="pdfs-badge">Pago único</span>
                </div>

                <h1 className="pdfs-detail-title">{producto.titulo}</h1>

                {producto.descripcion_corta && (
                  <p className="pdfs-detail-lead">{producto.descripcion_corta}</p>
                )}

                <div className="pdfs-detail-price-box">
                  <div className="pdfs-price-block">
                    <span className="pdfs-price-label">Precio final en pesos argentinos</span>
                    <div className="pdfs-price-value pdfs-price-value--xl">
                      {formatPrecioArs(producto.precio_ars)}
                      <span className="pdfs-price-currency">ARS</span>
                    </div>
                  </div>
                  <span className="pdfs-mp-chip">
                    {linkExterno ? 'Pago seguro · Entrega por email' : 'Checkout Pro · Mercado Pago'}
                  </span>
                </div>

                {linkExterno ? (
                  <div className="pdfs-buy-box">
                    <a
                      href={linkExterno}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleComprarExterno}
                      className="pdfs-btn pdfs-btn--primary pdfs-btn--block pdfs-btn--lg"
                    >
                      {`Comprar ahora · ${formatPrecioArs(producto.precio_ars)} ARS`}
                    </a>

                    <ul className="pdfs-buy-guarantees">
                      <li>Pago procesado de forma segura</li>
                      <li>Recibís el PDF directo en tu email tras confirmar el pago</li>
                      <li>Compatible con celular, tablet y computadora</li>
                    </ul>
                  </div>
                ) : (
                  <form id="form-compra-pdf" className="pdfs-buy-box" onSubmit={handleComprar}>
                    <div className="pdfs-form-row">
                      <label className="pdfs-field">
                        <span>Tu email (opcional, para tu comprobante)</span>
                        <input
                          type="email"
                          name="email"
                          autoComplete="email"
                          placeholder="tu@email.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </label>
                      <label className="pdfs-field">
                        <span>Tu nombre (opcional)</span>
                        <input
                          type="text"
                          name="nombre"
                          autoComplete="name"
                          placeholder="Ej. Martín"
                          value={nombre}
                          onChange={(e) => setNombre(e.target.value)}
                        />
                      </label>
                    </div>

                    {checkoutError && (
                      <div className="pdfs-error-alert" role="alert">
                        {checkoutError}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="pdfs-btn pdfs-btn--primary pdfs-btn--block pdfs-btn--lg"
                      disabled={comprando}
                    >
                      {comprando
                        ? 'Abriendo Mercado Pago…'
                        : `Comprar ahora · ${formatPrecioArs(producto.precio_ars)} ARS`}
                    </button>

                    <ul className="pdfs-buy-guarantees">
                      <li>Pago procesado de forma segura por Mercado Pago</li>
                      <li>Confirmación automática y enlace privado de descarga</li>
                      <li>Compatible con celular, tablet y computadora</li>
                    </ul>
                  </form>
                )}

                {producto.descripcion && (
                  <section className="pdfs-detail-description">
                    <h2>Qué incluye este manual</h2>
                    <BloquesDescripcion texto={producto.descripcion} />
                  </section>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Barra fija inferior blanca en celular para comprar en 1 toque */}
      {!cargando && !error && producto && (
        <div className="pdfs-mobile-sticky" role="region" aria-label="Resumen de compra">
          <div className="pdfs-mobile-sticky-price">
            <small>Total</small>
            <strong>{formatPrecioArs(producto.precio_ars)} ARS</strong>
          </div>
          {linkExterno ? (
            <a
              href={linkExterno}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleComprarExterno}
              className="pdfs-btn pdfs-btn--primary"
            >
              Comprar ahora
            </a>
          ) : (
            <button
              type="button"
              className="pdfs-btn pdfs-btn--primary"
              disabled={comprando}
              onClick={() => handleComprar()}
            >
              {comprando ? 'Abriendo…' : 'Comprar ahora'}
            </button>
          )}
        </div>
      )}

      <footer className="pdfs-footer">
        <div className="pdfs-wrap pdfs-footer-inner">
          <span>© 2026 Guillermo Ramírez</span>
          <div className="pdfs-footer-links">
            <Link to="/pdfs">Catálogo</Link>
            <Link to="/">Sitio principal</Link>
            <Link to="/privacidad">Privacidad</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
