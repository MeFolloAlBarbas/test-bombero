// Lo que toca hoy en Monkey (24/12/2026): los límites del día (cupo de nuevas, techo, descanso, mazos del plan) y los números azul, rojo y verde.
// Antes estaba repartido por main.js. La lista de hoy (sesion.js) y los contadores salen de aquí: un límite se cambia en un solo sitio y vale para los
// dos, como en Anki. No pinta ni guarda. Pruebas en tests/hoy.test.js.
//
// primero(): si es el dueño, que estudia las nuevas en el orden en que les salen a quienes compran los mazos (Pedro, 31/12: para revisarlas antes que nadie).
// cache: las listas en memoria y los ajustes. arbol: monkey/arbol.js. hoy(): el día de hoy. ampliada(): si se sigue estudiando en día de descanso.
import { classifyCard, dayNumber, effectiveFactor, instantForDayStart, keyFromDayNumber, localDayKey } from './core.js?v=1';
import { allocateDay, nuevasDesdeLarga, partesNuevas, repartirTecho } from './planner.js?v=1';
import { ordenComun, turnos } from './rondas.js?v=1';
import { abiertos, claveFila, esNuevo, filaDe, sitio } from './abiertos.js?v=1';
import { idMazo } from './arbol.js?v=1';
import { ajustesDelDia, cupo as cupoDelPlan, planFijo } from './plan.js?v=1';

export function crearHoy({ cache, arbol, hoy, ampliada = () => false, primero = () => false, bcm = () => false }) {
  const plan = () => planFijo(cache?.settings), jornada = dia => effectiveFactor(dia, cache.settings.week);

  // ----- Límites del día -----
  const descanso = () => jornada(hoy()) <= 0;
  /** Hoy se ha parado con «Hoy no estudio»: todo se ha corrido un día (-1 en los días sueltos). */
  const pausa = () => cache.settings.week?.dates?.[hoy()] === -1;
  /** Empezada ese día de verdad: al enseñarla se le pone la fecha, pero si se deshace vuelve a ser nueva y no gasta cupo (16/12). */
  const empezada = (c, dia) => c.introducedDay === dia && c.phase !== 'new';
  const empezadasHoy = () => { const dia = hoy(); return cache.cards.filter(c => empezada(c, dia)).length; };
  /** Nuevas que tocan ese día según el plan (null: sin plan o día de descanso). */
  const cupo = (dia = hoy()) => cupoDelPlan(cache.settings, dia);
  /** El día elegido para empezar, si aún no ha llegado (null: ya ha empezado). */
  const empiezaEl = () => cache.settings.empieza > hoy() ? cache.settings.empieza : null;
  const cupoLleno = () => { const q = cupo(); return q != null && empezadasHoy() >= q; };
  /** Nuevas al día de un mazo, si la persona se las ha puesto. */
  const limiteDeMazo = d => d?.newLimitUser ? d.newLimit ?? null : null;
  /** Mazos que entran en el plan: todos menos los que se han dejado fuera y las extensiones sin enchufar (null: sin plan). */
  function mazosDelPlan() {
    const p = plan(); if (!p) return null;
    const fuera = new Set(p.fuera), no = arbol.sinEnchufar();
    return new Set(cache.decks.filter(d => !d.deletedAt && (!fuera.has(d.id) || (cache.enOrden || primero()) && arbol.enPuerta(d)) && !no.has(d.id)).map(d => d.id));
  }
  // Los temas del temario se abren para todos en el mismo orden (abiertos.js); los repasos salen siempre, y los mazos propios van aparte. cache.enOrden: lo dice el
  // servidor, que tampoco entrega un tema cerrado. Una suspendida sin descargar cuenta: el servidor no la ha entregado.
  const sitioDe = d => sitio(arbol.posTema(d), bcm());
  const comoMazo = (d, quedan, total) => ({ id: d.id, nombre: d.name, p: arbol.posTema(d), nuevo: esNuevo(idMazo(d)), quedan, total });
  // Empezado, como lo cuenta el servidor: alguna tarjeta suya ya ha llegado o se ha estudiado.
  const empezados = () => new Set(cache.cards.filter(c => !c.deletedAt && (c.phase !== 'new' || !c.sinTexto)).map(c => c.deckId));
  function temasAbiertos() {
    if (!cache.enOrden) return null;
    const hay = new Map(), L = cache.decks.filter(d => !d.deletedAt && arbol.enPuerta(d));
    for (const c of cache.cards) if (c.phase === 'new' && !c.deletedAt && (!c.suspended || c.sinTexto)) hay.set(c.deckId, (hay.get(c.deckId) || 0) + 1);
    const ya = empezados(), si = abiertos(L.map(d => { const q = hay.get(d.id) || 0; return comoMazo(d, q, q + (ya.has(d.id) ? 1 : 0)); }), bcm(), cache.settings.temas);
    return { ok: new Map(L.map(d => [d.id, si.has(d.id)])), ahora: L.filter(d => si.has(d.id) && hay.get(d.id)).sort((a, b) => sitioDe(a) - sitioDe(b)),
      /** Los que se abrirán después, en el orden en que tocarán. */
      luego: () => { const P = L.filter(d => Math.floor(arbol.posTema(d)) % 2 === 0); return [...new Set(ordenComun(P.map(d => comoMazo(d, hay.get(d.id) || 0)), Infinity, bcm(), cache.settings.temas))].filter(id => !si.has(id)).map(id => P.find(d => d.id === id)); } };
  }
  /** Para «Temas» (temas.js): en cada fila, el que se está haciendo (null: ninguno empezado), el que viene y los que se pueden elegir. */
  function filasTemas(temas = cache.settings.temas || {}) {
    if (!cache.enOrden) return [];
    const ya = empezados(), n = new Map(), F = new Map();
    for (const c of cache.cards) if (!c.deletedAt) { const x = n.get(c.deckId) || [0, 0]; x[0]++; if (c.phase !== 'new') x[1]++; n.set(c.deckId, x); }
    for (const d of cache.decks.filter(d => !d.deletedAt && arbol.enPuerta(d) && arbol.posTema(d) % 2 === 0).sort((a, b) => sitioDe(a) - sitioDe(b))) {
      const k = claveFila(arbol.posTema(d), esNuevo(idMazo(d)), bcm()), [total, vistas] = n.get(d.id) || [0, 0]; if (!total) continue;
      if (!F.has(k)) F.set(k, []); F.get(k).push({ id: d.id, p: arbol.posTema(d), nombre: d.name, empezado: ya.has(d.id), parte: vistas / total, queda: total - vistas });
    }
    return [...F].map(([clave, L]) => {
      const ahora = L.find(m => m.empezado && m.queda) || null, opciones = L.filter(m => !m.empezado && m.queda);
      return { clave, ahora, opciones, despues: opciones.find(m => m.p === temas[clave]) || opciones[0] || null };
    });
  }
  /** Quien estrena y aún no ha pasado por «¿Por dónde empiezas?». */
  const porElegir = () => !!cache.enOrden && !cache.settings.temas && !cache.settings.empieza && !cache.cards.some(c => c.lastAnsweredAt);
  const permite = () => { const a = temasAbiertos(); return c => a?.ok.get(c.deckId) !== false; };
  const mazos = (dia = hoy()) => cupo(dia) != null ? mazosDelPlan() : null;

  // Techo de tarjetas al día (16/12): las que hoy esperan y las nuevas que caben. Se guarda mientras no cambien las tarjetas ni los ajustes: es caro.
  let techoHoy = null; const extras = new Set();
  function conTecho() {
    const s = cache.settings;
    if (!(Number(s.techoDia) > 0) || descanso()) return null;
    const day = hoy(), q = cupo(day), f = jornada(day), k = [day, s.techoDia, q, s.globalNewLimit, s.maxInterval, s.fsrsMaxInterval, s.scheduler, f].join('|');
    if (techoHoy?.k !== k || techoHoy.cards !== cache.cards) {
      const no = arbol.sinEnchufar(), pd = mazosDelPlan(), pide = q ?? (s.globalNewLimit == null ? null : Math.ceil(s.globalNewLimit * f));
      // Solo se guarda sitio para las nuevas que quedan: al acabarse, el techo entero es para los repasos (30/12: con 79 nuevas al día, salían 79 menos).
      const nuevas = pide == null ? null : Math.min(pide, cache.cards.filter(c => empezada(c, day) || c.phase === 'new' && !c.conflict && classifyCard(c, day) && !no.has(c.deckId) && (!pd || pd.has(c.deckId))).length);
      techoHoy = { k, cards: cache.cards, ...repartirTecho({ cards: no.size ? cache.cards.filter(c => !no.has(c.deckId)) : cache.cards, day, config: s, nuevas }) };
    }
    return techoHoy;
  }
  const esperan = () => conTecho()?.esperan || null;
  const esExtra = c => extras.has(hoy() + c.id), espera = c => !!esperan()?.has(c.id) && !esExtra(c);
  const noEsperar = c => { extras.add(hoy() + c.id); };   // «Hacerlas ahora», al acabar un mazo: hoy sale aunque pase del techo o ya haya salido su hermana

  let horasDe = null;   // cuándo empieza y acaba el día: calcularlo es lento y se pide por cada mazo
  function horas(day) {
    const tz = cache.settings.timezone;
    if (horasDe?.day !== day || horasDe.tz !== tz) horasDe = { day, tz, desde: instantForDayStart(day, tz), hasta: instantForDayStart(keyFromDayNumber(dayNumber(day) + 1), tz) };
    return horasDe;
  }
  // Hermanas: de los repasos de una misma nota sale uno al día (allocateDay, en planner.js); los demás esperan a mañana y no se cuentan (24/12). Si hoy
  // ya se ha respondido otro, o está en pasos cortos, esperan todos. Una empezada hoy no cuenta: la lista de hoy se hizo antes de empezarla.
  // Las notas con más de una tarjeta se apuntan una vez por lista: al responder, la tarjeta cambia en su mismo sitio.
  let conHermanas = null;
  function hermanasQueEsperan(day) {
    if (conHermanas?.de !== cache.cards || conHermanas.n !== cache.cards.length) {
      const veces = new Map(); for (const c of cache.cards) if (c.noteId) veces.set(c.noteId, (veces.get(c.noteId) || 0) + 1);
      conHermanas = { de: cache.cards, n: cache.cards.length, sitios: cache.cards.flatMap((c, i) => veces.get(c.noteId) > 1 ? [i] : []) };
    }
    const { desde, hasta } = horas(day), sale = new Map(), usadas = new Set(), out = new Set();
    for (const i of conHermanas.sitios) {
      const c = cache.cards[i];
      if (c.phase === 'new' || c.introducedDay === day || c.conflict) continue;
      if (c.lastAnsweredAt >= desde && c.lastAnsweredAt < hasta) usadas.add(c.noteId);
      if (c.dueKind === 'short' ? !(c.dueAt < hasta) : !(c.dueDay <= day)) continue;
      if (!classifyCard(c, day) || esExtra(c) || espera(c)) continue;
      if (c.dueKind === 'short') { usadas.add(c.noteId); continue; }
      const a = sale.get(c.noteId), antes = !a || c.dueDay < a.dueDay || c.dueDay === a.dueDay && String(c.id).localeCompare(String(a.id)) < 0;
      if (!antes) out.add(c.id); else { if (a) out.add(a.id); sale.set(c.noteId, c); }
    }
    for (const [nota, c] of sale) if (usadas.has(nota)) out.add(c.id);
    return out;
  }

  /** Los ajustes con los que se reparten las nuevas de ese día. */
  const ajustes = (dia = hoy()) => ajustesDelDia(cache.settings, dia, { esHoy: dia === hoy(), techo: conTecho, hechas: empezadasHoy });
  const limiteFijo = (dia = hoy()) => cupo(dia) != null ? null : cache.settings.globalNewLimit ?? null;
  const todasLasNuevas = (dia = hoy()) => ajustes(dia).globalNewLimit == null;

  // ----- La lista de hoy (la lleva sesion.js) -----
  // «Uno detrás de otro»: orden de los mazos guardado en el plan, cada uno con su extensión; los que no estén, detrás.
  const enSerie = () => plan()?.modo === 'seguido' && !cache.enOrden && !primero();
  const ordenDelPlan = base => [...new Set([...plan().orden.flatMap(id => [id, arbol.extDe(id)?.id].filter(Boolean)), ...base])];
  // Sitio de cada tarjeta del temario en el orden común, contando también las ya estudiadas. Solo cambia si cambia la colección.
  let sitios = null;
  function sitioComun() {
    const no = arbol.sinEnchufar(), k = [...no].join();
    if (sitios?.de === cache.cards && sitios.n === cache.cards.length && sitios.k === k) return sitios.M;
    const D = new Map(cache.decks.filter(d => !d.deletedAt && !no.has(d.id) && arbol.enPuerta(d)).map(d => [d.id, []])), M = new Map(), van = new Map();
    for (const c of cache.cards) if (!c.deletedAt) D.get(c.deckId)?.push(c);
    for (const L of D.values()) L.sort((a, b) => (a.sourceOrder ?? 0) - (b.sourceOrder ?? 0) || String(a.id).localeCompare(String(b.id)));
    ordenComun(cache.decks.filter(d => D.has(d.id)).map(d => comoMazo(d, D.get(d.id).length)), Infinity, bcm())
      .forEach((id, i) => { const n = van.get(id) || 0; van.set(id, n + 1); M.set(D.get(id)[n].id, i); });
    sitios = { de: cache.cards, n: cache.cards.length, k, M }; return M;
  }
  const colaComun = listas => { const M = sitioComun(), ya = new Set(listas.map(c => c.id)); return cache.cards.filter(c => c.phase === 'new' && !c.suspended && !c.deletedAt && M.has(c.id) && !ya.has(c.id)).sort((a, b) => M.get(a.id) - M.get(b.id)).map(c => c.deckId); };
  function temasDe(day, listas = []) {
    const total = new Map(), antes = new Map(), hechas = new Map(), mas = (m, id) => m.set(id, (m.get(id) || 0) + 1), mazo = new Map(cache.decks.map(d => [d.id, d]));
    for (const c of cache.cards) { if (c.deletedAt) continue; mas(total, c.deckId); if (empezada(c, day)) mas(hechas, c.deckId); else if (c.phase !== 'new') mas(antes, c.deckId); }
    for (const c of listas) mas(hechas, c.deckId);
    if (primero()) return { puerta: id => { const d = mazo.get(id); return d && arbol.enPuerta(d) ? 'comun' : 0; }, hechas, cola: colaComun(listas) };
    return { puerta: id => { const d = mazo.get(id); return d && arbol.enPuerta(d) ? cache.enOrden ? filaDe(arbol.posTema(d), esNuevo(idMazo(d))) : arbol.bloqueDe(d) : 0; }, visto: cache.enOrden ? new Map(cache.decks.map(d => [d.id, -sitioDe(d)])) : new Map([...antes].map(([id, n]) => [id, n / total.get(id)])), hechas };
  }
  // Con plan y sin «uno detrás de otro»: pocos temas abiertos a la vez. Lo visto se mira sin contar lo de hoy, para que no cambien a mitad del día.
  function reparte(cards, day, config, desdeLarga, listas, conCupo = cupo(day) != null) {
    const orden = arbol.enOrden();
    return allocateDay({ cards, day, config, deckLimits: conCupo ? {} : Object.fromEntries(cache.decks.map(x => [x.id, limiteDeMazo(x)])), deckPriority: enSerie() ? ordenDelPlan(orden) : orden, observedCosts: cache.observedCosts, proportionalNew: conCupo ? 'seq' : false, temas: conCupo && !enSerie() ? temasDe(day, listas) : null, desdeLarga });
  }
  function planDeHoy(dia) { const pd = mazos(dia), si = permite(); return reparte(cache.cards.filter(c => !arbol.esDemo(c) && (c.phase !== 'new' || (!pd || pd.has(c.deckId)) && si(c)) && !c.conflict && !espera(c)), dia, ajustes(dia)); }
  // listas: las nuevas ya preparadas, en su orden; con ellas se sabe cuántas van desde la última larga.
  const repartirNuevas = (cartas, dia, listas) => reparte(cartas.filter(permite()), dia, cupo(dia) != null ? { ...cache.settings, globalNewLimit: null } : ajustes(dia), nuevasDesdeLarga(cache.cards, listas), listas).tasks;

  // «Estudiar hoy» en un descanso o en media jornada: las nuevas que se añaden, elegidas como en un día entero (31/12; antes, las primeras de la lista, sin mirar temas).
  // cartas: lo que se estudia. parte: lo que se suma de jornada; quedaba: lo que falta para el día entero. listas: las que ya están en la lista de hoy.
  const ENTERO = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 };
  function nuevasAlAmpliar(cartas, parte, quedaba, listas = []) {
    const day = hoy(), pd = mazosDelPlan(), si = permite(), ya = new Set(listas.map(c => c.id)), lim = ajustes(day).globalNewLimit;
    const libres = cartas.filter(c => classifyCard(c, day) === 'new' && !ya.has(c.id) && (!pd || pd.has(c.deckId)) && si(c)).sort((a, b) => (a.sourceOrder ?? 0) - (b.sourceOrder ?? 0));
    const n = lim == null ? Math.ceil(libres.length * Math.min(1, parte / quedaba)) : Math.max(0, Math.ceil(lim * parte) - empezadasHoy());
    if (!n || !libres.length) return [];
    const de = new Map(libres.map(c => [c.id, c])), tocan = reparte(libres, day, { ...cache.settings, week: ENTERO, globalNewLimit: null }, nuevasDesdeLarga(cache.cards, listas), listas, !!pd && lim != null).tasks.map(t => de.get(t.cardId));
    return [...new Set([...tocan, ...libres])].slice(0, n);   // las que el reparto deja fuera (hermanas), al final
  }

  // ----- Los números. Iguales en la biblioteca y al estudiar (2/12): azul = nuevas que tocan hoy; rojo = en aprendizaje que vencen hoy (incluidas las de
  // 15 min); verde = repasos que vencen hoy o atrasados. ids: los mazos que se cuentan. filtro(c): solo esas tarjetas. -----
  // recuento(): lo que es igual para todos los mazos, hecho una vez. Al contar muchos seguidos se pide uno y se pasa a cada cuenta: si no, cada fila
  // de la biblioteca volvía a recorrer toda la colección (26/12). Vale solo mientras se pinta: al responder, las tarjetas cambian en su sitio.
  function recuento() {
    const day = hoy(), rest = descanso() && !ampliada(), pd = mazosDelPlan(), si = permite(), porMazo = new Map();
    for (const c of cache.cards) { const L = porMazo.get(c.deckId); if (L) L.push(c); else porMazo.set(c.deckId, [c]); }
    const lim = rest ? null : ajustes(day).globalNewLimit;
    return { day, rest, pd, si, porMazo, hermanas: hermanasQueEsperan(day), parte: lim == null ? null : cupo(day) != null ? parteDelCupo(day, lim, pd, si) : parteDelLimite(day, lim, si) };
  }
  // estudiando: los mazos se han abierto a propósito. Si ninguno es de los temas abiertos, sus nuevas salen igual, así que se cuentan.
  function cuentas(ids, filtro, rec, estudiando = false) {
    const { day, rest, pd, si, porMazo, hermanas, parte } = rec || recuento();
    const out = { new: 0, learning: 0, review: 0 }, tz = cache.settings.timezone;
    if (rest && !estudiando) return out;   // en un descanso no toca nada: la portada enseñaba las que vencían y al entrar no salía ninguna (Pedro, 31/12)
    for (const id of ids) for (const c of porMazo.get(id) || []) {
      if (c.conflict || filtro && !filtro(c)) continue;
      const k = classifyCard(c, day); if (!k) continue;
      if (k === 'new') { if (!rest && (!pd || pd.has(c.deckId)) && si(c)) out.new++; continue; }
      // Las de pasos cortos (10-15 min) cuentan por el día de su vencimiento aunque no tengan dueDay (las importadas de Anki
      // en aprendizaje no lo traían): si no, al pulsar «Otra vez» el rojo subía en 1 aunque la tarjeta ya era roja (3/12).
      const due = c.dueKind === 'short' ? (c.dueAt ? localDayKey(c.dueAt, tz) : c.dueDay || day) : c.dueDay;
      if (due && due <= day && !espera(c) && !hermanas.has(c.id)) out[k]++;
    }
    if (parte) out.new = parte(ids, out.new, estudiando);
    return out;
  }
  // Con plan, el cupo de hoy es de toda la colección: cada mazo enseña las que le tocan, con los mismos turnos que al estudiar.
  // En un descanso ampliado, el día cuenta como entero: con 0, las nuevas que se están haciendo salían como «0» (Pedro, 27/12).
  const parteDeJornada = day => jornada(day) || (ampliada() ? 1 : 0);
  function parteDelCupo(day, lim, pd, si) {
    const total = Math.ceil(lim * parteDeJornada(day)), entra = c => (!pd || pd.has(c.deckId)) && si(c), libres = Math.max(0, total - cache.cards.filter(c => empezada(c, day)).length), hay = new Map(), partes = new Map();
    for (const c of cache.cards) if (c.phase === 'new' && !c.conflict && classifyCard(c, day) && entra(c)) hay.set(c.deckId, (hay.get(c.deckId) || 0) + 1);
    let abiertos = null;
    if (enSerie()) { let n = libres; for (const id of ordenDelPlan(arbol.enOrden())) { const k = Math.min(n, hay.get(id) || 0); if (k) partes.set(id, k); n -= k; } }
    else { const t = turnos({ ...temasDe(day), hay, cuantas: libres, orden: arbol.enOrden() }); abiertos = t.abiertos; for (const id of t.mazos) partes.set(id, (partes.get(id) || 0) + 1); }
    return (ids, quedan, estudiando) => {
      let n = 0; for (const id of ids) n += partes.get(id) || 0;
      if (estudiando && !n && ![...ids].some(id => abiertos?.has(id))) n = libres;
      return Math.min(quedan, n);
    };
  }
  // Límite fijo: también es de toda la colección; cada mazo enseña la misma parte que le toca al estudiar.
  function parteDelLimite(day, lim, si) {
    const f = parteDeJornada(day), hay = new Map(), hechas = new Map(), mas = (m, id) => m.set(id, (m.get(id) || 0) + 1);
    for (const c of cache.cards) { const ya = empezada(c, day); if (ya) mas(hechas, c.deckId); if (ya || !c.conflict && classifyCard(c, day) === 'new' && si(c)) mas(hay, c.deckId); }
    const limites = Object.fromEntries(cache.decks.map(d => [d.id, limiteDeMazo(d)]).filter(x => x[1] != null).map(([id, v]) => [id, Math.ceil(v * f)]));
    const partes = partesNuevas({ hay, total: Math.ceil(lim * f), orden: arbol.enOrden(), limites });
    return (ids, quedan) => { let n = 0; for (const id of ids) n += Math.max(0, (partes.get(id) || 0) - (hechas.get(id) || 0)); return Math.min(quedan, n); };
  }

  return { filasTemas, porElegir, hoy, plan, descanso, pausa, empezada, empezadasHoy, cupo, empiezaEl, cupoLleno, limiteDeMazo, limiteFijo, todasLasNuevas, mazos, mazosDelPlan, ajustes, esperan, espera, noEsperar, temasAbiertos, permite, hermanas: () => hermanasQueEsperan(hoy()), planDeHoy, repartirNuevas, nuevasAlAmpliar, recuento, cuentas, azules: ids => cuentas(ids, null, null, true).new };
}
