// Buscador BM25 por campos para el profesor IA, pensado para textos en español.
// Sin dependencias: funciona igual en el navegador y en Node (scripts offline y pruebas).

const PALABRAS_VACIAS = new Set(`a al algo algun alguna algunas alguno algunos ante antes aquel aquella aquellas aquellos aqui asi aun aunque cada como con contra cual cuales cualquier cuando de del desde donde dos e el ella ellas ello ellos en entre era eran es esa esas ese eso esos esta estaba estado estan estar este esto estos fue fueron ha habia han hasta hay la las le les lo los mas me mi mientras muy nada ni no nos o otra otras otro otros para pero poco por porque que quien se sea segun ser si sido sin sino sobre son su sus tambien tan tanto te tiene tienen todo todos tu un una unas uno unos y ya yo cuál qué cómo según`.split(/\s+/).map(p => p.normalize('NFD').replace(/[̀-ͯ]/g, '')));

// Pasa a minúsculas, quita tildes (la ñ se conserva) y arregla ligaduras de PDF (ﬁ → fi).
export function normalizar(texto) {
  return String(texto ?? '')
    .normalize('NFKC')
    .replace(/ñ/g, '\u0001').replace(/Ñ/g, '\u0002')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\u0001|\u0002/g, 'ñ')
    .toLowerCase();
}

// Raíz ligera: quita plurales y algunas terminaciones frecuentes sin destrozar siglas ni números.
export function raiz(p) {
  if (p.length <= 3 || /\d/.test(p)) return p;
  if (p.endsWith('mente') && p.length > 8) p = p.slice(0, -5);
  if (p.endsWith('ces') && p.length > 4) return p.slice(0, -3) + 'z';   // luces → luz
  if (/[aeiou][dlnrjyz]es$/.test(p) && p.length > 4) return p.slice(0, -2); // redes → red, presiones → presion, leyes → ley
  if (p.endsWith('s') && !p.endsWith('ss') && p.length > 4) return p.slice(0, -1); // tuberias → tuberia, padres → padre
  return p;
}

// Divide en términos. Las siglas con puntos (N.R.B.Q.) se juntan; las que llevan plural (EPIs) pierden la s.
export function tokenizar(texto, {vacias = true} = {}) {
  let t = String(texto ?? '').replace(/<[^>]+>/g, ' ');
  t = t.replace(/\b(?:[A-ZÁÉÍÓÚÑ]\.){2,}/g, m => m.replace(/\./g, ''));  // N.R.B.Q. → NRBQ
  t = t.replace(/\b([A-ZÑ]{2,})s\b/g, '$1');                               // EPIs → EPI
  const out = [];
  for (const m of normalizar(t).matchAll(/[a-zñ0-9]+(?:[.,/][0-9]+)*/g)) {
    const p = m[0];
    if (vacias && PALABRAS_VACIAS.has(p)) continue;
    if (p.length === 1 && !/\d/.test(p)) continue;
    out.push(raiz(p));
  }
  return out;
}

// Índice BM25F simplificado: cada campo tiene su peso y su normalización de longitud.
export class IndiceBM25 {
  constructor({campos = {texto: 1}, k1 = 1.2, b = 0.75} = {}) {
    this.campos = {...campos};
    this.k1 = k1; this.b = b;
    this.docs = [];          // {id, meta}
    this.long = [];          // longitud por campo de cada doc: [l1, l2, …]
    this.post = new Map();   // término → [[docIdx, tf ponderado], …]
    this.sumaLong = Object.keys(this.campos).map(() => 0);
  }

  añadir(id, doc, meta) {
    const i = this.docs.length;
    const nombres = Object.keys(this.campos);
    const longs = [], tfs = new Map();
    nombres.forEach((c, j) => {
      const toks = tokenizar(doc[c]);
      longs.push(toks.length); this.sumaLong[j] += toks.length;
      for (const tk of toks) {
        let v = tfs.get(tk); if (!v) tfs.set(tk, v = nombres.map(() => 0));
        v[j]++;
      }
    });
    this.docs.push(meta === undefined ? {id} : {id, meta});
    this.long.push(longs);
    for (const [tk, v] of tfs) {
      let l = this.post.get(tk); if (!l) this.post.set(tk, l = []);
      l.push([i, v]);
    }
    return i;
  }

  // Devuelve [{id, meta, puntos}] ordenado. filtro(doc) permite excluir (p. ej. la propia pregunta).
  buscar(consulta, {k = 10, filtro} = {}) {
    const N = this.docs.length; if (!N) return [];
    const nombres = Object.keys(this.campos), pesos = nombres.map(c => this.campos[c]);
    const media = this.sumaLong.map(s => (s / N) || 1);
    const puntos = new Map();
    for (const tk of new Set(tokenizar(consulta))) {
      const l = this.post.get(tk); if (!l) continue;
      const idf = Math.log(1 + (N - l.length + 0.5) / (l.length + 0.5));
      for (const [i, v] of l) {
        let tf = 0;
        for (let j = 0; j < v.length; j++) {
          if (!v[j]) continue;
          tf += pesos[j] * v[j] / (1 - this.b + this.b * this.long[i][j] / media[j]);
        }
        puntos.set(i, (puntos.get(i) || 0) + idf * tf / (this.k1 + tf));
      }
    }
    const res = [];
    for (const [i, p] of puntos) {
      const d = this.docs[i];
      if (filtro && !filtro(d)) continue;
      res.push({...d, puntos: p});
    }
    res.sort((a, b) => b.puntos - a.puntos || (a.id < b.id ? -1 : 1));
    return res.slice(0, k);
  }

  // Formato compacto para guardar en JSON (generado offline y cargado en la web).
  serializar() {
    return {
      formato: 'bm25-1', campos: this.campos, k1: this.k1, b: this.b,
      docs: this.docs, long: this.long,
      post: Object.fromEntries([...this.post].map(([t, l]) => [t, l.map(([i, v]) => [i, ...v])])),
    };
  }

  static cargar(json) {
    if (!json || json.formato !== 'bm25-1') throw new Error('Índice BM25 no válido');
    const ix = new IndiceBM25({campos: json.campos, k1: json.k1, b: json.b});
    ix.docs = json.docs; ix.long = json.long;
    ix.sumaLong = Object.keys(ix.campos).map((_, j) => json.long.reduce((s, l) => s + l[j], 0));
    for (const [t, l] of Object.entries(json.post)) ix.post.set(t, l.map(([i, ...v]) => [i, v]));
    return ix;
  }
}
