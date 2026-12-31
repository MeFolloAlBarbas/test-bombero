// En qué orden se abren los temas de Monkey (Pedro, 31/12/2026: el que mejor se aprende, no el de las bases).
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { abiertos, esNuevo } from '../monkey/abiertos.js'; import { ordenDeBases } from '../monkey/arbol.js'; import { ordenComun } from '../monkey/rondas.js';
const lee = f => { const I = JSON.parse(fs.readFileSync(new URL(`../temario/mazos/${f}.json`, import.meta.url), 'utf8')), L = Array.isArray(I) ? I : I.mazos, o = ordenDeBases(L); return L.filter(m => o['#' + m.id]).map(m => ({ id: String(m.id), nombre: m.mazo.split('::').pop().replace(' α', ''), p: o['#' + m.id], nuevo: esNuevo(m.id), quedan: m.tarjetas })); };
/** Los temas, según se van abriendo si se acaba cada uno antes de empezar otro. */
const serie = (L, bcm, fila) => { L = L.map(m => ({ ...m })); const out = []; for (;;) { const si = abiertos(L, bcm), m = L.filter(m => fila(m) && m.quedan && Math.floor(m.p) % 2 === 0 && si.has(m.id)); if (!m.length) return out; out.push(...m.map(x => x.nombre)); m.forEach(x => { x.quedan = 0; }); } };

test('temas del Ayuntamiento: primero lo que hace falta para entender lo siguiente', () => {
  const L = lee('indice'), si = abiertos(L);
  assert.deepEqual(L.filter(m => si.has(m.id) && Math.floor(m.p) % 2 === 0).map(m => m.nombre).sort(), ['Constitución y Estatuto de Madrid', 'Edificaciones I', 'Protección Respiratoria', 'Teoría del Fuego']);
  assert.ok(L.filter(m => /^Extensión de (Protección Respiratoria|Teoría del Fuego)$/.test(m.nombre)).every(m => si.has(m.id)), 'la extensión, con su mazo');
  assert.deepEqual(serie(L, false, m => m.p < 2000 && m.nuevo), ['Protección Respiratoria', 'Buceo en Humos', 'Ascensores', 'Himenópteros']);
  const v = serie(L, false, m => m.p < 2000 && !m.nuevo), va = (a, b) => assert.ok(v.indexOf(a) >= 0 && v.indexOf(a) < v.indexOf(b), `${a} antes que ${b}`);
  assert.equal(v.length, L.filter(m => m.p < 2000 && !m.nuevo && Math.floor(m.p) % 2 === 0).length, 'salen todos');
  va('Teoría del Fuego', 'Ventilación de Incendios'); va('Ventilación de Incendios', 'Hidráulica'); va('Hidráulica', 'Técnicas de Intervención'); va('Conceptos Básicos de Electricidad', 'Infraestructuras Eléctricas');
  va('Agua Fría', 'ACS'); va('Seguridad en Trabajos Verticales', 'Trabajos Verticales'); va('Soporte Vital Básico', 'Paciente Politraumatizado'); va('Paciente Politraumatizado', 'Rescate en Accidentes de Tráfico I'); va('Rescate en Accidentes de Tráfico I', 'Rescate en Accidentes de Tráfico II');
  const o = ordenComun(L); assert.equal(o.length, L.reduce((n, m) => n + m.quedan, 0)); const de = n => L.find(m => m.nombre === n).id;
  assert.ok(o.lastIndexOf(de('Protección Respiratoria')) < o.lastIndexOf(de('Buceo en Humos')) && o.indexOf(de('Hidráulica')) < o.indexOf(de('Técnicas de Intervención')), 'y en la cola de quien va por delante, igual');
  const q = ordenComun(L.filter(m => Math.floor(m.p) % 2 === 0));   // las extensiones no se le ofrecen a quien compra
  assert.ok(q.indexOf(de('Ventilación de Incendios')) < q.indexOf(de('Buceo en Humos')), 'Buceo se abre después de Ventilación');
});
test('temas de la Comunidad: también, cada puerta en su orden', () => {
  const L = lee('indice-bcm'), num = Object.fromEntries(L.map(m => [m.nombre, Math.floor(m.p % 1000 / 2)])), va = b => serie(L, true, m => Math.floor(m.p / 1000) === b).map(n => num[n]);
  assert.deepEqual(va(1), [1, 2, 3, 4, 5, 6]); assert.deepEqual(va(2), [9, 11, 8, 10, 35]); assert.deepEqual(va(3), [16, 15, 17, 18, 23, 7, 24, 19, 20]); assert.deepEqual(va(4), [12, 13, 25, 26, 28, 21, 22, 29, 31, 27, 32, 30, 34, 14, 33]);
});
