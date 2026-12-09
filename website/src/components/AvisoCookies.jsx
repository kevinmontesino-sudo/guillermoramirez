import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  alCambiarConsentimiento,
  capturarAtribucion,
  guardarConsentimiento,
  hayMedicion,
  leerConsentimiento,
  paginaVista,
} from '../lib/medicion';
import './AvisoCookies.css';

/* Aviso de cookies + motor de la medición. Se monta una sola vez dentro del
   Router. Mientras no haya IDs de píxel/Analytics cargados, no muestra nada
   (no hay nada que consentir) y la web no pide permiso de más. */
export default function AvisoCookies() {
  const { pathname } = useLocation();
  const [respuesta, setRespuesta] = useState(() => leerConsentimiento());

  // origen de la visita: una sola vez, apenas entra
  useEffect(() => {
    capturarAtribucion();
  }, []);

  useEffect(() => alCambiarConsentimiento(() => setRespuesta(leerConsentimiento())), []);

  // una vista de página por cada cambio de ruta (y al aceptar)
  useEffect(() => {
    if (respuesta === 'si') paginaVista(pathname);
  }, [pathname, respuesta]);

  if (!hayMedicion || respuesta) return null;

  return (
    <aside className="cookies" role="dialog" aria-label="Aviso de cookies" aria-live="polite">
      <p>
        Usamos cookies para medir qué funciona de esta web y mejorar nuestros anuncios.
        Podés aceptarlas o rechazarlas, la web funciona igual.{' '}
        <Link to="/privacidad">Más información</Link>
      </p>
      <div className="cookies-acciones">
        <button type="button" onClick={() => guardarConsentimiento('no')}>
          Rechazar
        </button>
        <button type="button" onClick={() => guardarConsentimiento('si')}>
          Aceptar
        </button>
      </div>
    </aside>
  );
}
