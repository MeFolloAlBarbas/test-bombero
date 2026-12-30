// Cada cuenta recibe sus tarjetas con una marca propia que no se ve (Pedro, 30/12). La quita sinMarca (monkey/search.js) para comparar y buscar.
const S = ['\u200c', '\u200d', '\u2060'], LARGO = 16, PARTE = /<!--[\s\S]*?-->|<(style|script|svg)\b[\s\S]*?<\/\1>|<[^>]*>|([^<]+)/gi;

export async function marcaDe(llave, pid) {
  const b = new Uint8Array(await crypto.subtle.sign('HMAC', llave, new TextEncoder().encode('marca|' + pid)));
  let n = new DataView(b.buffer).getUint32(0) % 3 ** LARGO, s = '';
  for (let i = 0; i < LARGO; i++) { s += S[n % 3]; n = Math.floor(n / 3); }
  return s;
}
// Al final de cada trozo de texto: el mismo trozo sale igual por delante, por detrás y en los campos.
const pon = (h, m) => String(h || '').replace(PARTE, (t, _, texto) => { const fin = texto?.trimEnd(); return fin && fin.trim().length >= 8 ? fin + m + texto.slice(fin.length) : t; });
export const marca = (c, m) => ({ ...c, frontHtml: pon(c.frontHtml, m), backHtml: pon(c.backHtml, m), fields: Object.fromEntries(Object.entries(c.fields || {}).map(([k, v]) => [k, pon(v, m)])) });
export const marcasEn = t => [...new Set(String(t).match(/[\u200c\u200d\u2060]{16}/g) || [])];
