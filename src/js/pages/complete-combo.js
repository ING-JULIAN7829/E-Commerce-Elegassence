// Página "Completar combo" (RN-07b): el cliente elige los envases de un combo que ya está en el
// carrito. Hasta que lo haga, el carrito y el checkout no dejan finalizar el pedido.
import { cargarDatosTienda } from '../core/config.js';
import { cargarCarrito, guardarCarrito, establecerEnvasesCombo, urlCompletarCombo } from '../core/cart.js';
import { calcularCarrito } from '../core/pricing.js';
import { obtenerZona } from '../core/zone.js';
import { formatearPesos } from '../core/format.js';
import {
  crearEstadoEnvases,
  envasesCompletos,
  idsFinalesEnvases,
  sobrecostoElegido,
  renderizarEnvasesCombo,
} from '../ui/combo-envases.js';
import { nombreCombo } from '../core/combos.js';
import { iniciarBanner } from '../ui/banner.js';
import { iniciarEncabezado } from '../ui/header.js';
import { iniciarCarritoDesplegable } from '../ui/cart-dropdown.js';
import { mostrarToast } from '../ui/toast.js';
import { iniciarTracking } from '../integrations/tracking.js';

function crear(etiqueta, props = {}, hijos = []) {
  const el = document.createElement(etiqueta);
  for (const [clave, valor] of Object.entries(props)) {
    if (clave === 'texto') el.textContent = valor;
    else if (clave.includes('-') || clave === 'role') el.setAttribute(clave, valor);
    else el[clave] = valor;
  }
  for (const hijo of hijos) if (hijo) el.append(hijo);
  return el;
}

export function iniciarCompletarCombo(raiz = document) {
  iniciarTracking();
  iniciarBanner(raiz);
  iniciarEncabezado(raiz);
  iniciarCarritoDesplegable(raiz);

  const panel = raiz.querySelector('[data-completar-panel]');
  const cuerpo = raiz.querySelector('[data-completar-cuerpo]');
  const vacio = raiz.querySelector('[data-completar-vacio]');
  if (!panel || !cuerpo || !vacio) return;

  cargarDatosTienda().then((datos) => {
    const { combos, perfumes, envases, config } = datos;
    const combosPorId = new Map(combos.map((c) => [c.id, c]));
    const perfumesPorId = new Map(perfumes.map((p) => [p.id, p]));

    function incompletos() {
      return calcularCarrito(cargarCarrito().lineas, obtenerZona(), datos).combosIncompletos;
    }

    function mostrarVacio(titulo, texto) {
      panel.hidden = true;
      vacio.hidden = false;
      vacio.querySelector('[data-completar-vacio-titulo]').textContent = titulo;
      vacio.querySelector('[data-completar-vacio-texto]').textContent = texto;
    }

    const clavePedida = new URLSearchParams(window.location.search).get('linea');
    const pendientes = incompletos();
    const key = pendientes.includes(clavePedida) ? clavePedida : pendientes[0];
    const linea = cargarCarrito().lineas.find((l) => l.key === key);
    const combo = linea ? combosPorId.get(linea.comboId) : null;

    if (!linea || !combo) {
      if (clavePedida && !pendientes.length) {
        mostrarVacio('Este combo ya está completo', 'Ya elegiste los envases. Puedes finalizar tu pedido.');
      } else if (!cargarCarrito().lineas.length) {
        mostrarVacio('Tu carrito está vacío', 'Agrega un combo para elegir sus envases.');
        vacio.querySelector('[data-completar-ir-pedido]').hidden = true;
      } else {
        mostrarVacio('No hay combos por completar', 'Todos los combos de tu carrito ya tienen sus envases.');
      }
      return;
    }

    panel.hidden = false;
    const estado = crearEstadoEnvases();
    const nombresFragancias = linea.fragancias.map((id) => perfumesPorId.get(id)?.nombre ?? id);

    function pintar(focoId) {
      cuerpo.textContent = '';
      const completo = envasesCompletos(combo, estado, envases);
      const sobrecosto = sobrecostoElegido(combo, estado, envases);

      const lista = crear(
        'ol',
        { className: 'completar-fragancias' },
        combo.espacios.map((tamano, i) =>
          crear('li', {}, [
            crear('span', { className: 'completar-fragancias__nombre', texto: nombresFragancias[i] }),
            crear('span', { className: 'completar-fragancias__tamano', texto: `${tamano} ml` }),
          ])
        )
      );

      const total = (combo.precio + sobrecosto) * linea.cantidad;
      const botonGuardar = crear('button', { type: 'button', className: 'boton boton--claro', texto: 'Guardar envases y continuar' });
      botonGuardar.disabled = !completo;
      botonGuardar.addEventListener('click', () => {
        if (!envasesCompletos(combo, estado, envases)) return;
        const actualizado = establecerEnvasesCombo(
          cargarCarrito(),
          linea.key,
          idsFinalesEnvases(combo, estado, envases),
          config.carrito?.maxCantidadPorLinea ?? 10
        );
        guardarCarrito(actualizado);
        document.dispatchEvent(new CustomEvent('eg:cart-changed'));
        mostrarToast('Envases guardados');
        const siguiente = incompletos()[0];
        window.location.assign(siguiente ? urlCompletarCombo(siguiente) : '/finalizar-pedido/');
      });

      cuerpo.append(
        crear('h3', { className: 'combos-panel__nombre', texto: `${nombreCombo(combo)}${linea.cantidad > 1 ? ` × ${linea.cantidad}` : ''}` }),
        crear('p', { className: 'combos-panel__descripcion', texto: 'Fragancias de tu combo:' }),
        lista,
        renderizarEnvasesCombo({ combo, envases, estado, nombresFragancias, alCambiar: pintar }),
        crear('div', { className: 'combos-resumen' }, [
          crear('div', { className: 'combos-resumen__fila' }, [
            crear('span', { texto: 'Precio del combo' }),
            crear('span', { texto: formatearPesos(combo.precio) }),
          ]),
          sobrecosto > 0
            ? crear('div', { className: 'combos-resumen__fila' }, [
                crear('span', { texto: 'Envases con costo adicional' }),
                crear('span', { texto: `+ ${formatearPesos(sobrecosto)}` }),
              ])
            : null,
          crear('div', { className: 'combos-resumen__fila combos-resumen__total' }, [
            crear('span', { texto: 'Total' }),
            crear('span', { texto: formatearPesos(total) }),
          ]),
        ]),
        crear('p', {
          className: 'combos-panel__error-general',
          role: 'status',
          texto: completo ? '' : 'Elige el envase en cada grupo para continuar.',
        }),
        botonGuardar,
        crear('a', { className: 'completar-volver', href: '/combos/', texto: 'Seguir comprando' })
      );
      if (focoId) cuerpo.querySelector(`[data-foco="${focoId}"]`)?.focus();
    }

    pintar();
  });
}

iniciarCompletarCombo();
