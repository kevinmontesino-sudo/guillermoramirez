import { useEffect, useRef, useState } from 'react';

const ruta = (nombre) => `/assets/sistemas/frentes/${nombre}`;

// Video de una escena: arranca apenas aparece en pantalla y se frena al salir.
// Con "menos movimiento" activado queda la foto del resultado.
export default function Escena({ nombre, alt, unaVez = false, velocidad = 1 }) {
  const ref = useRef(null);
  const [quieto] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (quieto) return undefined;
    const video = ref.current;
    video.muted = true; // sin esto algunos celulares no lo dejan arrancar solo
    video.defaultPlaybackRate = velocidad;
    video.playbackRate = velocidad;

    // el de una sola vez espera a que se vea la impresora, para no perdérselo
    const desde = unaVez ? 0.6 : 0.3;

    const observador = new IntersectionObserver(
      ([e]) => {
        if (e.intersectionRatio >= desde) {
          if (!video.ended) video.play().catch(() => {});
        } else if (!e.isIntersecting) {
          video.pause();
          // fuera de pantalla vuelve al principio, para verlo de nuevo
          if (unaVez) video.currentTime = 0;
        }
      },
      { threshold: [0, desde] }
    );
    observador.observe(video);
    return () => observador.disconnect();
  }, [quieto, unaVez, velocidad]);

  return (
    <video
      ref={ref}
      role="img"
      aria-label={alt}
      src={quieto ? undefined : ruta(`${nombre}.mp4`)}
      poster={ruta(quieto ? `${nombre}.webp` : `${nombre}-inicio.webp`)}
      width="1440"
      height="1080"
      muted
      playsInline
      loop={!unaVez}
      preload="metadata"
      controlsList="nodownload noplaybackrate"
      disablePictureInPicture
      draggable={false}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}
