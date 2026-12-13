import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import useNoIndex from '../hooks/useNoIndex';
import PortadaPdf from '../components/pdfs/PortadaPdf';
import {
  consultarEstadoOrden,
  formatFechaHoraAr,
  formatPrecioArs,
  rastrearEventoTienda,
} from '../lib/tiendaPdfs';
import './Pdfs.css';

const MAX_POLL_ATTEMPTS = 24;
const POLL_INTERVAL_MS = 2500;

export default function PdfCompraEstado() {
  useNoIndex('Confirmación de compra | Guías en PDF');

  const { orderId } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('t') || '';
  const mpResult = searchParams.get('mp_result') || '';

  const [orden, setOrden] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [intentos, setIntentos] = useState(0);

  const consultar = useCallback(async () => {
    if (!orderId || !token) {
      setError('El enlace de verificación de esta compra está incompleto.');
      setCargando(false);
      return null;
    }
    try {
      const data = await consultarEstadoOrden({ orderId, token });
      setOrden(data);
      setError('');
      setCargando(false);

      if (data.estado === 'approved') {
        rastrearEventoTienda('Purchase', {
          slug: data.producto?.slug,
          titulo: data.producto?.titulo,
          precioArs: data.monto_ars,
          orderId: data.order_id,
        });
      }
      return data;
    } catch (err) {
      setError(err.message || 'No pudimos verificar tu orden.');
      setCargando(false);
      return null;
    }
  }, [orderId, token]);

  useEffect(() => {
    let active = true;
    let timer = null;

    const tick = async (attempt) => {
      const data = await consultar();
      if (!active) return;

      const stillWaiting =
        data &&
        (data.estado === 'pending' || data.estado === 'in_process') &&
        mpResult !== 'failure' &&
        attempt < MAX_POLL_ATTEMPTS;

      if (stillWaiting) {
        setIntentos(attempt + 1);
        timer = setTimeout(() => tick(attempt + 1), POLL_INTERVAL_MS);
      }
    };

    tick(0);
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [consultar, mpResult]);

  const restantes = orden
    ? Math.max(0, Number(orden.descargas_max || 5) - Number(orden.descargas_realizadas || 0))
    : 0;

  return (
    <div className="pdfs-store">
      <header className="pdfs-topbar">
        <div className="pdfs-wrap pdfs-topbar-inner">
          <Link to="/pdfs" className="pdfs-back-link">
            ← Volver a las guías
          </Link>
          <span className="pdfs-topbar-pill">ESTADO DE COMPRA</span>
        </div>
      </header>

      <main className="pdfs-status-main">
        <div className="pdfs-wrap">
          {cargando && (
            <div className="pdfs-status-card">
              <div className="pdfs-spinner" aria-hidden="true" />
              <h1>Verificando tu pago…</h1>
              <p>Estamos confirmando la acreditación directamente con Mercado Pago.</p>
            </div>
          )}

          {!cargando && error && (
            <div className="pdfs-status-card" role="alert">
              <span className="pdfs-status-pill is-error">NO VERIFICADO</span>
              <h1>No pudimos consultar tu compra</h1>
              <p>{error}</p>
              <Link to="/pdfs" className="pdfs-btn pdfs-btn--primary">
                Ir a la tienda de guías
              </Link>
            </div>
          )}

          {!cargando && !error && orden && (
            <div className="pdfs-status-card">
              {/* Estado aprobado y descarga lista */}
              {orden.estado === 'approved' && orden.descarga_disponible && orden.descarga_url && (
                <>
                  <span className="pdfs-status-pill is-success">PAGO CONFIRMADO</span>
                  <h1>¡Listo! Ya podés descargar tu PDF</h1>
                  <p className="pdfs-status-sub">
                    Tu pago por <strong>{formatPrecioArs(orden.monto_ars)} ARS</strong> fue verificado.
                    Guardá el archivo en tu celular o computadora antes de que venza el enlace.
                  </p>

                  <div className="pdfs-status-product">
                    <div className="pdfs-status-thumb">
                      <PortadaPdf
                        titulo={orden.producto.titulo}
                        portadaUrl={orden.producto.portada_url}
                        size="thumb"
                      />
                    </div>
                    <div className="pdfs-status-meta">
                      <strong>{orden.producto.titulo}</strong>
                      <span>Archivo: {orden.producto.archivo_nombre}</span>
                      <span>Orden: {orden.order_id.slice(0, 8).toUpperCase()}</span>
                    </div>
                  </div>

                  <a
                    href={orden.descarga_url}
                    className="pdfs-btn pdfs-btn--success pdfs-btn--block pdfs-btn--lg"
                  >
                    Descargar PDF ahora ↓
                  </a>

                  <div className="pdfs-expiry-box">
                    <p>
                      <strong>Enlace temporal:</strong> vence el{' '}
                      {formatFechaHoraAr(orden.descarga_expira_en)} (hora Argentina).
                    </p>
                    <p>
                      Descargas disponibles: <strong>{restantes}</strong> de {orden.descargas_max}.
                    </p>
                  </div>
                </>
              )}

              {/* Aprobado pero enlace vencido o descargas agotadas */}
              {orden.estado === 'approved' && !orden.descarga_disponible && (
                <>
                  <span className="pdfs-status-pill is-warn">ENLACE NO DISPONIBLE</span>
                  <h1>
                    {orden.motivo_no_disponible === 'limit_reached'
                      ? 'Alcanzaste el límite de descargas'
                      : 'Este enlace de descarga venció'}
                  </h1>
                  <p className="pdfs-status-sub">
                    Tu pago de <strong>{orden.producto.titulo}</strong> está aprobado, pero el enlace
                    temporal ya no está activo por seguridad. Guardá tu número de orden{' '}
                    <code>{orden.order_id}</code> y escribinos por Instagram para que te ayudemos.
                  </p>
                  <Link to="/pdfs" className="pdfs-btn pdfs-btn--secondary">
                    Volver al catálogo
                  </Link>
                </>
              )}

              {/* Pendiente / esperando confirmación del webhook de Mercado Pago */}
              {(orden.estado === 'pending' || orden.estado === 'in_process') && (
                <>
                  <div className="pdfs-spinner" aria-hidden="true" />
                  <span className="pdfs-status-pill is-warn">ESPERANDO CONFIRMACIÓN</span>
                  <h1>
                    {mpResult === 'failure'
                      ? 'El pago no se completó'
                      : 'Confirmando tu pago con Mercado Pago…'}
                  </h1>
                  <p className="pdfs-status-sub">
                    {mpResult === 'failure'
                      ? 'Parece que cancelaste o hubo un inconveniente en Mercado Pago. Podés volver a intentarlo cuando quieras.'
                      : 'La entrega del PDF se habilita automáticamente apenas Mercado Pago nos confirma la acreditación por webhook. Esto suele demorar unos segundos.'}
                  </p>

                  <div className="pdfs-status-actions">
                    <button
                      type="button"
                      className="pdfs-btn pdfs-btn--primary"
                      onClick={() => consultar()}
                    >
                      Verificar ahora
                    </button>
                    <Link
                      to={`/pdfs/${orden.producto.slug}`}
                      className="pdfs-btn pdfs-btn--secondary"
                    >
                      Volver al PDF
                    </Link>
                  </div>

                  {intentos >= MAX_POLL_ATTEMPTS && (
                    <p className="pdfs-micro-trust">
                      Si pagaste por transferencia o efectivo y todavía está pendiente, podés volver a
                      abrir esta misma URL cuando Mercado Pago te avise que se acreditó.
                    </p>
                  )}
                </>
              )}

              {/* Rechazado / cancelado / reembolsado */}
              {(orden.estado === 'rejected' ||
                orden.estado === 'cancelled' ||
                orden.estado === 'refunded') && (
                <>
                  <span className="pdfs-status-pill is-error">
                    {orden.estado === 'refunded' ? 'REEMBOLSADO' : 'PAGO NO APROBADO'}
                  </span>
                  <h1>
                    {orden.estado === 'refunded'
                      ? 'Esta compra fue reembolsada'
                      : 'El pago no pudo ser aprobado'}
                  </h1>
                  <p className="pdfs-status-sub">
                    {orden.estado === 'refunded'
                      ? 'El enlace de descarga de esta orden fue desactivado.'
                      : 'Mercado Pago no aprobó este intento. Podés reintentar con otro medio de pago.'}
                  </p>
                  <Link
                    to={`/pdfs/${orden.producto.slug}`}
                    className="pdfs-btn pdfs-btn--primary pdfs-btn--lg"
                  >
                    Intentar comprar nuevamente →
                  </Link>
                </>
              )}
            </div>
          )}
        </div>
      </main>

      <footer className="pdfs-footer">
        <div className="pdfs-wrap pdfs-footer-inner">
          <span>© 2026 Guillermo Ramírez</span>
          <div className="pdfs-footer-links">
            <Link to="/privacidad">Privacidad</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
