// Reglas de Panel → Hacienda (24/12/2026): qué le toca hacer a Pedro y cuándo. Puras: las usan el servidor (servidor/src/hacienda.js),
// la pantalla (hacienda-pantalla.js) y el aviso al móvil (scripts/aviso-hacienda.mjs).
// hechos: { clave: valor } de la tabla hac_hecho. Un modelo presentado es «2027-1-303»: resultado en céntimos.
export const INICIO = '2027-1';   // el alta es del 1/1/2027: antes no hay nada que presentar
export const SEDE = 'https://sede.agenciatributaria.gob.es/Sede/presentar-consultar-declaraciones-modelo.html';
export const ORD = ['', '1.er', '2.º', '3.er', '4.º'];
export const nombreTri = t => `${ORD[t[5]]} trimestre de ${t.slice(0, 4)}`;
export const triDe = f => `${f.slice(0, 4)}-${Math.ceil(+f.slice(5, 7) / 3)}`;
export const triMas = (t, n) => { const x = +t.slice(0, 4) * 4 + +t[5] - 1 + n; return `${Math.floor(x / 4)}-${x % 4 + 1}`; };
export const plazo = t => { const a = +t.slice(0, 4), q = +t[5]; return q === 4 ? [`${a + 1}-01-01`, `${a + 1}-01-30`] : [`${a}-${['04', '07', '10'][q - 1]}-01`, `${a}-${['04', '07', '10'][q - 1]}-20`]; };
// Último día para que lo cobren solos de la cuenta: cinco antes del final.
export const domicilia = t => plazo(t)[1].replace(/(\d\d)$/, d => d - 5);
// Recargo por presentar tarde sin que Hacienda lo haya pedido (art. 27 de la Ley General Tributaria): 1 % y 1 % más por cada mes completo; desde los 12 meses, 15 % e intereses. Con la rebaja del 25 % por pagarlo en plazo.
export function recargo(hasta, hoy, importe) {
  if (hoy <= hasta) return null;
  const [a, m, d] = hasta.split('-').map(Number), [x, y, z] = hoy.split('-').map(Number), meses = (x - a) * 12 + y - m - (z < d ? 1 : 0), pct = meses >= 12 ? 15 : meses + 1;
  return { pct, total: Math.round(Math.max(0, importe) * pct * .75 / 100), intereses: meses >= 12 };
}
export const dias = (de, a) => Math.round((Date.parse(a) - Date.parse(de)) / 864e5);
// hay349: trimestres con compras a empresas de la UE. Con la comisión de Stripe declarada con IVA, son todos.
export const modelosDe = (t, hechos, hay349 = []) => ['303', '130', ...(hechos.stripe === 'isp' || hay349.includes(t) ? ['349'] : []), ...(t[5] === '4' ? ['390'] : [])];
export const faltanDe = (t, hechos, hay349) => modelosDe(t, hechos, hay349).filter(m => !(`${t}-${m}` in hechos));
// El trimestre que hay que enseñar al abrir: el más antiguo acabado y sin presentar; si no falta ninguno, el de hoy.
export function pendiente(hoy, hechos, hay349) {
  const este = triDe(hoy); for (let t = INICIO; t < este; t = triMas(t, 1)) if (faltanDe(t, hechos, hay349).length) return t;
  return este < INICIO ? INICIO : este;
}
export const PREGUNTA = 'Soy autónomo en Madrid, en régimen general de IVA, y cobro suscripciones con Stripe Payments Europe, Ltd. (Irlanda). ¿La comisión que me descuenta por cada cobro es un servicio financiero exento (art. 20.Uno.18.º de la Ley del IVA) o tengo que declararla por inversión del sujeto pasivo en las casillas 10, 11, 36 y 37 del 303 y en el modelo 349?';
const y = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' y ' + L.at(-1);
// Lo que toca: primero presentar, si está abierto el plazo o se ha pasado; lo demás, por fecha. sinPlazo: la fecha es un consejo, no un plazo. Cada una: id, título, por qué, desde y hasta; url o ir (pestaña) y boton; hecho: se marca a mano; elige: opciones.
export function tareas(hoy, hechos, { hay349 = [] } = {}) {
  const L = [
    { id: '763', t: 'Comunica tu segunda actividad', por: 'En el alta solo cabía una. En Import@ss, en tu área personal, añade la de programación: IAE 763.', desde: '2027-01-01', hasta: '2027-01-03', url: 'https://portal.seg-social.gob.es/wps/portal/importass/importass/Colectivos/trabajo+autonomo', boton: 'Abrir Import@ss', hecho: 1 },
    { id: 'stripe', t: 'Pregunta por la comisión de Stripe', por: 'Hacienda te dice si lleva IVA o está exenta. Llama al 91 333 5 333, lee la pregunta y marca lo que te respondan: las casillas cambian solas.', desde: '2027-01-04', hasta: '2027-03-31', texto: PREGUNTA, sinPlazo: 1, elige: [['exenta', 'Está exenta'], ['isp', 'Hay que declarar el IVA']] },
    { id: 'verifactu', t: 'Elige cómo cumplir VERI*FACTU', por: 'Desde el 1 de julio, el programa que hace las facturas tiene que estar adaptado. Pregunta a Stripe si ya cumple; si no, hay que conectar uno que cumpla.', desde: '2027-04-21', hasta: '2027-05-31', sinPlazo: 1, hecho: 1 },
    { id: 'tarifa-plana', t: 'Pide otro año de tarifa plana', por: 'Solo si vas a ganar menos que el salario mínimo. Se pide en Import@ss antes de que acabe el primer año.', desde: '2027-11-15', hasta: '2027-12-31', url: 'https://portal.seg-social.gob.es/wps/portal/importass/importass/Colectivos/trabajo+autonomo', boton: 'Abrir Import@ss', hecho: 1 },
    { id: 'tarifa-cero', t: 'Pide la Tarifa Cero de Madrid', por: 'La Comunidad te devuelve las cuotas del primer año. Fuera de plazo la deniegan.', desde: '2028-01-01', hasta: '2028-03-31', url: 'https://sede.comunidad.madrid/ayudas-becas-subvenciones/ayudas-tarifa-cero', boton: 'Abrir la solicitud', hecho: 1 },
  ].filter(x => !(x.id in hechos));
  // La renta de cada año, desde la de 2027.
  for (let a = +INICIO.slice(0, 4) + 1; a <= +hoy.slice(0, 4) + 1; a++) if (!(`renta-${a - 1}` in hechos)) L.push({ id: `renta-${a - 1}`, t: `Haz la renta de ${a - 1}`, por: 'Los números del año están en Año. Lo que ya has adelantado con el 130 se resta.', desde: `${a}-04-10`, hasta: `${a}-06-30`, ir: 'anio', boton: 'Ver el año', hecho: 1 });
  // Los trimestres acabados sin presentar y el siguiente.
  for (let t = INICIO, fin = triDe(hoy) < INICIO ? INICIO : triDe(hoy); t <= fin; t = triMas(t, 1)) { const f = faltanDe(t, hechos, hay349), [desde, hasta] = plazo(t);
    if (f.length) L.push({ id: t, t: `Presenta ${f.length > 1 ? 'los modelos' : 'el modelo'} ${y(f)}`, por: `Son los modelos del ${nombreTri(t)}. Te llevo casilla a casilla.`, desde, hasta, ir: 'presentar', tri: t, boton: 'Empezar' }); }
  const urge = x => x.tri && x.desde <= hoy ? 0 : 1;
  return L.sort((a, b) => urge(a) - urge(b) || (a.hasta < b.hasta ? -1 : a.hasta > b.hasta ? 1 : a.id < b.id ? -1 : 1));
}
export const cuando = (hoy, x) => { const n = dias(hoy, x.hasta); return hoy < x.desde ? null : n < 0 ? x.sinPlazo ? 'Está pendiente' : `Fuera de plazo desde hace ${-n} ${n === -1 ? 'día' : 'días'}` : n === 0 ? 'Último día' : n === 1 ? 'Acaba mañana' : `Quedan ${n} días`; };
// Aviso al móvil: el día en que se abre cada cosa y cuando quedan 10, 5, 2, 1 y 0 días; pasado el plazo, cada lunes. Uno al día, con lo más urgente.
export function aviso(hoy, hechos, extra) {
  const L = tareas(hoy, hechos, extra).filter(x => { const n = dias(hoy, x.hasta); return hoy >= x.desde && (hoy === x.desde || [10, 5, 2, 1, 0].includes(n) || n < 0 && new Date(hoy).getUTCDay() === 1); });
  return L.length ? { title: L[0].t, body: cuando(hoy, L[0]) + (L.length > 1 ? ` · y ${L.length - 1} más` : '') } : null;
}
