// Árbol del temario de Monkey (24/12/2026): qué tema es cada mazo, en qué bloque va, cuál es la extensión de cuál y qué mazos entran al estudiar uno.
// Antes estaba repartido por main.js en funciones que compartían variables. No pinta ni guarda: main.js enseña lo que devuelve y los cambios
// pasan por la Colección. Pruebas en tests/arbol.test.js.
//
// cache: las listas en memoria (decks, cards, plataforma, demo, mazosAparte). admin(): si es el administrador (y no está «como alumno»).

import { EXAMENES } from '../test-reglas.js?v=1';
export const BLOQUES = ['Monkey', 'Bomberil', 'Legislación', 'Edificaciones'];
// Los de la Comunidad de Madrid (Pedro, 24/12: «los suyos propios con sentido», «que no haya tantos»): los siete de su Test, juntados en cuatro.
const JUNTOS = { 'Legislación': ['Legislación'], 'Cuerpo': ['Cuerpo'], 'Fuego y edificios': ['Fuego', 'Edificación'], 'Intervenciones': ['Riesgos', 'Sanitario', 'Rescate'] };
export const BLOQUES_BCM = ['Monkey', ...Object.keys(JUNTOS)];
const bloqueBcm = Object.fromEntries(Object.values(JUNTOS).flatMap((B, i) => B.flatMap(b => Object.keys(EXAMENES.bcm.BLOQUES[b])).map(t => [parseInt(t), i + 1])));
const SIN_TEMA = 1e6;

const claveMazo = x => String(x || '').split('::').pop().trim().toLowerCase();
/** Número de Anki de un mazo importado (undefined si es propio). */
export const idMazo = d => /^anki-deck:[^:]+:(\d+)$/.exec(d.id || '')?.[1];
/** En lo que se ve, los mazos van sin la «α» de su nombre. */
export const sinAlfa = n => String(n || '').replace(/\s*α(?=\s*(::|$))/g, '');
const aplana = nodos => nodos.flatMap(d => [d.id, ...aplana(d.children || [])]);

// Tres bloques (Pedro, 16/12): Bomberil (el resto, con Teoría del Fuego primero), Legislación (bloque I y, al final, el Reglamento: II-29)
// y Edificaciones (II-13 a II-15 desde las bases del 18/12/2026). Dentro de cada uno, el orden de las bases.
// La posición es bloque*1000 + tema*2, y uno más la extensión; con ,5, el mazo es de dos temas seguidos (4 y 5). En la Comunidad de Madrid
// (temas del 1 al 35), lo mismo con sus bloques. Se busca por el nombre del mazo o, con «#» delante, por su número de Anki.
export function ordenDeBases(indice) {
  const o = {};
  for (const m of indice) {
    const ext = m.tipo === 'extension' ? 1 : 0, cm = /^Comunidad - Tema (\d+)/.exec(m.tema || '');
    if (cm) { o[claveMazo(m.mazo)] = o['#' + m.id] = bloqueBcm[+cm[1]] * 1000 + cm[1] * 2 + ext; continue; }
    const t = /^Bloque (I+) - Tema(s?) (\d+)/.exec(m.tema || '');
    if (!t) continue;
    const esp = t[1] === 'II', n = Number(t[3]), ley = !esp || n === 29, edif = esp && n >= 13 && n <= 15;
    const p = (ley ? 2 : edif ? 3 : 1) * 1000 + n * 2 + ext + (t[2] ? .5 : 0);
    o[claveMazo(m.mazo || m.nombre)] = p;
    if (m.id) o['#' + m.id] = p;
  }
  return o;
}

export function crearArbol({ cache, admin, nombres = () => BLOQUES }) {
  let orden = {}, raices = [], temaCartas = new Map();   // temaCartas: tema de los mazos que solo se reconocen por sus tarjetas

  // ----- Temas -----
  /** Cambia el orden de los temas (el de ordenDeBases). Devuelve si era otro. */
  function ponOrden(nuevo) { const otro = JSON.stringify(nuevo) !== JSON.stringify(orden); orden = nuevo; return otro; }
  const hayOrden = () => Object.keys(orden).length > 0;
  const posTema = d => orden[claveMazo(d.name)] ?? orden['#' + idMazo(d)] ?? temaCartas.get(d.id) ?? SIN_TEMA;
  const esPrincipal = d => posTema(d) < SIN_TEMA && posTema(d) % 2 < 1;
  const bloqueDe = d => Math.floor(posTema(d) / 1000);
  const bloqueDeAnki = id => Math.floor((orden['#' + id] ?? 0) / 1000);
  function numTema(d) { const p = posTema(d) % 1000, n = Math.floor(p / 2); return posTema(d) < SIN_TEMA ? (p % 1 ? `${n}-${n + 1}` : n) : '·'; }
  // El número ya va delante: si el nombre también lo lleva («20. ACS»), sobra.
  const nombreFila = d => sinAlfa(d.name).replace(/^(\d+)\.\s+(?=\S)/, (t, k) => k === String(numTema(d)) ? '' : t);
  // Un mazo con el nombre cambiado («20. ACS») se reconoce por su id de Anki o, si se importó dentro de otro, por el de sus tarjetas:
  // el tema más repetido, si al menos la mitad son del temario (Pedro, 16/12: salían como mazos ajenos, al final de Bomberil).
  function temasPorCartas() {
    const M = new Map(), out = new Map();
    for (const c of cache.cards) {
      if (c.deletedAt) continue;
      let g = M.get(c.deckId); if (!g) M.set(c.deckId, g = { n: 0, si: 0, por: new Map() });
      g.n++;
      const p = orden['#' + c.sourceDeckId];
      if (p != null) { g.si++; g.por.set(p, (g.por.get(p) || 0) + 1); }
    }
    for (const [id, g] of M) if (g.si && g.si * 2 >= g.n) out.set(id, [...g.por].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0]);
    return out;
  }

  // ----- El árbol. Los mazos del temario van por bloques y en el orden de las bases; los demás, detrás y como siempre. -----
  function construye(mazos) {
    temaCartas = temasPorCartas();
    const porId = new Map(mazos.map(d => [d.id, { ...d, children: [] }])), arriba = [];
    for (const d of porId.values()) (porId.get(d.parentId)?.children || arriba).push(d);
    const ordena = (l, antes = '') => {
      l.sort((x, y) => posTema(x) - posTema(y) || (x.order ?? 0) - (y.order ?? 0) || x.name.localeCompare(y.name, 'es'));
      for (const d of l) { d.fullName = antes ? `${antes}::${d.name}` : d.name; ordena(d.children, d.fullName); }
    };
    ordena(arriba);
    return arriba;
  }
  /** Se llama tras cambiar mazos, tarjetas u orden. Devuelve los mazos de arriba, cada uno con sus children. */
  const rehacer = (mazos = cache.decks) => raices = construye(mazos);
  /** Los ids de todos los mazos, en orden. «ahora»: con los mazos como están, sin esperar a rehacer. */
  const enOrden = ahora => aplana(!ahora && raices.length ? raices : construye(cache.decks));
  function nodo(id, l = raices) { for (const x of l) { const n = x.id === id ? x : nodo(id, x.children); if (n) return n; } return null; }

  // ----- Extensiones (11/12): un mazo puede ser extensión de otro (d.extOf = id del principal). d.extOn = enchufada: sus tarjetas entran en el
  // estudio y en los números del principal. No depende del nombre; el nombre solo sugiere.
  const extDe = id => cache.decks.find(d => !d.deletedAt && d.extOf === id && d.id !== id) || null;
  const extOculta = d => !!(d.extOf && cache.decks.some(m => m.id === d.extOf && !m.deletedAt));
  /** Extensiones sin enchufar y lo que cuelga de ellas: no salen a estudiar. */
  function sinEnchufar() {
    const out = new Set(cache.decks.filter(d => !d.extOn && extOculta(d)).map(d => d.id));
    for (let n = -1; n !== out.size;) { n = out.size; for (const d of cache.decks) if (out.has(d.parentId)) out.add(d.id); }
    return out;
  }
  /** Parejas {ext, main} que por el nombre parecen extensión y principal. no: ids que la persona ya ha descartado. */
  function sugerencias(no = []) {
    const vivos = cache.decks.filter(d => !d.deletedAt), out = [];
    for (const d of vivos) {
      if (d.extOf || no.includes(d.id)) continue;
      const nombre = /^extensi[oó]n\s+de\s+(.+)$/i.exec(d.name || '')?.[1].trim().toLowerCase();
      const main = nombre && vivos.find(x => x.id !== d.id && !x.extOf && (x.name || '').trim().toLowerCase() === nombre && !extDe(x.id));
      if (main) out.push({ ext: d, main });
    }
    return out;
  }
  /** Par mazo ↔ extensión de una tarjeta: {mazo, ext, enExt} o null. Un tema sin extensión la estrena con la primera que se le pasa (ext: null). */
  function parDeTarjeta(c) {
    const d = c && cache.decks.find(x => x.id === c.deckId);
    if (!d) return null;
    if (d.extOf) { const m = cache.decks.find(x => x.id === d.extOf && !x.deletedAt); return m ? { mazo: m, ext: d, enExt: true } : null; }
    const e = extDe(d.id);
    return e || esPrincipal(d) ? { mazo: d, ext: e, enExt: false } : null;
  }

  // ----- Qué se estudia al tocar un mazo. x: un id, un mazo del árbol o «bloque:N» (0: todos; -1: las tres puertas; -2: los de cada persona). -----
  /** Lo que cuelga de x, sin él. */
  function collectDesc(x) {
    if (x?.suelto) return [];
    const id = typeof x === 'string' ? x : x?.id;
    if (typeof x === 'string' && x.startsWith('bloque:')) return idsBloque(Number(x.slice(7)));
    const n = nodo(id);
    return n ? aplana(n.children) : [];
  }
  /** x, lo que cuelga de él y las extensiones enchufadas. */
  function scopeCon(x) {
    const s = new Set([typeof x === 'string' ? x : x.id, ...collectDesc(x)]);
    for (const id of [...s]) { const e = extDe(id); if (e?.extOn) { s.add(e.id); for (const y of collectDesc(e.id)) s.add(y); } }
    return s;
  }
  const cartasDe = ids => cache.cards.filter(c => ids.has(c.deckId) && !c.deletedAt);
  function nodoVisible(n) {
    if (extOculta(n)) return false;
    if (!(n.children || []).length) return !cache.mazosAparte?.has(n.id);
    return n.children.some(nodoVisible) || cache.cards.some(c => c.deckId === n.id && !c.deletedAt);
  }

  // ----- Las tres puertas. Pedro, 18/12: «en las 3 puertas solo entran mis mazos, los que tenemos colgados en el temario. Fuera van todos los demás, sean o no del temario».
  // Colgado = lo da la plataforma o, en la cuenta de Pedro, es un mazo publicado (su número de Anki está en el índice) importado a mano.
  // La demo (Pedro, 18/12): 80 tarjetas del temario para quien aún no lo tiene. Va aparte, debajo de las puertas, y nunca entre sus mazos.
  const esDemo = d => !!cache.demo && d?.collectionId === cache.demo;
  const enPuerta = d => posTema(d) < SIN_TEMA && (!!cache.plataforma?.has(d.collectionId) || admin() && orden['#' + idMazo(d)] != null);
  /** Los mazos de arriba de cada bloque, como BLOQUES. El 0 son los de cada persona. */
  function bloques() {
    const con = new Set(); for (const c of cache.cards) if (!c.deletedAt) con.add(c.deckId);   // mazos con tarjetas: una pasada, no una por mazo
    const B = nombres().map(() => []), propios = B[0], tiene = d => enPuerta(d) || d.children.some(tiene);
    const mira = d => {
      if (!nodoVisible(d) || esDemo(d)) return;
      if (enPuerta(d)) B[bloqueDe(d)].push(d);
      else if (d.children.some(tiene)) { if (con.has(d.id)) propios.push({ ...d, children: [], suelto: true }); d.children.forEach(mira); }   // la carpeta del temario: sus tarjetas sueltas, aparte
      else if (extDe(d.id) || [...scopeCon(d.id)].some(id => con.has(id))) propios.push(d);   // uno propio y vacío no sale (Pedro, 16/12: «Edificaciones», vacío, dentro de Bomberil)
    };
    raices.forEach(mira);
    B[1].sort((x, y) => posTema(x) - posTema(y));
    return B;
  }
  /** Sin mazos del temario: los de cada persona, sin los vacíos que llegan de la nube antes que sus tarjetas (Pedro, 24/12). Uno recién creado aquí sí sale. */
  function sinTemario() { const con = new Set(bloques()[0].map(d => d.id)); return raices.filter(d => !esDemo(d) && (con.has(d.id) || d.source === 'manual')); }
  function idsBloque(n) {
    const out = [], anda = d => { if (extOculta(d)) return; out.push(d.id); d.children.forEach(anda); };
    bloques().forEach((l, i) => { if (!n || n === i || n === -1 && i > 0 || n === -2 && !i) l.forEach(anda); });
    return out;
  }

  // ----- Mazos que juntan varios temas porque sus .apkg se importaron dentro de uno solo (p. ej. «Edificaciones»). Lo pasado a mano no cuenta. -----
  /** [{d, por: Map número de Anki → tarjetas, n: cuántos temas}]. no: ids que la persona ya ha descartado. */
  function mazosMezclados(no = []) {
    const M = new Map();
    for (const c of cache.cards) {
      const p = orden['#' + c.sourceDeckId];
      if (p == null || c.deletedAt || c.movedDeckId) continue;
      let g = M.get(c.deckId); if (!g) M.set(c.deckId, g = { temas: new Set(), por: new Map() });
      g.temas.add(Math.floor(p / 2));
      const k = String(c.sourceDeckId); if (!g.por.has(k)) g.por.set(k, []);
      g.por.get(k).push(c);
    }
    return cache.decks.filter(d => !d.deletedAt && !no.includes(d.id) && M.get(d.id)?.temas.size > 1).map(d => ({ d, por: M.get(d.id).por, n: M.get(d.id).temas.size }));
  }
  /** Cómo separarlos en un mazo por tema: {mazos, tarjetas: [[tarjeta, cambios]], nuevos: Map id de antes → los de ahora}. No guarda nada.
      Cada tarjeta vuelve al mazo de su .apkg, con el mismo id que tendría importado aparte: reimportarlo o separarlo en otro dispositivo no duplica nada. */
  function separar(L, indice) {
    const nombre = new Map(indice.map(m => [String(m.id), String(m.mazo).split('::').pop()])), mazos = new Map(), tarjetas = [], nuevos = new Map();
    for (const { d, por } of L) {
      const dest = new Map();
      for (const [sid, cs] of por) {
        const pos = orden['#' + sid], id = `anki-deck:${cs[0].id.split(':')[1]}:${sid}`;
        let m = idMazo(d) === sid ? d : mazos.get(id) || cache.decks.find(x => !x.deletedAt && x.id !== d.id && !L.some(y => y.d === x) && posTema(x) === pos);
        if (!m) m = { ...(cache.decks.find(x => x.id === id) || { id, order: d.order || 0, source: 'anki', sourceId: sid, collectionId: cs[0].collectionId, contentRevision: 1 }), name: nombre.get(sid), parentId: d.parentId || null, deletedAt: null };
        if (m === d) m.name = nombre.get(sid);
        mazos.set(m.id, m); dest.set(sid, m);
        if (m !== d) for (const c of cs) tarjetas.push([c, { movedDeckId: m.id, deckId: m.id }]);
      }
      for (const [sid, m] of dest) {
        const p = orden['#' + sid];
        if (p % 2 < 1 || m.extOf) continue;
        const main = [...dest].find(([k]) => orden['#' + k] === p - 1)?.[1];
        if (main && !extDe(main.id)) { m.extOf = main.id; m.extOn = por.get(sid).some(c => c.phase && c.phase !== 'new'); }
      }
      nuevos.set(d.id, [...dest.values()].map(m => m.id));
    }
    return { mazos: [...mazos.values()], tarjetas, nuevos };
  }

  return {
    get raices() { return raices; }, rehacer, enOrden, nodo, ponOrden, hayOrden,
    posTema, numTema, nombreFila, bloqueDe, bloqueDeAnki, enPuerta, esDemo, bloques, sinTemario, nodoVisible,
    collectDesc, scopeCon, cartasDe, extDe, sinEnchufar, sugerencias, parDeTarjeta, mazosMezclados, separar,
  };
}
