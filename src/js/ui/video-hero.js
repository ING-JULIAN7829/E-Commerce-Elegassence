// M13 · Videos del hero: no se descargan hasta que su slide está visible, se pausan al salir y no se
// cargan con "ahorro de datos" ni en conexiones 2g. Uso en el HTML (todavía no hay videos definitivos):
//   <video data-video-hero data-src="/videos/intro.mp4" poster="/img/hero/intro.webp" muted playsinline loop preload="none"></video>
// En esos casos queda solo el póster.

function sinDatos() {
  const c = navigator.connection;
  return Boolean(c && (c.saveData || c.effectiveType === '2g' || c.effectiveType === 'slow-2g'));
}

export function iniciarVideosHero(raiz = document) {
  const videos = [...raiz.querySelectorAll('video[data-video-hero]')];
  if (videos.length === 0 || sinDatos() || !('IntersectionObserver' in window)) return;
  const observador = new IntersectionObserver((entradas) => {
    for (const { target: video, isIntersecting } of entradas) {
      if (isIntersecting) {
        if (!video.src && video.dataset.src) video.src = video.dataset.src;
        video.play?.().catch(() => {});
      } else {
        video.pause?.();
      }
    }
  });
  videos.forEach((video) => {
    video.muted = true;
    video.playsInline = true;
    video.loop = true;
    video.preload = 'none';
    observador.observe(video);
  });
}
