// Página Combos (M08 + M11): paso 1 = elegir combo; paso 2 = armador con lista de fragancias y panel fijo.
// - El envase se elige dentro del armador (el incluido va preseleccionado).
// - El armado en curso se guarda 7 días en localStorage (`elegassence.comboEnCurso`).
// - `combos.html?combo={slug}` abre directo el armador de ese combo (slug de temporada o de marca).
import { crearFotoCombo } from '../ui/combo-foto.js';
import { crearImagen, rutaBase } from '../core/imagen.js';
import { cargarDatosTienda } from '../core/config.js';
import { obtenerComposicionCombo, validarLineaCombo, envasesIncluidosCombo, calcularAhorroCombo } from '../core/pricing.js';
import { nombreCombo, buscarComboPorSlug } from '../core/combos.js';
import { buscarPerfumes } from '../core/busqueda.js';
import { agregarLineaCombo, cargarCarrito, guardarCarrito } from '../core/cart.js';
import { formatearPesos, nombreInspirado, imagenesDePerfume } from '../core/format.js';
import { iniciarBanner } from '../ui/banner.js';
import { iniciarEncabezado } from '../ui/header.js';
import { iniciarCarritoDesplegable } from '../ui/cart-dropdown.js';
import { mostrarToast } from '../ui/toast.js';
import { duracionMs } from '../ui/motion.js';
import { iniciarTracking } from '../integrations/tracking.js';

const CLAVE_EN_CURSO = 'elegassence.comboEnCurso';
const VIGENCIA_MS = 7 * 24 * 60 * 60 * 1000;
const ENFOCABLES = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
const GENEROS = [
  ['todos', 'Todos'],
  ['femenina', 'Mujer'],
  ['masculina', 'Hombre'],
  ['unisex', 'Unisex'],
];
const AROMAS = [
  ['floral', 'Floral'],
  ['amaderado', 'Amaderado'],
  ['fresco', 'Fresco'],
  ['dulce', 'Dulce'],
  ['especiado', 'Especiado'],
];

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

const reducido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const esMovil = () => window.matchMedia('(max-width: 1023px)').matches;
// Fragancias por página en el armador: 8 en pantalla grande, 5 en celular (filas más altas con el botón).
const porPaginaLista = () => (esMovil() ? 5 : 8);

// ---- Persistencia (todo acceso con try/catch: si falla, el armador funciona igual sin guardar) ----
function leerEnCurso() {
  try {
    const crudo = localStorage.getItem(CLAVE_EN_CURSO);
    if (!crudo) return null;
    const dato = JSON.parse(crudo);
    if (!dato || typeof dato.comboId !== 'string' || !Array.isArray(dato.espacios)) return null;
    if (!Number.isFinite(dato.guardadoEn) || Date.now() - dato.guardadoEn > VIGENCIA_MS) {
      borrarEnCurso(); // venció (7 días): se arranca de cero
      return null;
    }
    return dato;
  } catch {
    return null;
  }
}
function guardarEnCurso(dato) {
  try {
    localStorage.setItem(CLAVE_EN_CURSO, JSON.stringify({ ...dato, guardadoEn: Date.now() }));
  } catch {
    /* sin almacenamiento: el armador sigue funcionando */
  }
}
function borrarEnCurso() {
  try {
    localStorage.removeItem(CLAVE_EN_CURSO);
  } catch {
    /* nada */
  }
}

// ---- URL: se conservan utm_* y fbclid (y cualquier otro parámetro) al cambiar solo `combo` ----
function ponerComboEnURL(slug) {
  try {
    const url = new URL(window.location.href);
    if (slug) url.searchParams.set('combo', slug);
    else url.searchParams.delete('combo');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  } catch {
    /* nada */
  }
}

export function iniciarCombos(raiz = document) {
  iniciarTracking();
  iniciarBanner(raiz);
  iniciarEncabezado(raiz);
  iniciarCarritoDesplegable(raiz);

  const q = (sel) => raiz.querySelector(sel);
  const paso1 = q('[data-paso1]');
  const grid = q('[data-grid]');
  const armador = q('[data-armador]');
  if (!paso1 || !grid || !armador) return;
  const cabeceraArmador = q('[data-armador-cabecera]');
  const botonCambiar = q('[data-cambiar-combo]');
  const avisoRetomado = q('[data-retomado]');
  const botonDeNuevo = q('[data-empezar-de-nuevo]');
  const buscar = q('[data-buscar]');
  const filtrosEl = q('[data-filtros]');
  const conteo = q('[data-conteo]');
  const paginacionLista = q('[data-paginacion-lista]');
  const listaEl = q('[data-fragancias]');
  const panel = q('[data-panel]');
  const panelCuerpo = q('[data-panel-cuerpo]');
  const panelTitulo = q('#armador-panel-titulo');
  const botonCerrarHoja = q('[data-cerrar-hoja]');
  const barra = q('[data-barra]');
  const botonBarra = q('[data-barra-boton]');
  const velo = q('[data-velo]');

  cargarDatosTienda().then((datos) => {
    const { combos, perfumes, config, envases, reglaCombos } = datos;
    const disponibles = perfumes.filter((p) => p.disponible !== false).sort((a, b) => a.orden - b.orden);
    const perfumePorId = new Map(perfumes.map((p) => [p.id, p]));
    const regla = reglaCombos || 'Cada fragancia del combo debe ser distinta.';
    const maxPorLinea = config.carrito?.maxCantidadPorLinea ?? 10;

    // Nombres de temporada: el título y la descripción se recalculan hoy (no con la fecha del build).
    const nombres = combos.map((c) => nombreCombo(c)).join(', ');
    document.title = `Combos de perfumes: ${nombres} · Elegassence`;
    document.querySelector('meta[name="description"]')?.setAttribute('content', `Siete combos con fragancias distintas: ${nombres}. Elige uno, escoge tus fragancias y agrégalo al carrito.`);

    let combo = null; // combo en armado
    let espacios = []; // [{ perfumeId|null, envase }]
    let filtroGenero = 'todos';
    const filtroAromas = new Set();
    let ultimoLlenado = -1;
    let paginaLista = 1;
    let errorPanel = '';

    // ------------------------------------------------------------------ paso 1
    function tarjetaCombo(c) {
      const { etiqueta } = obtenerComposicionCombo(c);
      const { porSeparado, ahorro } = calcularAhorroCombo(c, config);
      const boton = crear('button', { type: 'button', className: 'boton boton--oscuro combo-tarjeta__boton', texto: 'Armar este combo' });
      boton.setAttribute('aria-label', `Armar este combo: ${nombreCombo(c)}`);
      boton.addEventListener('click', () => abrirCombo(c, { desdeTarjeta: true }));
      return crear('article', { className: 'combo-tarjeta' }, [
        crear('div', { className: 'foto-producto combo-tarjeta__imagen' }, [crear('span', { className: 'combo-tarjeta__insignia', texto: etiqueta }), crearFotoCombo(c)]),
        crear('div', { className: 'combo-tarjeta__cuerpo' }, [
          crear('h2', { className: 'combo-tarjeta__nombre', texto: nombreCombo(c) }),
          crear('p', { className: 'combo-tarjeta__descripcion', texto: c.descripcion }),
          crear('div', { className: 'combo-tarjeta__precios' }, [
            crear('span', { className: 'combo-tarjeta__precio', texto: formatearPesos(c.precio) }),
            crear('s', { className: 'combo-tarjeta__tachado', texto: `Por separado ${formatearPesos(porSeparado)}` }),
          ]),
          c.lineaExtra ? crear('p', { className: 'combo-tarjeta__extra', texto: c.lineaExtra }) : null,
          crear('span', { className: 'combo-tarjeta__ahorro', texto: `Ahorras ${formatearPesos(ahorro)}` }),
        ]),
        boton,
      ]);
    }

    function renderizarPaso1() {
      grid.textContent = '';
      for (const c of combos) grid.append(tarjetaCombo(c)); // en el orden del archivo
    }

    // ------------------------------------------------------------------ estado del armado
    function nuevoEstado(c) {
      const incluidos = envasesIncluidosCombo(c, envases);
      return c.espacios.map((_, i) => ({ perfumeId: null, envase: incluidos[i] }));
    }

    function guardar() {
      if (!combo) return;
      if (espacios.every((e) => !e.perfumeId)) borrarEnCurso();
      else guardarEnCurso({ comboId: combo.id, espacios: espacios.map((e) => ({ perfumeId: e.perfumeId, envase: e.envase })) });
    }

    const llenos = () => espacios.filter((e) => e.perfumeId).length;
    const completo = () => espacios.length > 0 && llenos() === espacios.length;
    const envaseDe = (tamano, id) => (envases[String(tamano)] ?? []).find((e) => e.id === id);
    const sobrecostoTotal = () => espacios.reduce((suma, e, i) => suma + (envaseDe(combo.espacios[i], e.envase)?.sobrecosto ?? 0), 0);
    const totalCombo = () => combo.precio + sobrecostoTotal();

    function agregarFragancia(perfumeId) {
      const libre = espacios.findIndex((e) => !e.perfumeId);
      if (libre === -1 || espacios.some((e) => e.perfumeId === perfumeId)) return;
      espacios[libre].perfumeId = perfumeId;
      ultimoLlenado = libre;
      errorPanel = '';
      guardar();
      renderizarTodo();
    }

    function quitarFragancia(indice) {
      espacios[indice].perfumeId = null;
      ultimoLlenado = -1;
      errorPanel = '';
      guardar();
      renderizarTodo();
    }

    function elegirEnvase(indice, id) {
      espacios[indice].envase = id;
      guardar();
      renderizarPanel();
      renderizarBarra();
    }

    // ------------------------------------------------------------------ lista de fragancias
    function perfumesFiltrados() {
      let lista = disponibles;
      const texto = buscar.value.trim();
      if (texto) lista = buscarPerfumes(lista, texto);
      if (filtroGenero !== 'todos') lista = lista.filter((p) => p.genero === filtroGenero);
      if (filtroAromas.size > 0) lista = lista.filter((p) => p.aromas.some((a) => filtroAromas.has(a)));
      return lista;
    }

    function renderizarFiltros() {
      filtrosEl.textContent = '';
      for (const [valor, texto] of GENEROS) {
        const chip = crear('button', { type: 'button', className: 'armador__chip', texto });
        chip.setAttribute('aria-pressed', String(filtroGenero === valor));
        chip.addEventListener('click', () => {
          filtroGenero = valor;
          paginaLista = 1;
          renderizarFiltros();
          renderizarLista();
        });
        filtrosEl.append(chip);
      }
      for (const [valor, texto] of AROMAS) {
        const chip = crear('button', { type: 'button', className: 'armador__chip', texto });
        chip.setAttribute('aria-pressed', String(filtroAromas.has(valor)));
        chip.addEventListener('click', () => {
          if (filtroAromas.has(valor)) filtroAromas.delete(valor);
          else filtroAromas.add(valor);
          paginaLista = 1;
          renderizarFiltros();
          renderizarLista();
        });
        filtrosEl.append(chip);
      }
    }

    function filaFragancia(p) {
      const yaEsta = espacios.some((e) => e.perfumeId === p.id);
      const lleno = completo();
      const boton = crear('button', { type: 'button', className: 'boton boton--contorno armador__agregar', texto: yaEsta ? 'Ya está en tu combo' : lleno ? 'Combo completo' : 'Agregar' });
      boton.disabled = yaEsta || lleno;
      boton.setAttribute('aria-label', `${boton.textContent}: ${nombreInspirado(p.nombre)}`);
      boton.addEventListener('click', () => agregarFragancia(p.id));
      return crear('li', { className: 'armador__fila' }, [
        crear('span', { className: 'foto-producto foto-producto--mini armador__foto' }, [crearImagen({ ruta: imagenesDePerfume(p, config)[0], alt: '', width: 176, height: 176, sizes: '88px' })]),
        crear('div', { className: 'armador__fila-texto' }, [crear('strong', { texto: nombreInspirado(p.nombre) }), crear('small', { texto: p.casa })]),
        boton,
      ]);
    }

    function renderizarLista() {
      const lista = perfumesFiltrados();
      const porPagina = porPaginaLista();
      const totalPaginas = Math.max(1, Math.ceil(lista.length / porPagina));
      paginaLista = Math.min(Math.max(1, paginaLista), totalPaginas);
      listaEl.textContent = '';
      conteo.textContent = `${lista.length} ${lista.length === 1 ? 'fragancia' : 'fragancias'}`;
      if (lista.length === 0) {
        listaEl.append(crear('li', { className: 'armador__sin-resultados', texto: 'No encontramos fragancias con esa búsqueda.' }));
        renderizarPaginacionLista(1, 1);
        return;
      }
      const inicio = (paginaLista - 1) * porPagina;
      for (const p of lista.slice(inicio, inicio + porPagina)) listaEl.append(filaFragancia(p));
      renderizarPaginacionLista(paginaLista, totalPaginas);
    }

    function irAPaginaLista(n) {
      paginaLista = n;
      renderizarLista();
      const caja = listaEl.getBoundingClientRect();
      if (caja.top < 0) listaEl.scrollIntoView({ behavior: reducido() ? 'auto' : 'smooth', block: 'start' });
    }

    // Escritorio: números con "…"; celular: "Anterior · Página 2 de 5 · Siguiente".
    function renderizarPaginacionLista(pagina, total) {
      paginacionLista.textContent = '';
      if (total <= 1) return;
      const boton = (texto, destino, { actual = false, etiqueta } = {}) => {
        const b = crear('button', { type: 'button', texto });
        if (etiqueta) b.setAttribute('aria-label', etiqueta);
        if (actual) b.setAttribute('aria-current', 'page');
        b.disabled = destino < 1 || destino > total;
        b.addEventListener('click', () => irAPaginaLista(destino));
        return b;
      };
      const escritorio = crear('div', { className: 'armador__paginacion-escritorio' }, [boton('Anterior', pagina - 1)]);
      let previo = 0;
      for (let n = 1; n <= total; n += 1) {
        if (!(n === 1 || n === total || Math.abs(n - pagina) <= 1)) continue;
        if (n - previo > 1) escritorio.append(crear('span', { texto: '…', 'aria-hidden': 'true' }));
        escritorio.append(boton(String(n), n, { actual: n === pagina, etiqueta: `Página ${n}` }));
        previo = n;
      }
      escritorio.append(boton('Siguiente', pagina + 1));
      const celular = crear('div', { className: 'armador__paginacion-celular' }, [
        boton('Anterior', pagina - 1),
        crear('span', { className: 'armador__paginacion-estado', texto: `Página ${pagina} de ${total}` }),
        boton('Siguiente', pagina + 1),
      ]);
      paginacionLista.append(escritorio, celular);
    }

    // ------------------------------------------------------------------ panel del combo
    function selectorEnvase(indice, tamano) {
      const opciones = envases[String(tamano)] ?? [];
      const actual = espacios[indice].envase;
      if (opciones.length <= 1) {
        const unico = opciones[0];
        return crear('p', { className: 'armador__envase-fijo', texto: `Envase ${unico?.nombre ?? ''} · ${unico && unico.sobrecosto > 0 ? `+${formatearPesos(unico.sobrecosto)}` : 'Incluido'}` });
      }
      const grupo = crear('div', { className: 'armador__envases', role: 'radiogroup', 'aria-label': `Envase de la fragancia ${indice + 1}` });
      for (const e of opciones) {
        const marcado = e.id === actual;
        const foto = e.imagen
          ? crear('span', { className: 'foto-producto foto-producto--mini armador__envase-foto' }, [crearImagen({ ruta: e.imagen, alt: `Envase ${e.nombre} de ${tamano} ml`, width: 128, height: 128, sizes: '64px' })])
          : crear('span', { className: 'ph armador__envase-foto' });
        const boton = crear('button', { type: 'button', className: 'armador__envase', role: 'radio', 'aria-checked': String(marcado) }, [
          foto,
          crear('span', {}, [crear('span', { className: 'armador__envase-nombre', texto: e.nombre }), crear('span', { className: 'armador__envase-costo', texto: e.sobrecosto > 0 ? `+${formatearPesos(e.sobrecosto)}` : 'Incluido' })]),
        ]);
        boton.addEventListener('click', () => elegirEnvase(indice, e.id));
        grupo.append(boton);
      }
      return grupo;
    }

    function espacioPanel(indice) {
      const tamano = combo.espacios[indice];
      const lleno = Boolean(espacios[indice].perfumeId);
      const etiqueta = crear('span', { className: 'armador__espacio-tam', texto: `${tamano} ml` });
      if (!lleno) {
        return crear('li', { className: 'armador__espacio' }, [crear('div', { className: 'armador__espacio-fila' }, [etiqueta, crear('span', { className: 'armador__espacio-vacio', texto: 'Espacio libre' })])]);
      }
      const p = perfumePorId.get(espacios[indice].perfumeId);
      const quitar = crear('button', { type: 'button', className: 'armador__quitar', texto: '✕' });
      quitar.setAttribute('aria-label', `Quitar ${nombreInspirado(p.nombre)}`);
      quitar.addEventListener('click', () => quitarFragancia(indice));
      const item = crear('li', { className: `armador__espacio armador__espacio--lleno${indice === ultimoLlenado ? ' anima-escala' : ''}` }, [
        crear('div', { className: 'armador__espacio-fila' }, [
          etiqueta,
          crear('span', { className: 'foto-producto foto-producto--mini armador__espacio-foto' }, [crearImagen({ ruta: imagenesDePerfume(p, config)[0], alt: '', width: 136, height: 136, sizes: '68px' })]),
          crear('span', { className: 'armador__espacio-nombre', texto: nombreInspirado(p.nombre) }),
          quitar,
        ]),
        selectorEnvase(indice, tamano),
      ]);
      return item;
    }

    function renderizarPanel() {
      panelCuerpo.textContent = '';
      panelTitulo.textContent = nombreCombo(combo);
      const { porSeparado } = calcularAhorroCombo(combo, config);
      const sobre = sobrecostoTotal();
      const botonAgregar = crear('button', { type: 'button', className: 'boton boton--claro armador__agregar-combo', texto: 'Agregar combo al carrito' });
      botonAgregar.setAttribute('aria-disabled', String(!completo()));
      botonAgregar.addEventListener('click', () => {
        if (!completo()) {
          errorPanel = `Elige las ${espacios.length} fragancias para agregar el combo.`;
          renderizarPanel();
          return;
        }
        agregarAlCarrito();
      });
      panelCuerpo.append(
        crear('p', { className: 'armador__regla', texto: regla }), // la regla, una sola vez
        crear('ul', { className: 'armador__espacios' }, combo.espacios.map((_, i) => espacioPanel(i))),
        crear('dl', { className: 'armador__resumen' }, [
          crear('div', { className: 'armador__resumen-fila' }, [crear('dt', { texto: 'Combo' }), crear('dd', { texto: formatearPesos(combo.precio) })]),
          sobre > 0 ? crear('div', { className: 'armador__resumen-fila' }, [crear('dt', { texto: 'Envases' }), crear('dd', { texto: `+${formatearPesos(sobre)}` })]) : null,
          crear('div', { className: 'armador__resumen-fila' }, [crear('dt', { texto: 'Por separado' }), crear('dd', { className: 'armador__tachado', texto: formatearPesos(porSeparado) })]),
          crear('div', { className: 'armador__resumen-fila armador__total' }, [crear('dt', { texto: 'Total' }), crear('dd', { texto: formatearPesos(totalCombo()) })]),
        ]),
        crear('p', { className: 'armador__error', role: 'alert', texto: errorPanel }),
        botonAgregar
      );
    }

    function renderizarBarra() {
      barra.hidden = !(esMovil() && !armador.hidden);
      if (barra.hidden) return;
      const listo = completo();
      botonBarra.textContent = listo ? 'Combo listo · Ver detalle y agregar ▲' : `${llenos()} de ${espacios.length} elegidas · ${formatearPesos(totalCombo())} · Ver combo ▲`;
      botonBarra.classList.toggle('armador__barra-boton--listo', listo);
      botonBarra.setAttribute('aria-expanded', String(panel.classList.contains('is-abierta')));
    }

    function renderizarCabecera() {
      cabeceraArmador.textContent = '';
      const { porSeparado, ahorro } = calcularAhorroCombo(combo, config);
      cabeceraArmador.append(
        crear('div', { className: 'foto-producto armador__cabecera-foto' }, [combo.imagen ? crearImagen({ ruta: combo.imagen, alt: `Combo ${nombreCombo(combo)}`, width: 224, height: 224, sizes: '112px' }) : crear('span', { className: 'ph' })]),
        crear('div', { className: 'armador__cabecera-texto' }, [
          crear('h2', { className: 'armador__cabecera-nombre', texto: nombreCombo(combo) }),
          crear('p', { className: 'armador__cabecera-desc', texto: combo.descripcion }),
          crear('p', { className: 'armador__cabecera-precio', texto: `${formatearPesos(combo.precio)} · Ahorras ${formatearPesos(ahorro)} (por separado ${formatearPesos(porSeparado)})` }),
        ])
      );
    }

    function renderizarTodo() {
      renderizarLista();
      renderizarPanel();
      renderizarBarra();
    }

    // ------------------------------------------------------------------ hoja móvil (con foco atrapado)
    let focoPrevio = null;
    function abrirHoja() {
      if (!esMovil() || panel.classList.contains('is-abierta')) return;
      focoPrevio = document.activeElement;
      panel.classList.add('is-abierta');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      velo.hidden = false;
      panelTitulo.focus();
      document.addEventListener('keydown', teclasHoja);
      renderizarBarra();
    }
    function cerrarHoja({ devolverFoco = true } = {}) {
      if (!panel.classList.contains('is-abierta')) return;
      panel.classList.remove('is-abierta');
      panel.removeAttribute('role');
      panel.removeAttribute('aria-modal');
      velo.hidden = true;
      document.removeEventListener('keydown', teclasHoja);
      if (devolverFoco) (focoPrevio?.isConnected ? focoPrevio : botonBarra)?.focus();
      renderizarBarra();
    }
    function teclasHoja(evento) {
      if (evento.key === 'Escape') return cerrarHoja();
      if (evento.key !== 'Tab') return;
      const enfocables = [...panel.querySelectorAll(ENFOCABLES)].filter((el) => !el.closest('[hidden]'));
      if (enfocables.length === 0) return;
      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];
      if (evento.shiftKey && (document.activeElement === primero || document.activeElement === panelTitulo)) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    }
    // En celular la barra siempre abre el detalle del combo; ahí se revisa y se agrega al carrito.
    botonBarra.addEventListener('click', () => abrirHoja());
    botonCerrarHoja.addEventListener('click', () => cerrarHoja());
    velo.addEventListener('click', () => cerrarHoja());
    window.matchMedia('(max-width: 1023px)').addEventListener?.('change', () => {
      cerrarHoja({ devolverFoco: false });
      renderizarBarra();
      if (combo) renderizarLista();
    });

    // ------------------------------------------------------------------ transición entre pasos
    function mostrarPaso2() {
      renderizarCabecera();
      renderizarFiltros();
      renderizarTodo();
      armador.hidden = false;
      renderizarBarra();
      const iniciar = () => armador.scrollIntoView({ behavior: reducido() ? 'auto' : 'smooth', block: 'start' });
      requestAnimationFrame(iniciar);
    }

    // La tarjeta elegida pasa a ser la cabecera del armador (escala + fundido); las demás se repliegan.
    function abrirCombo(c, { desdeTarjeta = false, restaurar = null, retomado = false } = {}) {
      combo = c;
      espacios = restaurar ?? nuevoEstado(c);
      ultimoLlenado = -1;
      errorPanel = '';
      buscar.value = '';
      paginaLista = 1;
      filtroGenero = 'todos';
      filtroAromas.clear();
      avisoRetomado.hidden = !retomado;
      ponerComboEnURL(c.slugs?.[0] ?? c.id);
      if (desdeTarjeta && !reducido()) {
        paso1.classList.add('saliendo');
        setTimeout(() => {
          paso1.hidden = true;
          paso1.classList.remove('saliendo');
          mostrarPaso2();
        }, duracionMs(paso1) + 20);
      } else {
        paso1.hidden = true;
        mostrarPaso2();
      }
    }

    function volverAlPaso1() {
      cerrarHoja({ devolverFoco: false });
      borrarEnCurso();
      combo = null;
      espacios = [];
      ponerComboEnURL(null);
      armador.hidden = true;
      barra.hidden = true;
      paso1.hidden = false;
      if (!reducido()) paso1.classList.add('anima-aparecer');
      renderizarPaso1();
      paso1.scrollIntoView({ behavior: reducido() ? 'auto' : 'smooth', block: 'start' });
    }

    botonCambiar.addEventListener('click', () => {
      if (llenos() > 0 && !window.confirm('¿Cambiar de combo? Se borran las fragancias que ya elegiste.')) return;
      volverAlPaso1();
    });
    botonDeNuevo.addEventListener('click', () => {
      borrarEnCurso();
      abrirCombo(combo, { retomado: false });
    });

    // ------------------------------------------------------------------ agregar al carrito
    function agregarAlCarrito() {
      const fragancias = espacios.map((e) => e.perfumeId);
      const envasesElegidos = espacios.map((e) => e.envase);
      // Misma validación que usa el carrito al cargar: nunca entra un combo incompleto o repetido.
      const validacion = validarLineaCombo({ comboId: combo.id, fragancias, envases: envasesElegidos }, { combos, perfumes, envases });
      if (!validacion.valido) {
        errorPanel = validacion.motivo === 'repetidas' ? regla : `Elige las ${espacios.length} fragancias para agregar el combo.`;
        renderizarPanel();
        return;
      }
      try {
        guardarCarrito(agregarLineaCombo(cargarCarrito(), { comboId: combo.id, fragancias, envases: envasesElegidos, cantidad: 1 }, maxPorLinea));
      } catch {
        errorPanel = 'No pudimos agregar el combo. Revisa tus fragancias e inténtalo de nuevo.';
        renderizarPanel();
        return;
      }
      document.dispatchEvent(new CustomEvent('eg:cart-changed'));
      const nombre = nombreCombo(combo);
      mostrarToast('Combo agregado al carrito', { miniatura: combo.imagen ? { src: `/${rutaBase(combo.imagen)}.jpg`, alt: `Combo ${nombre}` } : null, verCarrito: true });
      document.dispatchEvent(new CustomEvent('eg:abrir-carrito'));
      cerrarHoja({ devolverFoco: false });
      borrarEnCurso();
      volverAlPaso1();
    }

    // ------------------------------------------------------------------ buscador
    let temporizador = null;
    buscar.addEventListener('input', () => {
      clearTimeout(temporizador);
      temporizador = setTimeout(() => {
        paginaLista = 1;
        renderizarLista();
      }, 120);
    });

    // ------------------------------------------------------------------ arranque
    function restaurarGuardado(c, guardado) {
      // Si un perfume guardado ya no existe, se descarta solo ese espacio.
      const base = nuevoEstado(c);
      return base.map((vacio, i) => {
        const g = guardado.espacios[i];
        const valido = g && perfumePorId.has(g.perfumeId) && perfumePorId.get(g.perfumeId).disponible !== false;
        const envaseValido = g && (envases[String(c.espacios[i])] ?? []).some((e) => e.id === g.envase);
        return { perfumeId: valido ? g.perfumeId : null, envase: envaseValido ? g.envase : vacio.envase };
      });
    }

    function preguntarCual(guardadoCombo, enlaceCombo) {
      return new Promise((resolver) => {
        const dialogo = crear('dialog', { className: 'combos-dialogo' });
        const seguir = crear('button', { type: 'button', className: 'boton boton--oscuro', texto: `Seguir con ${nombreCombo(guardadoCombo)}` });
        const empezar = crear('button', { type: 'button', className: 'boton boton--contorno', texto: `Empezar ${nombreCombo(enlaceCombo)}` });
        dialogo.append(
          crear('p', { texto: `Tienes un ${nombreCombo(guardadoCombo)} a medio armar. ¿Sigues con ese o empiezas ${nombreCombo(enlaceCombo)}?` }),
          crear('div', { className: 'combos-dialogo__botones' }, [seguir, empezar])
        );
        const cerrar = (valor) => {
          dialogo.close?.();
          dialogo.remove();
          resolver(valor);
        };
        seguir.addEventListener('click', () => cerrar('guardado'));
        empezar.addEventListener('click', () => cerrar('enlace'));
        dialogo.addEventListener('cancel', (e) => {
          e.preventDefault();
          cerrar('guardado');
        });
        document.body.append(dialogo);
        if (dialogo.showModal) dialogo.showModal();
        else dialogo.setAttribute('open', '');
        seguir.focus();
      });
    }

    async function arrancar() {
      renderizarPaso1();
      const paramSlug = new URLSearchParams(window.location.search).get('combo');
      const delEnlace = buscarComboPorSlug(combos, paramSlug);
      const guardado = leerEnCurso();
      const comboGuardado = guardado ? combos.find((c) => c.id === guardado.comboId) : null;
      if (guardado && !comboGuardado) borrarEnCurso(); // el combo ya no existe: se descarta todo
      const hayAvance = Boolean(comboGuardado) && guardado.espacios.some((e) => e && e.perfumeId);

      if (delEnlace) {
        if (comboGuardado && comboGuardado.id === delEnlace.id) {
          const r = restaurarGuardado(delEnlace, guardado);
          return abrirCombo(delEnlace, { restaurar: r, retomado: r.some((e) => e.perfumeId) });
        }
        if (hayAvance) {
          const eleccion = await preguntarCual(comboGuardado, delEnlace);
          if (eleccion === 'guardado') return abrirCombo(comboGuardado, { restaurar: restaurarGuardado(comboGuardado, guardado), retomado: true });
          borrarEnCurso();
        }
        return abrirCombo(delEnlace);
      }
      if (comboGuardado && hayAvance) {
        const r = restaurarGuardado(comboGuardado, guardado);
        return abrirCombo(comboGuardado, { restaurar: r, retomado: r.some((e) => e.perfumeId) });
      }
      // Sin combo (o con un slug que no existe): se ve la grilla normal, sin errores.
      if (paramSlug) ponerComboEnURL(null);
    }
    arrancar();
  });
}

iniciarCombos();
