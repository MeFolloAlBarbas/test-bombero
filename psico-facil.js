// Psicotécnico de un vistazo para el desempate de la Comunidad de Madrid (Pedro, 25/12/2026: «tiene que ser de 1 minuto, por eso deben ser sencillos los
// problemas»). Las de Test son como las del examen, de un minuto cada una; estas, de 1 a 3 segundos. Las inventa el servidor cada semana.
// Pregunta: {t, q, img?, o: [cuatro, dibujo o número], c}. Reglas puras: las usan el servidor y la pantalla. Pruebas en tests/psico-facil.test.js.
export const SEGUNDOS = 60, CUANTAS = 60;
const TINTA = '#17324d', L = ['A', 'B', 'C', 'D'];
const svg = (d, w = 100) => `<svg viewBox="0 0 ${w} 100" aria-hidden="true">${d}</svg>`;
const gira = (d, g) => `<g transform="rotate(${g} 50 50)">${d}</g>`;
const FLECHA = `<path d="M50 14 76 44H60V86H40V44H24Z" fill="${TINTA}"/>`;
// Figuras que se ven distintas en cada cuarto de vuelta.
const FIG = [FLECHA, `<path d="M28 16H48V64H76V84H28Z" fill="${TINTA}"/>`, `<path d="M30 14V86" stroke="${TINTA}" stroke-width="9"/><path d="M34 18 78 36 34 54Z" fill="${TINTA}"/>`,
  `<circle cx="50" cy="50" r="35" fill="none" stroke="${TINTA}" stroke-width="7"/><path d="M50 50V18" stroke="${TINTA}" stroke-width="9"/>`];
// Formas que no se confunden entre sí.
const FORMA = [`<circle cx="50" cy="50" r="33" fill="${TINTA}"/>`, `<rect x="19" y="19" width="62" height="62" fill="${TINTA}"/>`, `<path d="M50 14 88 82H12Z" fill="${TINTA}"/>`, `<path d="M50 10 88 50 50 90 12 50Z" fill="none" stroke="${TINTA}" stroke-width="8"/>`,
  `<path d="M38 14H62V38H86V62H62V86H38V62H14V38H38Z" fill="${TINTA}"/>`, `<circle cx="50" cy="50" r="31" fill="none" stroke="${TINTA}" stroke-width="9"/>`];
const puntos = n => { const x = n <= 3 ? n : n <= 4 ? 2 : 3, f = Math.ceil(n / x); return Array.from({ length: n }, (_, i) => `<circle cx="${50 + ((i % x) - (x - 1) / 2) * 27}" cy="${50 + (Math.floor(i / x) - (f - 1) / 2) * 27}" r="10" fill="${TINTA}"/>`).join(''); };
const fila = P => svg(P.map((d, i) => `<g transform="translate(${i * 100} 0)">${d}</g>`).join('') + `<text x="${P.length * 100 + 50}" y="72" font-size="62" font-weight="700" text-anchor="middle" fill="${TINTA}" font-family="sans-serif">?</text>`, P.length * 100 + 100);

export function generar(n = CUANTAS, azar = Math.random) {
  const al = k => Math.floor(azar() * k), mezcla = a => { a = a.slice(); for (let i = a.length; i-- > 1;) { const j = al(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // buena: la opción correcta; malas: las otras tres.
  const arma = (t, q, img, buena, malas) => { const o = mezcla([buena, ...malas]); return { t, q, ...(img && { img }), o, c: o.indexOf(buena) }; };
  const cuarto = [0, 90, 180, 270], numeros = b => mezcla([b - 2, b - 1, b + 1, b + 2].filter(x => x > 0)).slice(0, 3);
  const TIPO = [
    () => { const f = FIG[al(4)], g = al(4) * 90, s = azar() < 0.5 ? 90 : -90, v = k => gira(f, g + s * k), b = ((g + s * 3) % 360 + 360) % 360; return arma('Serie', '¿Cuál sigue?', fila([v(0), v(1), v(2)]), svg(gira(f, b)), cuarto.filter(x => x !== b).map(x => svg(gira(f, x)))); },
    () => { const s = 1 + al(2), a = 1 + al(2), b = a + 3 * s, m = numeros(b); return arma('Serie', '¿Cuál sigue?', fila([a, a + s, a + 2 * s].map(puntos)), svg(puntos(b)), m.map(x => svg(puntos(x)))); },
    () => { const [a, b, x, y] = mezcla(FORMA); return arma('Serie', '¿Cuál sigue?', fila([a, b, a]), svg(b), [a, x, y].map(d => svg(d))); },
    () => { const f = FIG[al(4)], g = al(4) * 90, h = (g + 90 + al(3) * 90) % 360, i = al(4), o = L.map((_, k) => svg(gira(f, k === i ? h : g))); return { t: 'La distinta', q: '¿Cuál es distinta?', o, c: i }; },
    () => { const f = FIG[al(4)], g = al(4) * 90; return arma('Iguales', '¿Cuál es igual que esta?', svg(gira(f, g)), svg(gira(f, g)), cuarto.filter(x => x !== g).map(x => svg(gira(f, x)))); },
    () => { const [a, b] = mezcla(FORMA.slice(0, 5)), k = 2 + al(5), C = mezcla(Array.from({ length: 9 }, (_, i) => i < k)), m = numeros(k); return arma('Contar', '¿Cuántas hay como la primera?', svg(`<g transform="translate(0 0)">${a}</g><path d="M112 8V92" stroke="${TINTA}" stroke-width="2"/>` + C.map((x, i) => `<g transform="translate(${130 + i * 46} 27) scale(.46)">${x ? a : b}</g>`).join(''), 550), String(k), m.map(String)); },
  ];
  // Por turno, en otro orden cada vuelta: todas las rondas llevan de todo.
  const Q = []; while (Q.length < n) for (const f of mezcla(TIPO)) if (Q.length < n) Q.push(f());
  return Q;
}
// 10 por acierto y, cada tres seguidos, más: ×2, ×3, ×4 y ×5. Un fallo vuelve a ×1. Como el del Ayuntamiento.
export const mult = racha => Math.min(5, 1 + Math.floor(racha / 3));
export function puntua(qs, a) {
  let pts = 0, racha = 0, mejor = 0, aciertos = 0, fallos = 0;
  a.forEach((o, i) => { if (o === qs[i]?.c) { racha++; aciertos++; mejor = Math.max(mejor, racha); pts += 10 * mult(racha); } else { racha = 0; fallos++; } });
  return { pts, racha, mejor, aciertos, fallos };
}
