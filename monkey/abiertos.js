// Qué temas del temario se pueden empezar. Lo usan Monkey (hoy.js) y el servidor (servidor/src/mazos.js), con las mismas cuentas: sin ninguna importación.
// Pedro, 30/12: que nadie elija tema, para que un grupo no pueda repartírselos; y a la vez «algo de los nuevos, algo de los antiguos, de Legislación y de Edificaciones».
// Cada puerta va en el orden de las bases, con un tema cada vez, y Bomberil tiene dos filas: los temas de los manuales de 2026 y los demás. Acabada una, la otra lleva dos.
const CASI = 60;   // con estas o menos por empezar, ya se abre el siguiente
const NUEVOS = ['01', '11', '21', '31', '41', '51', '61', '71', '81', '91'].map(n => '17960641000' + n);   // números de Anki: Buceo en Humos, Himenópteros, Ascensores, Consolidación y Protección Respiratoria, con su extensión
export const esNuevo = id => NUEVOS.includes(String(id));
export const filaDe = (p, nuevo) => Math.floor(p / 1000) === 1 && nuevo ? 'nuevos' : Math.floor(p / 1000);

/** mazos: [{id, nombre, p (ordenDeBases), nuevo, quedan}]. Devuelve los id de los que se pueden empezar. Una extensión se abre con su mazo y no cierra el paso. */
export function abiertos(mazos) {
  const L = mazos.map(m => ({ ...m, fila: filaDe(m.p, m.nuevo), ext: Math.floor(m.p) % 2, n: String(m.nombre).split('::').pop() })).sort((a, b) => a.p - b.p || (a.n < b.n ? -1 : 1));
  const llena = m => !m.ext && m.quedan > CASI, filas = new Set(L.filter(llena).map(m => m.fila)), van = new Map(), temas = new Set(), si = new Set();
  for (const m of L) {
    if (m.ext) { if (temas.has(`${m.fila}|${m.p - 1}`)) si.add(m.id); continue; }
    const n = van.get(m.fila) || 0, otra = m.fila === 1 ? 'nuevos' : m.fila === 'nuevos' ? 1 : null;
    if (n < (otra && !filas.has(otra) ? 2 : 1)) { si.add(m.id); temas.add(`${m.fila}|${m.p}`); }
    if (llena(m)) van.set(m.fila, n + 1);
  }
  return si;
}
