// Temario de Madrid para el profesor IA: troceado por página y sección, índice BM25 y descifrado.
// El paquete se publica cifrado (profesor/temario-indice.json.enc) con la clave del temario,
// en el formato de «openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt», igual que los manuales.
import {IndiceBM25, normalizar} from './bm25.js';

export const CAMPOS_TEMARIO = {seccion: 2, texto: 1};
const MAX_FRAGMENTO = 1100;

// ---------- Descifrado en el navegador (Web Crypto) ----------
export async function descifrar(buf, clave, sutil = globalThis.crypto.subtle) {
  const b = new Uint8Array(buf);
  if (new TextDecoder().decode(b.slice(0, 8)) !== 'Salted__') throw new Error('formato');
  const sal = b.slice(8, 16), datos = b.slice(16);
  const base = await sutil.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await sutil.deriveBits({name: 'PBKDF2', salt: sal, iterations: 200000, hash: 'SHA-256'}, base, 384));
  const k = await sutil.importKey('raw', bits.slice(0, 32), 'AES-CBC', false, ['decrypt']);
  return sutil.decrypt({name: 'AES-CBC', iv: bits.slice(32, 48)}, k, datos);
}

// ---------- Limpieza y troceado (offline) ----------
const PIE = /^(?:Manual de Bomberos del Ayuntamiento de Madrid|CC BY-NC-SA.*|[ÚU]l\s?ti?\s?ma modi.*|cc|¤|\d{1,3})$/i;
const TITULO = /^(?:\d+(?:\.\d+)*\.?\s+[A-ZÁÉÍÓÚÑ¿][^\n]{2,90}|[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ .,:()-]{6,90})$/;

export function limpiarPagina(texto) {
  return texto.split('\n').map(l => l.replace(/\s+$/, '')).filter(l => !PIE.test(l.trim())).join('\n')
    .replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

// Divide un manual (con marcas «=== Página N del PDF ===») en fragmentos {p, s, x}:
// página del PDF, sección vigente y texto (como mucho ~1.100 caracteres, cortando por párrafos).
export function trocearManual(texto) {
  const out = [];
  let seccion = '';
  const partes = String(texto).split(/^=== Página (\d+) del PDF ===$/m);
  for (let i = 1; i < partes.length; i += 2) {
    const p = Number(partes[i]);
    const limpio = limpiarPagina(partes[i + 1] || '');
    if (limpio.replace(/\s/g, '').length < 80) continue; // portadas y páginas casi vacías
    let actual = '', secActual = seccion;
    const cerrar = () => { if (actual.trim().length >= 40) out.push({p, s: secActual, x: actual.trim()}); actual = ''; secActual = seccion; };
    for (const parrafo of limpio.split(/\n\n+/)) {
      const primera = parrafo.split('\n')[0].trim();
      if (TITULO.test(primera) && primera.length < 95) seccion = primera.replace(/\s+/g, ' ');
      if (actual && actual.length + parrafo.length > MAX_FRAGMENTO) cerrar();
      if (!actual) secActual = seccion;
      // Un párrafo enorme se corta por frases.
      if (parrafo.length > MAX_FRAGMENTO) {
        for (const frase of parrafo.match(/[^.!?]+[.!?]*\s*/g) || [parrafo]) {
          if (actual.length + frase.length > MAX_FRAGMENTO) cerrar();
          actual += frase;
        }
      } else actual += (actual ? '\n\n' : '') + parrafo;
    }
    cerrar();
  }
  return out;
}

// Frecuencia de cada palabra normalizada en un conjunto de textos.
export function vocabulario(textos) {
  const v = new Map();
  for (const t of textos) for (const m of normalizar(t).matchAll(/[a-zñ]+/g)) v.set(m[0], (v.get(m[0]) || 0) + 1);
  return v;
}

// pdftotext pierde las ligaduras «ti», «fi»… y deja «Caracterís cas» o «Úl ma». Se juntan las dos
// mitades cuando la palabra completa existe en el vocabulario y alguna mitad no es palabra frecuente.
const LIGADURAS = ['ti', 'tí', 'fi', 'fí', 'ft', 'ff', 'fl', 'tt'];
export function repararLigaduras(texto, vocab) {
  const f = p => vocab.get(normalizar(p)) || 0;
  let cambios = 0, salida = '', desde = 0;
  const t = String(texto).normalize('NFKC');
  const re = /([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+) ([a-záéíóúüñ]+)/g;
  let m;
  while ((m = re.exec(t))) {
    const [todo, a, b] = m;
    let mejor = null, fm = 0;
    if (f(a) < 30 || f(b) < 30) for (const l of LIGADURAS) { const c = a + l + b, fc = f(c); if (fc > fm) { mejor = c; fm = fc; } }
    if (mejor && fm >= 3 && fm > Math.min(f(a), f(b))) {
      salida += t.slice(desde, m.index) + mejor; desde = m.index + todo.length; cambios++;
    } else re.lastIndex = m.index + a.length + 1; // la segunda palabra puede emparejarse con la siguiente
  }
  salida += t.slice(desde);
  return {texto: salida, cambios};
}

export function construirIndiceTemario(fragmentos) {
  const ix = new IndiceBM25({campos: CAMPOS_TEMARIO});
  fragmentos.forEach((fr, i) => ix.añadir(i, {seccion: fr.s, texto: fr.x}));
  return ix;
}

export function empaquetarTemario({version, manuales, fragmentos, indice}) {
  return {tipo: 'temario-indice', oposicion: 'madrid', version, manuales, fragmentos, indice: indice.serializar()};
}

// ---------- Uso en la web ----------
export function abrirPaqueteTemario(json) {
  if (!json || json.tipo !== 'temario-indice' || json.oposicion !== 'madrid' || !Array.isArray(json.fragmentos)) throw new Error('paquete');
  return {version: json.version, manuales: json.manuales, fragmentos: json.fragmentos, indice: IndiceBM25.cargar(json.indice)};
}

export async function abrirTemarioCifrado(buf, clave, sutil) {
  let json;
  try { json = JSON.parse(new TextDecoder().decode(await descifrar(buf, clave, sutil))); } catch { throw new Error('clave'); }
  return abrirPaqueteTemario(json);
}

// «Tema 21 · Instalaciones de la edificación. Gas natural, pág. 5 del PDF»
export function cita(temario, fr) {
  const nombre = String(temario.manuales[fr.m] || '').replace(/^Bloque [IV]+ - /, '').replace(/ - /, ' · ');
  return `${nombre}, pág. ${fr.p} del PDF`;
}

// Devuelve [{manual, pagina, seccion, texto, cita, puntos}]. manual: índice o lista de índices.
export function buscarTemario(temario, consulta, {k = 5, manual = null} = {}) {
  const permitidos = manual == null ? null : new Set([].concat(manual));
  const filtro = permitidos ? d => permitidos.has(temario.fragmentos[d.id].m) : undefined;
  return temario.indice.buscar(consulta, {k, filtro}).map(d => {
    const fr = temario.fragmentos[d.id];
    return {manual: fr.m, pagina: fr.p, seccion: fr.s, texto: fr.x, cita: cita(temario, fr), puntos: d.puntos};
  });
}
