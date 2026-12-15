import { useState, useEffect, useCallback, useRef, Fragment } from 'react';
import { supabase } from '../../../lib/supabase';
import { formatPrecioArs, formatTamanoPdf } from '../../../lib/tiendaPdfs';
import { copiarAlPortapapeles } from '../../../lib/clipboard';
import {
  BUCKET_PDFS,
  BUCKET_PORTADAS,
  SLUG_REGEX,
  esErrorTablaFaltante,
  formatearErrorSupabase,
  sanitizarNombreArchivo,
  slugify,
  subirArchivoConProgreso,
  validarArchivoPdf,
  validarArchivoPortada,
} from './tiendaAdminUtils';

const FORM_VACIO = {
  titulo: '',
  slug: '',
  descripcion_corta: '',
  descripcion: '',
  precio_ars: '',
  orden: '0',
  destacado: false,
  activo: true,
  portada_url: '',
  link_compra: '',
  archivo_key: '',
  archivo_nombre: '',
  archivo_tamano_bytes: null,
};

const UTM_VACIO = {
  utm_source: '',
  utm_medium: '',
  utm_campaign: '',
  utm_content: '',
};

export default function ProductosTienda() {
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [tablaFaltante, setTablaFaltante] = useState(false);
  const [listaError, setListaError] = useState('');

  const [form, setForm] = useState(FORM_VACIO);
  const [editandoId, setEditandoId] = useState(null);
  const [slugEditadoManual, setSlugEditadoManual] = useState(false);

  const [pdfFile, setPdfFile] = useState(null);
  const [portadaFile, setPortadaFile] = useState(null);
  const [portadaPreviewLocal, setPortadaPreviewLocal] = useState('');

  const [progresoPdf, setProgresoPdf] = useState(null);
  const [progresoPortada, setProgresoPortada] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [formError, setFormError] = useState('');
  const [aviso, setAviso] = useState('');

  const [probandoId, setProbandoId] = useState(null);
  const [fkBloqueo, setFkBloqueo] = useState(null);

  const [utmAbiertoId, setUtmAbiertoId] = useState(null);
  const [utmCampos, setUtmCampos] = useState(UTM_VACIO);
  const [linkCopiadoId, setLinkCopiadoId] = useState(null);

  const pdfInputRef = useRef(null);
  const portadaInputRef = useRef(null);

  const cargarProductos = useCallback(async () => {
    setCargando(true);
    setListaError('');
    setTablaFaltante(false);

    const { data, error } = await supabase
      .from('pdf_productos')
      .select('*')
      .order('destacado', { ascending: false })
      .order('orden', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      if (esErrorTablaFaltante(error)) {
        setTablaFaltante(true);
      }
      setListaError(formatearErrorSupabase(error, 'No se pudieron cargar los productos.'));
    } else {
      setProductos(data || []);
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    cargarProductos();
  }, [cargarProductos]);

  useEffect(() => {
    if (!portadaFile) {
      setPortadaPreviewLocal('');
      return undefined;
    }
    const url = URL.createObjectURL(portadaFile);
    setPortadaPreviewLocal(url);
    return () => URL.revokeObjectURL(url);
  }, [portadaFile]);

  const limpiarFormulario = () => {
    setEditandoId(null);
    setSlugEditadoManual(false);
    setForm(FORM_VACIO);
    setPdfFile(null);
    setPortadaFile(null);
    setProgresoPdf(null);
    setProgresoPortada(null);
    setFormError('');
    if (pdfInputRef.current) pdfInputRef.current.value = '';
    if (portadaInputRef.current) portadaInputRef.current.value = '';
  };

  const empezarEdicion = (p) => {
    setEditandoId(p.id);
    setSlugEditadoManual(true);
    setForm({
      titulo: p.titulo || '',
      slug: p.slug || '',
      descripcion_corta: p.descripcion_corta || '',
      descripcion: p.descripcion || '',
      precio_ars: p.precio_ars != null ? String(p.precio_ars) : '',
      orden: p.orden != null ? String(p.orden) : '0',
      destacado: Boolean(p.destacado),
      activo: Boolean(p.activo),
      portada_url: p.portada_url || '',
      link_compra: p.link_compra || '',
      archivo_key: p.archivo_key || '',
      archivo_nombre: p.archivo_nombre || '',
      archivo_tamano_bytes: p.archivo_tamano_bytes ?? null,
    });
    setPdfFile(null);
    setPortadaFile(null);
    setProgresoPdf(null);
    setProgresoPortada(null);
    setFormError('');
    setAviso('');
    setFkBloqueo(null);
    if (pdfInputRef.current) pdfInputRef.current.value = '';
    if (portadaInputRef.current) portadaInputRef.current.value = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTituloChange = (valor) => {
    setForm((prev) => ({
      ...prev,
      titulo: valor,
      slug: !slugEditadoManual && !editandoId ? slugify(valor) : prev.slug,
    }));
  };

  const handleSlugChange = (valor) => {
    setSlugEditadoManual(true);
    setForm((prev) => ({ ...prev, slug: valor.toLowerCase().replace(/\s+/g, '-') }));
  };

  const handleSeleccionPdf = (e) => {
    const file = e.target.files?.[0] || null;
    setFormError('');
    if (!file) {
      setPdfFile(null);
      return;
    }
    const err = validarArchivoPdf(file);
    if (err) {
      setPdfFile(null);
      setFormError(err);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
      return;
    }
    setPdfFile(file);
  };

  const handleSeleccionPortada = (e) => {
    const file = e.target.files?.[0] || null;
    setFormError('');
    if (!file) {
      setPortadaFile(null);
      return;
    }
    const err = validarArchivoPortada(file);
    if (err) {
      setPortadaFile(null);
      setFormError(err);
      if (portadaInputRef.current) portadaInputRef.current.value = '';
      return;
    }
    setPortadaFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setAviso('');
    setFkBloqueo(null);

    const titulo = form.titulo.trim();
    const slug = form.slug.trim().toLowerCase();
    const precio = Number(String(form.precio_ars).replace(',', '.'));
    const ordenNum = Number.parseInt(form.orden, 10);

    if (titulo.length < 2) {
      setFormError('El título tiene que tener al menos 2 caracteres.');
      return;
    }

    if (!slug || !SLUG_REGEX.test(slug)) {
      setFormError(
        'El slug solo puede tener letras minúsculas, números y guiones medios (sin espacios ni acentos). Ej: guia-ventas-2026.'
      );
      return;
    }

    const slugDuplicado = productos.some(
      (p) => p.slug.toLowerCase() === slug && p.id !== editandoId
    );
    if (slugDuplicado) {
      setFormError(`Ya existe otro producto con el slug "${slug}". Elegí uno distinto.`);
      return;
    }

    if (!Number.isFinite(precio) || precio <= 0) {
      setFormError('El precio en ARS tiene que ser un número mayor a 0.');
      return;
    }

    if (!Number.isFinite(ordenNum)) {
      setFormError('El orden tiene que ser un número entero (ej. 0, 1, 2).');
      return;
    }

    const linkCompra = form.link_compra.trim() || null;
    if (linkCompra) {
      try {
        const parsed = new URL(linkCompra);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          setFormError('El link de compra debe empezar con https:// o http://.');
          return;
        }
      } catch {
        setFormError('El link de compra no es una URL válida (ej. https://...).');
        return;
      }
    }

    const tieneArchivo = Boolean(pdfFile || (form.archivo_key && form.archivo_key.trim()));
    if (form.activo && !tieneArchivo && !linkCompra) {
      setFormError(
        'Para activar un producto, subí el archivo PDF o cargá un "Link de compra" externo (o desmarcá "Activo" para guardarlo como borrador).'
      );
      return;
    }

    if (pdfFile) {
      const errPdf = validarArchivoPdf(pdfFile);
      if (errPdf) {
        setFormError(errPdf);
        return;
      }
    }

    if (portadaFile) {
      const errPortada = validarArchivoPortada(portadaFile);
      if (errPortada) {
        setFormError(errPortada);
        return;
      }
    }

    setGuardando(true);

    try {
      let archivoKey = form.archivo_key.trim();
      let archivoNombre = form.archivo_nombre.trim() || null;
      let archivoTamano = form.archivo_tamano_bytes;

      if (pdfFile) {
        setProgresoPdf(0);
        const nombreSeguro = sanitizarNombreArchivo(pdfFile.name, 'pdf');
        const rutaPdf = `pdfs/${slug}/${Date.now()}-${nombreSeguro}`;
        await subirArchivoConProgreso({
          bucket: BUCKET_PDFS,
          path: rutaPdf,
          file: pdfFile,
          contentType: 'application/pdf',
          upsert: false,
          onProgress: (pct) => setProgresoPdf(pct),
        });
        archivoKey = rutaPdf;
        archivoNombre = pdfFile.name;
        archivoTamano = pdfFile.size;
      }

      let portadaUrl = form.portada_url.trim() || null;
      if (portadaFile) {
        setProgresoPortada(0);
        const nombrePortada = sanitizarNombreArchivo(portadaFile.name);
        const rutaPortada = `productos/${slug}/${Date.now()}-${nombrePortada}`;
        await subirArchivoConProgreso({
          bucket: BUCKET_PORTADAS,
          path: rutaPortada,
          file: portadaFile,
          contentType: portadaFile.type,
          upsert: false,
          onProgress: (pct) => setProgresoPortada(pct),
        });
        const { data: pub } = supabase.storage.from(BUCKET_PORTADAS).getPublicUrl(rutaPortada);
        portadaUrl = pub?.publicUrl || null;
      }

      const payload = {
        titulo,
        slug,
        descripcion_corta: form.descripcion_corta.trim(),
        descripcion: form.descripcion.trim(),
        precio_ars: Math.round(precio * 100) / 100,
        portada_url: portadaUrl,
        link_compra: linkCompra,
        archivo_key: archivoKey,
        archivo_nombre: archivoNombre,
        archivo_tamano_bytes: archivoTamano,
        orden: ordenNum,
        destacado: Boolean(form.destacado),
        activo: Boolean(form.activo),
      };

      let savedId = editandoId;
      if (editandoId) {
        const { error: upError } = await supabase
          .from('pdf_productos')
          .update(payload)
          .eq('id', editandoId);
        if (upError) throw upError;
      } else {
        const { data: inserted, error: insError } = await supabase
          .from('pdf_productos')
          .insert(payload)
          .select('id')
          .single();
        if (insError) throw insError;
        savedId = inserted?.id;
      }

      if (payload.destacado && savedId) {
        await supabase
          .from('pdf_productos')
          .update({ destacado: false })
          .neq('id', savedId)
          .eq('destacado', true);
      }

      setAviso(editandoId ? 'Producto actualizado.' : 'Producto creado y guardado.');
      limpiarFormulario();
      await cargarProductos();
    } catch (err) {
      setFormError(formatearErrorSupabase(err, 'No se pudo guardar el producto.'));
    } finally {
      setGuardando(false);
    }
  };

  const handleToggleActivo = async (p) => {
    setListaError('');
    setAviso('');
    setFkBloqueo(null);

    const nuevoActivo = !p.activo;
    if (nuevoActivo && !p.archivo_key && !p.link_compra) {
      setListaError(
        `"${p.titulo}" no tiene archivo PDF ni link de compra cargado. Editalo antes de activarlo.`
      );
      return;
    }

    const { error } = await supabase
      .from('pdf_productos')
      .update({ activo: nuevoActivo })
      .eq('id', p.id);

    if (error) {
      setListaError(formatearErrorSupabase(error, 'No se pudo cambiar el estado.'));
      return;
    }

    setAviso(nuevoActivo ? `"${p.titulo}" activado en /pdfs.` : `"${p.titulo}" desactivado.`);
    cargarProductos();
  };

  const handleEliminar = async (p) => {
    setListaError('');
    setAviso('');
    setFkBloqueo(null);

    if (
      !window.confirm(
        `¿Seguro que querés borrar "${p.titulo}"? Si ya tiene ventas registradas, no se va a poder borrar y te vamos a ofrecer desactivarlo.`
      )
    ) {
      return;
    }

    const { error } = await supabase.from('pdf_productos').delete().eq('id', p.id);

    if (error) {
      const code = String(error.code || '');
      const msg = String(error.message || '').toLowerCase();
      if (code === '23503' || msg.includes('foreign key') || msg.includes('pdf_ordenes')) {
        setFkBloqueo({ id: p.id, titulo: p.titulo, activo: p.activo });
      } else {
        setListaError(formatearErrorSupabase(error, 'No se pudo borrar el producto.'));
      }
      return;
    }

    if (p.archivo_key) {
      await supabase.storage.from(BUCKET_PDFS).remove([p.archivo_key]);
    }
    if (editandoId === p.id) limpiarFormulario();
    setAviso(`Producto "${p.titulo}" borrado.`);
    cargarProductos();
  };

  const handleDesactivarDesdeFk = async () => {
    if (!fkBloqueo) return;
    const { error } = await supabase
      .from('pdf_productos')
      .update({ activo: false })
      .eq('id', fkBloqueo.id);
    if (error) {
      setListaError(formatearErrorSupabase(error, 'No se pudo desactivar el producto.'));
      return;
    }
    setAviso(`"${fkBloqueo.titulo}" quedó desactivado y ya no se muestra en la tienda.`);
    setFkBloqueo(null);
    cargarProductos();
  };

  const handleProbarDescarga = async (p) => {
    if (!p.archivo_key) return;
    setListaError('');
    setProbandoId(p.id);
    try {
      const { data, error } = await supabase.storage
        .from(BUCKET_PDFS)
        .createSignedUrl(p.archivo_key, 60);
      if (error || !data?.signedUrl) {
        throw error || new Error('No se pudo generar el enlace temporal.');
      }
      window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setListaError(
        formatearErrorSupabase(err, 'No se pudo generar la URL firmada para probar el PDF.')
      );
    } finally {
      setProbandoId(null);
    }
  };

  const armarUrlProducto = (slug, utm = UTM_VACIO) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const base = `${origin}/pdfs/${slug}`;
    const qs = new URLSearchParams();
    if (utm.utm_source.trim()) qs.set('utm_source', utm.utm_source.trim());
    if (utm.utm_medium.trim()) qs.set('utm_medium', utm.utm_medium.trim());
    if (utm.utm_campaign.trim()) qs.set('utm_campaign', utm.utm_campaign.trim());
    if (utm.utm_content.trim()) qs.set('utm_content', utm.utm_content.trim());
    const query = qs.toString();
    return query ? `${base}?${query}` : base;
  };

  const handleToggleUtm = (p) => {
    if (utmAbiertoId === p.id) {
      setUtmAbiertoId(null);
      return;
    }
    setUtmAbiertoId(p.id);
    setUtmCampos(UTM_VACIO);
  };

  const handleCopiarLink = async (p, usarUtm) => {
    const url = armarUrlProducto(p.slug, usarUtm ? utmCampos : UTM_VACIO);
    const ok = await copiarAlPortapapeles(url);
    if (ok) {
      setLinkCopiadoId(p.id);
      setTimeout(() => setLinkCopiadoId((prev) => (prev === p.id ? null : prev)), 2200);
    }
  };

  const vistaPreviaPortada = portadaPreviewLocal || form.portada_url;

  return (
    <>
      {tablaFaltante && (
        <div className="admin-box admin-box--wide">
          <div className="tienda-aviso-sql" role="alert">
            <strong>Falta correr SUPABASE_EJECUTAR.sql</strong>
            Todavía no existen las tablas de la Tienda de PDFs en Supabase. Abrí el SQL Editor de
            Supabase, reemplazá los mails en <code>equipo_admin</code> y ejecutá{' '}
            <code>website/sql/SUPABASE_EJECUTAR.sql</code>.
          </div>
        </div>
      )}

      <form className="admin-box admin-box--wide admin-form" onSubmit={handleSubmit}>
        <h2>{editandoId ? 'Editar producto PDF' : 'Nuevo producto PDF'}</h2>

        <div className="tienda-row-2">
          <label>
            Título
            <input
              type="text"
              value={form.titulo}
              onChange={(e) => handleTituloChange(e.target.value)}
              placeholder="Ej. Manual operativo de ventas por WhatsApp"
              required
            />
          </label>

          <label>
            Slug (URL: /pdfs/…)
            <input
              type="text"
              className="admin-mono"
              value={form.slug}
              onChange={(e) => handleSlugChange(e.target.value)}
              placeholder="manual-ventas-whatsapp"
              required
            />
            <span className="tienda-field-hint">
              Solo minúsculas, números y guiones. Link final: /pdfs/{form.slug || 'tu-slug'}
            </span>
          </label>
        </div>

        <label>
          Descripción corta (subtítulo en la tarjeta y arriba de la página del producto)
          <textarea
            rows={2}
            value={form.descripcion_corta}
            onChange={(e) => setForm((f) => ({ ...f, descripcion_corta: e.target.value }))}
            placeholder="En una o dos líneas: qué problema resuelve esta guía."
          />
        </label>

        <label>
          Descripción completa (podés usar líneas que empiecen con "- " para armar viñetas)
          <textarea
            rows={6}
            value={form.descripcion}
            onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
            placeholder={
              'Qué incluye esta guía:\n- Paso a paso listo para aplicar\n- Plantillas de mensajes reales\n- Checklist de seguimiento diario'
            }
          />
        </label>

        <div className="tienda-row-2">
          <label>
            Precio en ARS
            <input
              type="number"
              min="1"
              step="0.01"
              value={form.precio_ars}
              onChange={(e) => setForm((f) => ({ ...f, precio_ars: e.target.value }))}
              placeholder="15000"
              required
            />
          </label>

          <label>
            Orden en el catálogo (menor número aparece primero)
            <input
              type="number"
              step="1"
              value={form.orden}
              onChange={(e) => setForm((f) => ({ ...f, orden: e.target.value }))}
            />
          </label>
        </div>

        <label>
          Link de compra externo (opcional — n8n / Mercado Pago)
          <input
            type="url"
            value={form.link_compra}
            onChange={(e) => setForm((f) => ({ ...f, link_compra: e.target.value }))}
            placeholder="https://mpago.la/... o link de tu flujo n8n"
          />
          <span className="tienda-upload-meta">
            Si está completo, todos los botones Comprar van a este link y se ocultan el formulario de mail y los textos de descarga inmediata.
          </span>
        </label>

        <div className="tienda-checks">
          <label className="tienda-check">
            <input
              type="checkbox"
              checked={form.activo}
              onChange={(e) => setForm((f) => ({ ...f, activo: e.target.checked }))}
            />
            Activo (visible y comprable en /pdfs)
          </label>

          <label className="tienda-check">
            <input
              type="checkbox"
              checked={form.destacado}
              onChange={(e) => setForm((f) => ({ ...f, destacado: e.target.checked }))}
            />
            Destacado (aparece primero en grande en /pdfs)
          </label>
        </div>

        <div className="tienda-row-2">
          <div className="tienda-upload-box">
            <div className="tienda-upload-header">
              <span className="tienda-upload-title">Archivo PDF privado (máx. 50 MB)</span>
              {form.archivo_key && !pdfFile && (
                <span className="tienda-pill tienda-pill--ok">PDF cargado</span>
              )}
            </div>

            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleSeleccionPdf}
              disabled={guardando}
            />

            {pdfFile ? (
              <span className="tienda-upload-meta">
                Listo para subir: <strong>{pdfFile.name}</strong> ({formatTamanoPdf(pdfFile.size)})
              </span>
            ) : form.archivo_key ? (
              <span className="tienda-upload-meta">
                Actual: <strong>{form.archivo_nombre || form.archivo_key}</strong>
                {formatTamanoPdf(form.archivo_tamano_bytes)
                  ? ` · ${formatTamanoPdf(form.archivo_tamano_bytes)}`
                  : ''}
              </span>
            ) : (
              <span className="tienda-upload-meta">
                Se guarda en el bucket privado <code>pdfs-privados</code>. Requerido para activar.
              </span>
            )}

            {progresoPdf !== null && (
              <div>
                <div className="tienda-progress-wrap">
                  <div className="tienda-progress-bar" style={{ width: `${progresoPdf}%` }} />
                </div>
                <span className="tienda-upload-meta">Subiendo PDF… {progresoPdf}%</span>
              </div>
            )}
          </div>

          <div className="tienda-upload-box">
            <div className="tienda-upload-header">
              <span className="tienda-upload-title">Portada pública (PNG/JPG/WebP, máx. 5 MB)</span>
              {vistaPreviaPortada && (
                <button
                  type="button"
                  className="admin-btn"
                  style={{ padding: '0.25rem 0.7rem', fontSize: '0.72rem' }}
                  onClick={() => {
                    setPortadaFile(null);
                    setForm((f) => ({ ...f, portada_url: '' }));
                    if (portadaInputRef.current) portadaInputRef.current.value = '';
                  }}
                  disabled={guardando}
                >
                  Quitar
                </button>
              )}
            </div>

            <input
              ref={portadaInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
              onChange={handleSeleccionPortada}
              disabled={guardando}
            />

            {vistaPreviaPortada ? (
              <div className="tienda-portada-preview">
                <img
                  src={vistaPreviaPortada}
                  alt="Vista previa de portada"
                  className="tienda-portada-img"
                />
                <span className="tienda-upload-meta">
                  {portadaFile
                    ? `Nueva portada: ${portadaFile.name} (${formatTamanoPdf(portadaFile.size)})`
                    : 'Portada actual publicada.'}
                </span>
              </div>
            ) : (
              <span className="tienda-upload-meta">
                Opcional. Si no subís una imagen, la tienda arma una tapa tipográfica automática.
              </span>
            )}

            {progresoPortada !== null && (
              <div>
                <div className="tienda-progress-wrap">
                  <div className="tienda-progress-bar" style={{ width: `${progresoPortada}%` }} />
                </div>
                <span className="tienda-upload-meta">Subiendo portada… {progresoPortada}%</span>
              </div>
            )}
          </div>
        </div>

        {formError && <p className="admin-error">{formError}</p>}
        {aviso && <p className="admin-aviso">{aviso}</p>}

        <div className="admin-actions">
          <button type="submit" className="admin-btn is-primary" disabled={guardando}>
            {guardando
              ? 'Guardando…'
              : editandoId
                ? 'Guardar cambios'
                : 'Crear producto'}
          </button>
          {editandoId && (
            <button
              type="button"
              className="admin-btn"
              onClick={limpiarFormulario}
              disabled={guardando}
            >
              Cancelar edición
            </button>
          )}
        </div>
      </form>

      <div className="admin-box admin-box--wide">
        <h2>Productos cargados ({productos.length})</h2>

        {fkBloqueo && (
          <div className="tienda-fk-box" role="alert">
            <p>
              <strong>No se puede borrar "{fkBloqueo.titulo}".</strong> Este producto ya tiene
              órdenes registradas y se conserva para no perder el historial de ventas. Podés
              desactivarlo para ocultarlo de la tienda.
            </p>
            <div className="admin-actions">
              {fkBloqueo.activo && (
                <button
                  type="button"
                  className="admin-btn is-primary"
                  onClick={handleDesactivarDesdeFk}
                >
                  Desactivar producto
                </button>
              )}
              <button
                type="button"
                className="admin-btn"
                onClick={() => setFkBloqueo(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        )}

        {listaError && !tablaFaltante && <p className="admin-error">{listaError}</p>}

        {cargando ? (
          <p className="admin-sub">Cargando productos…</p>
        ) : productos.length === 0 ? (
          <p className="admin-sub">
            Todavía no hay productos PDF cargados. Creá el primero arriba.
          </p>
        ) : (
          <div className="consultas-tabla-wrap">
            <table className="consultas-tabla">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Precio</th>
                  <th>Archivo</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {productos.map((p) => {
                  const abiertoUtm = utmAbiertoId === p.id;
                  const urlConUtm = armarUrlProducto(p.slug, utmCampos);
                  return (
                    <Fragment key={p.id}>
                      <tr className={!p.activo ? 'is-atendida' : ''}>
                        <td data-label="Producto">
                          <div className="tienda-prod-cell">
                            {p.portada_url ? (
                              <img
                                src={p.portada_url}
                                alt={p.titulo}
                                className="tienda-prod-thumb"
                              />
                            ) : (
                              <div className="tienda-prod-thumb-empty">PDF</div>
                            )}
                            <div>
                              <strong>{p.titulo}</strong>
                              <span className="admin-lista-meta">
                                /pdfs/{p.slug} · orden {p.orden}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td data-label="Precio">
                          <strong>{formatPrecioArs(p.precio_ars)}</strong>
                          <span className="admin-lista-meta">ARS</span>
                        </td>

                        <td data-label="Archivo">
                          {p.link_compra ? (
                            <>
                              <span className="tienda-pill tienda-pill--ok">Link externo</span>
                              <span className="admin-lista-meta" title={p.link_compra}>
                                Entrega por email (n8n)
                              </span>
                            </>
                          ) : p.archivo_key ? (
                            <>
                              <span className="consulta-origen-fuente">
                                {p.archivo_nombre || 'Archivo PDF'}
                              </span>
                              <span className="admin-lista-meta">
                                {formatTamanoPdf(p.archivo_tamano_bytes) || 'PDF privado'}
                              </span>
                            </>
                          ) : (
                            <span className="tienda-pill tienda-pill--warn">Sin PDF</span>
                          )}
                        </td>

                        <td data-label="Estado">
                          <div className="tienda-pills-row">
                            <span
                              className={`tienda-pill ${
                                p.activo ? 'tienda-pill--ok' : 'tienda-pill--danger'
                              }`}
                            >
                              {p.activo ? 'Activo' : 'Inactivo'}
                            </span>
                            {p.destacado && (
                              <span className="tienda-pill tienda-pill--gold">Destacado</span>
                            )}
                          </div>
                        </td>

                        <td data-label="Acciones">
                          <div className="consulta-actions">
                            <button
                              type="button"
                              className="admin-btn"
                              onClick={() => empezarEdicion(p)}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="admin-btn"
                              onClick={() => handleToggleUtm(p)}
                            >
                              {abiertoUtm ? 'Cerrar link' : 'Link / UTM'}
                            </button>
                            <button
                              type="button"
                              className="admin-btn"
                              disabled={!p.archivo_key || probandoId === p.id}
                              onClick={() => handleProbarDescarga(p)}
                            >
                              {probandoId === p.id ? 'Generando…' : 'Probar descarga'}
                            </button>
                            <button
                              type="button"
                              className="admin-btn"
                              onClick={() => handleToggleActivo(p)}
                            >
                              {p.activo ? 'Desactivar' : 'Activar'}
                            </button>
                            <button
                              type="button"
                              className="admin-btn"
                              style={{ borderColor: 'rgba(255,107,107,0.35)', color: '#ff8787' }}
                              onClick={() => handleEliminar(p)}
                            >
                              Borrar
                            </button>
                          </div>
                        </td>
                      </tr>

                      {abiertoUtm && (
                        <tr>
                          <td colSpan={5} style={{ paddingTop: 0 }}>
                            <div className="tienda-utm-panel">
                              <span className="tienda-upload-title">
                                Armar link de anuncio para "{p.titulo}" (UTM opcionales)
                              </span>
                              <div className="tienda-utm-grid">
                                <label>
                                  utm_source
                                  <input
                                    type="text"
                                    placeholder="instagram"
                                    value={utmCampos.utm_source}
                                    onChange={(e) =>
                                      setUtmCampos((u) => ({ ...u, utm_source: e.target.value }))
                                    }
                                  />
                                </label>
                                <label>
                                  utm_medium
                                  <input
                                    type="text"
                                    placeholder="paid_social"
                                    value={utmCampos.utm_medium}
                                    onChange={(e) =>
                                      setUtmCampos((u) => ({ ...u, utm_medium: e.target.value }))
                                    }
                                  />
                                </label>
                                <label>
                                  utm_campaign
                                  <input
                                    type="text"
                                    placeholder="lanzamiento-guia"
                                    value={utmCampos.utm_campaign}
                                    onChange={(e) =>
                                      setUtmCampos((u) => ({ ...u, utm_campaign: e.target.value }))
                                    }
                                  />
                                </label>
                                <label>
                                  utm_content
                                  <input
                                    type="text"
                                    placeholder="reel-01"
                                    value={utmCampos.utm_content}
                                    onChange={(e) =>
                                      setUtmCampos((u) => ({ ...u, utm_content: e.target.value }))
                                    }
                                  />
                                </label>
                              </div>

                              <div className="tienda-utm-preview">
                                <span className="tienda-utm-url">{urlConUtm}</span>
                                <div className="consulta-actions">
                                  <button
                                    type="button"
                                    className="admin-btn is-primary"
                                    onClick={() => handleCopiarLink(p, true)}
                                  >
                                    {linkCopiadoId === p.id ? 'Copiado ✓' : 'Copiar link'}
                                  </button>
                                  <a
                                    href={`/pdfs/${p.slug}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="admin-btn"
                                  >
                                    Abrir página
                                  </a>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
