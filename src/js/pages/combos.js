// Página Combos (07-combos.md): filtros, tarjetas, panel "Arma tu combo" y validación.
import { cargarDatosTienda } from '../core/config.js';
import {
  calcularAhorroCombo,
  obtenerComposicionCombo,
  generarDescripcionCombo,
  validarSeleccionCombo,
  resolverEnvasesCombo,
} from '../core/pricing.js';
import { crearEstadoEnvases, idsEnvasesDe, renderizarEnvasesCombo } from '../ui/combo-envases.js';
import { agregarLineaCombo, cargarCarrito, guardarCarrito } from '../core/cart.js';
import { formatearPesos, formatearPorcentaje } from '../core/format.js';
import { iniciarBanner } from '../ui/banner.js';
import { iniciarEncabezado } from '../ui/header.js';
import { iniciarCarritoDesplegable } from '../ui/cart-dropdown.js';
import { mostrarToast } from '../ui/toast.js';
import { iniciarTracking } from '../integrations/tracking.js';

const GRUPO_GENERO = { femenina: 'Mujer', masculina: 'Hombre', unisex: 'Unisex' };
const ORDEN_GRUPOS = ['Mujer', 'Hombre', 'Unisex'];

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

function ordenarPorNombre(perfumes) {
  return [...perfumes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

export function iniciarCombos(raiz = document) {
  iniciarTracking();
  iniciarBanner(raiz);
  iniciarEncabezado(raiz);
  iniciarCarritoDesplegable(raiz);

  const grid = raiz.querySelector('[data-grid]');
  const panelCuerpo = raiz.querySelector('[data-panel-cuerpo]');
  const chips = [...raiz.querySelectorAll('[data-chip]')];
  if (!grid || !panelCuerpo) return;

  cargarDatosTienda().then((datos) => {
    const { combos, perfumes, config, envases } = datos;
    const combosOrdenados = [...combos].sort((a, b) => a.orden - b.orden);
    const perfumesDisponibles = perfumes.filter((p) => p.disponible !== false);

    const paramCombo = new URLSearchParams(window.location.search).get('combo');
    let comboElegidoId = combosOrdenados.some((c) => c.id === paramCombo) ? paramCombo : combosOrdenados[0]?.id;
    let filtro = 'todos';
    let seleccionFragancias = [];
    let erroresActuales = null;
    let estadoEnvases = crearEstadoEnvases(); // RN-07b: mismo envase para todas o uno por fragancia

    function reiniciarSeleccion() {
      const combo = combosOrdenados.find((c) => c.id === comboElegidoId);
      seleccionFragancias = combo ? combo.espacios.map(() => null) : [];
      erroresActuales = null;
      estadoEnvases = crearEstadoEnvases();
    }
    reiniciarSeleccion();

    function renderizarChips() {
      chips.forEach((chip) => chip.setAttribute('aria-pressed', String(chip.dataset.chip === filtro)));
    }

    function combosFiltrados() {
      if (filtro === 'todos') return combosOrdenados;
      return combosOrdenados.filter((c) => obtenerComposicionCombo(c).categoria === filtro);
    }

    function renderizarTarjetaCombo(combo) {
      const { etiqueta } = obtenerComposicionCombo(combo);
      const { porSeparado, ahorro, porcentaje } = calcularAhorroCombo(combo, config);
      const elegido = combo.id === comboElegidoId;

      const boton = crear('button', {
        type: 'button',
        className: 'boton boton--oscuro combo-tarjeta__boton',
        texto: elegido ? 'Combo elegido' : 'Elegir este combo',
      });
      boton.disabled = elegido;
      boton.addEventListener('click', () => elegirCombo(combo.id));

      return crear('article', { className: `combo-tarjeta${elegido ? ' combo-tarjeta--elegido' : ''}` }, [
        crear('div', { className: 'combo-tarjeta__imagen' }, [
          crear('span', { className: 'combo-tarjeta__insignia', texto: etiqueta }),
          crear('div', { className: 'ph', 'data-file': `img/combos/${combo.id}.webp` }),
        ]),
        crear('div', { className: 'combo-tarjeta__cuerpo' }, [
          crear('h2', { className: 'combo-tarjeta__nombre', texto: combo.nombre }),
          crear('p', { className: 'combo-tarjeta__descripcion', texto: generarDescripcionCombo(combo) }),
          crear('div', { className: 'combo-tarjeta__precios' }, [
            crear('span', { className: 'combo-tarjeta__precio', texto: formatearPesos(combo.precio) }),
            crear('s', { className: 'combo-tarjeta__tachado', texto: formatearPesos(porSeparado) }),
          ]),
          crear('span', {
            className: 'combo-tarjeta__ahorro',
            texto: `Ahorras ${formatearPesos(ahorro)} (${formatearPorcentaje(porcentaje)})`,
          }),
        ]),
        boton,
      ]);
    }

    function renderizarGrid() {
      grid.textContent = '';
      for (const combo of combosFiltrados()) grid.append(renderizarTarjetaCombo(combo));
    }

    function renderizarSelectorFragancia(combo, indice) {
      const tamano = combo.espacios[indice];
      const id = `combo-fragancia-${indice}`;
      const invalido = erroresActuales?.indices.includes(indice) ?? false;

      const select = crear('select', { id, 'aria-invalid': String(invalido) });
      if (invalido) select.setAttribute('aria-describedby', 'combo-error-general');
      select.append(crear('option', { value: '', texto: 'Elige una fragancia' }));
      for (const grupo of ORDEN_GRUPOS) {
        const deEseGrupo = ordenarPorNombre(perfumesDisponibles.filter((p) => GRUPO_GENERO[p.genero] === grupo));
        if (deEseGrupo.length === 0) continue;
        const optgroup = crear('optgroup', { label: grupo });
        for (const perfume of deEseGrupo) {
          optgroup.append(crear('option', { value: perfume.id, texto: perfume.nombre }));
        }
        select.append(optgroup);
      }
      select.value = seleccionFragancias[indice] ?? '';
      select.addEventListener('change', () => {
        seleccionFragancias[indice] = select.value || null;
        erroresActuales = null;
        renderizarPanel();
      });

      return crear('div', { className: 'combos-selector' }, [
        crear('label', { for: id, texto: `Fragancia ${indice + 1} · ${tamano} ml` }),
        select,
      ]);
    }

    function renderizarPanel(focoId) {
      panelCuerpo.textContent = '';
      const combo = combosOrdenados.find((c) => c.id === comboElegidoId);
      if (!combo) {
        panelCuerpo.append(crear('p', { className: 'combos-panel__vacio', texto: 'Elige un combo de la lista para escoger tus fragancias.' }));
        return;
      }
      const { porSeparado, ahorro } = calcularAhorroCombo(combo, config);
      const idsEnvases = idsEnvasesDe(combo, estadoEnvases, envases);
      const sobrecosto = resolverEnvasesCombo(combo, idsEnvases, envases).reduce((suma, e) => suma + e.sobrecosto, 0);

      const selectores = combo.espacios.map((_, i) => renderizarSelectorFragancia(combo, i));

      const errorGeneral = crear('p', {
        id: 'combo-error-general',
        className: 'combos-panel__error-general',
        role: 'alert',
      });
      if (erroresActuales) {
        errorGeneral.textContent =
          erroresActuales.tipo === 'faltantes'
            ? `Elige las ${combo.espacios.length} fragancias para agregar el combo.`
            : 'Cada fragancia del combo debe ser distinta.';
      }

      const botonAgregar = crear('button', { type: 'button', className: 'boton boton--claro', texto: 'Agregar combo al carrito' });
      botonAgregar.addEventListener('click', () => {
        const resultado = validarSeleccionCombo(seleccionFragancias);
        if (!resultado.valido) {
          erroresActuales = resultado;
          renderizarPanel();
          return;
        }
        const actualizado = agregarLineaCombo(
          cargarCarrito(),
          { comboId: combo.id, fragancias: [...seleccionFragancias], envases: idsEnvases, cantidad: 1 },
          config.carrito?.maxCantidadPorLinea ?? 10
        );
        guardarCarrito(actualizado);
        document.dispatchEvent(new CustomEvent('eg:cart-changed'));
        mostrarToast('Combo agregado al carrito');
        reiniciarSeleccion();
        renderizarPanel();
      });

      panelCuerpo.append(
        crear('h3', { className: 'combos-panel__nombre', texto: combo.nombre }),
        crear('p', { className: 'combos-panel__descripcion', texto: generarDescripcionCombo(combo) }),
        ...selectores,
        crear('p', { className: 'combos-panel__nota', texto: 'Cada fragancia del combo debe ser distinta.' }),
        renderizarEnvasesCombo({ combo, envases, estado: estadoEnvases, alCambiar: renderizarPanel }),
        crear('div', { className: 'combos-resumen' }, [
          crear('div', { className: 'combos-resumen__fila' }, [
            crear('span', { texto: 'Por separado' }),
            crear('span', { className: 'combos-resumen__tachado', texto: formatearPesos(porSeparado) }),
          ]),
          crear('div', { className: 'combos-resumen__fila' }, [
            crear('span', { texto: 'Ahorras' }),
            crear('span', { texto: formatearPesos(ahorro) }),
          ]),
          sobrecosto > 0
            ? crear('div', { className: 'combos-resumen__fila' }, [
                crear('span', { texto: 'Envases con costo adicional' }),
                crear('span', { texto: `+ ${formatearPesos(sobrecosto)}` }),
              ])
            : null,
          crear('div', { className: 'combos-resumen__fila combos-resumen__total' }, [
            crear('span', { texto: 'Total del combo' }),
            crear('span', { texto: formatearPesos(combo.precio + sobrecosto) }),
          ]),
        ]),
        errorGeneral,
        botonAgregar
      );
      if (focoId) panelCuerpo.querySelector(`[data-foco="${focoId}"]`)?.focus();
    }

    function elegirCombo(comboId) {
      comboElegidoId = comboId;
      reiniciarSeleccion();
      renderizarGrid();
      renderizarPanel();
      const panel = raiz.querySelector('[data-panel]');
      const primerSelect = panelCuerpo.querySelector('select');
      const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      panel?.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth', block: 'start' });
      primerSelect?.focus();
    }

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        filtro = chip.dataset.chip;
        renderizarChips();
        renderizarGrid();
      });
    });

    renderizarChips();
    renderizarGrid();
    renderizarPanel();
  });
}

iniciarCombos();
