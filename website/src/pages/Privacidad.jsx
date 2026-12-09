import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../components/Footer';
import './Privacidad.css';

/* Datos de contacto para pedidos sobre datos personales.
   Cuando exista un mail propio (ej. hola@...), cargarlo acá y aparece solo. */
const CORREO_PRIVACIDAD = '';
const INSTAGRAM = 'https://www.instagram.com/guillermoramiez95/';
const ACTUALIZADO = '9 de diciembre de 2026';

export default function Privacidad() {
  useEffect(() => {
    const tituloAnterior = document.title;
    document.title = 'Política de privacidad | Guillermo Ramírez';
    document.body.classList.add('bg-black', 'text-white');
    return () => {
      document.title = tituloAnterior;
      document.body.classList.remove('bg-black', 'text-white');
    };
  }, []);

  return (
    <>
      <main className="priv">
        <div className="priv-ancho">
          <Link to="/" className="priv-volver">← Volver al inicio</Link>
          <h1>Política de privacidad</h1>
          <p className="priv-fecha">Última actualización: {ACTUALIZADO}</p>

          <h2>Quién es responsable</h2>
          <p>
            Este sitio es de Guillermo Ramírez, que es quien decide para qué se usan los
            datos que dejás acá. Si tenés cualquier duda, podés escribirnos por{' '}
            <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer">Instagram</a>
            {CORREO_PRIVACIDAD && (
              <> o a <a href={`mailto:${CORREO_PRIVACIDAD}`}>{CORREO_PRIVACIDAD}</a></>
            )}
            .
          </p>

          <h2>Qué datos recibimos y para qué</h2>
          <ul>
            <li>
              <strong>Formulario de consulta (Sistematizá):</strong> tu nombre, el nombre de
              tu negocio si lo contás, tu mail y tu mensaje. Los usamos para responderte y
              coordinar la primera reunión.
            </li>
            <li>
              <strong>Descarga de la guía:</strong> tu mail. Lo usamos para registrar la
              descarga y poder contactarte por la guía. No te enviamos otras comunicaciones
              sin que lo aceptes antes.
            </li>
            <li>
              <strong>De dónde llegaste:</strong> si venís desde un anuncio o un link con
              etiquetas (por ejemplo, de qué campaña), lo guardamos junto con tu consulta
              para saber qué anuncios funcionan. No incluye nada más sobre vos.
            </li>
          </ul>
          <p>
            No vendemos tus datos ni se los damos a nadie para que te escriba por su cuenta.
            Los guardamos en un servicio de base de datos (Supabase) y los usamos solo para
            lo que figura arriba.
          </p>

          <h2>Cookies y medición</h2>
          <p>
            La web funciona sin cookies. Si las aceptás, cargamos herramientas de terceros
            para medir y mejorar los anuncios:
          </p>
          <ul>
            <li>
              <strong>Píxel de Meta (Facebook e Instagram):</strong> nos dice qué anuncios
              llevan gente a la web y nos permite mostrar anuncios a quienes ya nos visitaron.
            </li>
            <li>
              <strong>Google Analytics y Google Ads:</strong> miden las visitas y qué
              anuncios de Google traen consultas.
            </li>
          </ul>
          <p>
            Estas herramientas pueden guardar cookies en tu navegador y compartir con Meta o
            Google datos de navegación (páginas vistas, dispositivo, aproximado de ubicación).
            Si rechazás las cookies, no se carga ninguna de ellas. Podés cambiar de opinión
            borrando los datos de este sitio en tu navegador: el aviso va a volver a aparecer.
          </p>
          <p>
            Cuando enviás una consulta o descargás la guía, avisamos a estas herramientas que
            ocurrió una conversión (sin tu nombre ni tu mensaje) solo si aceptaste las cookies.
          </p>

          <p>
            Además, para mostrar las tipografías, tu navegador le pide los archivos de
            letra a Google Fonts apenas entrás, y por eso Google recibe tu dirección IP.
            Esto ocurre aunque rechaces las cookies.
          </p>
          <p>
            Para cambiar tu decisión sobre las cookies, usá el botón COOKIES del pie de
            página.
          </p>

          <h2>Cuánto tiempo guardamos tus datos</h2>
          <p>
            Mientras sea necesario para responderte o mientras sigas interesado. Podés pedir
            que los borremos cuando quieras.
          </p>

          <h2>Tus derechos</h2>
          <p>
            Podés pedirnos acceder a tus datos, corregirlos o borrarlos, y retirar tu
            consentimiento cuando quieras. Escribinos por los medios de arriba y te
            respondemos.
          </p>
          <p>
            El titular de los datos personales tiene la facultad de ejercer el derecho de
            acceso a los mismos en forma gratuita a intervalos no inferiores a seis meses,
            salvo que se acredite un interés legítimo al efecto, conforme lo establecido en
            el artículo 14, inciso 3 de la Ley N° 25.326. La Agencia de Acceso a la
            Información Pública, en su carácter de Órgano de Control de la Ley N° 25.326,
            tiene la atribución de atender las denuncias y reclamos que se interpongan con
            relación al incumplimiento de las normas sobre protección de datos personales.
          </p>

          <h2>Cambios en esta política</h2>
          <p>
            Si cambiamos algo importante, actualizamos la fecha de arriba.
          </p>
        </div>
      </main>
      <Footer variant="sistemas" />
    </>
  );
}
