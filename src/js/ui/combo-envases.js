// Envases de un combo (RN-07b), usados en la página "Completar combo": el cliente elige un envase
// para todas las fragancias de cada tamaño ("todos") o uno distinto para cada fragancia
// ("por-fragancia"). No hay envase preseleccionado: hay que elegir. Los espacios que tienen un
// único envase posible (30 ml) no se preguntan. El precio lo calcula core/pricing.js.
import { resolverEnvasesCombo, envasesPendientesCombo } from '../core/pricing.js';
import { formatearPesos } from '../core/format.js';

/** `porTamano` / `porEspacio` guardan solo lo que el cliente eligió (puede estar vacío). */
export function crearEstadoEnvases(inicial = {}) {
  return { modo: inicial.modo ?? 'todos', porTamano: { ...(inicial.porTamano ?? {}) }, porEspacio: [...(inicial.porEspacio ?? [])] };
}

/** Un id (o `undefined` si falta elegir) por espacio del combo, según el modo. */
export function elegidosPorEspacio(combo, estado) {
  return combo.espacios.map((tamano, i) => (estado.modo === 'todos' ? estado.porTamano[tamano] : estado.porEspacio[i]));
}

/** ¿Ya se eligió envase en todos los espacios que lo requieren? */
export function envasesCompletos(combo, estado, envases) {
  return envasesPendientesCombo(combo, elegidosPorEspacio(combo, estado), envases).length === 0;
}

/**
 * Ids finales de envase para guardar en el carrito, uno por espacio. Los espacios de envase
 * único toman ese envase. Solo se debe llamar cuando `envasesCompletos` es verdadero.
 */
export function idsFinalesEnvases(combo, estado, envases) {
  return resolverEnvasesCombo(combo, elegidosPorEspacio(combo, estado), envases).map((e) => e.id);
}

/** Sobrecosto total de lo elegido hasta ahora (lo pendiente suma 0). */
export function sobrecostoElegido(combo, estado, envases) {
  const elegidos = elegidosPorEspacio(combo, estado);
  const pendientes = envasesPendientesCombo(combo, elegidos, envases);
  return resolverEnvasesCombo(combo, elegidos, envases).reduce((suma, e, i) => suma + (pendientes.includes(i) ? 0 : e.sobrecosto), 0);
}

/** Cambia de modo conservando lo que el cliente ya había elegido. */
export function cambiarModoEnvases(combo, estado, nuevoModo) {
  if (nuevoModo === estado.modo) return;
  const actuales = elegidosPorEspacio(combo, estado);
  if (nuevoModo === 'por-fragancia') {
    estado.porEspacio = [...actuales];
  } else {
    estado.porTamano = {};
    combo.espacios.forEach((tamano, i) => {
      if (actuales[i] && !(tamano in estado.porTamano)) estado.porTamano[tamano] = actuales[i];
    });
  }
  estado.modo = nuevoModo;
}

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

function tarjetaEnvase(envase, elegido, alElegir, foco) {
  const nota = envase.incluido ? 'Incluido' : `+ ${formatearPesos(envase.sobrecosto)}`;
  const foto = envase.imagen
    ? crear('img', {
        className: 'combos-envase__foto',
        src: `/${envase.imagen}`,
        alt: '',
        width: envase.ancho,
        height: envase.alto,
        loading: 'lazy',
      })
    : crear('span', { className: 'ph combos-envase__foto', 'data-file': `img/envases/${envase.id}.webp` });
  const boton = crear(
    'button',
    { type: 'button', className: 'combos-envase', role: 'radio', 'aria-checked': String(elegido), 'data-foco': foco },
    [
      foto,
      crear('span', {}, [
        crear('span', { className: 'combos-envase__nombre', texto: envase.nombre }),
        crear('span', { className: 'combos-envase__costo', texto: nota }),
      ]),
    ]
  );
  boton.addEventListener('click', alElegir);
  return boton;
}

function grupoEnvases(etiqueta, opciones, idElegido, alElegir, clave) {
  const idEtiqueta = `combo-envase-${clave}`;
  return crear('div', { className: 'combos-envases__grupo' }, [
    crear('span', { id: idEtiqueta, className: 'combos-envases__etiqueta', texto: etiqueta }),
    crear(
      'div',
      { className: 'combos-envases__opciones', role: 'radiogroup', 'aria-labelledby': idEtiqueta },
      opciones.map((envase) => tarjetaEnvase(envase, envase.id === idElegido, () => alElegir(envase.id), `${clave}-${envase.id}`))
    ),
  ]);
}

/**
 * Sección "Envases" de la página Completar combo.
 * @param {{combo: any, envases: Record<string, any[]>, estado: ReturnType<typeof crearEstadoEnvases>,
 *          nombresFragancias?: string[], alCambiar: (focoId?: string) => void}} opciones
 *   `alCambiar` repinta la página y devuelve el foco al control usado.
 */
export function renderizarEnvasesCombo({ combo, envases, estado, nombresFragancias = [], alCambiar }) {
  const opcionesDe = (tamano) => envases[String(tamano)] ?? [];
  const conOpciones = (tamano) => opcionesDe(tamano).length > 1;
  const tamanos = [...new Set(combo.espacios)];
  const elegidos = elegidosPorEspacio(combo, estado);

  if (!tamanos.some(conOpciones)) {
    return crear('p', { className: 'combos-panel__nota', texto: 'Este combo no necesita elegir envases.' });
  }

  const hayRepetidos = tamanos.some((t) => conOpciones(t) && combo.espacios.filter((e) => e === t).length > 1);
  const hijos = [crear('legend', { className: 'combos-envases__titulo', texto: 'Envases' })];

  // El selector de modo solo tiene sentido si hay tamaños con varias fragancias y varios envases.
  if (hayRepetidos) {
    const modos = [
      ['todos', 'Mismo envase para todas'],
      ['por-fragancia', 'Elegir por fragancia'],
    ];
    hijos.push(
      crear(
        'div',
        { className: 'combos-envases__modos', role: 'radiogroup', 'aria-label': 'Cómo elegir los envases' },
        modos.map(([valor, texto]) => {
          const boton = crear('button', {
            type: 'button',
            className: 'combos-envases__modo',
            role: 'radio',
            'aria-checked': String(estado.modo === valor),
            'data-foco': `modo-${valor}`,
            texto,
          });
          boton.addEventListener('click', () => {
            cambiarModoEnvases(combo, estado, valor);
            alCambiar(`modo-${valor}`);
          });
          return boton;
        })
      )
    );
  }

  if (estado.modo === 'todos') {
    for (const tamano of tamanos.filter(conOpciones)) {
      const cuantas = combo.espacios.filter((e) => e === tamano).length;
      const etiqueta = cuantas > 1 ? `Envase para tus ${cuantas} fragancias de ${tamano} ml` : `Envase de ${tamano} ml`;
      hijos.push(
        grupoEnvases(etiqueta, opcionesDe(tamano), estado.porTamano[tamano], (id) => {
          estado.porTamano[tamano] = id;
          alCambiar(`t${tamano}-${id}`);
        }, `t${tamano}`)
      );
    }
  } else {
    combo.espacios.forEach((tamano, i) => {
      if (!conOpciones(tamano)) return;
      const nombre = nombresFragancias[i] ? ` · ${nombresFragancias[i]}` : '';
      hijos.push(
        grupoEnvases(`Fragancia ${i + 1} · ${tamano} ml${nombre}`, opcionesDe(tamano), elegidos[i], (id) => {
          estado.porEspacio[i] = id;
          alCambiar(`f${i}-${id}`);
        }, `f${i}`)
      );
    });
  }
  return crear('fieldset', { className: 'combos-envases' }, hijos);
}
