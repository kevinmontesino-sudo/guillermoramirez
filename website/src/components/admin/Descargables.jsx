import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../../lib/supabase';

const BUCKET = 'descargas';
const MAX_MB = 25;

const VACIO = { titulo: '', descripcion: '', credito: '' };

function slugify(texto) {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}

export default function Descargables() {
  const [lista, setLista] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [form, setForm] = useState(VACIO);
  const [archivo, setArchivo] = useState(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const fileRef = useRef(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data, error: dbError } = await supabase
      .from('descargables')
      .select('*')
      .order('created_at', { ascending: false });
    if (dbError) {
      setError(
        dbError.message.includes('does not exist')
          ? 'Falta crear la tabla de descargables. Corré el SQL que te pasó Claude.'
          : dbError.message
      );
    } else {
      setLista(data || []);
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setAviso('');

    if (!form.titulo.trim()) {
      setError('Ponele un título.');
      return;
    }
    if (!archivo) {
      setError('Elegí el archivo PDF.');
      return;
    }
    if (archivo.size > MAX_MB * 1024 * 1024) {
      setError(`El archivo pesa más de ${MAX_MB} MB. Comprimilo un poco.`);
      return;
    }

    setSubiendo(true);

    const nombre = `${Date.now()}-${slugify(form.titulo)}.pdf`;

    const { error: upError } = await supabase.storage
      .from(BUCKET)
      .upload(nombre, archivo, { contentType: 'application/pdf', upsert: false });

    if (upError) {
      setSubiendo(false);
      setError(
        upError.message.toLowerCase().includes('bucket')
          ? 'Falta crear el bucket "descargas" en Supabase. Corré el SQL que te pasó Claude.'
          : `No se pudo subir: ${upError.message}`
      );
      return;
    }

    const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(nombre);

    const { error: dbError } = await supabase.from('descargables').insert({
      titulo: form.titulo.trim(),
      descripcion: form.descripcion.trim() || null,
      credito: form.credito.trim() || null,
      archivo_path: nombre,
      archivo_url: pub.publicUrl,
      activo: false,
    });

    setSubiendo(false);

    if (dbError) {
      setError(dbError.message);
      return;
    }

    setAviso('Archivo subido. Marcalo como "el que se muestra" para publicarlo.');
    setForm(VACIO);
    setArchivo(null);
    if (fileRef.current) fileRef.current.value = '';
    cargar();
  };

  const activar = async (id) => {
    await supabase.from('descargables').update({ activo: false }).neq('id', id);
    const { error: dbError } = await supabase
      .from('descargables')
      .update({ activo: true })
      .eq('id', id);
    if (dbError) setError(dbError.message);
    else {
      setAviso('Listo, ese es el que ve la gente en Recursos.');
      cargar();
    }
  };

  const eliminar = async (item) => {
    if (!window.confirm(`¿Borrar "${item.titulo}"? No se puede deshacer.`)) return;
    await supabase.storage.from(BUCKET).remove([item.archivo_path]);
    const { error: dbError } = await supabase
      .from('descargables')
      .delete()
      .eq('id', item.id);
    if (dbError) setError(dbError.message);
    else cargar();
  };

  return (
    <div className="admin-box">
      <h2>Regalo descargable</h2>
      <p className="admin-sub" style={{ marginBottom: '1.6rem' }}>
        Subí un PDF y marcá cuál se muestra en la página de Recursos.
      </p>

      <form className="admin-form" onSubmit={handleSubmit}>
        <label>
          Título
          <input
            type="text"
            value={form.titulo}
            onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
            placeholder="Cómo dirigir agentes de IA"
          />
        </label>

        <label>
          De qué se trata
          <textarea
            rows={3}
            value={form.descripcion}
            onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
            placeholder="Una guía de 21 páginas para pasar de usarla como buscador a que haga el trabajo."
          />
        </label>

        <label>
          Crédito o fuente (opcional)
          <textarea
            rows={2}
            value={form.credito}
            onChange={(e) => setForm((f) => ({ ...f, credito: e.target.value }))}
            placeholder="Si pegás un link acá, se convierte solo en enlace."
          />
        </label>

        <label>
          Archivo PDF
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => setArchivo(e.target.files?.[0] || null)}
          />
        </label>

        {error && <p className="admin-error">{error}</p>}
        {aviso && <p className="admin-aviso">{aviso}</p>}

        <div className="admin-actions">
          <button type="submit" className="admin-btn is-primary" disabled={subiendo}>
            {subiendo ? 'Subiendo…' : 'Subir archivo'}
          </button>
        </div>
      </form>

      <div style={{ marginTop: '2.2rem' }}>
        <h2>Subidos ({lista.length})</h2>
        {cargando ? (
          <p className="admin-sub">Cargando…</p>
        ) : lista.length === 0 ? (
          <p className="admin-sub">
            Todavía no subiste ninguno. Se está mostrando la guía que ya viene con el
            sitio.
          </p>
        ) : (
          <ul className="admin-lista">
            {lista.map((d) => (
              <li key={d.id}>
                <div>
                  <strong>
                    {d.titulo}
                    {d.activo && <span className="admin-badge">En la página</span>}
                  </strong>
                  <span className="admin-lista-meta">
                    <a href={d.archivo_url} target="_blank" rel="noopener noreferrer">
                      ver PDF
                    </a>
                  </span>
                </div>
                <div className="admin-lista-actions">
                  {!d.activo && (
                    <button type="button" onClick={() => activar(d.id)}>
                      Mostrar este
                    </button>
                  )}
                  <button
                    type="button"
                    className="is-danger"
                    onClick={() => eliminar(d)}
                  >
                    Borrar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
