import test from 'node:test';
import assert from 'node:assert/strict';
import { encajar, encajarConRotulos, limitar, unir, zoom } from '../monkey/encuadre.js';

const completo = { x: 0, y: 0, w: 2000, h: 1300 };
const movil = { ancho: 350, alto: 190 }, pc = { ancho: 820, alto: 540 };
const dentro = (b, vb) => b.x >= vb.x - 1e-9 && b.y >= vb.y - 1e-9 && b.x + b.w <= vb.x + vb.w + 1e-9 && b.y + b.h <= vb.y + vb.h + 1e-9;

test('encajar: la caja entera queda a la vista, con la forma de la pantalla', () => {
  const caja = { x: 100, y: 300, w: 600, h: 500 };
  for (const pantalla of [movil, pc]) {
    const vb = encajar(caja, { pantalla, completo });
    assert.ok(dentro(caja, vb));
    assert.ok(Math.abs(vb.w / vb.h - pantalla.ancho / pantalla.alto) < 1e-9);
  }
});

test('encajar: no acerca más de 7 veces ni aleja más allá del mapa', () => {
  assert.ok(encajar({ x: 900, y: 600, w: 1, h: 1 }, { pantalla: pc, completo }).w >= completo.w / 7 - 1e-9);
  assert.ok(encajar({ x: 0, y: 0, w: 9000, h: 9000 }, { pantalla: pc, completo }).w <= completo.w * 1.15 + 1e-9);
});

test('limitar: no deja que el mapa se salga de la vista', () => {
  const vb = limitar({ x: 99999, y: -99999, w: 400, h: 260 }, { pantalla: pc, completo });
  assert.ok(vb.x <= completo.x + completo.w - vb.w * 0.4 + 1e-9);
  assert.ok(vb.y >= completo.y - vb.h * 0.6 - 1e-9);
});

test('limitar: pantalla sin tamaño (aún no pintada) no rompe', () => {
  const vb = limitar({ x: 0, y: 0, w: 500, h: 1 }, { pantalla: { ancho: 0, alto: 0 }, completo });
  assert.ok(Number.isFinite(vb.h) && vb.h > 0);
});

// Un rótulo mide siempre 70 px de ancho en pantalla: en unidades del mapa crece cuando el encuadre se aleja.
const rotuloQueSobresale = pantalla => vb => {
  const px = vb.w / pantalla.ancho, w = 70 * px, h = 12 * px;
  return [{ x: 40 - w / 2, y: 700 - h / 2, w, h }];
};

test('encajarConRotulos: el nombre de una comarca del borde no sale cortado (caso de Campana de Oropesa en el móvil)', () => {
  const caja = { x: 20, y: 400, w: 1980, h: 800 };
  const medir = rotuloQueSobresale(movil);
  const sinRotulos = encajar(caja, { pantalla: movil, completo, margen: 0.04 });
  assert.ok(!dentro(medir(sinRotulos)[0], sinRotulos), 'sin contarlo, el rótulo se sale');
  const vb = encajarConRotulos(caja, medir, { pantalla: movil, completo, margen: 0.04 });
  assert.ok(dentro(medir(vb)[0], vb), 'contándolo, cabe');
  assert.ok(dentro(caja, vb));
});

test('encajarConRotulos: sin rótulos visibles es igual que encajar', () => {
  const caja = { x: 100, y: 300, w: 600, h: 500 }, op = { pantalla: pc, completo };
  assert.deepEqual(encajarConRotulos(caja, () => [], op), encajar(caja, op));
});

test('unir: ignora cajas vacías', () => {
  assert.deepEqual(unir([{ x: 0, y: 0, w: 10, h: 10 }, null, { x: 5, y: 5, w: 0, h: 0 }, { x: 20, y: -5, w: 5, h: 5 }]), { x: 0, y: -5, w: 25, h: 15 });
  assert.equal(unir([]), null);
});

test('zoom: el punto bajo el dedo se queda quieto', () => {
  const vb0 = { x: 500, y: 300, w: 800, h: 520 }, op = { pantalla: pc, completo };
  const vb = zoom(vb0, 2, 900, 560, op);
  assert.equal(vb.w, 400);
  assert.ok(Math.abs((900 - vb.x) / vb.w - (900 - vb0.x) / vb0.w) < 1e-9);
});

test('zoom: tiene tope por los dos lados', () => {
  const op = { pantalla: pc, completo };
  assert.ok(zoom({ x: 0, y: 0, w: 100, h: 65 }, 1000, 50, 30, op).w >= completo.w / 40 - 1e-9);
  assert.ok(zoom({ x: 0, y: 0, w: 2000, h: 1300 }, 0.001, 1000, 650, op).w <= completo.w * 1.4 + 1e-9);
});

test('en un mapa muy apaisado (móvil tumbado) la provincia cabe entera de alto', () => {
  const completo = { x: 0, y: 0, w: 1000, h: 600 }, pantalla = { ancho: 450, alto: 150 };
  const v = encajar(completo, { pantalla, completo, margen: 0.02 });
  assert.ok(v.y <= 0 && v.y + v.h >= 600, JSON.stringify(v));
});
