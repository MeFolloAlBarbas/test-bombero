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
// Los ajustes también pasan por aquí (16/12). La sesión de estudio (calificar tarjetas) todavía no.
// Pruebas en tests/coleccion.test.js con adaptadores en memoria.

// cache: el objeto con las listas en memoria (cache.decks, cache.cards…).
// almacen.guardar(tabla, fila): escribe una fila (en Monkey, putOne de IndexedDB).
// derivar(tabla): recalcula lo que depende de esa tabla. pintar(): repinta la vista. sincronizar(): avisa a la nube.
export function crearColeccion({ cache, almacen, derivar = () => {}, pintar = () => {}, sincronizar = () => {} }) {
  async function guardar(tabla, filas, { repintar = true } = {}) {
    filas = (Array.isArray(filas) ? filas : [filas]).filter(Boolean);
    if (!filas.length) return;
    const lista = cache[tabla] || (cache[tabla] = []);
    for (const f of filas) if (!lista.includes(f)) { const i = lista.findIndex(x => x.id === f.id); if (i >= 0) lista[i] = f; else lista.push(f); }
    derivar(tabla);
    if (repintar) pintar();
    for (const f of filas) await almacen.guardar(tabla, f);
    sincronizar();
  }

  // Ajustes: solo se dice qué cambia. Va a la memoria en el acto, así dos cambios seguidos no se pisan (antes cada sitio copiaba
  // los ajustes enteros y, si coincidían dos, se perdía uno). Si no se puede guardar, vuelve a lo de antes y el error llega a quien llama.
  async function ajustar(cambios) {
    const antes = cache.settings;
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
  return { guardar, ajustar };
}

// Un mazo cambiado por la persona: sube su revisión y gana a lo que traiga una reimportación.
export function marcarCambio(fila) { fila.revision = (fila.revision || 0) + 1; fila.localContentOverride = true; return fila; }
