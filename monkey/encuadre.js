// Encuadre del mapa de Territorio (12/12/2026): qué parte del mapa se ve (el viewBox), como cálculo puro.
// Todas las cajas van en unidades del mapa ({x, y, w, h}). La pantalla mide (tamaño del mapa en pantalla, cajas de los
// rótulos) y aplica el resultado; aquí no se toca el DOM. Pruebas en tests/encuadre.test.js.
//   pantalla: {ancho, alto} del mapa en píxeles; completo: la caja de todo el mapa con su margen.
const MIN_ZOOM = 1 / 40, MAX_VISTA = 1.4, MAX_ENCAJE = 1.15, MIN_ENCAJE = 1 / 7;

// Ancho con el que el mapa entero cabe: en una pantalla muy apaisada manda el alto (25/12: salía cortado por arriba y por abajo).
const anchoEntero = (completo, pantalla) => Math.max(completo.w, completo.h * (pantalla.ancho / Math.max(1, pantalla.alto) || 1.6));

// Que no se vaya demasiado lejos ni se salga del mapa (siempre queda a la vista al menos el 40 % del mapa).
export function limitar(vb, { pantalla, completo }) {
  const w = Math.min(vb.w, anchoEntero(completo, pantalla) * MAX_VISTA);
  const h = w * (pantalla.alto / Math.max(1, pantalla.ancho) || 0.6);
  const x = Math.max(completo.x - w * 0.6, Math.min(completo.x + completo.w - w * 0.4, vb.x));
  const y = Math.max(completo.y - h * 0.6, Math.min(completo.y + completo.h - h * 0.4, vb.y));
  return { x, y, w, h };
}

// Centra una caja con un margen (0,25 = un 25 % más grande), respetando la forma de la pantalla y sin acercar ni alejar de más.
export function encajar(caja, { pantalla, completo, margen = 0.25 }) {
  const r = pantalla.ancho / Math.max(1, pantalla.alto) || 1.6;
  let w = caja.w * (1 + margen), h = caja.h * (1 + margen);
  if (w / h < r) w = h * r; else h = w / r;
  w = Math.min(Math.max(w, completo.w * MIN_ENCAJE), anchoEntero(completo, pantalla) * MAX_ENCAJE); h = w / r;
  return limitar({ x: caja.x + caja.w / 2 - w / 2, y: caja.y + caja.h / 2 - h / 2, w, h }, { pantalla, completo });
}

// La caja más pequeña que contiene a todas.
export function unir(cajas) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const b of cajas) { if (!b || !b.w) continue; x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); }
  return x0 < Infinity ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

// Encaja la caja y también los rótulos visibles, para que ningún nombre salga cortado por el borde.
// medirRotulos(vb) devuelve las cajas de los rótulos con ese encuadre: miden lo mismo en pantalla a cualquier zoom, así que
// en unidades del mapa cambian con el encuadre; por eso se repite unas pasadas hasta que todo cabe.
export function encajarConRotulos(caja, medirRotulos, opciones, pasadas = 3) {
  let vb = encajar(caja, opciones);
  for (let i = 0; i < pasadas; i++) vb = encajar(unir([caja, ...medirRotulos(vb)]), opciones);
  return vb;
}

// Acercar (f > 1) o alejar (f < 1) dejando quieto el punto (cx, cy).
export function zoom(vb, f, cx, cy, { pantalla, completo }) {
  const w = Math.max(completo.w * MIN_ZOOM, Math.min(anchoEntero(completo, pantalla) * MAX_VISTA, vb.w / f)), r = w / vb.w;
  return limitar({ x: cx - (cx - vb.x) * r, y: cy - (cy - vb.y) * r, w, h: vb.h * r }, { pantalla, completo });
}
