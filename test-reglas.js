// Reglas de la pestaña Test (17/12/2026): temas y bloques, reparto del simulacro, qué preguntas se reservan para Hoy y en qué orden salen.
// Puras: las usan el servidor (servidor/src/test.js), la pantalla (test-pantalla.js) y las pruebas.
export const MINUTOS = 90, PREGUNTAS = 90;
// Reparto del último examen (152 plazas), ajustado a las bases del 18/12/2026: al menos una de cada epígrafe y al menos el 80 % del
// bloque II (Legislación lleva 17 del bloque I: tope 18). Entra Buceo en humos (II-4) y ACS baja de 5 a 4. El simulacro sigue este orden.
// En espera: Vegetación, hasta que salga su manual. Los demás volvieron con los manuales de 2026 y su nombre nuevo (Pedro, 25 y 26/12/2026). Al
// volver Vegetación recupera sus 2 y bajan los que las tienen prestadas: Teoría del fuego e Incendios de interior, una cada uno.
export const EN_ESPERA = ['Incendios de vegetación'];
// Siete bloques (Pedro, 23/12/2026).
export const BLOQUES = {
  'Legislación': { 'Constitución': 2, 'Estatuto CAM': 0, 'Régimen local': 1, 'Haciendas locales': 3, 'EBEP': 4, 'Procedimiento administrativo': 2, 'Igualdad': 3, 'PRL': 2, 'Reglamento Bomberos': 1, 'Protección civil': 1 },
  'Fuego': { 'Teoría del fuego': 4, 'Incendios de interior': 4, 'Buceo en humos': 1, 'Hidráulica': 2 },
  'Edificación': { 'Edificaciones': 6, 'Consolidación de estructuras': 2, 'CTE DB-SI': 4, 'Accesos forzados': 1 },
  'Instalaciones': { 'Electricidad': 2, 'Instalaciones eléctricas': 4, 'ACS': 4, 'Agua fría': 4, 'Gas y GLP': 2 },
  'Rescate': { 'Tráfico (APRAT)': 7, 'Trabajos verticales (ANETVA)': 4, 'Trabajos verticales (NTP)': 2, 'Arbolado urbano': 2, 'Ascensores': 1, 'Himenópteros': 1, 'NRBQ': 3 },
  'Sanitario': { 'Soporte vital básico': 2, 'Politraumatizado': 2, 'Urgencias': 1 },
  'Equipos': { 'EPI': 1, 'Protección respiratoria': 1, 'Vehículos': 2, 'Corte y soldadura': 2 },
};
export const TEMAS = Object.values(BLOQUES).flatMap(b => Object.keys(b));
// Comunidad de Madrid (Pedro, 23/12/2026): los 35 temas de la Orden 877/2026 con el reparto del examen del 14/11/2026 (140 preguntas, 4 opciones), un
// minuto por pregunta y sin Rápidas ni psicotécnico. El nombre de cada tema es el `t` de sus preguntas (scripts/comunidad.py del repo de datos).
const BCM = {
  'Legislación': { '1. Función pública': 2, '2. Igualdad': 1, '3. Prevención y equipos': 2, '4. Ley de Bomberos': 6, '5. Protección civil': 4, '6. PLATERCAM': 5 },
  'Cuerpo': { '8. Territorio': 5, '9. Organización del Cuerpo': 8, '10. Mecánica básica': 5, '11. Comunicaciones': 3, '35. Conducción segura': 5 },
  'Fuego': { '15. Hidráulica': 5, '16. Naturaleza del fuego': 6, '17. Incendios en edificios I': 4, '18. Incendios en edificios II': 5, '19. Vegetación I': 4, '20. Vegetación II': 3 },
  'Edificación': { '7. CTE DB-SI': 6, '23. Construcción I': 7, '24. Construcción II': 2 },
  'Riesgos': { '21. Sustancias peligrosas I': 3, '22. Sustancias peligrosas II': 4, '28. Electricidad': 5, '29. Gas': 4 },
  'Sanitario': { '12. Soporte vital I': 6, '13. Soporte vital II': 5, '14. Psicología': 2, '33. Conductas autolíticas': 2 },
  'Rescate': { '25. Tráfico I': 4, '26. Tráfico II': 1, '27. Trabajos verticales': 1, '30. Abejas': 2, '31. Ascensores y aperturas': 4, '32. Motosierras': 4, '34. Medio acuático': 5 },
};
// Psicotécnico de la Comunidad (Pedro, 24/12/2026): cuestionario aparte del mismo ejercicio, con el reparto del 14/11/2026 y 44 minutos.
// grupos: temas cuyas preguntas van de cinco en cinco, seguidas en su número, con el mismo cuadro o el mismo texto.
const PSI = { 'Cubos': { 'Cubos': 5 }, 'Series': { 'Series': 10 }, 'Cuadros': { 'Cuadros': 10 }, 'Texto': { 'Texto': 5 }, 'Piezas en 3D': { 'Piezas en 3D': 10 } };
export const EXAMENES = {
  madrid: { BLOQUES, TEMAS, PREGUNTAS, MINUTOS, opciones: 3 },
  bcm: { BLOQUES: BCM, TEMAS: Object.values(BCM).flatMap(b => Object.keys(b)), PREGUNTAS: 140, MINUTOS: 140, opciones: 4 },
  psi: { BLOQUES: PSI, TEMAS: Object.keys(PSI), PREGUNTAS: 40, MINUTOS: 44, opciones: 4, grupos: ['Cuadros', 'Texto'] },
};
// Los tres bloques con menos aciertos. d: {tema: [acertadas, respondidas]}. Con menos de cuatro bloques de 20 respuestas aún no se sabe: null.
export function flojos(d = {}, bloques = BLOQUES) {
  const L = Object.entries(bloques).map(([g, T]) => { let ok = 0, n = 0; for (const t in T) if (d[t]) { ok += d[t][0]; n += d[t][1]; } return [g, n, ok / n]; }).filter(x => x[1] >= 20);
  return L.length < 4 ? null : L.sort((a, b) => a[2] - b[2]).slice(0, 3).map(x => x[0]);
}
// Con un tema, 10 o 20; con varios, 20 o 30 (Pedro, 17/12).
export const CUANTAS = temas => (temas > 1 ? [20, 30] : [10, 20]);

// El banco junta los dos manuales de trabajos verticales y reparte lo sanitario en cuatro nombres: manda el manual del que sale (m),
// por su título (desde el 18/12/2026, SVB y Urgencias son los dos del tema 27).
const SUELTOS = { 'Sanitario (SVB)': 'Soporte vital básico', 'Atención sanitaria': 'Politraumatizado', 'Patología cardiovascular': 'Urgencias', 'Síntomas clínicos': 'Urgencias' };
// Nombres de los temas de 2026 (Pedro, 26/12/2026): lo guardado con el de antes también vale.
const NUEVOS = { 'Apícola': 'Himenópteros', 'Técnicas de estabilización': 'Consolidación de estructuras' };
export function temaDe(t, m) {
  if (NUEVOS[t]) return NUEVOS[t];
  if (t === 'EPI' && /Protección respiratoria/.test(m || '')) return 'Protección respiratoria';
  if (t === 'Trabajos en altura') return /\(NTP/.test(m || '') ? 'Trabajos verticales (NTP)' : 'Trabajos verticales (ANETVA)';
  if (!SUELTOS[t]) return t;
  return /Soporte vital/.test(m || '') ? 'Soporte vital básico' : /politraumatizado/.test(m || '') ? 'Politraumatizado' : /Urgencias/.test(m || '') ? 'Urgencias' : SUELTOS[t];
}
// Las que aún no han salido en Hoy y se guardan para Hoy: así quien paga no llega al ranking con la pregunta vista. Son las especiales
// (intervención, examen, dibujo y deducir) y una de cada tres hasta la 8200: lo que gasta Hoy hasta el 31/7/2027 (Pedro, 25/12/2026). El calendario las
// gasta por orden de número. scripts/plan.py del repo de datos usa la misma regla: cambiar las dos a la vez, y nunca subir el tope: esas ya se han visto en Test.
export const RESERVA_HASTA = 8200;
export const reservada = q => !!(q.int || q.ex || q.dib || q.ded) || q.id % 3 === 0 && q.id < RESERVA_HASTA;

const baraja = (a, azar) => { a = a.slice(); for (let i = a.length; i-- > 1;) { const j = Math.floor(azar() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// De un tema: solo nuevas mientras queden (Pedro, 24/12); después las falladas y, al final, las acertadas hace más tiempo.
// recientes: lo que ya le ha salido hoy o en la última tanda, contestado o no, de lo más antiguo a lo último. Va detrás de todo (22/12/2026).
// vistas: {id: [1 si la última vez la acertó, día de la última vez, último día en que la acertó]}
// menor: las nuevas de detalle (Pedro, 25/12): esperan a que no queden nuevas importantes y entonces van alternadas con las falladas.
// tarde: el mismo dato de otra pregunta, preguntado de otra manera (Pedro, 30/12: «que no exista la sensación de preguntas repetidas»). Sale al acabarse todas las nuevas y antes que ninguna repetida.
export function cola(ids, vistas, azar, recientes = [], menor = () => false, clave = () => false, tarde = () => false) {
  const nuevas = [], poco = [], luego = [], mal = [], bien = [], orden = new Map(recientes.map((id, i) => [id, i])), ya = ids.filter(id => orden.has(id)).sort((a, b) => orden.get(a) - orden.get(b));
  for (const id of baraja(ids.filter(id => !orden.has(id)), azar)) { const v = vistas[id]; (v ? (v[0] ? bien : mal) : tarde(id) ? luego : menor(id) ? poco : nuevas).push(id); }
  mal.sort((a, b) => vistas[a][1] - vistas[b][1]); bien.sort((a, b) => vistas[a][1] - vistas[b][1]);
  const r = [];
  // Las claves van repartidas: una de cada tres nuevas como poco, o las que toquen si el tema tiene más.
  const C = nuevas.filter(clave), N = nuevas.filter(id => !clave(id)), paso = Math.max(1 / 3, C.length / nuevas.length || 0); let toca = azar();
  while (C.length || N.length) { toca += paso; const si = C.length && (toca >= 1 || !N.length); if (toca >= 1) toca--; r.push((si ? C : N).shift()); }
  if (luego.length) r.push(...poco.splice(0), ...luego); while (poco.length || mal.length) for (const L of [mal, poco]) if (L.length) r.push(L.shift());
  return r.concat(bien, ya);
}
// Niveles (Pedro, 25/12/2026: «no sientes que estés avanzando»): clave, normal o detalle, por número de pregunta; sin apuntar, normal. «otra» no es un nivel: ver «tarde», en cola(). Los pone niveles.json del
// repo de datos. Por temas: un detalle de cada diez como mucho, mientras queden nuevas importantes. Simulacro: uno de cada cuatro de su tema.
// Orden de una tanda por temas: empieza y acaba con una clave y no lleva dos detalles seguidos.
export function ordena(ids, nivel, azar) {
  const a = baraja(ids, azar), es = k => id => nivel.get(id) === k, D = a.filter(es('detalle')), X = a.filter(id => !es('detalle')(id)), [uno, dos] = X.filter(es('clave'));
  if (uno !== undefined) { X.splice(X.indexOf(uno), 1); X.unshift(uno); }
  if (dos !== undefined) { X.splice(X.indexOf(dos), 1); X.push(dos); }
  if (!X.length) return D;
  const r = []; let k = 0; X.forEach((x, i) => { r.push(x); while (k < D.length && (k + 1) * X.length / (D.length + 1) <= i + 1) r.push(D[k++]); });
  return r;
}
// porTema: Map tema → ids. Devuelve los ids de la tanda: menos de n solo si no hay más.
export function elegir({ tipo, temas, n, porTema, vistas = {}, recientes = [], azar = Math.random, examen = EXAMENES.madrid, nivel = new Map() }) {
  const { BLOQUES, TEMAS, grupos } = examen, primera = id => (id % 1000) % 5 === 1, detalle = id => nivel.get(id) === 'detalle', clave = id => nivel.get(id) === 'clave', tarde = id => nivel.get(id) === 'otra';
  const colaDe = t => { const L = porTema.get(t) || []; return grupos?.includes(t) ? cola(L.filter(primera), vistas, azar, recientes.filter(primera)).flatMap(id => [0, 1, 2, 3, 4].map(k => id + k)) : cola(L, vistas, azar, recientes, detalle, clave, tarde); };
  const ya = new Set(recientes), saca = (t, n) => { const C = colas.get(t), r = []; for (let i = 0; i < C.length && r.length < n;) if (detalle(C[i]) && !(C[i] in vistas) && !ya.has(C[i])) r.push(...C.splice(i, 1)); else i++; return r; };
  const colas = new Map(TEMAS.map(t => [t, tipo === 'sim' || temas.includes(t) ? colaDe(t) : []]));
  if (tipo === 'sim') {
    const van = new Map(); let faltan = 0;
    for (const b of Object.values(BLOQUES)) for (const t in b) { const D = saca(t, Math.floor(b[t] / 4)), L = colas.get(t).splice(0, b[t] - D.length).concat(D); van.set(t, L); faltan += b[t] - L.length; }
    while (faltan) { const t = TEMAS.reduce((a, x) => (colas.get(x).length > colas.get(a).length ? x : a)); if (!colas.get(t).length) break; van.get(t).push(colas.get(t).shift()); faltan--; }
    return TEMAS.flatMap(t => van.get(t));
  }
  const r = [], con = baraja(temas, azar), lleva = new Map(con.map(t => [t, 0])), pon = (t, L) => { r.push(...L); lleva.set(t, lleva.get(t) + L.length); };
  for (let quedan = Math.floor(n / 10), antes = -1; quedan && antes !== r.length;) { antes = r.length; for (const t of con) if (quedan) { const L = saca(t, 1); pon(t, L); quedan -= L.length; } }
  for (let k = 1; r.length < n && con.some(t => colas.get(t).length); k++) for (const t of con) if (r.length < n && lleva.get(t) < k) pon(t, colas.get(t).splice(0, 1));
  return grupos ? r : ordena(r, nivel, azar);
}
// Rápidas (22/12/2026): una línea, tres opciones muy cortas y sin explicación. Salen de los mismos datos que el banco (mismo número de pregunta).
// Las que vienen de una pregunta guardada para Hoy son del desempate: aquí entran cuando ya se ha jugado su semana.
export const CUANTAS_RAP = [25, 50];
// Demo (Pedro, 23/12/2026): Por temas y Rápidas, con los temas que se quieran, sobre 10 fijas de cada tema (servidor/src/demo.js).
export const CUANTAS_DEMO = (temas, rap) => Math.min(rap ? 25 : 20, temas * 10);
// a: la opción elegida de cada pregunta o null; c: la buena. Cada fallo resta un tercio de un acierto.
export function corregir(a, c) {
  let ok = 0, ko = 0; a.forEach((x, i) => { if (x != null) x === c[i] ? ok++ : ko++; });
  return { ok, ko, bl: a.length - ok - ko, nota: Math.max(0, Math.round((ok - ko / 3) * 1000 / a.length) / 100) };
}
// Volver a acertar una pregunta da puntos para la carta si hace tres semanas o más que no se acertaba.
export const DESCANSO = 21;
export const puntua = (v, dia) => !v || !v[2] || dia - v[2] >= DESCANSO;

// Open (18/12/2026): 90 preguntas y 5 de reserva (las 91-95) en 95 minutos. Las de reserva solo cuentan si se anula alguna de las 90:
// ocupan su sitio en orden. a y c van en el orden del examen (95 cada una); anuladas: posiciones (0-89).
// El de la Comunidad de Madrid, como su examen: 140 y 6 de reserva en 146 minutos, con 4 opciones.
export const OPENS = { madrid: { P: PREGUNTAS, R: 5, min: 95, o: 3 }, bcm: { P: 140, R: 6, min: 146, o: 4 } };
// Las posiciones que puntúan.
export function cuentanOpen(anuladas = [], { P, R } = OPENS.madrid) {
  const van = [...Array(P).keys()].filter(i => !anuladas.includes(i)), res = [...Array(R).keys()].map(k => P + k);
  while (van.length < P && res.length) van.push(res.shift());
  return van;
}
export function corregirOpen(a, c, anuladas, X) {
  const van = cuentanOpen(anuladas, X);
  return corregir(van.map(i => a[i] ?? null), van.map(i => c[i]));
}
// El examen de un dúo o de un trío (Pedro, 25/12/2026): con dos aciertos, acierto; con dos fallos, fallo, aunque marquen opciones distintas (-1); si no, en blanco.
export const hojaEquipo = (as, c) => as[0].map((_, i) => { const r = as.map(a => a[i]).filter(x => x != null);
  return [0, 1, 2].find(o => r.filter(x => x === o).length > 1) ?? (r.filter(x => x !== c[i]).length > 1 ? -1 : null); });

// El duelo (24/12/2026): los fallos de Hoy y de Test, de cinco en cinco. Uno por apartado del temario: D = {id fallada: [opción marcada (-1: en blanco), veces, desde qué día sale, día en que se leyó o 0, 1 si ya se ha acertado una vez]}, días en número.
// Un día se leen (leer) y desde el siguiente se pregunta otra del mismo apartado (preg). Primero los más repetidos, después los que más caen en el examen (peso) y los más antiguos.
// Un fallo se cierra con dos aciertos, el segundo una semana después o más (Pedro, 2/1/2027): al día siguiente aún se acierta de memoria.
export const DUELO = 5, DUELO_GRATIS = 1;   // quien no paga, uno al día (Pedro, 24/12)
export const SEGUNDA = 7, EXTRAS = 2;
const toca = (e, hoy) => e[3] && e[3] < hoy && (!e[4] || e[2] <= hoy);
const acierto = (e, hoy) => e[4] ? (e[2] <= hoy ? null : e) : [e[0], e[1], hoy + SEGUNDA, hoy, 1];
export const leidas = (D, hoy) => Object.values(D).filter(e => e[3] === hoy && !e[4]).length;
export function duelo(D, hoy, peso = () => 0, n = DUELO) {
  const E = Object.keys(D), hechas = leidas(D, hoy);
  return { preg: E.filter(k => toca(D[k], hoy)).sort((a, b) => (D[a][4] || 0) - (D[b][4] || 0) || D[a][3] - D[b][3]).slice(0, n),
    leer: E.filter(k => !D[k][3] && D[k][2] <= hoy).sort((a, b) => blanco(D[a]) - blanco(D[b]) || D[b][1] - D[a][1] || peso(b) - peso(a) || D[a][2] - D[b][2]).slice(0, Math.max(0, n - hechas)) };
}
// Lo dejado en blanco, detrás de lo fallado (Pedro, 2/1/2027).
const blanco = e => (e[0] < 0 ? 1 : 0);
// Las dos de más al acabar un test (Pedro, 2/1/2027): fallos de otros días, leídos o no; con mismo (la demo), también los de hoy. Primero los de los temas del test (cerca) y los más repetidos.
export function duExtra(D, hoy, peso = () => 0, cerca = () => true, mismo = false) {
  return Object.keys(D).filter(k => toca(D[k], hoy) || !D[k][3] && D[k][2] < hoy + (mismo ? 1 : 0)).sort((a, b) => cerca(b) - cerca(a) || blanco(D[a]) - blanco(D[b]) || D[b][1] - D[a][1] || peso(b) - peso(a) || D[a][2] - D[b][2]);
}
// Las dos devuelven solo lo que cambia: {id: nuevo valor, o null si se quita}. Fallar otra vez lo devuelve a la lista desde mañana. extra: vale aunque no se haya leído.
export function duResponde(D, k, id, o, bien, hoy, extra) {
  const e = D[k]; if (!e || !(toca(e, hoy) || extra && !e[3] && e[2] <= hoy)) return {};
  return bien ? { [k]: acierto(e, hoy) } : { [k]: null, [id]: [o, e[1] + 1, hoy + 1, 0] };
}
// apartado(id): el mismo valor para las preguntas del mismo apartado. Si en la tanda se falla y se acierta el mismo, cuenta el fallo.
export function duTanda(D, ids, a, c, hoy, apartado) {
  const G = new Map(), P = {}, cerrados = [];   // por apartado: la última que ha fallado, o null si solo ha acertado
  ids.forEach((id, i) => { if (a[i] == null) return; const g = apartado(id); if (a[i] === c[i]) { if (!(a[G.get(g)] >= 0)) G.set(g, null); } else if (a[i] >= 0 || !G.has(g)) G.set(g, i); });   // un blanco (-1) no tapa ni un fallo ni un acierto
  for (const [g, i] of G) {
    const antes = Object.keys(D).filter(k => apartado(k) === g);
    if (i === null) { for (const k of antes) { const e = acierto(D[k], hoy); if (e !== D[k]) P[k] = e; if (!e) cerrados.push(k); } continue; }
    if (a[i] < 0 && antes.some(k => D[k][0] >= 0)) continue;   // ya hay un fallo de verdad: se queda lo que marcó
    for (const k of antes) P[k] = null;
    P[ids[i]] = [a[i], Math.max(0, ...antes.map(k => D[k][1])) + 1, hoy, 0];
  }
  return { P, cerrados };
}
