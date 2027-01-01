// Qué temas del temario se pueden empezar. Lo usan Monkey (hoy.js) y el servidor (servidor/src/mazos.js), con las mismas cuentas: sin ninguna importación.
// Pedro, 30/12: que nadie elija tema, para que un grupo no pueda repartírselos; y a la vez «algo de los nuevos, algo de los antiguos, de Legislación y de Edificaciones».
// Cada puerta va con un tema cada vez, en el orden que mejor se aprende (ORDEN) o, si la puerta no lo tiene, en el de las bases. Bomberil tiene dos filas: los temas de los manuales de 2026 y los demás. Acabada una, la otra lleva dos.
const CASI = 60;   // con estas o menos por empezar, ya se abre el siguiente
const NUEVOS = ['01', '11', '21', '31', '41', '51', '61', '71', '81', '91'].map(n => '17960641000' + n);   // números de Anki: Buceo en Humos, Himenópteros, Ascensores, Consolidación y Protección Respiratoria, con su extensión
export const esNuevo = id => NUEVOS.includes(String(id));
export const filaDe = (p, nuevo) => Math.floor(p / 1000) === 1 && nuevo ? 'nuevos' : Math.floor(p / 1000);

// Bomberil del Ayuntamiento, por lo que un tema necesita de otro (Pedro, 31/12: «no hace falta que siga el orden de las bases, sino el más eficaz didácticamente»): números de tema de las bases.
// Teoría, ventilación, hidráulica, técnicas · CTE · electricidad · agua, ACS, gas · NRBQ, EPI · verticales, arbolado · accesos, corte · sanitario y tráfico · vegetación, vehículos.
// Los de 2026, en su fila: 25 Protección respiratoria, 4 Buceo, 11 Ascensores, 10 Himenópteros.
const ORDEN = { 1: [1, 2, 5, 3, 30, 31, 19, 20, 23, 21, 22, 18, 25, 24, 7, 17, 16, 26, 27, 28, 9, 6, 32, 4, 11, 10] };
// La Comunidad de Madrid, igual (Pedro, 31/12). Cuerpo: organización, comunicaciones, territorio, mecánica, conducción. Fuego y edificios: fuego, hidráulica, incendios · construcción, CTE, apeos ·
// vegetación. Intervenciones: sanitario, tráfico · electricidad · sustancias, gas · ascensores, verticales, arbolado, abejas, agua · psicología, conductas autolíticas. Legislación, la de sus bases.
const ORDEN_BCM = { 2: [9, 11, 8, 10, 35], 3: [16, 15, 17, 18, 23, 7, 24, 19, 20], 4: [12, 13, 25, 26, 28, 21, 22, 29, 31, 27, 32, 30, 34, 14, 33] };
/** El sitio de un mazo al abrirse. bcm: si es de la Comunidad de Madrid. Una extensión va justo detrás de su mazo. */
export function sitio(p, bcm) {
  const puerta = Math.floor(p / 1000), L = (bcm ? ORDEN_BCM : ORDEN)[puerta]; if (!L) return p;
  const i = L.indexOf(Math.floor(p % 1000 / 2));
  return puerta * 1000 + (i < 0 ? L.length : i) * 2 + Math.floor(p) % 2;
}

/** La clave con la que se guarda el tema elegido de una fila (ajustes.temas = {clave: p del tema}). */
export const claveFila = (p, nuevo, bcm) => (bcm ? 'bcm-' : '') + filaDe(p, nuevo);

/** Nuevas al día que entrega el servidor a cada cuenta, según lo cerca que esté julio (Pedro, 1/1/2027: para que un grupo tarde en juntarlo todo). */
export const topeDia = fecha => ({ '02': 115, '03': 135, '04': 180, '05': 180, '06': 180 })[String(fecha).slice(5, 7)] || 100;

/** mazos: [{id, nombre, p (ordenDeBases), nuevo, quedan, total}]. elegidos: el que cada persona quiere en cada fila (Pedro, 1/1/2027): va detrás de
 *  los ya empezados y delante de los demás, así que nunca cierra uno a medias ni abre otro antes de tiempo. Devuelve los id de los que se pueden empezar. Una extensión se abre con su mazo y no cierra el paso. */
export function abiertos(mazos, bcm, elegidos) {
  const L = mazos.map(m => ({ ...m, fila: filaDe(m.p, m.nuevo), ext: Math.floor(m.p) % 2, n: String(m.nombre).split('::').pop() })).sort((a, b) => sitio(a.p, bcm) - sitio(b.p, bcm) || a.p - b.p || (a.n < b.n ? -1 : 1));
  const empezados = new Set(L.filter(m => !m.ext && m.quedan < m.total).map(m => m.p));
  const turno = m => { const p = m.p - m.ext, e = elegidos?.[claveFila(p, m.nuevo, bcm)]; return e == null || empezados.has(p) ? 0 : p === e ? 1 : 2; };
  L.sort((a, b) => turno(a) - turno(b));   // estable: entre iguales, el orden de siempre
  const llena = m => !m.ext && m.quedan > CASI, filas = new Set(L.filter(llena).map(m => m.fila)), van = new Map(), temas = new Set(), si = new Set();
  for (const m of L) {
    if (m.ext) { if (temas.has(`${m.fila}|${m.p - 1}`)) si.add(m.id); continue; }
    const n = van.get(m.fila) || 0, otra = m.fila === 1 ? 'nuevos' : m.fila === 'nuevos' ? 1 : null;
    if (n < (otra && !filas.has(otra) ? 2 : 1)) { si.add(m.id); temas.add(`${m.fila}|${m.p}`); }
    if (llena(m)) van.set(m.fila, n + 1);
  }
  return si;
}
