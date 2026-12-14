import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';
import { formatTamanoPdf } from '../../../lib/tiendaPdfs';
import {
  BUCKET_PORTADAS,
  esErrorTablaFaltante,
  formatearErrorSupabase,
  sanitizarNombreArchivo,
  subirArchivoConProgreso,
  validarArchivoPortada,
  validarUrlBanner,
} from './tiendaAdminUtils';

const UBICACIONES = [
  {
    key: 'cinta_superior',
    nombre: 'Cinta superior',
    ayuda: 'Franja angosta arriba de todo en /pdfs y en cada ficha de producto (promo o aviso breve).',
    usaImagen: false,
  },
  {
    key: 'hero',
    nombre: 'Banner principal (Hero)',
    ayuda: 'Encabezado principal de la tienda /pdfs. La imagen se usa como fondo sutil del hero.',
    usaImagen: true,
  },
  {
    key: 'footer_cta',
    nombre: 'Bloque inferior (CTA)',
    ayuda: 'Bloque destacado al final del catálogo, antes de las preguntas frecuentes.',
    usaImagen: true,
  },
];

function bannerVacio(ubicacion) {
  return {
    ubicacion,
    badge: '',
    titulo: '',
    subtitulo: '',
    cta_texto: '',
    cta_url: '',
    imagen_url: '',
    activo: ubicacion !== 'footer_cta',
  };
}

function inicializarMapa() {
  const mapa = {};
  for (const u of UBICACIONES) {
    mapa[u.key] = bannerVacio(u.key);
  }
  return mapa;
}

export default function BannersTienda() {
  const [banners, setBanners] = useState(inicializarMapa);
  const [cargando, setCargando] = useState(true);
  const [tablaFaltante, setTablaFaltante] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState('');

  const [archivos, setArchivos] = useState({});
  const [previews, setPreviews] = useState({});
  const [progresos, setProgresos] = useState({});
  const [guardandoKey, setGuardandoKey] = useState(null);
  const [errores, setErrores] = useState({});
  const [avisos, setAvisos] = useState({});

  const cargarBanners = useCallback(async () => {
    setCargando(true);
    setErrorGeneral('');
    setTablaFaltante(false);

    const { data, error } = await supabase.from('tienda_banners').select('*');

    if (error) {
      if (esErrorTablaFaltante(error)) setTablaFaltante(true);
      setErrorGeneral(formatearErrorSupabase(error, 'No se pudieron cargar los banners.'));
      setCargando(false);
      return;
    }

    const mapa = inicializarMapa();
    for (const row of data || []) {
      if (mapa[row.ubicacion]) {
        mapa[row.ubicacion] = {
          ubicacion: row.ubicacion,
          badge: row.badge || '',
          titulo: row.titulo || '',
          subtitulo: row.subtitulo || '',
          cta_texto: row.cta_texto || '',
          cta_url: row.cta_url || '',
          imagen_url: row.imagen_url || '',
          activo: Boolean(row.activo),
        };
      }
    }
    setBanners(mapa);
    setCargando(false);
  }, []);

  useEffect(() => {
    cargarBanners();
  }, [cargarBanners]);

  useEffect(() => {
    return () => {
      Object.values(previews).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [previews]);

  const actualizarCampo = (ubicacion, campo, valor) => {
    setBanners((prev) => ({
      ...prev,
      [ubicacion]: {
        ...prev[ubicacion],
        [campo]: valor,
      },
    }));
  };

  const handleSeleccionImagen = (ubicacion, e) => {
    const file = e.target.files?.[0] || null;
    setErrores((prev) => ({ ...prev, [ubicacion]: '' }));

    if (previews[ubicacion]) {
      URL.revokeObjectURL(previews[ubicacion]);
    }

    if (!file) {
      setArchivos((prev) => ({ ...prev, [ubicacion]: null }));
      setPreviews((prev) => ({ ...prev, [ubicacion]: '' }));
      return;
    }

    const err = validarArchivoPortada(file);
    if (err) {
      setErrores((prev) => ({ ...prev, [ubicacion]: err }));
      e.target.value = '';
      setArchivos((prev) => ({ ...prev, [ubicacion]: null }));
      setPreviews((prev) => ({ ...prev, [ubicacion]: '' }));
      return;
    }

    const localUrl = URL.createObjectURL(file);
    setArchivos((prev) => ({ ...prev, [ubicacion]: file }));
    setPreviews((prev) => ({ ...prev, [ubicacion]: localUrl }));
  };

  const handleQuitarImagen = (ubicacion) => {
    if (previews[ubicacion]) {
      URL.revokeObjectURL(previews[ubicacion]);
    }
    setArchivos((prev) => ({ ...prev, [ubicacion]: null }));
    setPreviews((prev) => ({ ...prev, [ubicacion]: '' }));
    actualizarCampo(ubicacion, 'imagen_url', '');
  };

  const handleGuardar = async (ubicacion, e) => {
    e.preventDefault();
    setErrores((prev) => ({ ...prev, [ubicacion]: '' }));
    setAvisos((prev) => ({ ...prev, [ubicacion]: '' }));

    const item = banners[ubicacion];
    const ctaTexto = item.cta_texto.trim();
    const ctaUrl = item.cta_url.trim();

    const errUrl = validarUrlBanner(ctaUrl);
    if (errUrl) {
      setErrores((prev) => ({ ...prev, [ubicacion]: errUrl }));
      return;
    }

    if (ctaTexto && !ctaUrl) {
      setErrores((prev) => ({
        ...prev,
        [ubicacion]: 'Si completás el texto del botón, cargá también la URL del botón.',
      }));
      return;
    }

    const file = archivos[ubicacion];
    if (file) {
      const errImg = validarArchivoPortada(file);
      if (errImg) {
        setErrores((prev) => ({ ...prev, [ubicacion]: errImg }));
        return;
      }
    }

    setGuardandoKey(ubicacion);
    try {
      let imagenUrl = item.imagen_url.trim() || null;

      if (file) {
        setProgresos((prev) => ({ ...prev, [ubicacion]: 0 }));
        const nombreSeguro = sanitizarNombreArchivo(file.name);
        const ruta = `banners/${ubicacion}/${Date.now()}-${nombreSeguro}`;
        await subirArchivoConProgreso({
          bucket: BUCKET_PORTADAS,
          path: ruta,
          file,
          contentType: file.type,
          upsert: false,
          onProgress: (pct) => setProgresos((prev) => ({ ...prev, [ubicacion]: pct })),
        });
        const { data: pub } = supabase.storage.from(BUCKET_PORTADAS).getPublicUrl(ruta);
        imagenUrl = pub?.publicUrl || null;
      }

      const payload = {
        ubicacion,
        badge: item.badge.trim(),
        titulo: item.titulo.trim(),
        subtitulo: item.subtitulo.trim(),
        cta_texto: ctaTexto,
        cta_url: ctaUrl,
        imagen_url: imagenUrl,
        activo: Boolean(item.activo),
      };

      const { error } = await supabase
        .from('tienda_banners')
        .upsert(payload, { onConflict: 'ubicacion' });

      if (error) throw error;

      if (previews[ubicacion]) {
        URL.revokeObjectURL(previews[ubicacion]);
      }
      setArchivos((prev) => ({ ...prev, [ubicacion]: null }));
      setPreviews((prev) => ({ ...prev, [ubicacion]: '' }));
      setProgresos((prev) => ({ ...prev, [ubicacion]: null }));
      actualizarCampo(ubicacion, 'imagen_url', imagenUrl || '');
      setAvisos((prev) => ({ ...prev, [ubicacion]: 'Banner guardado.' }));
    } catch (err) {
      setErrores((prev) => ({
        ...prev,
        [ubicacion]: formatearErrorSupabase(err, 'No se pudo guardar el banner.'),
      }));
    } finally {
      setGuardandoKey(null);
    }
  };

  return (
    <div className="admin-box admin-box--wide">
      <h2>Banners de la tienda (/pdfs)</h2>
      <p className="admin-sub" style={{ marginBottom: '1.4rem' }}>
        Editá los textos, botones e imágenes de los 3 espacios configurables de la tienda.
      </p>

      {tablaFaltante && (
        <div className="tienda-aviso-sql" role="alert">
          <strong>Falta correr SUPABASE_EJECUTAR.sql</strong>
          Todavía no existe la tabla <code>tienda_banners</code> en Supabase. Ejecutá{' '}
          <code>website/sql/SUPABASE_EJECUTAR.sql</code> en el SQL Editor.
        </div>
      )}

      {errorGeneral && !tablaFaltante && <p className="admin-error">{errorGeneral}</p>}

      {cargando ? (
        <p className="admin-sub">Cargando banners…</p>
      ) : (
        UBICACIONES.map((meta) => {
          const b = banners[meta.key];
          const preview = previews[meta.key] || b.imagen_url;
          const file = archivos[meta.key];
          const progreso = progresos[meta.key];
          const guardando = guardandoKey === meta.key;

          return (
            <form
              key={meta.key}
              className="tienda-banner-card admin-form"
              onSubmit={(e) => handleGuardar(meta.key, e)}
            >
              <div className="tienda-banner-head">
                <div>
                  <h3>
                    {meta.nombre}{' '}
                    <span className="admin-lista-meta" style={{ display: 'inline' }}>
                      ({meta.key})
                    </span>
                  </h3>
                  <p className="admin-sub">{meta.ayuda}</p>
                </div>
                <label className="tienda-check">
                  <input
                    type="checkbox"
                    checked={b.activo}
                    onChange={(e) => actualizarCampo(meta.key, 'activo', e.target.checked)}
                  />
                  Activo
                </label>
              </div>

              <div className="tienda-row-2">
                <label>
                  Badge / etiqueta corta
                  <input
                    type="text"
                    value={b.badge}
                    onChange={(e) => actualizarCampo(meta.key, 'badge', e.target.value)}
                    placeholder="Ej. DESCARGA INMEDIATA"
                  />
                </label>

                <label>
                  Título
                  <input
                    type="text"
                    value={b.titulo}
                    onChange={(e) => actualizarCampo(meta.key, 'titulo', e.target.value)}
                    placeholder="Título visible en el banner"
                  />
                </label>
              </div>

              <label>
                Subtítulo
                <textarea
                  rows={2}
                  value={b.subtitulo}
                  onChange={(e) => actualizarCampo(meta.key, 'subtitulo', e.target.value)}
                  placeholder="Texto complementario opcional"
                />
              </label>

              <div className="tienda-row-2">
                <label>
                  Texto del botón (opcional)
                  <input
                    type="text"
                    value={b.cta_texto}
                    onChange={(e) => actualizarCampo(meta.key, 'cta_texto', e.target.value)}
                    placeholder="Ej. Ver guía destacada"
                  />
                </label>

                <label>
                  URL del botón (ej. #destacado, /pdfs/slug o https://…)
                  <input
                    type="text"
                    value={b.cta_url}
                    onChange={(e) => actualizarCampo(meta.key, 'cta_url', e.target.value)}
                    placeholder="#destacado"
                  />
                </label>
              </div>

              <div className="tienda-upload-box">
                <div className="tienda-upload-header">
                  <span className="tienda-upload-title">
                    Imagen del banner (opcional · PNG/JPG/WebP, máx. 5 MB)
                  </span>
                  {preview && (
                    <button
                      type="button"
                      className="admin-btn"
                      style={{ padding: '0.25rem 0.7rem', fontSize: '0.72rem' }}
                      onClick={() => handleQuitarImagen(meta.key)}
                      disabled={guardando}
                    >
                      Quitar imagen
                    </button>
                  )}
                </div>

                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => handleSeleccionImagen(meta.key, e)}
                  disabled={guardando}
                />

                {preview && (
                  <div className="tienda-portada-preview">
                    <img
                      src={preview}
                      alt={`Vista previa ${meta.nombre}`}
                      className="tienda-banner-img-preview"
                    />
                    <span className="tienda-upload-meta">
                      {file
                        ? `Lista para subir: ${file.name} (${formatTamanoPdf(file.size)})`
                        : 'Imagen actual guardada en portadas.'}
                    </span>
                  </div>
                )}

                {progreso !== null && progreso !== undefined && (
                  <div>
                    <div className="tienda-progress-wrap">
                      <div className="tienda-progress-bar" style={{ width: `${progreso}%` }} />
                    </div>
                    <span className="tienda-upload-meta">Subiendo imagen… {progreso}%</span>
                  </div>
                )}
              </div>

              {errores[meta.key] && <p className="admin-error">{errores[meta.key]}</p>}
              {avisos[meta.key] && <p className="admin-aviso">{avisos[meta.key]}</p>}

              <div className="admin-actions">
                <button type="submit" className="admin-btn is-primary" disabled={guardando}>
                  {guardando ? 'Guardando…' : `Guardar ${meta.nombre.toLowerCase()}`}
                </button>
              </div>
            </form>
          );
        })
      )}
    </div>
  );
}
