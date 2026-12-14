import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../../../lib/supabase';
import { formatFechaHoraAr, formatPrecioArs } from '../../../lib/tiendaPdfs';
import {
  esErrorTablaFaltante,
  formatearErrorSupabase,
  generarCsvDescarga,
} from './tiendaAdminUtils';

/* Selección explícita de columnas: jamás se leen ni muestran
   access_token_hash, descarga_jti ni mp_raw_event. */
const COLUMNAS_ORDENES = [
  'id',
  'producto_id',
  'producto_titulo',
  'producto_slug',
  'monto_ars',
  'moneda',
  'comprador_email',
  'comprador_nombre',
  'estado',
  'mp_payment_id',
  'mp_status',
  'mp_status_detail',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'fbclid',
  'descarga_expira_en',
  'descargas_realizadas',
  'descargas_max',
  'pagado_en',
  'created_at',
].join(',');

const ESTADOS_META = {
  approved: { label: 'Aprobada', clase: 'tienda-pill--ok' },
  pending: { label: 'Pendiente', clase: 'tienda-pill--warn' },
  in_process: { label: 'En proceso', clase: 'tienda-pill--warn' },
  rejected: { label: 'Rechazada', clase: 'tienda-pill--danger' },
  cancelled: { label: 'Cancelada', clase: 'tienda-pill--danger' },
  refunded: { label: 'Reembolsada', clase: 'tienda-pill--danger' },
};

function obtenerCampanaOrden(o) {
  const campaign = (o.utm_campaign || '').trim();
  const source = (o.utm_source || '').trim();
  const medium = (o.utm_medium || '').trim();
  const content = (o.utm_content || '').trim();
  const fbclid = (o.fbclid || '').trim();

  let principal = 'Directo';
  let esDirecto = true;

  if (campaign) {
    principal = campaign;
    esDirecto = false;
  } else if (source) {
    principal = source;
    esDirecto = false;
  } else if (fbclid) {
    principal = 'Meta Ads';
    esDirecto = false;
  }

  const fuentePartes = [];
  if (source && source !== principal) fuentePartes.push(source);
  if (medium) fuentePartes.push(medium);

  return {
    principal,
    esDirecto,
    fuente: fuentePartes.join(' / '),
    content,
    fbclid,
  };
}

export default function VentasTienda() {
  const [ordenes, setOrdenes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [tablaFaltante, setTablaFaltante] = useState(false);
  const [error, setError] = useState('');

  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [filtroProducto, setFiltroProducto] = useState('todos');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');

  const cargarOrdenes = useCallback(async () => {
    setCargando(true);
    setError('');
    setTablaFaltante(false);

    const { data, error: dbError } = await supabase
      .from('pdf_ordenes')
      .select(COLUMNAS_ORDENES)
      .order('created_at', { ascending: false })
      .limit(1000);

    if (dbError) {
      if (esErrorTablaFaltante(dbError)) setTablaFaltante(true);
      setError(formatearErrorSupabase(dbError, 'No se pudieron cargar las ventas.'));
    } else {
      setOrdenes(data || []);
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    cargarOrdenes();
  }, [cargarOrdenes]);

  const productosUnicos = useMemo(() => {
    const mapa = new Map();
    for (const o of ordenes) {
      if (o.producto_id && !mapa.has(o.producto_id)) {
        mapa.set(o.producto_id, o.producto_titulo || o.producto_slug || 'Producto');
      }
    }
    return Array.from(mapa.entries()).sort((a, b) => a[1].localeCompare(b[1], 'es'));
  }, [ordenes]);

  const ordenesFiltradas = useMemo(() => {
    const desdeMs = fechaDesde ? new Date(`${fechaDesde}T00:00:00`).getTime() : null;
    const hastaMs = fechaHasta ? new Date(`${fechaHasta}T23:59:59.999`).getTime() : null;

    return ordenes.filter((o) => {
      if (filtroEstado !== 'todos' && o.estado !== filtroEstado) return false;
      if (filtroProducto !== 'todos' && o.producto_id !== filtroProducto) return false;
      if (desdeMs !== null || hastaMs !== null) {
        const ts = new Date(o.created_at).getTime();
        if (Number.isNaN(ts)) return false;
        if (desdeMs !== null && ts < desdeMs) return false;
        if (hastaMs !== null && ts > hastaMs) return false;
      }
      return true;
    });
  }, [ordenes, filtroEstado, filtroProducto, fechaDesde, fechaHasta]);

  const resumen = useMemo(() => {
    let facturacionAprobada = 0;
    let aprobadas = 0;
    for (const o of ordenesFiltradas) {
      if (o.estado === 'approved') {
        aprobadas += 1;
        facturacionAprobada += Number(o.monto_ars || 0);
      }
    }
    return {
      facturacionAprobada,
      aprobadas,
      totalOrdenes: ordenesFiltradas.length,
    };
  }, [ordenesFiltradas]);

  const limpiarFiltros = () => {
    setFiltroEstado('todos');
    setFiltroProducto('todos');
    setFechaDesde('');
    setFechaHasta('');
  };

  const hayFiltros =
    filtroEstado !== 'todos' || filtroProducto !== 'todos' || Boolean(fechaDesde) || Boolean(fechaHasta);

  const handleExportarCsv = () => {
    if (!ordenesFiltradas.length) return;
    const hoy = new Date().toISOString().slice(0, 10);
    generarCsvDescarga(
      ordenesFiltradas,
      [
        { label: 'ID Orden', get: (o) => o.id },
        { label: 'Fecha creación', get: (o) => formatFechaHoraAr(o.created_at) },
        { label: 'Fecha pago', get: (o) => formatFechaHoraAr(o.pagado_en) },
        { label: 'Estado', get: (o) => ESTADOS_META[o.estado]?.label || o.estado },
        { label: 'Producto', get: (o) => o.producto_titulo },
        { label: 'Slug', get: (o) => o.producto_slug },
        { label: 'Monto ARS', get: (o) => Number(o.monto_ars || 0).toFixed(2) },
        { label: 'Comprador nombre', get: (o) => o.comprador_nombre || '' },
        { label: 'Comprador email', get: (o) => o.comprador_email || '' },
        { label: 'ID Pago MP', get: (o) => o.mp_payment_id || '' },
        { label: 'UTM Source', get: (o) => o.utm_source || '' },
        { label: 'UTM Medium', get: (o) => o.utm_medium || '' },
        { label: 'UTM Campaign', get: (o) => o.utm_campaign || '' },
        { label: 'UTM Content', get: (o) => o.utm_content || '' },
        { label: 'Tiene fbclid', get: (o) => (o.fbclid ? 'Sí' : 'No') },
        { label: 'Descargas realizadas', get: (o) => o.descargas_realizadas ?? 0 },
        { label: 'Descargas máximas', get: (o) => o.descargas_max ?? 0 },
        { label: 'Descarga vence', get: (o) => formatFechaHoraAr(o.descarga_expira_en) },
      ],
      `ventas-tienda-pdfs-${hoy}.csv`
    );
  };

  return (
    <div className="admin-box admin-box--wide">
      <h2>Ventas y órdenes (solo lectura)</h2>

      {tablaFaltante && (
        <div className="tienda-aviso-sql" role="alert">
          <strong>Falta correr SUPABASE_EJECUTAR.sql</strong>
          Todavía no existe la tabla <code>pdf_ordenes</code> en Supabase. Ejecutá{' '}
          <code>website/sql/SUPABASE_EJECUTAR.sql</code> en el SQL Editor.
        </div>
      )}

      {error && !tablaFaltante && <p className="admin-error">{error}</p>}

      <div className="tienda-kpis">
        <div className="tienda-kpi">
          <span className="tienda-kpi-label">Facturación aprobada</span>
          <span className="tienda-kpi-value is-accent">
            {formatPrecioArs(resumen.facturacionAprobada)} ARS
          </span>
        </div>
        <div className="tienda-kpi">
          <span className="tienda-kpi-label">Ventas aprobadas</span>
          <span className="tienda-kpi-value">{resumen.aprobadas}</span>
        </div>
        <div className="tienda-kpi">
          <span className="tienda-kpi-label">Órdenes en vista</span>
          <span className="tienda-kpi-value">{resumen.totalOrdenes}</span>
        </div>
      </div>

      <div className="tienda-filtros">
        <label>
          Estado
          <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
            <option value="todos">Todos los estados</option>
            <option value="approved">Aprobada</option>
            <option value="pending">Pendiente</option>
            <option value="in_process">En proceso</option>
            <option value="rejected">Rechazada</option>
            <option value="cancelled">Cancelada</option>
            <option value="refunded">Reembolsada</option>
          </select>
        </label>

        <label>
          Producto
          <select value={filtroProducto} onChange={(e) => setFiltroProducto(e.target.value)}>
            <option value="todos">Todos los productos</option>
            {productosUnicos.map(([id, titulo]) => (
              <option key={id} value={id}>
                {titulo}
              </option>
            ))}
          </select>
        </label>

        <label>
          Desde
          <input
            type="date"
            value={fechaDesde}
            onChange={(e) => setFechaDesde(e.target.value)}
          />
        </label>

        <label>
          Hasta
          <input
            type="date"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
          />
        </label>
      </div>

      <div className="tienda-bar-actions">
        <div className="admin-actions">
          <button
            type="button"
            className="admin-btn"
            onClick={cargarOrdenes}
            disabled={cargando}
          >
            {cargando ? 'Actualizando…' : 'Actualizar'}
          </button>
          {hayFiltros && (
            <button type="button" className="admin-btn" onClick={limpiarFiltros}>
              Limpiar filtros
            </button>
          )}
        </div>

        <button
          type="button"
          className="admin-btn is-primary"
          onClick={handleExportarCsv}
          disabled={!ordenesFiltradas.length}
        >
          Exportar CSV ({ordenesFiltradas.length})
        </button>
      </div>

      {cargando ? (
        <p className="admin-sub">Cargando órdenes…</p>
      ) : ordenesFiltradas.length === 0 ? (
        <p className="admin-sub">
          {ordenes.length === 0
            ? 'Todavía no hay órdenes registradas en la tienda.'
            : 'No hay órdenes que coincidan con los filtros elegidos.'}
        </p>
      ) : (
        <div className="consultas-tabla-wrap">
          <table className="consultas-tabla">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Producto</th>
                <th>Comprador</th>
                <th>Monto</th>
                <th>Estado</th>
                <th>Campaña UTM</th>
                <th>Descargas</th>
              </tr>
            </thead>
            <tbody>
              {ordenesFiltradas.map((o) => {
                const estadoInfo = ESTADOS_META[o.estado] || {
                  label: o.estado,
                  clase: '',
                };
                const campana = obtenerCampanaOrden(o);
                return (
                  <tr key={o.id}>
                    <td data-label="Fecha">
                      <span className="consulta-fecha">{formatFechaHoraAr(o.created_at)}</span>
                      {o.pagado_en && (
                        <span className="admin-lista-meta">
                          Pago: {formatFechaHoraAr(o.pagado_en)}
                        </span>
                      )}
                    </td>

                    <td data-label="Producto">
                      <strong>{o.producto_titulo}</strong>
                      <span className="admin-lista-meta">/pdfs/{o.producto_slug}</span>
                    </td>

                    <td data-label="Comprador">
                      <strong>{o.comprador_nombre || 'Sin nombre'}</strong>
                      {o.comprador_email ? (
                        <a href={`mailto:${o.comprador_email}`} className="consulta-mail">
                          {o.comprador_email}
                        </a>
                      ) : (
                        <span className="admin-lista-meta">Sin email</span>
                      )}
                    </td>

                    <td data-label="Monto">
                      <strong>{formatPrecioArs(o.monto_ars)}</strong>
                      <span className="admin-lista-meta">{o.moneda || 'ARS'}</span>
                    </td>

                    <td data-label="Estado">
                      <span className={`tienda-pill ${estadoInfo.clase}`}>
                        {estadoInfo.label}
                      </span>
                      {o.mp_payment_id && (
                        <span className="admin-lista-meta">MP #{o.mp_payment_id}</span>
                      )}
                    </td>

                    <td data-label="Campaña UTM">
                      <div className="consulta-origen">
                        <span
                          className={`consulta-campana-pill${
                            campana.esDirecto ? ' is-directo' : ''
                          }`}
                        >
                          {campana.principal}
                        </span>
                        {campana.fuente && (
                          <span className="consulta-origen-fuente">{campana.fuente}</span>
                        )}
                        {campana.content && (
                          <span className="admin-lista-meta">creativo: {campana.content}</span>
                        )}
                        {campana.fbclid && (
                          <span className="consulta-origen-tag">fbclid</span>
                        )}
                      </div>
                    </td>

                    <td data-label="Descargas">
                      <strong>
                        {o.descargas_realizadas ?? 0} / {o.descargas_max ?? 5}
                      </strong>
                      {o.descarga_expira_en && (
                        <span className="admin-lista-meta">
                          Vence: {formatFechaHoraAr(o.descarga_expira_en)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
