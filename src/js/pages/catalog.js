// Página Catálogo (05-catalogo.md): conecta core/catalog.js con el DOM.
import { cargarDatosTienda } from '../core/config.js';
import { obtenerPaginaCatalogo, leerEstadoDesdeURL, estadoAParametros, PERFUMES_POR_PAGINA_ESCRITORIO, PERFUMES_POR_PAGINA_CELULAR } from '../core/catalog.js';
import { formatearPesos, textoAvisoDescuento } from '../core/format.js';
import { crearTarjetaPerfume } from '../ui/product-card.js';
import { iniciarBanner } from '../ui/banner.js';
import { iniciarEncabezado } from '../ui/header.js';
import { iniciarCarritoDesplegable } from '../ui/cart-dropdown.js';
import { iniciarTracking } from '../integrations/tracking.js';
import { duracionMs } from '../ui/motion.js';

const DEBOUNCE_BUSQUEDA_MS = 150;
// Escritorio (3 columnas) = 9 por página; celular (2 columnas) = 6. Mismo corte que la grilla en catalogo.css.
const consultaEscritorio = window.matchMedia('(min-width: 1100px)');
const perfumesPorPagina = () => (consultaEscritorio.matches ? PERFUMES_POR_PAGINA_ESCRITORIO : PERFUMES_POR_PAGINA_CELULAR);

function elementos() {
  return {
    buscador: document.querySelector('[data-buscador]'),
    grid: document.querySelector('[data-grid]'),
    conteo: document.querySelector('[data-conteo]'),
    sinResultados: document.querySelector('[data-sin-resultados]'),
    chips: document.querySelector('[data-chips]'),
    paginacion: document.querySelector('[data-paginacion]'),
    botonFiltros: document.querySelector('[data-boton-filtros]'),
    cuerpoFiltros: document.querySelector('[data-filtros-cuerpo]'),
    contadorFiltros: document.querySelector('[data-contador-filtros]'),
    avisoDescuento: document.querySelector('[data-aviso-descuento]'),
    botonesLimpiar: document.querySelectorAll('[data-limpiar-filtros]'),
    radiosCategoria: document.querySelectorAll('[data-filtro-categoria]'),
    checksAroma: document.querySelectorAll('[data-filtro-aroma]'),
  };
}

function leerEstadoActual() {
  return leerEstadoDesdeURL(new URLSearchParams(window.location.search));
}

function escribirEstadoEnURL(estado, { reemplazar }) {
  const parametros = estadoAParametros(estado);
  const url = `${window.location.pathname}${parametros.toString() ? `?${parametros}` : ''}`;
  if (reemplazar) window.history.replaceState(estado, '', url);
  else window.history.pushState(estado, '', url);
}

function sincronizarControles(els, estado) {
  els.radiosCategoria.forEach((input) => {
    input.checked = input.value === estado.categoria;
  });
  els.checksAroma.forEach((input) => {
    input.checked = estado.aromas.includes(input.value);
  });
  if (document.activeElement !== els.buscador) els.buscador.value = estado.busqueda;
  const activos = (estado.categoria !== 'todas' ? 1 : 0) + estado.aromas.length;
  els.contadorFiltros.hidden = activos === 0;
  els.contadorFiltros.textContent = String(activos);
}

function renderizarConteo(els, resultado, estado) {
  if (resultado.total === 0) {
    els.conteo.textContent = '';
    return;
  }
  const plural = resultado.total === 1 ? 'fragancia' : 'fragancias';
  els.conteo.textContent = estado.busqueda
    ? `${resultado.total} ${plural} para «${estado.busqueda}»`
    : `${resultado.items.length} de ${resultado.total} ${plural}`;
}

const ETIQUETA_CATEGORIA = { femeninas: 'Femeninas', masculinas: 'Masculinas', unisex: 'Unisex' };
const ETIQUETA_AROMA = { floral: 'Floral', amaderado: 'Amaderado', fresco: 'Fresco', dulce: 'Dulce', especiado: 'Especiado' };

// Chips de filtros activos arriba de la grilla, con ✕ para quitarlos; entran y salen con fundido y escala.
function renderizarChips(els, estado, quitar) {
  const activos = [];
  if (estado.categoria !== 'todas') activos.push({ clave: `c:${estado.categoria}`, texto: ETIQUETA_CATEGORIA[estado.categoria], quitar: () => quitar({ categoria: 'todas' }) });
  for (const aroma of estado.aromas) {
    activos.push({ clave: `a:${aroma}`, texto: ETIQUETA_AROMA[aroma] ?? aroma, quitar: () => quitar({ aromas: estado.aromas.filter((x) => x !== aroma) }) });
  }
  if (estado.busqueda) activos.push({ clave: 'q', texto: `«${estado.busqueda}»`, quitar: () => quitar({ busqueda: '' }) });

  const claves = new Set(activos.map((a) => a.clave));
  for (const chip of [...els.chips.children]) {
    if (!claves.has(chip.dataset.clave) && !chip.classList.contains('sale')) {
      chip.classList.add('sale');
      setTimeout(() => chip.remove(), duracionMs(chip));
    }
  }
  const existentes = new Set([...els.chips.children].filter((c) => !c.classList.contains('sale')).map((c) => c.dataset.clave));
  for (const activo of activos) {
    if (existentes.has(activo.clave)) continue;
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.setAttribute('aria-label', `Quitar filtro ${activo.texto}`);
    boton.textContent = '✕';
    boton.addEventListener('click', activo.quitar);
    const chip = document.createElement('li');
    chip.className = 'catalogo-chip';
    chip.dataset.clave = activo.clave;
    chip.append(document.createTextNode(activo.texto), boton);
    els.chips.append(chip);
  }
}

function renderizarGrid(els, resultado, datos, animar = false) {
  els.grid.textContent = '';
  els.sinResultados.hidden = resultado.total !== 0;
  els.grid.hidden = resultado.total === 0;
  // M13: la primera fila (4 tarjetas) carga de inmediato; el resto, al hacer scroll.
  resultado.items.forEach((perfume, i) => {
    const tarjeta = crearTarjetaPerfume(perfume, datos.config, datos.envases, { eager: i < 4 });
    if (animar) {
      tarjeta.classList.add('anima-entrada');
      tarjeta.style.setProperty('--i', i < 8 ? i : 0);
    }
    els.grid.append(tarjeta);
  });
}

function renderizarPaginacion(els, resultado, estado, cambiarPagina) {
  els.paginacion.textContent = '';
  if (resultado.totalPaginas <= 1) return;

  const crearEnlace = (texto, pagina, { actual = false, deshabilitado = false, ariaLabel } = {}) => {
    if (deshabilitado) {
      const span = document.createElement('span');
      span.setAttribute('aria-disabled', 'true');
      span.textContent = texto;
      return span;
    }
    const a = document.createElement('a');
    a.href = `?${estadoAParametros({ ...estado, pagina })}`;
    a.textContent = texto;
    if (ariaLabel) a.setAttribute('aria-label', ariaLabel);
    if (actual) a.setAttribute('aria-current', 'page');
    a.addEventListener('click', (evento) => {
      evento.preventDefault();
      cambiarPagina(pagina);
    });
    return a;
  };

  const anterior = () => crearEnlace('Anterior', resultado.pagina - 1, { deshabilitado: resultado.pagina === 1 });
  const siguiente = () => crearEnlace('Siguiente', resultado.pagina + 1, { deshabilitado: resultado.pagina === resultado.totalPaginas });

  // Escritorio: números con puntos suspensivos (1 … 4 5 6 … 12), siempre la primera y la última.
  const escritorio = document.createElement('div');
  escritorio.className = 'catalogo-paginacion__escritorio';
  escritorio.append(anterior());
  let previo = 0;
  for (let n = 1; n <= resultado.totalPaginas; n += 1) {
    const visible = n === 1 || n === resultado.totalPaginas || Math.abs(n - resultado.pagina) <= 1;
    if (!visible) continue;
    if (n - previo > 1) {
      const puntos = document.createElement('span');
      puntos.setAttribute('aria-hidden', 'true');
      puntos.textContent = '…';
      escritorio.append(puntos);
    }
    escritorio.append(crearEnlace(String(n), n, { actual: n === resultado.pagina, ariaLabel: `Página ${n}` }));
    previo = n;
  }
  escritorio.append(siguiente());

  // Celular: solo flechas y "2 de 5", con botones grandes para el pulgar.
  const celular = document.createElement('div');
  celular.className = 'catalogo-paginacion__celular';
  const estadoPagina = document.createElement('span');
  estadoPagina.className = 'catalogo-paginacion__estado';
  estadoPagina.textContent = `Página ${resultado.pagina} de ${resultado.totalPaginas}`;
  celular.append(anterior(), estadoPagina, siguiente());

  els.paginacion.append(escritorio, celular);
}

export function iniciarCatalogo(raiz = document) {
  iniciarTracking();
  iniciarBanner(raiz);
  iniciarEncabezado(raiz);
  iniciarCarritoDesplegable(raiz);

  const els = elementos();
  if (!els.grid) return;

  els.botonFiltros?.addEventListener('click', () => {
    const abierto = els.cuerpoFiltros.hidden;
    els.cuerpoFiltros.hidden = !abierto;
    els.botonFiltros.setAttribute('aria-expanded', String(abierto));
  });

  cargarDatosTienda().then((datos) => {
    els.avisoDescuento.textContent = textoAvisoDescuento(datos.config);
    for (const [tamano, info] of Object.entries(datos.config.precios)) {
      const celda = raiz.querySelector(`[data-precio-tamano="${tamano}"]`);
      if (celda) celda.textContent = formatearPesos(info.descuento);
    }

    function pintar(estado, animar) {
      const resultado = obtenerPaginaCatalogo(datos.perfumes, estado, perfumesPorPagina());
      sincronizarControles(els, estado);
      renderizarConteo(els, resultado, estado);
      renderizarChips(els, estado, (cambios) => actualizarFiltros(cambios));
      renderizarGrid(els, resultado, datos, animar);
      renderizarPaginacion(els, resultado, estado, cambiarPagina);
    }

    // Al cambiar filtro o página: se fija el alto de la grilla (el pie no salta), las tarjetas salen con
    // fundido, se cambia el contenido, las nuevas entran escalonadas y se libera el alto. Si la grilla
    // quedó fuera de la vista, se hace scroll suave hasta su borde superior. Con movimiento reducido, directo.
    let transicionando = false;
    function renderizar(_estado, { transicion = true } = {}) {
      const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!transicion || reducido || els.grid.children.length === 0) {
        pintar(leerEstadoActual(), false);
        return;
      }
      if (transicionando) return; // el estado se lee de la URL al terminar: siempre queda el último
      transicionando = true;
      els.grid.style.minHeight = `${els.grid.offsetHeight}px`;
      els.grid.classList.add('saliendo');
      setTimeout(() => {
        els.grid.classList.remove('saliendo');
        pintar(leerEstadoActual(), true);
        transicionando = false;
        const caja = els.grid.getBoundingClientRect();
        if (caja.top < 0 || caja.top > window.innerHeight * 0.8) els.grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => (els.grid.style.minHeight = ''), duracionMs(els.grid) + 400);
      }, 150);
    }

    function actualizarFiltros(cambios, { reemplazar = true } = {}) {
      const estado = { ...leerEstadoActual(), ...cambios, pagina: 1 };
      escribirEstadoEnURL(estado, { reemplazar });
      renderizar(estado);
    }

    function cambiarPagina(pagina) {
      const estado = { ...leerEstadoActual(), pagina };
      escribirEstadoEnURL(estado, { reemplazar: false });
      renderizar(estado);
    }

    els.radiosCategoria.forEach((input) => {
      input.addEventListener('change', () => actualizarFiltros({ categoria: input.value }));
    });
    els.checksAroma.forEach((input) => {
      input.addEventListener('change', () => {
        const activos = [...els.checksAroma].filter((c) => c.checked).map((c) => c.value);
        actualizarFiltros({ aromas: activos });
      });
    });
    els.botonesLimpiar.forEach((boton) => {
      boton.addEventListener('click', () => actualizarFiltros({ categoria: 'todas', aromas: [], busqueda: '' }));
    });

    let temporizadorBusqueda = null;
    els.buscador.addEventListener('input', () => {
      clearTimeout(temporizadorBusqueda);
      temporizadorBusqueda = setTimeout(() => actualizarFiltros({ busqueda: els.buscador.value }), DEBOUNCE_BUSQUEDA_MS);
    });
    els.buscador.addEventListener('keydown', (evento) => {
      if (evento.key === 'Escape') {
        els.buscador.value = '';
        actualizarFiltros({ busqueda: '' });
      }
    });

    window.addEventListener('popstate', () => renderizar(leerEstadoActual()));
    consultaEscritorio.addEventListener?.('change', () => renderizar(leerEstadoActual(), { transicion: false }));

    const estadoInicial = leerEstadoActual();
    renderizar(estadoInicial, { transicion: false });

    if (new URLSearchParams(window.location.search).get('foco') === 'buscar') {
      els.buscador.focus();
    }
  });
}

iniciarCatalogo();
