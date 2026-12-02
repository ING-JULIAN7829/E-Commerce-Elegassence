// Página Detalle (06-detalle.md): interacción de tamaño/envase/cantidad/agregar (DE-03),
// galería (DE-01) y barra fija móvil (DE-04). El contenido (notas, descripción,
// relacionados, SEO) ya lo pintó el build; este script solo agrega interactividad.
import { cargarConfig } from '../core/config.js';
import { crearImagen } from '../core/imagen.js';
import { cargarDatosTienda } from '../core/config.js';
import { sugerirAleatorios } from '../core/sugerencias.js';
import { crearTarjetaPerfume } from '../ui/product-card.js';
import { renderAlLlegar } from '../ui/skeleton.js';
import { agregarLineaPerfume, cargarCarrito, guardarCarrito } from '../core/cart.js';
import { formatearPesos, textoAvisoDescuento, IMAGENES_PERFUME_DEFECTO } from '../core/format.js';
import { iniciarBanner } from '../ui/banner.js';
import { iniciarEncabezado } from '../ui/header.js';
import { iniciarCarritoDesplegable } from '../ui/cart-dropdown.js';
import { mostrarToast } from '../ui/toast.js';
import { nombreCombo, buscarComboPorSlug } from '../core/combos.js';
import { envasesIncluidosCombo } from '../core/pricing.js';
import { leerEnCurso, guardarEnCurso } from '../core/combo-en-curso.js';
import { iniciarTracking } from '../integrations/tracking.js';

const CANTIDAD_MIN = 1;
const CANTIDAD_MAX = 10;

// Galería (DE-01): la foto grande siempre muestra una imagen del perfume (o la imagen por
// defecto) salvo cuando el cliente elige un envase concreto: entonces muestra ese envase.
// Las flechas y las miniaturas recorren las fotos del perfume y sacan del modo "envase".
function iniciarGaleria(raiz) {
  const contenedor = raiz.querySelector('[data-galeria]');
  const principal = raiz.querySelector('[data-galeria-principal]');
  if (!contenedor || !principal) return { mostrarEnvase() {}, restaurar() {} };

  let imagenes = [];
  try {
    imagenes = JSON.parse(contenedor.dataset.imagenes ?? '[]');
  } catch {
    imagenes = [];
  }
  if (imagenes.length === 0) imagenes = IMAGENES_PERFUME_DEFECTO;

  const miniaturas = [...raiz.querySelectorAll('[data-miniatura]')];
  const botonPrev = raiz.querySelector('[data-galeria-prev]');
  const botonNext = raiz.querySelector('[data-galeria-next]');
  const alt = principal.querySelector('img')?.alt ?? '';
  let indice = 0;
  let mostrandoEnvase = false;

  function actualizarFlechas() {
    // Con una sola foto las flechas quedan inactivas, salvo para salir de la vista de un envase.
    const deshabilitar = imagenes.length < 2 && !mostrandoEnvase;
    if (botonPrev) botonPrev.disabled = deshabilitar;
    if (botonNext) botonNext.disabled = deshabilitar;
  }

  function mostrarFoto(nuevoIndice) {
    indice = ((nuevoIndice % imagenes.length) + imagenes.length) % imagenes.length;
    mostrandoEnvase = false;
    principal.classList.remove('detalle-galeria__principal--envase');
    principal.textContent = '';
    principal.append(crearImagen({ ruta: imagenes[indice], alt, width: 1200, height: 1200, cargar: 'eager' }));
    miniaturas.forEach((b, i) => b.setAttribute('aria-pressed', String(i === indice)));
    actualizarFlechas();
  }

  miniaturas.forEach((boton, i) => boton.addEventListener('click', () => mostrarFoto(i)));
  botonPrev?.addEventListener('click', () => mostrarFoto(mostrandoEnvase ? indice : indice - 1));
  botonNext?.addEventListener('click', () => mostrarFoto(mostrandoEnvase ? indice : indice + 1));
  actualizarFlechas();

  return {
    // Muestra en la foto grande la imagen del envase elegido (sin marcar ninguna miniatura).
    mostrarEnvase(foto) {
      if (!foto) return;
      // `foto` es el recuadro (<span>) de la tarjeta de envase: se copia su <picture>, no el recuadro,
      // que arrastraría su ancho fijo y su proporción y dejaría la imagen pequeña arriba a la izquierda.
      const origen = foto.matches('picture, img') ? foto.closest('picture') ?? foto : foto.querySelector('picture') ?? foto.querySelector('img');
      if (!origen) return;
      mostrandoEnvase = true;
      miniaturas.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      principal.classList.add('detalle-galeria__principal--envase');
      principal.textContent = '';
      const copia = origen.cloneNode(true);
      const imgCopia = copia.matches('img') ? copia : copia.querySelector('img');
      if (imgCopia) imgCopia.loading = 'eager'; // ya está a la vista: que cargue enseguida
      principal.append(copia);
      actualizarFlechas();
    },
    // Vuelve a la foto del perfume que se estaba viendo (al cambiar de tamaño).
    restaurar() {
      mostrarFoto(indice);
    },
  };
}

function iniciarCantidad(raiz) {
  const valor = raiz.querySelector('[data-cantidad-valor]');
  const menos = raiz.querySelector('[data-cantidad-menos]');
  const mas = raiz.querySelector('[data-cantidad-mas]');
  if (!valor) return { obtener: () => 1 };
  let cantidad = CANTIDAD_MIN;
  function pintar() {
    valor.textContent = String(cantidad);
    menos.disabled = cantidad <= CANTIDAD_MIN;
    mas.disabled = cantidad >= CANTIDAD_MAX;
  }
  menos?.addEventListener('click', () => {
    cantidad = Math.max(CANTIDAD_MIN, cantidad - 1);
    pintar();
  });
  mas?.addEventListener('click', () => {
    cantidad = Math.min(CANTIDAD_MAX, cantidad + 1);
    pintar();
  });
  pintar();
  return { obtener: () => cantidad };
}

function iniciarTamanoYEnvase(raiz, perfume, config, galeria) {
  const botonesTamano = [...raiz.querySelectorAll('.detalle-tamano')];
  const secciones = [...raiz.querySelectorAll('[data-tamano-contenido]')];
  const precioActual = raiz.querySelector('[data-precio-actual]');
  const precioRegularActual = raiz.querySelector('[data-precio-regular-actual]');
  const precioRegularSr = raiz.querySelector('[data-precio-regular-sr]');
  const botonWhatsapp = raiz.querySelector('[data-whatsapp-boton]');

  let tamanoElegido = 30;

  function seccionDe(tamano) {
    return secciones.find((s) => s.dataset.tamanoContenido === String(tamano));
  }

  function envaseElegidoEnSeccion(seccion) {
    if (!seccion) return null;
    if (seccion.dataset.envaseUnico) return seccion.dataset.envaseUnico;
    const marcado = seccion.querySelector('.detalle-envase[aria-checked="true"]');
    return marcado?.dataset.envaseId ?? seccion.querySelector('.detalle-envase')?.dataset.envaseId ?? null;
  }

  function actualizarWhatsapp() {
    if (!botonWhatsapp) return;
    const texto = `Hola, quiero preguntar por ${perfume.nombre} (${tamanoElegido} ml).`;
    botonWhatsapp.href = `https://wa.me/${config.whatsapp.pedidos}?text=${encodeURIComponent(texto)}`;
  }

  function seleccionarTamano(tamano) {
    tamanoElegido = tamano;
    const boton = botonesTamano.find((b) => Number(b.dataset.tamano) === tamano);
    botonesTamano.forEach((b) => b.setAttribute('aria-pressed', String(b === boton)));
    secciones.forEach((s) => {
      s.hidden = s.dataset.tamanoContenido !== String(tamano);
    });
    if (boton) {
      precioActual.textContent = formatearPesos(Number(boton.dataset.precioDescuento));
      const regular = formatearPesos(Number(boton.dataset.precioRegular));
      precioRegularActual.textContent = regular;
      if (precioRegularSr) precioRegularSr.textContent = `Precio regular ${regular}`;
    }
    actualizarWhatsapp();
  }

  botonesTamano.forEach((boton) => {
    boton.addEventListener('click', () => {
      seleccionarTamano(Number(boton.dataset.tamano));
      galeria.restaurar();
    });
  });

  secciones.forEach((seccion) => {
    seccion.querySelectorAll('.detalle-envase').forEach((envaseBtn) => {
      envaseBtn.addEventListener('click', () => {
        seccion.querySelectorAll('.detalle-envase').forEach((b) => b.setAttribute('aria-checked', String(b === envaseBtn)));
        galeria.mostrarEnvase(envaseBtn.querySelector('.detalle-envase__foto'));
      });
    });
  });

  const paramTamano = Number(new URLSearchParams(window.location.search).get('tamano'));
  seleccionarTamano([30, 50, 100].includes(paramTamano) ? paramTamano : 30);

  return {
    obtenerTamano: () => tamanoElegido,
    obtenerEnvase: () => envaseElegidoEnSeccion(seccionDe(tamanoElegido)),
  };
}

function iniciarBarraFija(raiz) {
  const original = raiz.querySelector('[data-agregar-carrito]');
  const barra = raiz.querySelector('[data-barra-fija]');
  if (!original || !barra || typeof IntersectionObserver === 'undefined') return;
  const observador = new IntersectionObserver(
    ([entrada]) => {
      barra.hidden = entrada.isIntersecting;
    },
    { threshold: 0 }
  );
  observador.observe(original);
}

export function iniciarDetalle(raiz = document) {
  iniciarTracking();
  iniciarBanner(raiz);
  iniciarEncabezado(raiz);
  iniciarCarritoDesplegable(raiz);

  const datosPerfume = raiz.querySelector('[data-precio-actual]');
  if (!datosPerfume) return;

  const galeria = iniciarGaleria(raiz);
  const cantidadCtrl = iniciarCantidad(raiz);

  const nombrePerfume = raiz.querySelector('.detalle-info__nombre')?.dataset.nombre ?? '';
  const perfumeIdMatch = window.location.pathname.match(/\/perfume\/([^/]+)\//);
  const perfumeId = perfumeIdMatch ? perfumeIdMatch[1] : '';

  // Modo combo: se llega desde "Armar tu combo" con ?combo={slug}. El botón agrega el perfume al combo en
  // armado (no al carrito) y regresa al armador. Se decide ya, antes de cargar datos, para que un clic
  // temprano nunca agregue el perfume suelto al carrito.
  const slugCombo = new URLSearchParams(window.location.search).get('combo');
  if (slugCombo) iniciarModoCombo(raiz, perfumeId, slugCombo);

  cargarConfig().then((config) => {
    const avisoEl = raiz.querySelector('[data-aviso-descuento]');
    if (avisoEl) avisoEl.textContent = textoAvisoDescuento(config);

    const seleccion = iniciarTamanoYEnvase(raiz, { nombre: nombrePerfume, id: perfumeId }, config, galeria);

    function agregarAlCarrito() {
      const envaseId = seleccion.obtenerEnvase();
      if (!envaseId) return;
      const actualizado = agregarLineaPerfume(
        cargarCarrito(),
        { perfumeId, tamano: seleccion.obtenerTamano(), envaseId, cantidad: cantidadCtrl.obtener() },
        config.carrito?.maxCantidadPorLinea ?? 10
      );
      guardarCarrito(actualizado);
      document.dispatchEvent(new CustomEvent('eg:cart-changed'));
      const foto = raiz.querySelector('.detalle-galeria__principal img');
      mostrarToast('Agregado al carrito', {
        miniatura: foto ? { src: foto.currentSrc || foto.src, alt: nombrePerfume } : null,
        verCarrito: true,
      });
    }

    if (!slugCombo) {
      raiz.querySelector('[data-agregar-carrito]')?.addEventListener('click', agregarAlCarrito);
      raiz.querySelector('[data-agregar-carrito-fijo]')?.addEventListener('click', agregarAlCarrito);
    }

    iniciarBarraFija(raiz);
  });

  iniciarRelacionados(raiz, perfumeId);
}

function iniciarModoCombo(raiz, perfumeId, slug) {
  const botones = [...raiz.querySelectorAll('[data-agregar-carrito], [data-agregar-carrito-fijo]')];
  const agotado = Boolean(botones[0]?.disabled); // el build los deja deshabilitados si el perfume está agotado
  botones.forEach((b) => {
    b.disabled = true; // hasta saber el estado del combo
  });
  cargarDatosTienda()
    .then(({ combos, envases }) => {
      const combo = buscarComboPorSlug(combos, slug);
      if (!combo) {
        // Enlace con un combo que no existe: se ve el detalle normal.
        botones.forEach((b) => {
          b.disabled = agotado;
        });
        return;
      }
      const urlArmador = `/combos/?combo=${encodeURIComponent(slug)}`;
      const guardado = leerEnCurso();
      const incluidos = envasesIncluidosCombo(combo, envases);
      const base = combo.espacios.map((_, i) => ({ perfumeId: null, envase: incluidos[i] }));
      const espacios =
        guardado && guardado.comboId === combo.id && guardado.espacios.length === base.length
          ? base.map((vacio, i) => ({ perfumeId: guardado.espacios[i]?.perfumeId ?? null, envase: guardado.espacios[i]?.envase ?? vacio.envase }))
          : base;
      const llenos = espacios.filter((e) => e.perfumeId).length;
      const yaEsta = espacios.some((e) => e.perfumeId === perfumeId);
      const lleno = llenos === espacios.length;

      raiz.querySelector('[data-detalle]')?.classList.add('detalle--modo-combo');
      const aviso = raiz.querySelector('[data-combo-aviso]');
      if (aviso) {
        aviso.hidden = false;
        aviso.querySelector('[data-combo-aviso-texto]').textContent = `Estás armando tu ${nombreCombo(combo)}: ${llenos} de ${espacios.length} fragancias elegidas.`;
        aviso.querySelector('[data-combo-volver]').href = urlArmador;
      }

      const texto = yaEsta ? 'Ya está en tu combo' : lleno ? 'Combo completo' : 'Agregar a mi combo';
      botones.forEach((b) => {
        b.textContent = texto;
        b.disabled = yaEsta || lleno || agotado;
      });
      if (yaEsta || lleno) return;

      const agregarAlCombo = () => {
        const libre = espacios.findIndex((e) => !e.perfumeId);
        if (libre === -1) return;
        espacios[libre].perfumeId = perfumeId;
        guardarEnCurso({ comboId: combo.id, espacios: espacios.map((e) => ({ perfumeId: e.perfumeId, envase: e.envase })) });
        window.location.href = urlArmador; // el armador retoma el combo guardado con la fragancia ya puesta
      };
      botones.forEach((b) => b.addEventListener('click', agregarAlCombo));
    })
    .catch(() => botones.forEach((b) => (b.disabled = agotado)));
}

// Relacionados (M06): 4 perfumes aleatorios, distintos en cada visita. Se sortean en el navegador al llegar a la
// sección (no en el build, o las 43 páginas quedarían siempre con los mismos). Primero los que comparten aroma
// principal o género; si no alcanzan, se completan al azar. Nunca el perfume actual ni repetidos.
function iniciarRelacionados(raiz, perfumeId) {
  const grid = raiz.querySelector('[data-relacionados-grid]');
  if (!grid || !perfumeId) return;
  cargarDatosTienda()
    .then(({ perfumes, config, envases }) => {
      renderAlLlegar(grid, () => {
        const actual = perfumes.find((p) => p.id === perfumeId);
        const elegidos = sugerirAleatorios({
          perfumes,
          cantidad: 4,
          excluir: [perfumeId],
          preferir: (p) => Boolean(actual) && (p.genero === actual.genero || p.aromas[0] === actual.aromas[0]),
        });
        for (const perfume of elegidos) grid.append(crearTarjetaPerfume(perfume, config, envases));
      });
    })
    .catch(() => grid.closest('[data-relacionados]')?.setAttribute('hidden', ''));
}

iniciarDetalle();
