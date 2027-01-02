// Sesión de estudio de Monkey (17/12/2026, último paso de la revisión de arquitectura).
// Manda en la lista de hoy: qué tarjetas entran, cuál sale ahora, qué se guarda al responder y cómo se deshace. No pinta nada: main.js
// enseña lo que esta pieza decide. Es la única que escribe en «tasks» y «sessions»; nadie más fabrica tareas a mano.
//   const s = crearSesion({ cache, base, reglas });
//   await s.abrir(mazos);                     // Set con los ids de los mazos que se estudian
//   const carta = await s.siguiente();        // la que toca, o null si hoy no queda nada
//   const r = await s.responder('good', carta, { config });   // { guardado, deshacer } · { enOtroSitio } · { repetida }
//   await s.siguiente('good');                // tras responder: usa la lista ya leída y manda «Otra vez» al final
//   await s.deshacer(r.deshacer);             // vuelve la tarjeta, su tarea y el resumen del día
// Para leer: s.fila (la sesión de hoy, null si no hay), s.ambito, s.tareas (pendientes del ámbito), s.extras y s.proxima (la siguiente que espera).
// base(): la base de datos abierta. reglas: lo que deciden los ajustes (reparto, techo, límite de nuevas); ver REGLAS en main.js.
// El orden, los intervalos y los contadores no se deciden aquí: están en core.js y planner.js.
// Pruebas en tests/sesion.test.js, con la base de datos de verdad en memoria.
import { classifyCard, createOperationId, localDayKey, orderTaskQueue, respondidaTrasTarea, tareaCaducada } from './core.js?v=1';
import { closePriorSessions, createDailySession, getAll, getOne, getTasksForSession, markIntroducedAtomic, pendientesDe, putOne, saveAnswerAtomic } from './storage.js?v=1';
import { estimateObservedCosts } from './planner.js?v=1';
import { faltaTexto } from './plataforma.js?v=1';
import { antesDeLarga, tieneLarga } from './larga.js?v=1';
import { elegir } from './rondas.js?v=1';

// Con «todas las nuevas» no se crean miles de tareas de golpe: se van añadiendo de tanda en tanda (los contadores muestran todas).
export const TANDA_NUEVAS = 40;

export function crearSesion({ cache, base, reglas }) {
  let fila = null, ambito = new Set(), tareas = [], tarea = null, extras = [], proxima = null, ultimaId = null, dispositivo = {};
  // Lista de hoy ya leída: se lee con la tarjeta en pantalla para no esperarla al responder. Vale solo si nadie ha escrito en «tasks» desde
  // entonces (db.tareasV, en storage.js: cuenta cualquier escritura).
  let leidas = null;

  const enMemoria = id => cache.cards.find(c => c.id === id);
  const dentro = t => ambito.has(t.deckId);
  const leer = () => getTasksForSession(base(), fila.id);
  const pendientes = filas => { tareas = pendientesDe(filas, [...ambito]); };
  const alDia = () => leidas && leidas.s === fila?.id && leidas.v === base().tareasV ? leidas.filas : null;
  const trasLaUltima = filas => filas.reduce((n, t) => Math.max(n, t.order ?? 0), 0) + 1;

  // Todo lo que cambia la lista de hoy pasa por aquí, en una sola escritura: tareas nuevas o cambiadas, las que se quitan y la propia sesión.
  async function escribe(filas, { quitar = [], sesion = false } = {}) {
    if (!filas.length && !quitar.length && !sesion) return;
    const tx = base().transaction(['tasks', 'sessions'], 'readwrite');
    const fin = new Promise((si, no) => { tx.oncomplete = () => si(); tx.onerror = tx.onabort = () => no(tx.error || new Error('No se ha podido guardar la lista de hoy.')); });
    for (const t of filas) tx.objectStore('tasks').put(t);
    for (const t of quitar) tx.objectStore('tasks').delete(t.id);
    if (sesion) tx.objectStore('sessions').put(fila);
    await fin;
  }
  function nuevaTarea(c, marca, resto) {
    const grupo = classifyCard(c, reglas.hoy()) || 'review';
    return { id: `${fila.id}:${marca}`, sessionId: fila.id, cardId: c.id, deckId: c.deckId, category: grupo, originCategory: grupo, dueAt: c.dueAt || 0, dueDay: c.dueDay || null, status: 'pending', createdAt: Date.now(), ...resto };
  }
  const reabre = () => { fila.status = 'active'; delete fila.completedAt; };

  // ----- Abrir y cerrar -----
  // Un solo plan al día para toda la colección: abrir otro mazo no multiplica lo que toca hoy.
  async function abrir(mazos) {
    const db = base(), dia = reglas.hoy();
    ultimaId = null; proxima = null; ambito = mazos;
    const hecha = await getOne(db, 'sessions', `${dia}:__global__`);
    if (hecha) { fila = hecha; await quitarAdelantosMezclados(dia); await ajustarAlLimite(dia); }
    else {
      await closePriorSessions(db, dia);
      const plan = reglas.planDeHoy(dia);
      if (reglas.todasLasNuevas(dia)) { let n = 0; plan.tasks = plan.tasks.filter(t => t.kind !== 'new' || n++ < TANDA_NUEVAS); }
      fila = await createDailySession(db, { deckId: '__global__', day: dia, tasks: plan.tasks, capacity: plan.capacity, theoreticalLoadCost: plan.theoreticalLoadCost });
      const esperan = reglas.esperan();
      if (esperan?.size) fila.esperan = [...esperan];
      fila.limite = reglas.limiteFijo(dia);
      await escribe([], { sesion: true });
    }
    await recolocar();
    await reponerEsperas();
    await completarNuevas(dia);
    // La última respondida hoy en estos mazos: al salir y volver a entrar tampoco salen dos repetidas seguidas (Pedro, 24/12: salía otra larga cada vez).
    const ses = fila, filas = ses ? await leer() : [];
    if (ses && fila === ses) tarea = filas.filter(t => t.completedAt && dentro(t)).sort((a, b) => b.completedAt - a.completedAt)[0] || null;
  }
  function cerrar() { fila = null; tareas = []; ambito = new Set(); tarea = null; proxima = null; }

  // Tareas de tarjetas que han cambiado de mazo sin pasar por mudar() (en otro dispositivo o antes del 17/12): van al mazo de su tarjeta. Si no,
  // una tarjeta ya pasada a una extensión sin enchufar seguía saliendo al estudiar el mazo.
  async function recolocar() {
    const todas = await leer(), mazo = new Map(cache.cards.map(c => [c.id, c.deckId])), mal = todas.filter(t => (t.status === 'pending' || t.status === 'waiting') && mazo.has(t.cardId) && mazo.get(t.cardId) !== t.deckId);
    for (const t of mal) t.deckId = mazo.get(t.cardId);
    for (const t of todas) if (t.kind === 'extra' && t.status === 'pending') reglas.noEsperar({ id: t.cardId });   // los extras pedidos antes de recargar siguen contando
    await escribe(mal);
  }

  // Hasta el 27/12 a las 13:36, «Estudiar hoy» del descanso metía también adelantos sin pedirlos: los que sigan sin hacer salen de la lista.
  async function quitarAdelantosMezclados(dia) {
    const porId = new Map(cache.cards.map(c => [c.id, c])), antes = Date.UTC(2026, 11, 27, 12, 36);
    await escribe([], { quitar: (await leer()).filter(t => t.status === 'pending' && t.kind === 'advanced' && t.createdAt < antes && t.id.includes(':extend:') && porId.get(t.cardId)?.dueDay > dia) });
  }

  // Si «Nuevas al día» cambia con el día empezado, entran o salen las nuevas sin empezar hasta cumplir el límite. Una jornada ampliada no se recorta.
  async function ajustarAlLimite(dia) {
    const limite = reglas.limiteFijo(dia), mazos = reglas.mazos();
    if (mazos) await escribe([], { quitar: (await leer()).filter(t => t.kind === 'new' && t.status === 'pending' && !mazos.has(t.deckId)) });// mazos que ya no están en el plan
    if (fila.limite === limite) return;
    fila.limite = limite;
    if (limite == null || fila.extended > 0) return escribe([], { sesion: true });
    const todas = await leer(), hay = new Set(todas.map(t => t.cardId)), porId = new Map(cache.cards.map(c => [c.id, c]));
    const plan = reglas.planDeHoy(dia).tasks.filter(t => t.kind === 'new'), tocan = new Set(plan.map(t => t.cardId));
    const quitar = todas.filter(t => t.kind === 'new' && t.status === 'pending' && !tocan.has(t.cardId) && porId.get(t.cardId)?.introducedDay !== dia);
    let order = trasLaUltima(todas);
    const meter = plan.filter(t => !hay.has(t.cardId)).map(t => nuevaTarea(porId.get(t.cardId), `${t.cardId}:new`, { kind: 'new', order: order++, day: dia }));
    if (meter.length) reabre();
    await escribe(meter, { quitar, sesion: true });
  }

  // Si el techo sube o se quita con el día empezado, las que esperaban vuelven a la lista de hoy.
  async function reponerEsperas() {
    if (!fila?.esperan?.length) return;
    const aun = reglas.esperan(), vuelven = fila.esperan.filter(id => !aun?.has(id));
    if (!vuelven.length) return;
    const dia = reglas.hoy(), porId = new Map(cache.cards.map(c => [c.id, c])), todas = await leer(), hay = new Set(todas.map(t => t.cardId)), meter = [];
    let order = trasLaUltima(todas);
    for (const id of vuelven) { const c = porId.get(id); if (c && !hay.has(id) && c.dueDay && c.dueDay <= dia && classifyCard(c, dia)) meter.push(nuevaTarea(c, `${id}:${c.dueAt || c.dueDay}`, { kind: 'due', order: order++, day: dia })); }
    fila.esperan = fila.esperan.filter(id => aun?.has(id));
    await escribe(meter, { sesion: true });
  }

  // Nuevas de lo que se estudia sin tarea abierta hoy. Una que sigue siendo nueva con su tarea ya hecha (se deshizo en otro dispositivo) cuenta.
  function nuevasLibres(todas) {
    const mazos = reglas.mazos(), hay = new Set(todas.filter(t => t.status === 'pending' || t.status === 'waiting').map(t => t.cardId));
    return cache.cards.filter(reglas.permite?.() || (() => true)).filter(c => c.phase === 'new' && (!mazos || mazos.has(c.deckId)) && !c.deletedAt && !c.suspended && !c.orphan && !c.conflict && !hay.has(c.id) && dentro(c));
  }
  // Nuevas preparadas que de verdad pueden salir. Las de una tarjeta en la papelera o suspendida no cuentan: al cambiar la demo de versión, las
  // 40 de la vieja ocupaban todo el sitio y no salía ninguna de la nueva (Pedro, 23/12: «no me deja repetir la demo»).
  function preparadas(filas) {
    const fuera = new Set(cache.cards.filter(c => c.deletedAt || c.suspended).map(c => c.id));
    return filas.filter(t => t.status === 'pending' && t.kind === 'new' && dentro(t) && !fuera.has(t.cardId)).length;
  }
  // Con «todas las nuevas» o con reparto, mantiene siempre unas cuantas nuevas preparadas de los mazos que se estudian.
  // Devuelve true si ha añadido alguna. «filas»: la lista de hoy, si ya está leída.
  async function completarNuevas(dia = reglas.hoy(), filas = null) {
    const cupo = reglas.cupo(dia);
    if ((cupo == null && !reglas.todasLasNuevas(dia)) || !fila || (reglas.descanso() && !(fila.extended > 0))) return false;
    const ses = fila, todas = filas || await leer();
    if (fila !== ses) return false;
    const caben = (cupo != null ? Math.min(TANDA_NUEVAS, cupo - reglas.empezadasHoy()) : TANDA_NUEVAS) - preparadas(todas);
    if (caben <= 0) return false;
    const libres = nuevasLibres(todas);
    if (!libres.length) return false;
    const listas = todas.filter(t => t.status === 'pending' && t.kind === 'new' && dentro(t)).sort((a, b) => a.order - b.order).map(t => enMemoria(t.cardId)).filter(Boolean);
    const nuevas = reglas.repartirNuevas(libres, dia, listas).filter(t => t.kind === 'new').slice(0, caben), ahora = Date.now();
    let order = trasLaUltima(todas);
    await escribe(nuevas.map(t => ({ ...t, sourceTaskId: t.id, id: `${fila.id}:${t.cardId}:${t.dueAt || t.dueDay || 'new'}`, sessionId: fila.id, day: dia, status: 'pending', order: order++, createdAt: ahora })));
    return nuevas.length > 0;
  }

  // ----- Qué tarjeta toca -----
  // Las que esperaban unos minutos y ya han vencido pasan a pendientes, las primeras.
  async function activar(filas = null) {
    if (!fila) return null;
    const ses = fila, todas = filas || await leer(), ahora = Date.now(), toca = todas.filter(t => t.status === 'waiting' && t.dueAt <= ahora);
    for (const t of toca) { t.status = 'pending'; t.kind = 'short'; t.order = -1; }
    await escribe(toca);
    if (fila === ses) pendientes(todas);
    return todas;
  }
  // Tareas de antes de poner el techo: se saltan (no se dan por hechas) si la tarjeta hoy espera.
  const espera = (t, c) => (t.kind === 'due' || t.kind === 'overdue') && reglas.espera(c);
  // Eliminada, suspendida, sin texto o en espera: se salta, pero si se recupera vuelve a tocar.
  const seSalta = (t, c) => !!(c.deletedAt || c.suspended || faltaTexto(c) || espera(t, c));

  // Lo respondido hoy en lo que se estudia, en orden: con ello se sabe por dónde va la ronda (rondas.js).
  const respondidas = (filas, carta) => filas.filter(t => t.completedAt && t.status === 'done' && dentro(t) && carta(t.cardId)).sort((a, b) => a.completedAt - b.completedAt)
    .map(t => { const c = carta(t.cardId); return { carta: c, nueva: t.kind === 'new', corta: t.kind === 'short', mal: c.lastGrade === 'again' }; });

  // Las largas, repartidas entre todas las rojas que tocan (Pedro, 24/12: «así de tan seguido no da tiempo a asimilarlas»). Cuestan más, y por eso se
  // juntaban al principio; y falladas, salían una sí y una no. Con 30 rojas normales y 5 largas, una cada 6. Se recalcula en cada tarjeta, así que las que
  // vuelven a los 15 minutos entran en el reparto. Sin rojas normales, al menos una de otro color en medio. No cambia fechas ni qué toca hoy.
  // van: las que no son largas respondidas hoy desde la última larga.
  function reparte(cola, van, carta, hoy, hechas, ultima) {
    const alterna = L => L.length ? elegir(L, hechas, { carta, hoy, ultima }) : null, base = alterna(cola), larga = t => tieneLarga(carta(t.cardId)), roja = t => classifyCard(carta(t.cardId), hoy) === 'learning';
    // Una nueva larga espera a que hayan salido las normales que le tocan delante, si queda alguna (Pedro, 25/12: «me están saliendo muchas en las nuevas»).
    if (base?.kind === 'new' && larga(base)) {
      const nuevas = cola.filter(t => t.kind === 'new'), normales = nuevas.filter(t => !larga(t));
      return van < antesDeLarga(normales.length, nuevas.length - normales.length, van) && normales[0] || base;
    }
    if (!base || !roja(base)) return base;
    const rojas = cola.filter(roja), largas = rojas.filter(larga); if (!largas.length) return base;
    if (van < Math.max(1, Math.floor((rojas.length - largas.length + van) / largas.length))) return larga(base) ? alterna(rojas.filter(t => !larga(t))) || alterna(cola.filter(t => !larga(t))) || base : base;
    const toca = alterna(largas); return tarea?.kind === 'short' && toca.kind === 'short' && base.kind !== 'short' && !larga(base) ? base : toca;
  }
  function desdeLarga(filas, carta) {
    const hechas = filas.filter(t => t.completedAt && t.status === 'done'), ultima = hechas.reduce((n, t) => (tieneLarga(carta(t.cardId)) ? Math.max(n, t.completedAt) : n), 0);
    return hechas.filter(t => t.completedAt > ultima).length;
  }

  // La tarjeta que toca ahora. «nota»: la que se acaba de poner, si viene de responder. Si se sale de la sesión mientras decide, devuelve null.
  // «vista»: la que prevista() ya ha puesto en pantalla mientras se guardaba. Si sigue tocando, es esa: cambiarla perdía la respuesta de quien contesta
  // deprisa, y la tarjeta volvía en la misma sesión (Pedro, 29/12).
  async function siguiente(nota = null, vista = null) {
    const ses = fila, db = base();
    if (!ses) return null;
    let filas = await activar(nota ? alDia() : null);
    if (fila !== ses) return null;
    if ((reglas.todasLasNuevas() || reglas.cupo() != null) && preparadas(tareas) < 10 && await completarNuevas(undefined, filas)) {
      if (fila !== ses) return null;
      filas = await leer(); pendientes(filas);
    }
    const lleno = reglas.cupoLleno();
    if (lleno) {
      const sobran = filas.filter(t => t.status === 'pending' && t.kind === 'new');
      if (sobran.length) { await escribe([], { quitar: sobran }); tareas = tareas.filter(t => !sobran.includes(t)); }
    }
    const porId = new Map(cache.cards.map(c => [c.id, c])), ahora = Date.now(), hoy = reglas.hoy();
    const salta = t => { const c = porId.get(t.cardId); return !!c && seSalta(t, c); };
    // Ya respondida después de crear la tarea (en otro dispositivo o por otra tarea) y sin tocarle hoy: antes salía igual, como roja.
    const caducada = t => tareaCaducada(porId.get(t.cardId), t, ahora, hoy), jubila = t => { t.status = 'done'; t.stale = true; return putOne(db, 'tasks', t); };
    await reglas.traer(tareas, porId);
    if (fila !== ses) return null;
    const cola = [];
    for (const t of tareas) {
      if (salta(t) || t.status !== 'pending' || (t.dueAt && t.dueAt > ahora) || (lleno && t.kind === 'new')) continue;
      if (caducada(t)) { await jubila(t); continue; }
      cola.push(t);
    }
    let toca = vista && cola.find(t => t.cardId === vista) || !nota && tarea?.status !== 'done' && cola.find(t => t.id === tarea?.id) || reparte(cola, desdeLarga(filas, id => porId.get(id)), id => porId.get(id), hoy, respondidas(filas, id => porId.get(id)), ultimaId);
    // Vista la vuelta de rojas, las azules que marca el contador salen antes de repetirlas, aunque la lista de hoy se las hubiera dejado (Pedro, 17/12).
    if (!toca && reglas.azules(ambito) > 0) {
      const todas = await leer(); if (fila !== ses) return null;
      const c = nuevasLibres(todas).filter(c => !faltaTexto(c)).sort((a, b) => (a.sourceOrder ?? 0) - (b.sourceOrder ?? 0))[0];
      if (c) { toca = nuevaTarea(c, `${c.id}:new`, { kind: 'new', order: trasLaUltima(todas), day: hoy }); await escribe([toca]); tareas.push(toca); }
    }
    if (!toca) {
      // Si no queda nada por hacer ahora, las que vuelven más tarde HOY salen ya, la más próxima primero: si te toca hoy, la haces hoy.
      const zona = cache.settings.timezone, todas = await getTasksForSession(db, ses.id);
      const luego = orderTaskQueue(todas.filter(t => !salta(t) && (t.status === 'waiting' || (t.status === 'pending' && t.dueAt > ahora)) && dentro(t) && t.dueAt && localDayKey(t.dueAt, zona) <= hoy), { lastCardId: ultimaId, lastGrade: nota });
      for (const t of luego) {
        if (caducada(t)) { await jubila(t); continue; }
        t.status = 'pending'; t.kind = 'short'; t.order = -1; await putOne(db, 'tasks', t); toca = t; break;
      }
    }
    if (fila !== ses) return null;
    tarea = toca;
    if (!toca) {
      const quedan = (await getTasksForSession(db, ses.id)).some(t => t.status === 'pending' || t.status === 'waiting');
      if (!quedan && ses.status !== 'completed') { ses.status = 'completed'; ses.completedAt = Date.now(); await putOne(db, 'sessions', ses); }
      return null;
    }
    let carta = porId.get(toca.cardId) || (cache.apartadas?.some(c => c.id === toca.cardId) ? null : await getOne(db, 'cards', toca.cardId));
    if (!carta || carta.conflict) { toca.status = 'done'; if (carta) toca.conflict = true; await putOne(db, 'tasks', toca); return siguiente(nota, vista); }
    if (!await getOne(db, 'cards', carta.id)) await putOne(db, 'cards', carta);
    if (carta.phase === 'new' && !carta.introducedDay) { await markIntroducedAtomic(db, carta.id, hoy, await quien()); carta = reglas.vigente(await getOne(db, 'cards', carta.id)) || carta; }
    return fila === ses ? carta : null;
  }

  // Como Anki: la siguiente sale en el acto mientras se guarda la respuesta. Esto dice cuál será, sin leer ni escribir nada; siguiente() decide
  // después igual que siempre y, si eligiera otra, manda. Si cambia el orden allí, hay que cambiarlo aquí. null = mejor esperar.
  function prevista(actual, nota = 'good') {
    const filas = alDia(), ahora = Date.now(), hoy = reglas.hoy();
    if (!filas || !tarea || filas.some(t => t.status === 'waiting' && t.dueAt <= ahora)) return null;
    const lleno = reglas.cupoLleno(), porId = new Map(cache.cards.map(c => [c.id, c])), carta = id => porId.get(id);
    const cola = [];
    for (const t of pendientesDe(filas, [...ambito])) {
      if (t.id === tarea.id || t.cardId === actual.id || (t.dueAt && t.dueAt > ahora) || (lleno && t.kind === 'new')) continue;
      const c = carta(t.cardId);
      if (!c || c.conflict || faltaTexto(c)) { if (cola.length) continue; return null; }
      if (seSalta(t, c) || tareaCaducada(c, t, ahora, hoy)) continue;
      cola.push(t);
    }
    const t = reparte(cola, tieneLarga(actual) ? 0 : desdeLarga(filas, carta) + 1, carta, hoy,
      [...respondidas(filas, carta), { carta: actual, nueva: tarea.kind === 'new', corta: tarea.kind === 'short', mal: nota === 'again' }], actual.id);
    return t && enMemoria(t.cardId);
  }

  // ----- Responder y deshacer -----
  async function quien() {
    const db = base();
    if (dispositivo.db !== db) dispositivo = { db, id: (await getOne(db, 'meta', 'deviceId'))?.value || 'device' };
    return dispositivo.id;
  }
  async function responder(nota, carta, { config = cache.settings, largaMal } = {}) {
    const db = base(), ses = fila, esta = tarea, filas = alDia(), v = db.tareasV, dia = reglas.hoy();
    const [aparato, guardada, resumen] = await Promise.all([quien(), getOne(db, 'cards', carta.id), getOne(db, 'daily', dia)]);
    // La fila puede haber cambiado con la tarjeta en pantalla (reparto de fechas, sincronización, otra pestaña). Si no se ha respondido en otro
    // sitio, se sigue con la fila al día; antes fallaba siempre y no se podía pasar de esa tarjeta.
    if (guardada && (guardada.revision || 0) !== (carta.revision || 0)) {
      if ((guardada.lastAnsweredAt || 0) !== (carta.lastAnsweredAt || 0)) { esta.status = 'done'; await putOne(db, 'tasks', esta); return { enOtroSitio: true }; }
      carta = reglas.vigente(guardada);
    }
    const opId = createOperationId(aparato), antes = { card: structuredClone(guardada || carta), task: structuredClone(esta), day: dia, daily: resumen, sessionId: ses.id, opId };
    const r = await saveAnswerAtomic(db, { cardId: carta.id, grade: nota, sessionId: ses.id, taskId: esta.id, answeredAt: Date.now(), config, deviceId: aparato, operationId: opId, expectedRevision: carta.revision || 0, largaMal });
    if (fila === ses) ultimaId = carta.id;
    if (r.duplicate) return { repetida: true };
    r.card = reglas.vigente(r.card);
    ponCarta(r.card);
    if (r.review && !cache.reviews.some(x => x.id === r.review.id)) cache.reviews.push(r.review);   // puede haber llegado ya con el historial
    const i = cache.daily.findIndex(d => d.day === r.daily.day);
    if (i >= 0) cache.daily[i] = r.daily; else { cache.daily.push(r.daily); cache.daily.sort((a, b) => a.day < b.day ? -1 : 1); }
    cache.observedCosts = estimateObservedCosts(cache.daily, { weekFactors: cache.settings.week });
    // Solo ha escrito esta respuesta: la lista leída sigue valiendo, con estos dos cambios.
    if (filas && db.tareasV === v + 1) {
      const k = filas.findIndex(t => t.id === r.task?.id); if (k >= 0) filas[k] = r.task;
      if (r.vuelve) filas.push(r.vuelve);
      leidas = { s: ses.id, v: db.tareasV, filas };
    }
    return { guardado: r, deshacer: { ...antes, respondidaEn: r.card.lastAnsweredAt, waitingId: `${ses.id}:${r.card.id}:${r.card.dueAt}` } };
  }
  function ponCarta(c) { const i = cache.cards.findIndex(x => x.id === c.id); if (i >= 0) cache.cards[i] = c; else cache.cards.push(c); }

  // u: lo que devolvió responder(). Vuelve la tarjeta como estaba (con el texto vigente), su tarea y el resumen del día; devuelve la tarjeta.
  // Si después se contestó en otro dispositivo, no toca nada y devuelve null: se perdería esa respuesta.
  async function deshacer(u) {
    const db = base(), carta = { ...reglas.vigente(u.card) }, tx = db.transaction(['cards', 'reviews', 'daily', 'tasks', 'operations'], 'readwrite'), os = n => tx.objectStore(n);
    const fin = new Promise((si, no) => { tx.oncomplete = () => si(); tx.onerror = tx.onabort = () => no(tx.error || new Error('No se ha podido deshacer')); });
    const hay = await new Promise((si, no) => { const q = os('cards').get(carta.id); q.onsuccess = () => si(q.result); q.onerror = () => no(q.error); });
    if (hay?.lastAnsweredAt > u.respondidaEn) { await fin; return null; }
    carta.deshechaEn = Math.max(...[hay?.deshechaEn, hay?.lastAnsweredAt, u.respondidaEn].map(x => Number(x) || 0));   // hasta qué respuesta se ha deshecho: así los demás dispositivos también la quitan (gana.js)
    os('cards').put(carta); os('reviews').delete(u.opId); os('operations').delete(u.opId);
    if (u.waitingId !== u.task.id) os('tasks').delete(u.waitingId);
    os('tasks').put(u.task);
    if (u.daily) os('daily').put(u.daily); else os('daily').delete(u.day);
    await fin;
    ponCarta(carta);
    cache.daily = await getAll(db, 'daily');
    cache.reviews = cache.reviews.filter(x => x.id !== u.opId);
    if (fila) { pendientes(await leer()); tarea = u.task; }
    return carta;
  }

  // ----- Cambios en la lista de hoy -----
  // Lee la lista con la tarjeta en pantalla (la usa la respuesta) y apunta cuál es la próxima que espera. Devuelve la lista, o null si se ha salido.
  async function mirarEsperas() {
    const ses = fila, db = base(), v = db.tareasV;
    if (!ses) { proxima = null; return null; }
    const filas = await leer();
    if (fila !== ses) return null;
    if (v === db.tareasV) leidas = { s: ses.id, v, filas };
    proxima = filas.filter(t => t.status === 'waiting' && dentro(t)).sort((a, b) => a.dueAt - b.dueAt)[0] || null;
    return filas;
  }
  // Repasos de estas cartas que tocan ya y no están en la lista de hoy.
  async function buscarExtras(cartas, filas = null) {
    const ses = fila;
    if (!ses) { extras = []; return; }
    const hay = new Set((filas || await leer()).map(t => t.cardId)), hoy = reglas.hoy(), ahora = Date.now();
    extras = cartas.filter(c => !hay.has(c.id) && !c.suspended && !c.orphan && !c.conflict && !c.deletedAt && !(c.buried && (!c.buriedUntilDay || c.buriedUntilDay >= hoy)) && c.phase !== 'new' && (c.dueKind === 'short' ? (c.dueAt || Infinity) <= ahora : !!c.dueDay && c.dueDay <= hoy));
    if (reglas.esperan()) extras = extras.slice(0, 100);   // con techo, las que esperan se ofrecen de 100 en 100
  }
  async function estudiarExtras() {
    if (!fila || !extras.length) return false;
    const ahora = Date.now(), meter = extras;
    extras = []; reabre();
    for (const c of meter) reglas.noEsperar(c);
    await escribe(meter.map(c => nuevaTarea(c, `extra:${c.id}:${ahora}`, { kind: 'extra', order: ahora })), { sesion: true });
    return true;
  }
  // Ampliar el día de descanso (o la media jornada): «parte» es lo que se suma de jornada.
  async function ampliar(cartas, parte) {
    const ahora = Date.now();
    fila.extended = Math.min(1, (fila.extended || 0) + parte); reabre();
    // Las que ya tocaban (sin terminar de otro día) no son un adelanto: se responden como cualquier repaso (27/12).
    const tipo = c => c.phase === 'new' ? 'new' : c.dueDay > reglas.hoy() ? 'advanced' : 'due';
    for (const c of cartas) if (tipo(c) === 'due') reglas.noEsperar(c);
    await escribe(cartas.map((c, i) => nuevaTarea(c, `extend:${c.id}`, { kind: tipo(c), dueAt: 0, order: ahora + i })), { sesion: true });
  }
  // La tarjeta ha pasado a otro mazo (a su extensión o de vuelta): lo que le queda hoy va con ella. Si sigue en lo que se estudia sale la
  // última; con «primera», la próxima (al deshacer). Vale también sin la sesión abierta.
  async function mudar(carta, { primera = false } = {}) {
    const todas = await getTasksForSession(base(), `${reglas.hoy()}:__global__`), suyas = todas.filter(t => t.cardId === carta.id && (t.status === 'pending' || t.status === 'waiting'));
    const order = primera ? todas.reduce((n, t) => Math.min(n, t.order ?? 0), 0) - 1 : trasLaUltima(todas);
    for (const t of suyas) { t.deckId = carta.deckId; t.order = order; t.alFinal = !primera; }
    tarea = null;
    await escribe(suyas);
  }
  // Cambios llegados de otro dispositivo (Set de ids): lo ya respondido allí sale de la lista; lo que vence entra.
  async function conciliar(tocadas) {
    if (!fila || !tocadas?.size) return;
    const todas = await leer(), abiertas = new Set(), porId = new Map(cache.cards.map(c => [c.id, c])), ahora = Date.now(), hoy = reglas.hoy(), cambian = [], entran = [];
    let order = trasLaUltima(todas);
    for (const t of todas) if (t.status === 'pending' || t.status === 'waiting') {
      if (tocadas.has(t.cardId) && respondidaTrasTarea(porId.get(t.cardId), t)) { t.status = 'done'; t.doneElsewhere = true; cambian.push(t); } else abiertas.add(t.cardId);
    }
    for (const id of tocadas) {
      const c = porId.get(id);
      if (abiertas.has(id) || !c || c.deletedAt || c.suspended || c.conflict || c.phase === 'new') continue;
      const corta = c.dueKind === 'short';
      if (corta ? c.dueDay === hoy : c.dueDay && c.dueDay <= hoy) entran.push(nuevaTarea(c, `sync:${id}:${c.dueAt || c.dueDay}`, { kind: corta ? 'short' : 'due', dueAt: corta ? c.dueAt : 0, order: order++, status: corta && c.dueAt > ahora ? 'waiting' : 'pending' }));
    }
    await escribe([...cambian, ...entran]);
    pendientes(await leer());   // se relee: si la tarea ya existía (hecha), la de antes queda sustituida
  }

  return { abrir, cerrar, siguiente, prevista, responder, deshacer, activar, completarNuevas, mirarEsperas, buscarExtras, estudiarExtras, ampliar, mudar, conciliar,
    get fila() { return fila; }, get ambito() { return ambito; }, get tareas() { return tareas; }, get extras() { return extras; }, get proxima() { return proxima; } };
}
