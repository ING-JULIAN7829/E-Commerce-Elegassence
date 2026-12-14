import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { construirPedido, generarPedidoId, normalizarCelular, fechaISOBogota, PagoInvalidoError } from '../src/js/integrations/order.js';
import { enviarPedidoAWebhook, esperarEnvio } from '../src/js/integrations/webhook.js';
import { construirMensajeWhatsApp, construirURLWhatsApp } from '../src/js/integrations/whatsapp.js';
import { listaDeCombos, nombreCombo } from '../src/js/core/combos.js';

const raizProyecto = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raizDatos = path.join(raizProyecto, 'src', 'data');
const leer = (archivo) => JSON.parse(readFileSync(path.join(raizDatos, archivo), 'utf8'));
const datos = { perfumes: leer('perfumes.json'), combos: listaDeCombos(leer('combos.json')), envases: leer('envases.json'), config: leer('config.json') };

const ORIGEN_BASE = {
  url: 'https://elegassence.com/finalizar-pedido/',
  referrer: '',
  fbp: '',
  fbc: '',
  utm: { source: '', medium: '', campaign: '', content: '', term: '' },
};

function estadoBase(overrides = {}) {
  return {
    carrito: { lineas: [] },
    zona: 'bogota',
    cliente: { nombre: 'Laura Pérez', celular: '3001234567' },
    celularE164: '+573001234567',
    envio: { ciudad: 'Bogotá D.C.', direccion: 'Calle 1 # 2-3, Barrio' },
    pago: { metodo: 'nequi' },
    consentimiento: { datos: true },
    origen: ORIGEN_BASE,
    ...overrides,
  };
}

describe('normalizarCelular (CK-02, CK-04)', () => {
  test('acepta espacios: "300 123 4567"', () => {
    const r = normalizarCelular('300 123 4567');
    assert.deepEqual(r, { digitos: '3001234567', valido: true, e164: '+573001234567' });
  });

  test('acepta prefijo +57 con guiones: "+57 300-123-4567"', () => {
    const r = normalizarCelular('+57 300-123-4567');
    assert.equal(r.digitos, '3001234567');
    assert.equal(r.valido, true);
    assert.equal(r.e164, '+573001234567');
  });

  test('acepta prefijo 57 sin +: "57 300 123 4567"', () => {
    const r = normalizarCelular('57 300 123 4567');
    assert.equal(r.digitos, '3001234567');
    assert.equal(r.valido, true);
  });

  test('un número corto no es válido: "1234567"', () => {
    const r = normalizarCelular('1234567');
    assert.equal(r.valido, false);
    assert.equal(r.e164, null);
  });

  test('10 dígitos que no empiecen por 3 no son válidos', () => {
    assert.equal(normalizarCelular('4001234567').valido, false);
  });
});

describe('generarPedidoId y fechaISOBogota (RN-11)', () => {
  test('formato EG-AAMMDD-XXXX con el alfabeto permitido', () => {
    const fecha = new Date('2026-11-20T20:04:05.000Z'); // 15:04:05 en Bogotá (UTC-5)
    const id = generarPedidoId(fecha, () => 0);
    assert.match(id, /^EG-\d{6}-[A-Z2-9]{4}$/);
    assert.equal(id, 'EG-261120-AAAA');
  });

  test('la fecha corta usa el día en Bogotá, no en UTC', () => {
    // 2026-11-20 23:30 UTC = 2026-11-20 18:30 en Bogotá (mismo día, no cruza medianoche aquí)
    const fecha = new Date('2026-11-21T02:30:00.000Z'); // 2026-11-20 21:30 Bogotá
    const id = generarPedidoId(fecha, () => 0);
    assert.ok(id.startsWith('EG-261120-'));
  });

  test('fechaISOBogota usa el offset -05:00', () => {
    const iso = fechaISOBogota(new Date('2026-11-20T20:04:05.000Z'));
    assert.equal(iso, '2026-11-20T15:04:05-05:00');
  });
});

describe('construirPedido (IT-03)', () => {
  test('arma un item de perfume con los campos del esquema, recalculado con calcularCarrito', () => {
    const envase = datos.envases['50'].find((e) => e.incluido);
    const estado = estadoBase({
      carrito: { lineas: [{ key: 'x', tipo: 'perfume', perfumeId: 'versace-eros', tamano: 50, envaseId: envase.id, cantidad: 1 }] },
    });
    const pedido = construirPedido(estado, datos, { pedidoId: 'EG-261120-7K3F', fecha: new Date('2026-11-20T20:04:05.000Z') });
    assert.equal(pedido.version, 1);
    assert.equal(pedido.pedidoId, 'EG-261120-7K3F');
    assert.equal(pedido.creadoEn, '2026-11-20T15:04:05-05:00');
    assert.equal(pedido.items.length, 1);
    assert.equal(pedido.items[0].tipo, 'perfume');
    assert.equal(pedido.items[0].perfumeId, 'versace-eros');
    assert.equal(pedido.items[0].tamanoMl, 50);
    assert.equal(pedido.items[0].envaseId, envase.id);
    assert.equal(pedido.items[0].envaseNombre, envase.nombre);
    assert.equal(pedido.totales.total, pedido.items[0].totalLinea);
    assert.equal(pedido.consentimiento.datos, true);
    assert.equal(pedido.consentimiento.version, datos.config.politicas.datosVersion);
  });

  test('arma un item de combo con las fragancias en el orden elegido y su tamaño', () => {
    const estado = estadoBase({
      carrito: {
        lineas: [{ key: 'c', tipo: 'combo', comboId: 'trio-esencia', fragancias: ['lattafa-khamrah', 'versace-eros', 'dior-sauvage'], cantidad: 1 }],
      },
    });
    const pedido = construirPedido(estado, datos, { pedidoId: 'EG-261120-7K3F', fecha: new Date() });
    const [item] = pedido.items;
    assert.equal(item.tipo, 'combo');
    assert.equal(item.comboId, 'trio-esencia');
    assert.deepEqual(
      item.fragancias.map((f) => f.perfumeId),
      ['lattafa-khamrah', 'versace-eros', 'dior-sauvage']
    );
    assert.ok(item.fragancias.every((f) => f.tamanoMl === 30));
    assert.equal(item.totalLinea, 65000);
  });

  test('contra entrega ya no existe: se rechaza en cualquier destino', () => {
    for (const zona of ['bogota', 'nacional']) {
      const estado = estadoBase({ zona, pago: { metodo: 'contraentrega' } });
      assert.throws(() => construirPedido(estado, datos, { pedidoId: 'EG-261120-7K3F', fecha: new Date() }), PagoInvalidoError);
    }
  });

  test('un método vacío o fuera de la lista permitida se rechaza', () => {
    for (const metodo of ['', 'efectivo', undefined]) {
      const estado = estadoBase({ pago: { metodo } });
      assert.throws(() => construirPedido(estado, datos, { pedidoId: 'EG-261120-7K3F', fecha: new Date() }), PagoInvalidoError);
    }
  });

  test('otra ciudad bajo el mínimo: el payload y el mensaje llevan envío 30.000 y total estimado', () => {
    const estado = estadoBase({
      zona: 'nacional',
      envio: { ciudad: 'Cali', direccion: 'Calle 1 # 2-3, Barrio' },
      carrito: { lineas: [{ key: 'x', tipo: 'perfume', perfumeId: 'versace-eros', tamano: 30, envaseId: 'e30-1', cantidad: 1 }] },
    });
    const pedido = construirPedido(estado, datos, { pedidoId: 'EG-261120-7K3F', fecha: new Date() });
    assert.equal(pedido.envio.costo, 'estimado');
    assert.equal(pedido.envio.valor, 30000);
    assert.equal(pedido.totales.subtotal, 35000);
    assert.equal(pedido.totales.envio, 30000);
    assert.equal(pedido.totales.total, 65000);
    const mensaje = construirMensajeWhatsApp(pedido);
    assert.ok(mensaje.includes('*Envío:* $30.000 (aprox.)'));
    assert.ok(mensaje.includes('*Total estimado:* $65.000'));
    assert.ok(!/contra ?entrega/i.test(mensaje));
  });

  test('los demás métodos siguen valiendo en otra ciudad', () => {
    for (const metodo of ['nequi', 'transferencia', 'daviplata']) {
      const estado = estadoBase({ zona: 'nacional', pago: { metodo } });
      assert.equal(construirPedido(estado, datos, { pedidoId: 'EG-261120-7K3F', fecha: new Date() }).pago.metodo, metodo);
    }
  });

  test('nunca confía en el carrito: el total sale de calcularCarrito, no de datos guardados', () => {
    const estado = estadoBase({
      carrito: { lineas: [{ key: 'x', tipo: 'perfume', perfumeId: 'versace-eros', tamano: 30, envaseId: 'e30-1', cantidad: 2 }] },
    });
    const pedido = construirPedido(estado, datos, { pedidoId: 'EG-261120-7K3F', fecha: new Date() });
    assert.equal(pedido.totales.total, 50000); // 2 × 30ml con descuento, referencia 50000 >= 45000
    assert.equal(pedido.envio.costo, 'gratis');
  });
});

describe('construirMensajeWhatsApp (IT-04): texto exacto', () => {
  function pedidoDePrueba() {
    const estado = estadoBase({
      carrito: { lineas: [{ key: 'x', tipo: 'perfume', perfumeId: 'versace-eros', tamano: 50, envaseId: 'e50-2', cantidad: 1 }] },
    });
    return construirPedido(estado, datos, { pedidoId: 'EG-261120-7K3F', fecha: new Date('2026-11-20T20:04:05.000Z') });
  }

  test('arma el mensaje línea por línea, con negritas, emoji único y pesos formateados', () => {
    const pedido = pedidoDePrueba();
    const mensaje = construirMensajeWhatsApp(pedido);
    const esperado = [
      'Hola, quiero confirmar mi pedido EG-261120-7K3F 🛍️',
      '',
      '*Nombre:* Laura Pérez',
      '*Celular:* 3001234567',
      '*Destino:* Bogotá D.C.',
      '*Dirección:* Calle 1 # 2-3, Barrio',
      '*Pago:* Nequi',
      '',
      '*Pedido:*',
      `• Inspirado en Versace Eros — 50 ml — Envase ${pedido.items[0].envaseNombre} — x1 — $52.000`,
      '',
      '*Productos:* $52.000',
      '*Envío:* Se confirma por WhatsApp',
      '*Total sin envío:* $52.000',
    ].join('\n');
    assert.equal(mensaje, esperado);
    assert.equal((mensaje.match(/🛍️/g) ?? []).length, 1);
  });

  test('una línea de combo trae las fragancias como sub-viñetas', () => {
    const estado = estadoBase({
      carrito: {
        lineas: [{ key: 'c', tipo: 'combo', comboId: 'trio-esencia', fragancias: ['lattafa-khamrah', 'versace-eros', 'dior-sauvage'], cantidad: 1 }],
      },
    });
    const pedido = construirPedido(estado, datos, { pedidoId: 'EG-261120-7K3F', fecha: new Date('2026-11-20T20:04:05.000Z') });
    const mensaje = construirMensajeWhatsApp(pedido);
    assert.ok(mensaje.includes(`• ${nombreCombo(datos.combos.find((c) => c.id === 'trio-esencia'))} — $65.000`));
    assert.ok(mensaje.includes('   – Inspirado en Lattafa Khamrah — 30 ml — Envase Cristal'));
    assert.ok(mensaje.includes('   – Inspirado en Versace Eros — 30 ml — Envase Cristal'));
    assert.ok(mensaje.includes('   – Inspirado en Dior Sauvage — 30 ml — Envase Cristal'));
  });

  test('el pedido trae comboId estable y comboNombre (M11)', () => {
    const estado = estadoBase({
      carrito: { lineas: [{ key: 'c', tipo: 'combo', comboId: 'trio-esencia', fragancias: ['lattafa-khamrah', 'versace-eros', 'dior-sauvage'], cantidad: 1 }] },
    });
    const [item] = construirPedido(estado, datos, { pedidoId: 'EG-261120-7K3F', fecha: new Date('2026-12-05T15:00:00.000Z') }).items;
    assert.equal(item.comboId, 'trio-esencia');
    assert.equal(item.comboNombre, nombreCombo(datos.combos.find((c) => c.id === 'trio-esencia')));
  });

  test('un combo con envase por fragancia lo trae en el pedido y en el mensaje', () => {
    const e2 = datos.envases['50'][1];
    const e1 = datos.envases['50'][0];
    const estado = estadoBase({
      carrito: {
        lineas: [{ key: 'c', tipo: 'combo', comboId: 'trio-elegante', fragancias: ['lattafa-khamrah', 'versace-eros', 'dior-sauvage'], envases: [e1.id, e2.id, e1.id], cantidad: 1 }],
      },
    });
    const pedido = construirPedido(estado, datos, { pedidoId: 'EG-261120-7K3F', fecha: new Date('2026-11-20T20:04:05.000Z') });
    const [item] = pedido.items;
    assert.deepEqual(item.fragancias.map((f) => f.envaseId), [e1.id, e2.id, e1.id]);
    assert.equal(item.fragancias[1].envaseNombre, e2.nombre);
    const mensaje = construirMensajeWhatsApp(pedido);
    assert.ok(mensaje.includes(`   – Inspirado en Versace Eros — 50 ml — Envase ${e2.nombre}`));
  });

  test('con cantidad > 1 en un perfume suelto, se muestra "x cantidad"', () => {
    const estado = estadoBase({
      carrito: { lineas: [{ key: 'x', tipo: 'perfume', perfumeId: 'versace-eros', tamano: 30, envaseId: 'e30-1', cantidad: 2 }] },
    });
    const pedido = construirPedido(estado, datos, { pedidoId: 'EG-261120-7K3F', fecha: new Date() });
    const mensaje = construirMensajeWhatsApp(pedido);
    assert.ok(mensaje.includes('— x2 — $50.000'));
  });

  test('si el mensaje codificado supera 1.800 caracteres, omite las fragancias de combos', () => {
    // Un carrito con muchas líneas de combo para forzar el límite.
    const combo = datos.combos.find((c) => c.id === 'seis-esencias');
    const fragancias = datos.perfumes.slice(0, 6).map((p) => p.id);
    const lineas = Array.from({ length: 6 }, (_, i) => ({
      key: `c${i}`,
      tipo: 'combo',
      comboId: combo.id,
      fragancias,
      cantidad: 1,
    }));
    // Cada línea de combo es idéntica (mismas fragancias) así que cart.js las fusionaría,
    // pero aquí construimos el pedido directo con muchas líneas "distintas" simuladas
    // dándoles cantidades altas para inflar el texto sin depender de cart.js.
    const lineasInfladas = lineas.map((l, i) => ({ ...l, comboId: datos.combos[i % datos.combos.length].id }));
    const estado = estadoBase({ carrito: { lineas: lineasInfladas } });
    const pedido = construirPedido(estado, datos, { pedidoId: 'EG-261120-7K3F', fecha: new Date() });
    const mensaje = construirMensajeWhatsApp(pedido);
    if (encodeURIComponent(mensaje).length > 1800) {
      assert.ok(mensaje.includes('Detalle de combos en la web: EG-261120-7K3F'));
      assert.ok(!mensaje.includes('   – '));
    }
  });
});

describe('construirURLWhatsApp', () => {
  test('arma la URL de wa.me con el texto codificado', () => {
    const url = construirURLWhatsApp('573194316780', 'Hola mundo');
    assert.equal(url, 'https://wa.me/573194316780?text=Hola%20mundo');
  });
});

describe('enviarPedidoAWebhook (IT-02)', () => {
  const sinLog = { info() {}, warn() {} };
  const pedido = { version: 1, pedidoId: 'EG-261122-ABCD', cliente: { nombre: 'Laura' }, items: [{ perfumeId: 'a' }], totales: { total: 1 } };

  test('sin URL simula el envío y no llama a fetch', async () => {
    let llamado = false;
    const r = await enviarPedidoAWebhook('', pedido, { fetchFn: () => { llamado = true; }, log: sinLog });
    assert.equal(r, 'simulado');
    assert.equal(llamado, false);
  });

  test('envía el pedido como JSON plano (sin campo payload) por POST', async () => {
    let capturado;
    const fetchFalso = async (url, opciones) => {
      capturado = { url, opciones };
      return { ok: true, status: 200 };
    };
    const r = await enviarPedidoAWebhook('https://n8n.ejemplo/webhook/pedido', pedido, { fetchFn: fetchFalso, log: sinLog });
    assert.equal(r, 'enviado');
    assert.equal(capturado.url, 'https://n8n.ejemplo/webhook/pedido');
    assert.equal(capturado.opciones.method, 'POST');
    assert.equal(capturado.opciones.headers['Content-Type'], 'application/json');
    assert.deepEqual(JSON.parse(capturado.opciones.body), pedido);
    assert.equal(JSON.parse(capturado.opciones.body).payload, undefined);
  });

  test('si n8n responde 404 (webhook de prueba sin escuchar) devuelve "rechazado" sin lanzar', async () => {
    const r = await enviarPedidoAWebhook('https://n8n.ejemplo/webhook-test/pedido', pedido, {
      fetchFn: async () => ({ ok: false, status: 404 }),
      log: sinLog,
    });
    assert.equal(r, 'rechazado');
  });

  test('si falla la red o el CORS devuelve "error" sin lanzar', async () => {
    const r = await enviarPedidoAWebhook('https://n8n.ejemplo/webhook/pedido', pedido, {
      fetchFn: async () => { throw new TypeError('Failed to fetch'); },
      log: sinLog,
    });
    assert.equal(r, 'error');
  });

  test('esperarEnvio no espera más del máximo', async () => {
    const lento = new Promise(() => {});
    assert.equal(await esperarEnvio(lento, 20), 'tiempo');
    assert.equal(await esperarEnvio(Promise.resolve('enviado'), 20), 'enviado');
  });
});
