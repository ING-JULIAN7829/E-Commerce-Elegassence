// Página Catálogo (05-catalogo.md): conecta core/catalog.js con el DOM.
import { cargarDatosTienda } from '../core/config.js';
import { obtenerPaginaCatalogo, leerEstadoDesdeURL, estadoAParametros } from '../core/catalog.js';
import { formatearPesos, textoAvisoDescuento } from '../core/format.js';
import { crearTarjetaPerfume } from '../ui/product-card.js';
import { iniciarBanner } from '../ui/banner.js';
import { iniciarEncabezado } from '../ui/header.js';
import { iniciarCarritoDesplegable } from '../ui/cart-dropdown.js';
import { iniciarTracking } from '../integrations/tracking.js';

const DEBOUNCE_BUSQUEDA_MS = 150;

function elementos() {
  return {
    buscador: document.querySelector('[data-buscador]'),
    grid: document.querySelector('[data-grid]'),
    conteo: document.querySelector('[data-conteo]'),
    sinResultados: document.querySelector('[data-sin-resultados]'),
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

function renderizarConteo(els, resultado) {
  if (resultado.total === 0) {
    els.conteo.textContent = '';
    return;
  }
  const inicio = (resultado.pagina - 1) * resultado.porPagina + 1;
  const fin = Math.min(resultado.pagina * resultado.porPagina, resultado.total);
  els.conteo.textContent = `Mostrando ${inicio}–${fin} de ${resultado.total} perfumes`;
}

function renderizarGrid(els, resultado, datos) {
  els.grid.textContent = '';
  els.sinResultados.hidden = resultado.total !== 0;
  els.grid.hidden = resultado.total === 0;
  // M13: la primera fila (4 tarjetas) carga de inmediato; el resto, al hacer scroll.
  resultado.items.forEach((perfume, i) => {
    els.grid.append(crearTarjetaPerfume(perfume, datos.config, datos.envases, { eager: i < 4 }));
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

  els.paginacion.append(crearEnlace('Anterior', resultado.pagina - 1, { deshabilitado: resultado.pagina === 1 }));
  for (let n = 1; n <= resultado.totalPaginas; n += 1) {
    els.paginacion.append(crearEnlace(String(n), n, { actual: n === resultado.pagina, ariaLabel: `Página ${n}` }));
  }
  els.paginacion.append(
    crearEnlace('Siguiente', resultado.pagina + 1, { deshabilitado: resultado.pagina === resultado.totalPaginas })
  );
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

    function renderizar(estado) {
      const resultado = obtenerPaginaCatalogo(datos.perfumes, estado);
      sincronizarControles(els, estado);
      renderizarConteo(els, resultado);
      renderizarGrid(els, resultado, datos);
      renderizarPaginacion(els, resultado, estado, cambiarPagina);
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
      els.grid.scrollIntoView({ block: 'start' });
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

    const estadoInicial = leerEstadoActual();
    renderizar(estadoInicial);

    if (new URLSearchParams(window.location.search).get('foco') === 'buscar') {
      els.buscador.focus();
    }
  });
}

iniciarCatalogo();
