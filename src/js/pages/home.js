// Página Inicio (04-inicio.md): hero, recomendados, combos (teaser) y franjas.
import { crearFotoCombo } from '../ui/combo-foto.js';
import { cargarDatosTienda } from '../core/config.js';
import { calcularAhorroCombo, obtenerComposicionCombo } from '../core/pricing.js';
import { nombreCombo } from '../core/combos.js';
import { formatearPesos, formatearPorcentaje } from '../core/format.js';
import { crearTarjetaPerfume } from '../ui/product-card.js';
import { iniciarBanner } from '../ui/banner.js';
import { iniciarEncabezado } from '../ui/header.js';
import { iniciarCarritoDesplegable } from '../ui/cart-dropdown.js';
import { iniciarTracking } from '../integrations/tracking.js';
import { renderAlLlegar, crearSkeletonCombo } from '../ui/skeleton.js';
import { iniciarVideosHero } from '../ui/video-hero.js';

const INTERVALO_HERO_MS = 6000;

function crear(etiqueta, props = {}, hijos = []) {
  const el = document.createElement(etiqueta);
  for (const [clave, valor] of Object.entries(props)) {
    if (clave === 'texto') el.textContent = valor;
    else if (clave.includes('-') || clave === 'role' || clave === 'for') el.setAttribute(clave, valor);
    else el[clave] = valor;
  }
  for (const hijo of hijos) if (hijo) el.append(hijo);
  return el;
}

function iniciarHero(raiz) {
  const seccion = raiz.querySelector('[data-hero]');
  const slides = [...raiz.querySelectorAll('[data-hero-slide]')];
  const contenedorPuntos = raiz.querySelector('[data-hero-puntos]');
  const botonPausa = raiz.querySelector('[data-hero-pausa]');
  if (!seccion || slides.length === 0) return;

  const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let indice = 0;
  let reproduciendo = !reducido;
  let temporizador = null;
  let pintado = false;

  const iconoPausa = 'M7 5h3v14H7zM14 5h3v14h-3z';
  const iconoReproducir = 'M8 5v14l11-7z';

  function crearPunto(i) {
    const boton = crear('button', { type: 'button', 'aria-label': `Ir a la diapositiva ${i + 1}` }, [crear('span', { 'aria-hidden': 'true' })]);
    boton.addEventListener('click', () => irA(i));
    return boton;
  }
  slides.forEach((_, i) => contenedorPuntos.append(crearPunto(i)));
  const puntos = [...contenedorPuntos.children];

  function pintar() {
    slides.forEach((slide, i) => {
      slide.hidden = i !== indice;
      // El slide que entra aparece con fundido (no en la primera pintura).
      slide.classList.toggle('anima-aparecer', i === indice && pintado);
    });
    pintado = true;
    puntos.forEach((p, i) => p.setAttribute('aria-current', String(i === indice)));
  }

  function detener() {
    clearInterval(temporizador);
    temporizador = null;
  }

  function iniciarAvance() {
    detener();
    if (!reproduciendo) return;
    temporizador = setInterval(() => irA((indice + 1) % slides.length, false), INTERVALO_HERO_MS);
  }

  function irA(i, reiniciarTemporizador = true) {
    indice = i;
    pintar();
    if (reiniciarTemporizador) iniciarAvance();
  }

  function alternarReproduccion() {
    reproduciendo = !reproduciendo;
    botonPausa.setAttribute('aria-label', reproduciendo ? 'Pausar desplazamiento' : 'Reanudar desplazamiento');
    botonPausa.querySelector('path').setAttribute('d', reproduciendo ? iconoPausa : iconoReproducir);
    if (reproduciendo) iniciarAvance();
    else detener();
  }

  raiz.querySelector('[data-hero-anterior]')?.addEventListener('click', () => irA((indice - 1 + slides.length) % slides.length));
  raiz.querySelector('[data-hero-siguiente]')?.addEventListener('click', () => irA((indice + 1) % slides.length));
  botonPausa?.addEventListener('click', alternarReproduccion);

  seccion.addEventListener('mouseenter', detener);
  seccion.addEventListener('mouseleave', iniciarAvance);
  seccion.addEventListener('focusin', detener);
  seccion.addEventListener('focusout', iniciarAvance);

  if (reducido) {
    botonPausa.setAttribute('aria-label', 'Reanudar desplazamiento');
    botonPausa.querySelector('path').setAttribute('d', iconoReproducir);
  }

  pintar();
  iniciarAvance();
}

function iniciarPestanasRecomendados(raiz, datos) {
  const contenedorTabs = raiz.querySelector('[data-pestanas]');
  const grid = raiz.querySelector('[data-recomendados-grid]');
  if (!contenedorTabs || !grid) return;
  const tabs = [...contenedorTabs.querySelectorAll('[role="tab"]')];
  const perfumesPorId = new Map(datos.perfumes.map((p) => [p.id, p]));

  function renderizarGrid(categoria) {
    grid.textContent = '';
    const ids = datos.config.recomendados?.[categoria] ?? [];
    for (const id of ids) {
      const perfume = perfumesPorId.get(id);
      if (perfume) grid.append(crearTarjetaPerfume(perfume, datos.config, datos.envases));
    }
  }

  function seleccionar(tab, { enfocar = false } = {}) {
    tabs.forEach((t) => {
      const activa = t === tab;
      t.setAttribute('aria-selected', String(activa));
      t.tabIndex = activa ? 0 : -1;
    });
    renderizarGrid(tab.dataset.pestana);
    if (enfocar) tab.focus();
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => seleccionar(tab));
    tab.addEventListener('keydown', (evento) => {
      if (evento.key === 'ArrowRight') seleccionar(tabs[(i + 1) % tabs.length], { enfocar: true });
      else if (evento.key === 'ArrowLeft') seleccionar(tabs[(i - 1 + tabs.length) % tabs.length], { enfocar: true });
    });
  });

  // Bajo el pliegue: se arma al acercarse (200 px) y mientras tanto muestra 4 skeletons (M04).
  const alElegir = renderAlLlegar(grid, () => renderizarGrid(tabs.find((t) => t.getAttribute('aria-selected') === 'true')?.dataset.pestana ?? 'hombre'));
  tabs.forEach((tab) => tab.addEventListener('click', alElegir));
}

function renderizarTarjetaComboTeaser(combo, config) {
  const { etiqueta } = obtenerComposicionCombo(combo);
  const { porSeparado, ahorro, porcentaje } = calcularAhorroCombo(combo, config);
  return crear('article', { className: 'combo-tarjeta' }, [
    crear('div', { className: 'combo-tarjeta__imagen' }, [
      crear('span', { className: 'combo-tarjeta__insignia', texto: etiqueta }),
      crearFotoCombo(combo),
    ]),
    crear('div', { className: 'combo-tarjeta__cuerpo' }, [
      crear('h3', { className: 'combo-tarjeta__nombre', texto: nombreCombo(combo) }),
      crear('p', { className: 'combo-tarjeta__descripcion', texto: combo.descripcion }),
      crear('div', { className: 'combo-tarjeta__precios' }, [
        crear('span', { className: 'combo-tarjeta__precio', texto: formatearPesos(combo.precio) }),
        crear('s', { className: 'combo-tarjeta__tachado', texto: formatearPesos(porSeparado) }),
      ]),
      combo.lineaExtra ? crear('p', { className: 'combo-tarjeta__extra', texto: combo.lineaExtra }) : null,
      crear('span', { className: 'combo-tarjeta__ahorro', texto: `Ahorras ${formatearPesos(ahorro)}` }),
    ]),
    crear('a', { className: 'boton boton--oscuro combo-tarjeta__boton', href: `/combos/?combo=${combo.slugs?.[0] ?? combo.id}`, texto: 'Armar este combo' }),
  ]);
}

function iniciarCombosTeaser(raiz, datos) {
  const grid = raiz.querySelector('[data-combos-grid]');
  if (!grid) return;
  const combosPorId = new Map(datos.combos.map((c) => [c.id, c]));
  const ids = datos.config.combosInicio ?? [];
  renderAlLlegar(
    grid,
    () => {
      for (const id of ids) {
        const combo = combosPorId.get(id);
        if (combo) grid.append(renderizarTarjetaComboTeaser(combo, datos.config));
      }
    },
    { cantidad: Math.min(ids.length || 3, 3), crearSkeleton: crearSkeletonCombo }
  );
}

export function iniciarInicio(raiz = document) {
  iniciarTracking();
  iniciarBanner(raiz);
  iniciarEncabezado(raiz);
  iniciarCarritoDesplegable(raiz);
  iniciarHero(raiz);
  iniciarVideosHero(raiz);

  cargarDatosTienda().then((datos) => {
    iniciarPestanasRecomendados(raiz, datos);
    iniciarCombosTeaser(raiz, datos);
  });
}

iniciarInicio();
