// M05 · Búsqueda en línea con resultados en vivo (header).
// Cerrado: solo la lupa. Abierto: un campo pequeño sobrepuesto (en móvil, una barra bajo el header) con
// un desplegable de hasta 6 resultados con miniatura. Sin overlay opaco y sin cambiar de página.
import { cargarDatosTienda } from '../core/config.js';
import { buscarPerfumes, normalizarTexto, MINIMO_CARACTERES } from '../core/busqueda.js';
import { sugerirAleatorios } from '../core/sugerencias.js';
import { crearImagen } from '../core/imagen.js';
import { formatearPesos, nombreInspirado, imagenesDePerfume } from '../core/format.js';
import { duracionMs } from './motion.js';

const DEBOUNCE_MS = 120;
const MAX_RESULTADOS = 6;
const AROMAS = ['floral', 'amaderado', 'fresco', 'dulce', 'especiado'];
const GENEROS = { mujer: 'femenina', mujeres: 'femenina', hombre: 'masculina', hombres: 'masculina', unisex: 'unisex' };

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

export function iniciarBusqueda(raiz = document) {
  const contenedor = raiz.querySelector('[data-busqueda]');
  if (!contenedor) return;
  const boton = contenedor.querySelector('[data-busqueda-boton]');
  const panel = contenedor.querySelector('[data-busqueda-panel]');
  const input = contenedor.querySelector('[data-busqueda-input]');
  const lista = contenedor.querySelector('[data-busqueda-lista]');
  const anuncio = contenedor.querySelector('[data-busqueda-anuncio]');

  let datos = null;
  let abierto = false;
  let sugerenciasApertura = [];
  let activa = -1;
  let temporizador = null;
  let cierre = null;
  const sugerenciasSinResultados = new Map(); // texto → sugerencias (no se reordenan con cada tecla)

  const opciones = () => [...lista.querySelectorAll('[role="option"]')];

  function marcarActiva(indice) {
    const ops = opciones();
    ops.forEach((op, i) => op.setAttribute('aria-selected', String(i === indice)));
    activa = indice;
    if (indice >= 0 && ops[indice]) {
      input.setAttribute('aria-activedescendant', ops[indice].id);
      ops[indice].scrollIntoView?.({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function fila(perfume, indice) {
    const { descuento } = datos.config.precios['30'];
    const nombre = nombreInspirado(perfume.nombre);
    const foto = crear('span', { className: 'foto-producto foto-producto--mini busqueda__foto' }, [
      crearImagen({ ruta: imagenesDePerfume(perfume, datos.config)[0], alt: '', width: 48, height: 48, sizes: '48px' }),
    ]);
    return crear('li', { id: `busqueda-op-${indice}`, className: 'busqueda__opcion', role: 'option', 'aria-selected': 'false' }, [
      crear('a', { href: `/perfume/${perfume.id}/`, tabIndex: -1 }, [
        foto,
        crear('span', { className: 'busqueda__texto' }, [
          crear('strong', { texto: nombre }),
          crear('small', { texto: perfume.casa }),
        ]),
        crear('span', { className: 'busqueda__precio', texto: `Desde ${formatearPesos(descuento)}` }),
      ]),
    ]);
  }

  function filaEnlace(texto, href, indice) {
    return crear('li', { id: `busqueda-op-${indice}`, className: 'busqueda__opcion busqueda__opcion--enlace', role: 'option', 'aria-selected': 'false' }, [
      crear('a', { href, tabIndex: -1, texto }),
    ]);
  }

  const encabezado = (texto, clase = '') => crear('li', { className: `busqueda__titulo ${clase}`.trim(), role: 'presentation', texto });

  function pintar(nodos, textoAnuncio) {
    lista.textContent = '';
    nodos.forEach((n) => lista.append(n));
    let i = 0;
    opciones().forEach((op) => {
      op.id = `busqueda-op-${i}`;
      i += 1;
    });
    lista.hidden = nodos.length === 0;
    input.setAttribute('aria-expanded', String(nodos.length > 0));
    marcarActiva(-1);
    if (anuncio) anuncio.textContent = textoAnuncio ?? '';
    lista.classList.remove('anima-lista');
    void lista.offsetWidth;
    lista.classList.add('anima-lista');
  }

  function pintarSugerenciasIniciales() {
    const nodos = [encabezado('Te pueden gustar'), ...sugerenciasApertura.map((p, i) => fila(p, i))];
    pintar(nodos, 'Te pueden gustar: 4 sugerencias');
  }

  function sugerenciasPara(texto) {
    if (sugerenciasSinResultados.has(texto)) return sugerenciasSinResultados.get(texto);
    const palabra = normalizarTexto(texto);
    const genero = GENEROS[palabra];
    const aroma = AROMAS.includes(palabra) ? palabra : null;
    const preferir = aroma ? (p) => p.aromas.includes(aroma) : genero ? (p) => p.genero === genero : () => false;
    const elegidas = sugerirAleatorios({ perfumes: datos.perfumes, cantidad: 3, preferir });
    // Con aroma o género, solo se sortean perfumes de ese grupo (el resto solo completa si no alcanzan).
    sugerenciasSinResultados.set(texto, elegidas);
    return elegidas;
  }

  function buscar() {
    if (!datos) return;
    const texto = input.value.trim();
    if (texto.length < MINIMO_CARACTERES) return pintarSugerenciasIniciales();
    const encontrados = buscarPerfumes(datos.perfumes, texto);
    if (encontrados.length === 0) {
      const sugeridas = sugerenciasPara(texto);
      const nodos = [
        encabezado('Fragancia no encontrada, mira estas opciones', 'busqueda__titulo--vacio'),
        ...sugeridas.map((p, i) => fila(p, i)),
        filaEnlace('Ver catálogo completo', '/catalogo/', sugeridas.length),
      ];
      return pintar(nodos, 'Fragancia no encontrada. Te mostramos 3 opciones.');
    }
    const visibles = encontrados.slice(0, MAX_RESULTADOS);
    const nodos = visibles.map((p, i) => fila(p, i));
    if (encontrados.length > MAX_RESULTADOS) {
      nodos.push(filaEnlace(`Ver los ${encontrados.length} resultados en el catálogo`, `/catalogo/?q=${encodeURIComponent(texto)}`, visibles.length));
    }
    pintar(nodos, `${encontrados.length} resultado${encontrados.length === 1 ? '' : 's'}`);
  }

  async function abrir() {
    if (abierto) return;
    abierto = true;
    clearTimeout(cierre);
    boton.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    void panel.offsetWidth;
    panel.classList.add('is-abierto');
    input.focus();
    try {
      datos ??= await cargarDatosTienda(); // el índice se carga solo la primera vez que se abre
    } catch {
      return;
    }
    // Cada apertura sortea 4 perfumes de todo el catálogo (sin presentarlos como más vendidos).
    sugerenciasApertura = sugerirAleatorios({ perfumes: datos.perfumes, cantidad: 4 });
    sugerenciasSinResultados.clear();
    buscar();
  }

  function cerrar({ devolverFoco = false } = {}) {
    if (!abierto) return;
    abierto = false;
    boton.setAttribute('aria-expanded', 'false');
    panel.classList.remove('is-abierto');
    cierre = setTimeout(() => {
      if (!abierto) panel.hidden = true;
    }, duracionMs(panel));
    if (devolverFoco) boton.focus();
  }

  boton.addEventListener('click', () => (abierto ? cerrar({ devolverFoco: true }) : abrir()));

  input.addEventListener('input', () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(buscar, DEBOUNCE_MS);
  });

  input.addEventListener('keydown', (evento) => {
    const ops = opciones();
    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      if (ops.length) marcarActiva((activa + 1) % ops.length);
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      if (ops.length) marcarActiva(activa <= 0 ? ops.length - 1 : activa - 1);
    } else if (evento.key === 'Enter') {
      evento.preventDefault();
      const destino = ops[activa]?.querySelector('a');
      if (destino) window.location.href = destino.href;
      else if (input.value.trim().length >= MINIMO_CARACTERES) window.location.href = `/catalogo/?q=${encodeURIComponent(input.value.trim())}`;
    } else if (evento.key === 'Escape') {
      evento.preventDefault();
      cerrar({ devolverFoco: true });
    }
  });

  // El clic en una fila navega; mousedown evita que el campo pierda el foco antes de tiempo.
  lista.addEventListener('mousedown', (evento) => evento.preventDefault());
  lista.addEventListener('click', (evento) => {
    const fila = evento.target.closest('[role="option"]');
    const enlace = fila?.querySelector('a');
    if (enlace && evento.target.closest('a') !== enlace) window.location.href = enlace.href;
  });

  document.addEventListener('click', (evento) => {
    if (abierto && !contenedor.contains(evento.target)) cerrar();
  });
  contenedor.addEventListener('focusout', (evento) => {
    // Al salir con el campo vacío, se repliega (si hay texto se queda abierto).
    if (abierto && !contenedor.contains(evento.relatedTarget) && input.value.trim() === '' && evento.relatedTarget) cerrar();
  });
  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && abierto && !contenedor.contains(document.activeElement)) cerrar();
  });
}
