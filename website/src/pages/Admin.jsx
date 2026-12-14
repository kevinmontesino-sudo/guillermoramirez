import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { supabase, supabaseReady } from '../lib/supabase';
import Consultas from '../components/admin/Consultas';
import Suscriptores from '../components/admin/Suscriptores';
import Descargables from '../components/admin/Descargables';
import './Admin.css';

const TiendaPdfsAdmin = lazy(() => import('../components/admin/tienda/TiendaPdfsAdmin'));

const TABS = [
  { id: 'consultas', label: 'Consultas' },
  { id: 'suscriptores', label: 'Suscriptores' },
  { id: 'descargables', label: 'Descargables' },
  { id: 'recursos', label: 'Recursos' },
  { id: 'tienda', label: 'Tienda de PDFs' },
];

function leerTabInicial() {
  if (typeof window === 'undefined') return 'consultas';
  const param = new URLSearchParams(window.location.search).get('tab');
  return TABS.some((t) => t.id === param) ? param : 'consultas';
}

const CAMPOS_VACIOS = {
  id: '',
  titulo: '',
  problema: '',
  categoria: '',
  tiempo: '',
  herramienta: '',
  reel: '',
  prompt: '',
  como_usarlo: '',
};

function slugify(texto) {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export default function Admin() {
  const [session, setSession] = useState(undefined); // undefined = todavía no sabemos
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState(leerTabInicial);

  const [recursos, setRecursos] = useState([]);
  const [loadingLista, setLoadingLista] = useState(true);
  const [listaError, setListaError] = useState('');

  const [form, setForm] = useState(CAMPOS_VACIOS);
  const [editandoId, setEditandoId] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [formError, setFormError] = useState('');
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    document.body.classList.add('bg-black', 'text-white', 'tech-theme');
    // el panel no debe aparecer en buscadores
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      document.body.classList.remove('bg-black', 'text-white', 'tech-theme');
      meta.remove();
    };
  }, []);

  useEffect(() => {
    if (!supabaseReady) {
      setSession(null);
      return;
    }
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => listener.subscription.unsubscribe();
  }, []);

  const cargarRecursos = useCallback(async () => {
    if (!supabaseReady) return;
    setLoadingLista(true);
    setListaError('');
    const { data, error } = await supabase
      .from('recursos')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      setListaError(error.message);
    } else {
      setRecursos(data || []);
    }
    setLoadingLista(false);
  }, []);

  useEffect(() => {
    if (session) cargarRecursos();
  }, [session, cargarRecursos]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    if (!email.trim() || !password) {
      setLoginError('Completá el mail y la contraseña.');
      return;
    }
    setLoggingIn(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoggingIn(false);
    if (error) setLoginError('Mail o contraseña incorrectos.');
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const empezarEdicion = (recurso) => {
    setEditandoId(recurso.id);
    setForm({
      id: recurso.id,
      titulo: recurso.titulo || '',
      problema: recurso.problema || '',
      categoria: recurso.categoria || '',
      tiempo: recurso.tiempo || '',
      herramienta: recurso.herramienta || '',
      reel: recurso.reel || '',
      prompt: recurso.prompt || '',
      como_usarlo: recurso.como_usarlo || '',
    });
    setFormError('');
    setAviso('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelarEdicion = () => {
    setEditandoId(null);
    setForm(CAMPOS_VACIOS);
    setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setAviso('');

    if (!form.titulo.trim() || !form.problema.trim() || !form.categoria.trim() || !form.prompt.trim()) {
      setFormError('Título, problema, categoría y el prompt son obligatorios.');
      return;
    }

    const id = editandoId || form.id.trim() || slugify(form.titulo);
    const payload = {
      id,
      titulo: form.titulo.trim(),
      problema: form.problema.trim(),
      categoria: form.categoria.trim(),
      tiempo: form.tiempo.trim() || null,
      herramienta: form.herramienta.trim() || null,
      reel: form.reel.trim() || null,
      prompt: form.prompt,
      como_usarlo: form.como_usarlo.trim() || null,
    };

    setGuardando(true);
    const { error } = await supabase.from('recursos').upsert(payload);
    setGuardando(false);

    if (error) {
      setFormError(error.message);
      return;
    }

    setAviso(editandoId ? 'Recurso actualizado.' : 'Recurso publicado.');
    setForm(CAMPOS_VACIOS);
    setEditandoId(null);
    cargarRecursos();
  };

  const handleEliminar = async (id) => {
    if (!window.confirm('¿Borrar este recurso? No se puede deshacer.')) return;
    const { error } = await supabase.from('recursos').delete().eq('id', id);
    if (error) {
      setListaError(error.message);
    } else {
      cargarRecursos();
      if (editandoId === id) cancelarEdicion();
    }
  };

  if (!supabaseReady) {
    return (
      <div className="admin-page">
        <div className="admin-box">
          <h1>Panel sin configurar</h1>
          <p>
            Todavía no están cargadas las credenciales de Supabase (
            <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code>). Seguí la
            guía que te pasó Claude para crear el proyecto y completar el archivo{' '}
            <code>.env.local</code>.
          </p>
        </div>
      </div>
    );
  }

  if (session === undefined) {
    return (
      <div className="admin-page">
        <div className="admin-box">
          <p>Cargando…</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="admin-page">
        <form className="admin-box admin-login" onSubmit={handleLogin}>
          <h1>Entrar</h1>
          <p className="admin-sub">Panel de recursos — solo equipo.</p>
          <label>
            Mail
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
            />
          </label>
          <label>
            Contraseña
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>
          {loginError && <p className="admin-error">{loginError}</p>}
          <button type="submit" className="admin-btn is-primary" disabled={loggingIn}>
            {loggingIn ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-header">
        <div>
          <h1>Panel</h1>
          <p className="admin-sub">{session.user.email}</p>
        </div>
        <button type="button" className="admin-btn" onClick={handleLogout}>
          Salir
        </button>
      </div>

      <nav className="admin-tabs" aria-label="Secciones del panel">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`admin-tab${tab === t.id ? ' is-active' : ''}`}
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'consultas' && <Consultas />}

      {tab === 'suscriptores' && <Suscriptores />}

      {tab === 'descargables' && <Descargables />}

      {tab === 'tienda' && (
        <Suspense
          fallback={
            <div className="admin-box admin-box--wide">
              <p className="admin-sub">Cargando Tienda de PDFs…</p>
            </div>
          }
        >
          <TiendaPdfsAdmin />
        </Suspense>
      )}

      {tab === 'recursos' && (
        <>
          <form className="admin-box admin-form" onSubmit={handleSubmit}>
        <h2>{editandoId ? 'Editar recurso' : 'Nuevo recurso'}</h2>

        <label>
          Título
          <input
            type="text"
            value={form.titulo}
            onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
            placeholder="Respuestas de WhatsApp que no espantan al cliente"
          />
        </label>

        <label>
          Problema que resuelve
          <textarea
            rows={2}
            value={form.problema}
            onChange={(e) => setForm((f) => ({ ...f, problema: e.target.value }))}
            placeholder="En una o dos líneas: qué le resuelve a la persona."
          />
        </label>

        <div className="admin-row">
          <label>
            Categoría
            <input
              type="text"
              value={form.categoria}
              onChange={(e) => setForm((f) => ({ ...f, categoria: e.target.value }))}
              placeholder="Ventas"
            />
          </label>
          <label>
            Tiempo
            <input
              type="text"
              value={form.tiempo}
              onChange={(e) => setForm((f) => ({ ...f, tiempo: e.target.value }))}
              placeholder="10 min"
            />
          </label>
          <label>
            Herramienta
            <input
              type="text"
              value={form.herramienta}
              onChange={(e) => setForm((f) => ({ ...f, herramienta: e.target.value }))}
              placeholder="ChatGPT o Claude"
            />
          </label>
        </div>

        <label>
          Link al reel (opcional)
          <input
            type="url"
            value={form.reel}
            onChange={(e) => setForm((f) => ({ ...f, reel: e.target.value }))}
            placeholder="https://instagram.com/reel/..."
          />
        </label>

        <label>
          Prompt completo
          <textarea
            rows={10}
            className="admin-mono"
            value={form.prompt}
            onChange={(e) => setForm((f) => ({ ...f, prompt: e.target.value }))}
            placeholder="Actuá como..."
          />
        </label>

        <label>
          Cómo usarlo (opcional, un paso por línea)
          <textarea
            rows={3}
            value={form.como_usarlo}
            onChange={(e) => setForm((f) => ({ ...f, como_usarlo: e.target.value }))}
            placeholder={'Completá los corchetes.\nPegalo en ChatGPT o Claude.\nAjustá el tono si hace falta.'}
          />
        </label>

        {formError && <p className="admin-error">{formError}</p>}
        {aviso && <p className="admin-aviso">{aviso}</p>}

        <div className="admin-actions">
          <button type="submit" className="admin-btn is-primary" disabled={guardando}>
            {guardando ? 'Guardando…' : editandoId ? 'Guardar cambios' : 'Publicar recurso'}
          </button>
          {editandoId && (
            <button type="button" className="admin-btn" onClick={cancelarEdicion}>
              Cancelar edición
            </button>
          )}
        </div>
      </form>

      <div className="admin-box">
        <h2>Publicados ({recursos.length})</h2>
        {listaError && <p className="admin-error">{listaError}</p>}
        {loadingLista ? (
          <p className="admin-sub">Cargando…</p>
        ) : recursos.length === 0 ? (
          <p className="admin-sub">Todavía no hay ninguno cargado.</p>
        ) : (
          <ul className="admin-lista">
            {recursos.map((r) => (
              <li key={r.id}>
                <div>
                  <strong>{r.titulo}</strong>
                  <span className="admin-lista-meta">{r.categoria}</span>
                </div>
                <div className="admin-lista-actions">
                  <button type="button" onClick={() => empezarEdicion(r)}>
                    Editar
                  </button>
                  <button type="button" className="is-danger" onClick={() => handleEliminar(r.id)}>
                    Borrar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
          </div>
        </>
      )}
    </div>
  );
}
