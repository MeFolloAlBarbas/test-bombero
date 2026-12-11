// Perfil local del alumno para el profesor IA: qué conceptos falla y qué tipo de explicación le
// funciona, más las conversaciones recientes. Todo vive en el dispositivo (IndexedDB, base propia
// «profesor-ia»): no toca el estado de Monkey ni la base de datos remota. Se guarda por concepto, sin registros
// de eventos que crezcan sin fin.

export const LIMITES = {conversaciones: 20, mensajes: 30, dias: 30, conceptos: 2000};
const DIA = 86400000;

// ---------- Almacenes ----------
export function almacenMemoria() {
  const m = new Map();
  return {
    async leer(k) { return m.has(k) ? structuredClone(m.get(k)) : undefined; },
    async escribir(k, v) { m.set(k, structuredClone(v)); },
    async borrar(k) { m.delete(k); },
  };
}

const prom = req => new Promise((ok, mal) => { req.onsuccess = () => ok(req.result); req.onerror = () => mal(req.error); });

export function almacenIndexedDB({nombre = 'profesor-ia', idb = globalThis.indexedDB} = {}) {
  let db = null;
  const abrir = () => db || (db = new Promise((ok, mal) => {
    if (!idb) { mal(new Error('Sin IndexedDB')); return; }
    const req = idb.open(nombre, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('datos')) req.result.createObjectStore('datos'); };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => mal(req.error);
  }));
  const tienda = async modo => (await abrir()).transaction('datos', modo).objectStore('datos');
  return {
    async leer(k) { return prom((await tienda('readonly')).get(k)); },
    async escribir(k, v) { await prom((await tienda('readwrite')).put(v, k)); },
    async borrar(k) { await prom((await tienda('readwrite')).delete(k)); },
  };
}

// Si IndexedDB falla (modo privado, etc.), el profesor sigue funcionando en memoria.
export function almacenPorDefecto() {
  try { if (globalThis.indexedDB) return almacenIndexedDB(); } catch { /* sigue */ }
  return almacenMemoria();
}

// ---------- Perfil pedagógico (por concepto) ----------
export function perfilVacio() { return {version: 1, conceptos: {}, estrategias: {}}; }

function concepto(perfil, id) {
  return perfil.conceptos[id] || (perfil.conceptos[id] = {aciertos: 0, fallos: 0, ultima: 0});
}

export function registrarResultado(perfil, fichaId, acierto, ahora = Date.now()) {
  const c = concepto(perfil, fichaId);
  if (acierto) c.aciertos++; else c.fallos++;
  c.ultima = ahora;
  podarConceptos(perfil);
  return perfil;
}

// Tras explicar con una estrategia, el alumno dice si lo ha entendido (o acierta la siguiente).
export function registrarEstrategia(perfil, estrategia, funciono) {
  const e = perfil.estrategias[estrategia] || (perfil.estrategias[estrategia] = {probadas: 0, funcionaron: 0});
  e.probadas++; if (funciono) e.funcionaron++;
  return perfil;
}

// La que mejor le funciona (con al menos 2 intentos); null si aún no hay datos.
export function estrategiaPreferida(perfil) {
  let mejor = null, tasa = -1;
  for (const [k, e] of Object.entries(perfil.estrategias || {})) {
    if (e.probadas < 2) continue;
    const t = e.funcionaron / e.probadas;
    if (t > tasa) { mejor = k; tasa = t; }
  }
  return mejor;
}

// Conceptos con más fallos que aciertos, ordenados de peor a mejor.
export function conceptosDebiles(perfil, n = 5) {
  return Object.entries(perfil.conceptos)
    .map(([id, c]) => ({id, ...c, saldo: c.aciertos - c.fallos}))
    .filter(c => c.fallos > 0 && c.saldo < 0 || c.fallos >= 2 && c.fallos >= c.aciertos)
    .sort((a, b) => a.saldo - b.saldo || b.fallos - a.fallos || b.ultima - a.ultima)
    .slice(0, n);
}

function podarConceptos(perfil) {
  const ids = Object.keys(perfil.conceptos);
  if (ids.length <= LIMITES.conceptos) return;
  ids.sort((a, b) => perfil.conceptos[a].ultima - perfil.conceptos[b].ultima)
    .slice(0, ids.length - LIMITES.conceptos).forEach(id => delete perfil.conceptos[id]);
}

// ---------- Conversaciones (una por contexto: tarjeta o pregunta) ----------
export function nuevaConversacion(contexto, ahora = Date.now()) {
  return {contexto: String(contexto), creada: ahora, actualizada: ahora, mensajes: [], estrategiasUsadas: []};
}

export function añadirMensaje(conv, role, content, ahora = Date.now()) {
  conv.mensajes.push({role, content: String(content)});
  if (conv.mensajes.length > LIMITES.mensajes) conv.mensajes.splice(0, conv.mensajes.length - LIMITES.mensajes);
  conv.actualizada = ahora;
  return conv;
}

export function podarConversaciones(lista, ahora = Date.now()) {
  return lista.filter(c => ahora - c.actualizada <= LIMITES.dias * DIA)
    .sort((a, b) => b.actualizada - a.actualizada).slice(0, LIMITES.conversaciones);
}

// ---------- Fachada ----------
export class PerfilAlumno {
  constructor(almacen = almacenPorDefecto(), {ahora = () => Date.now()} = {}) {
    this.almacen = almacen; this.ahora = ahora;
    this.perfil = perfilVacio(); this.conversaciones = []; this.actual = null;
  }

  async cargar() {
    try {
      const p = await this.almacen.leer('perfil');
      if (p && p.version === 1) this.perfil = p;
      this.conversaciones = podarConversaciones((await this.almacen.leer('conversaciones')) || [], this.ahora());
    } catch { /* sin datos: perfil vacío */ }
    return this;
  }

  async guardar() {
    try {
      await this.almacen.escribir('perfil', this.perfil);
      this.conversaciones = podarConversaciones(this.conversaciones, this.ahora());
      await this.almacen.escribir('conversaciones', this.conversaciones);
    } catch { /* si no se puede guardar, se sigue en memoria */ }
  }

  // Al cambiar de tarjeta o de pregunta empieza un contexto nuevo; si se vuelve a una reciente, se recupera.
  conversacion(contexto) {
    const k = String(contexto);
    if (this.actual && this.actual.contexto === k) return this.actual;
    let c = this.conversaciones.find(x => x.contexto === k);
    if (!c) { c = nuevaConversacion(k, this.ahora()); this.conversaciones.unshift(c); }
    this.actual = c;
    return c;
  }

  async olvidarTodo() {
    this.perfil = perfilVacio(); this.conversaciones = []; this.actual = null;
    try { await this.almacen.borrar('perfil'); await this.almacen.borrar('conversaciones'); } catch { /* da igual */ }
  }
}
