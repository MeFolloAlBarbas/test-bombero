// La copia de seguridad (scripts/copia.mjs): lo exportado se restaura igual, con subcolecciones y tipos de Firestore.
import test from 'node:test';
import assert from 'node:assert/strict';
import { exportar, restaurar } from '../scripts/copia.mjs';

class Timestamp { constructor(seconds, nanoseconds) { Object.assign(this, { seconds, nanoseconds }); } }
class GeoPoint { constructor(latitude, longitude) { Object.assign(this, { latitude, longitude }); } }
class DocumentReference { constructor(path) { this.path = path; } }
const F = { Timestamp, GeoPoint, DocumentReference };

// Firestore en memoria: rutas «col/doc/col/doc» → datos.
function falso(datos) {
  const hijos = base => [...new Set(Object.keys(datos).filter(p => p.startsWith(base)).map(p => p.slice(base.length).split('/')[0]))];
  const col = c => ({ listDocuments: async () => hijos(c + '/').map(id => ref(`${c}/${id}`)) });
  const ref = p => Object.assign(new DocumentReference(p), { listCollections: async () => hijos(p + '/').map(c => col(`${p}/${c}`)) });
  const getAll = async (...refs) => refs.map(r => ({ ref: r, exists: r.path in datos, data: () => datos[r.path] }));
  return { datos, doc: ref, getAll, listCollections: async () => hijos('').map(col), batch: () => { const L = []; return { set: (r, v) => L.push([r.path, v]), commit: async () => { for (const [p, v] of L) datos[p] = v; } }; } };
}

test('exportar y restaurar dejan los mismos datos', async () => {
  const origen = falso({
    'perfiles/a': { nombre: 'Ana', t: new Timestamp(5, 6), sitio: new GeoPoint(40, -3), yo: new DocumentReference('devices/x'), b: Buffer.from('hola'), l: [1, { n: null }] },
    'monkey/p1/log/1': { n: 1 }, 'monkey/p1': { v: 2 }, 'monkey/p2/log/9': { n: 9 },   // p2 no existe, pero su subcolección sí
  });
  const copia = JSON.parse(JSON.stringify(await exportar(origen, F)));
  assert.deepEqual(Object.keys(copia.docs).sort(), ['monkey/p1', 'monkey/p1/log/1', 'monkey/p2/log/9', 'perfiles/a']);
  const destino = falso({});
  assert.equal(await restaurar(destino, F, copia, false), 4);
  assert.deepEqual(destino.datos, {}, 'sin «si» no escribe nada');
  await restaurar(destino, F, copia, true);
  const a = destino.datos['perfiles/a'];
  assert.ok(a.t instanceof Timestamp && a.t.seconds === 5 && a.t.nanoseconds === 6);
  assert.ok(a.sitio instanceof GeoPoint && a.yo.path === 'devices/x');
  assert.equal(a.b.toString(), 'hola');
  assert.deepEqual(a.l, [1, { n: null }]);
  assert.deepEqual(destino.datos['monkey/p1/log/1'], { n: 1 });
});
