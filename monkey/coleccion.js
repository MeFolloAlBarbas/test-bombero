// Colección de Monkey · cambios de la biblioteca (12/12/2026, paso 1 de la revisión de arquitectura).
// Manda en qué pasa después de cambiar filas de la colección que ya están en memoria (mazos: mover, unir o separar una
// extensión, enchufarla…), siempre en este orden:
//   1. la fila queda en memoria (si es nueva, se añade);
//   2. se recalcula lo que depende de ella (árbol de mazos, ruta de cada tarjeta);
//   3. se pinta en el acto (sin releer toda la base de datos: era lo que daba el tirón al enchufar una extensión);
//   4. se guarda en la base de datos del navegador;
//   5. se avisa a la sincronización para que llegue a los otros dispositivos.
// Antes cada pantalla hacía «guardar → releer todo → pintar» y la sincronización se avisaba solo dentro de la relectura;
// al quitar la relectura (tirón de la extensión) se perdió el aviso. Aquí ya no se puede olvidar ninguno de los pasos.
// Los ajustes, las tarjetas sueltas y la papelera también pasan por aquí (16/12). Desde el 17/12, también las notas editadas. Calificar tarjetas va en sesion.js.
// Pruebas en tests/coleccion.test.js con adaptadores en memoria.

// cache: el objeto con las listas en memoria (cache.decks, cache.cards…).
// almacen.guardar(tabla, fila): escribe una fila (en Monkey, putOne de IndexedDB); almacen.cambiar(tabla, [[fila, cambios], …]) → las filas guardadas; almacen.editar(edición) → Map id → revisión; almacen.borrar(items) y almacen.recuperar(items): papelera.
// derivar(tabla): recalcula lo que depende de esa tabla. pintar(): repinta la vista. sincronizar(): avisa a la nube.
import { CARD_CONTENT_FIELDS } from './backup.js?v=1';
export function crearColeccion({ cache, almacen, derivar = () => {}, pintar = () => {}, sincronizar = () => {} }) {
  async function guardar(tabla, filas, { repintar = true } = {}) {
    filas = (Array.isArray(filas) ? filas : [filas]).filter(Boolean);
    if (!filas.length) return;
    for (const f of filas) marcarCambio(f);   // cambiada por la persona: gana a lo que traiga una reimportación
    const lista = cache[tabla] || (cache[tabla] = []);
    for (const f of filas) if (!lista.includes(f)) { const i = lista.findIndex(x => x.id === f.id); if (i >= 0) lista[i] = f; else lista.push(f); }
    derivar(tabla);
    if (repintar) pintar();
    for (const f of filas) await almacen.guardar(tabla, f);
    sincronizar();
  }

  // Cambiar unos campos de una tarjeta (mazo, suspendida, fecha del reparto…). En la base se cambian solo esos: la copia en memoria puede
  // ir por detrás en otros (día planificado, primera vez vista) y escribirla entera los borraría. Una tarjeta cambiada lleva la hora del
  // cambio (updatedAt): con la misma última respuesta, gana el cambio más reciente (monkey/gana.js, como Anki).
  // cambiarVarias(tabla, [[fila, cambios], …]): muchas a la vez (el reparto, el tope de días), en una sola escritura.
  async function cambiarVarias(tabla, lista, { repintar = true } = {}) {
    if (!lista.length) return;
    const ahora = Date.now();
    if (tabla === 'cards') lista = lista.map(([f, c]) => [f, { ...c, updatedAt: ahora }]);
    for (const [f, c] of lista) Object.assign(f, c);
    derivar(tabla);
    if (repintar) pintar();
    const guardadas = await almacen.cambiar(tabla, lista);
    lista.forEach(([f], i) => { f.revision = guardadas[i].revision; });
    sincronizar();
  }
  const cambiar = (tabla, fila, cambios, op) => cambiarVarias(tabla, [[fila, cambios]], op);

  // Guardar una edición de notas con sus tarjetas: {cartas, notas, plantillas, medios, registros}. O se guarda todo o nada, y la memoria
  // cambia después. De las tarjetas que ya existían se escribe el texto entero (la fila guardada puede tener el de una versión anterior del
  // mazo) y, de lo demás, solo lo que cambia: su progreso nunca se escribe desde aquí.
  async function editar({ cartas = [], notas = [], plantillas = [], ...resto }) {
    const antes = new Map(cache.cards.map(c => [c.id, c]));
    const L = cartas.map(nueva => { const v = antes.get(nueva.id); return { nueva, cambios: v && Object.fromEntries(Object.entries(nueva).filter(([k, x]) => k !== 'revision' && (CARD_CONTENT_FIELDS.includes(k) || x !== v[k]))) }; });
    const revision = await almacen.editar({ cartas: L, notas, plantillas, ...resto });
    const pon = (tabla, filas, une = (_, n) => n) => { const M = new Map(filas.map(f => [f.id, f])); cache[tabla] = cache[tabla].map(f => { const n = M.get(f.id); M.delete(f.id); return n ? une(f, n) : f; }).concat([...M.values()]); };
    const cambios = new Map(L.map(x => [x.nueva.id, x.cambios]));
    pon('cards', cartas, (f, n) => ({ ...f, ...(cambios.get(n.id) || n), revision: revision.get(n.id) }));
    pon('notes', notas); pon('templates', plantillas);
    derivar('cards');
    sincronizar();
  }

  // Ajustes: solo se dice qué cambia. Va a la memoria en el acto, así dos cambios seguidos no se pisan (antes cada sitio copiaba
  // los ajustes enteros y, si coincidían dos, se perdía uno). Si no se puede guardar, vuelve a lo de antes y el error llega a quien llama.
  async function ajustar(cambios) {
    const antes = cache.settings;
    if (cambios.week && JSON.stringify(cambios.week) !== JSON.stringify(antes.week)) cambios = { ...cambios, weekAt: Date.now() };   // al sincronizar gana la semana más reciente (plan.js)
    cache.settings = { ...antes, ...cambios };
    derivar('settings');
    try { await almacen.guardar('settings', { key: 'config', value: cache.settings }); }
    catch (e) {
      cache.settings = { ...cache.settings, ...Object.fromEntries(Object.keys(cambios).map(k => [k, antes[k]])) };
      derivar('settings');
      throw e;
    }
    sincronizar();
  }

  // Papelera: borrar y recuperar tarjetas y mazos. items: [{entityType: 'card' | 'deck', id}]. La fila sigue en memoria, marcada, y en
  // pantalla se ve en el acto. Si no se puede guardar, vuelve a lo de antes y el error llega a quien llama.
  async function papelera(items, borrar, { repintar = true } = {}) {
    if (!borrar) { const hay = new Set(cache.tombstones.map(t => t.id)); items = items.filter(x => hay.has(x.entityType + ':' + x.id)); }
    if (!items.length) return;
    const ahora = Date.now(), claves = new Set(items.map(x => x.entityType + ':' + x.id)), antes = cache.tombstones, filas = [];
    for (const [tabla, tipo] of [['cards', 'card'], ['decks', 'deck']]) for (const f of cache[tabla] || []) if (claves.has(tipo + ':' + f.id)) filas.push([f, f.deletedAt, f.revision]);
    const revision = new Map(filas.map(([f, , n]) => [f.id, n]));
    cache.tombstones = antes.filter(t => !claves.has(t.id));
    if (borrar) cache.tombstones.unshift(...items.map(x => ({ id: x.entityType + ':' + x.id, entityType: x.entityType, entityId: x.id, deletedAt: ahora, undone: false })));
    for (const [f] of filas) { if (borrar) f.deletedAt = ahora; else delete f.deletedAt; f.revision = (f.revision || 0) + 1; }
    derivar('papelera');
    if (repintar) pintar();
    try { await almacen[borrar ? 'borrar' : 'recuperar'](items.map(x => ({ entityType: x.entityType, id: x.id, revision: revision.get(x.id) }))); }
    catch (e) {
      cache.tombstones = antes;
      for (const [f, d, n] of filas) { if (d) f.deletedAt = d; else delete f.deletedAt; f.revision = n; }
      derivar('papelera'); pintar();
      throw e;
    }
    sincronizar();
  }
  const borrar = (items, op) => papelera(items, true, op), recuperar = (items, op) => papelera(items, false, op);
  return { guardar, cambiar, cambiarVarias, editar, ajustar, borrar, recuperar };
}

// Un mazo cambiado por la persona: sube su revisión y gana a lo que traiga una reimportación. Lo hace guardar: nadie más tiene que acordarse.
export function marcarCambio(fila) { fila.revision = (fila.revision || 0) + 1; fila.localContentOverride = true; fila.updatedAt = Date.now(); return fila; }
