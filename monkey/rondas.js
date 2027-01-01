// Orden del día por rondas (Pedro, 30/12: «ahora mismo todo es aleatorio y caótico»). Antes, de peor a mejor sabida y las nuevas al final. Solo decide qué sale
// antes de lo que ya toca hoy: ni fechas, ni plazos, ni cuántas. Se decide en cada tarjeta con lo respondido hoy, así que vale igual para un mazo, una puerta o
// todo, y al salir y volver sigue donde estaba. Funciones puras; las usa sesion.js. Pruebas en tests/rondas.test.js.
import { abiertos as seAbren, filaDe, sitio as sitioDe } from './abiertos.js?v=1';
import { dayNumber, fsrsR, localDayKey, masteryIndex } from './core.js?v=1';

const RONDA = 20, GRUPO = 5;
// Por dónde empieza cada grupo dentro de las que quedan, de peor a mejor. Alterna con el de más riesgo: así lo difícil se reparte por todo el día.
const SITIOS = [.3, .6, .85, .45, .75];

/** Lo probable que es acertarla hoy (0 a 1): lo que dice su memoria y cómo se le ha dado. Solo sirve para comparar unas con otras. */
export function confianza(c, hoy) {
  const S = c.fsrsS > 0 ? c.fsrsS : Math.max(.5, Number(c.nominalInterval) || 1), dias = c.lastAnsweredAt ? dayNumber(hoy) - dayNumber(localDayKey(c.lastAnsweredAt)) : S;
  return Math.pow(fsrsR(dias, S), (c.fsrsD || 5) / 5) * (.5 + masteryIndex(c).value / 200);
}

/** La tarea que toca. cola: las pendientes, en su orden. hechas: lo respondido hoy en lo que se estudia, en orden: [{carta, nueva, corta, mal}].
 *  carta(id): la tarjeta. ultima: la que se acaba de responder, que no vuelve si queda otra. */
export function elegir(cola, hechas, { carta, hoy, ultima = null }) {
  const otras = cola.filter(t => t.cardId !== ultima && !t.alFinal);   // alFinal: ha cambiado de mazo
  if (otras.length) cola = otras;
  // Las de «Otra vez» ya vencidas van primero, pero nunca dos seguidas si queda otra por ver: repitiendo unas pocas rojas, la azul no salía (Pedro, 17/12).
  const corta = cola.find(t => t.kind === 'short'), resto = cola.filter(t => t.kind !== 'short'), n = hechas.length;
  if (corta && (!hechas[n - 1]?.corta || !resto.length)) return corta;
  if (!resto.length) return null;
  if (resto[0].order < 0) return resto[0];   // la que vuelve al deshacer un cambio de mazo
  const nuevas = resto.filter(t => t.kind === 'new'), largas = hechas.filter(h => !h.corta), ancla = largas.at(-1)?.carta;
  const L = resto.filter(t => t.kind !== 'new').map(t => ({ t, c: carta(t.cardId) })).map(x => ({ ...x, p: confianza(x.c, hoy) })).sort((a, b) => a.p - b.p);
  if (!L.length) return nuevas[0];
  // Una que se sabe: abre y cierra la ronda, y entra tras dos fallos seguidos. Las dos mejores se guardan para acabar el día.
  const quedan = L.length > 2 ? L.slice(0, -2) : L, es = d => x => x.c.deckId === d;
  if (n % RONDA === 0 || n % RONDA === RONDA - 1 || n > 1 && hechas[n - 1].mal && hechas[n - 2].mal) {
    const sabidas = quedan.slice(Math.floor(quedan.length * .6)); return (sabidas.find(es(ancla?.deckId)) || sabidas[0]).t;
  }
  // Las nuevas, de dos en dos, de modo que hayan salido todas a tres cuartas partes del día.
  if (nuevas.length) {
    const vistas = hechas.filter(h => h.nueva).length, pareja = largas.at(-1)?.nueva && !largas.at(-2)?.nueva;
    if (pareja || !largas.at(-1)?.nueva && vistas / (vistas + nuevas.length) < n / (n + resto.length) / .75) return nuevas[0];
  }
  // El grupo sigue con lo más cercano del mismo tema, en el orden del manual; si no queda o ya es largo, otro tema.
  const sitio = c => Number(c.sourceOrder) || 0, mismo = n % GRUPO && ancla ? quedan.filter(es(ancla.deckId)) : [];
  if (mismo.length) { const lejos = x => { const d = sitio(x.c) - sitio(ancla); return d > 0 ? d : 1e9 - d; }; return mismo.reduce((a, b) => lejos(b) < lejos(a) ? b : a).t; }
  const g = Math.floor(n / GRUPO), i = g % 3 ? 0 : Math.floor(quedan.length * SITIOS[g / 3 % SITIOS.length]);
  return ([...quedan.slice(i), ...quedan.slice(0, i)].find(x => x.c.deckId !== ancla?.deckId) || quedan[i]).t;
}

/** De qué mazo es cada nueva, en orden y de dos en dos: pocos temas abiertos a la vez (dos de Bomberil y uno de cada otra puerta) en vez de una de cada mazo. Cada puerta
 *  avanza en proporción a lo que le queda. Van antes los temas más empezados y, a igualdad, el orden de las bases; al acabar uno se abre el siguiente.
 *  Los mazos propios (puerta 0) van todos a la vez, como siempre.
 *  cola: los mazos de las nuevas de la puerta «comun», ya en su orden (el dueño, que va por delante de quien compra): de esos, el que toque sin mirar temas.
 *  hay: Map mazo → nuevas que quedan. visto: Map mazo → parte ya vista antes de hoy. hechas: Map mazo → las de hoy, empezadas o preparadas. */
export function turnos({ hay, cuantas, orden, puerta, visto = new Map(), hechas = new Map(), cola = [] }) {
  hay = new Map(hay); hechas = new Map(hechas);
  const ids = [...new Set([...orden, ...hay.keys()])], P = new Map(), out = [], num = (m, id) => m.get(id) || 0;
  for (const id of ids) {
    const p = puerta(id), k = p || id; let g = P.get(k); if (!g) P.set(k, g = { caben: p === 1 ? 2 : 1, par: p ? 2 : 1, L: [], i: 0, n: 0 });
    g.L.push(id); g.i += num(hechas, id); g.n += num(hay, id) + num(hechas, id);
  }
  for (const g of P.values()) g.L = g.L.map((id, i) => ({ id, i })).sort((a, b) => num(visto, b.id) - num(visto, a.id) || a.i - b.i).map(x => x.id);
  let va = 0; const comun = P.get('comun'), sigue = () => { while (va < cola.length && !num(hay, cola[va])) va++; return cola[va++] ?? comun.L.find(id => num(hay, id) > 0); };
  const abiertos = g => g === comun ? [] : g.L.filter(id => num(hay, id) > 0).slice(0, g.caben), deHoy = new Set([...P.values()].flatMap(abiertos));
  while (out.length < cuantas) {
    let g = null, r = Infinity; for (const x of P.values()) if (x.i < x.n && (x.i + .5) / x.n < r) { g = x; r = (x.i + .5) / x.n; }
    if (!g) break;
    const id = g === comun ? sigue() : abiertos(g).reduce((a, b) => num(hechas, b) < num(hechas, a) ? b : a), van = Math.min(g === comun ? 1 : g.par, num(hay, id), cuantas - out.length);
    for (let j = 0; j < van; j++) out.push(id);
    if (g === comun) deHoy.add(id);
    g.i += van; hay.set(id, num(hay, id) - van); hechas.set(id, num(hechas, id) + van);
  }
  return { mazos: out, abiertos: deHoy };
}

/** En qué orden le van a llegar las tarjetas a quien compra los mazos y empieza de cero: un mazo por tarjeta (la tercera vez que sale «a», la tercera tarjeta de «a»).
 *  Los días son de 100 nuevas; con otro número cambia algo el reparto entre puertas, no el orden dentro de cada tema.
 *  mazos: los de abiertos.js, con «quedan» = todas las suyas. Lo usan Monkey (hoy.js) y el servidor (servidor/src/antes.js). */
export function ordenComun(mazos, cuantas = Infinity, bcm = false, temas) {
  const L = mazos.map(m => ({ total: m.quedan, ...m })).sort((a, b) => sitioDe(a.p, bcm) - sitioDe(b.p, bcm)), de = new Map(L.map(m => [m.id, m])), out = [];
  while (out.length < cuantas) {
    const si = seAbren(L, bcm, temas), hay = new Map(L.filter(m => si.has(m.id) && m.quedan).map(m => [m.id, m.quedan]));
    const { mazos: dia } = turnos({ hay, cuantas: 100, orden: L.map(m => m.id), puerta: id => filaDe(de.get(id).p, de.get(id).nuevo) });
    if (!dia.length) break;
    for (const id of dia) { de.get(id).quedan--; out.push(id); }
  }
  return out.slice(0, cuantas);
}
