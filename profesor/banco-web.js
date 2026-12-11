// Preguntas del banco para el profesor en la web. Desde el 11/12/2026 el banco es privado: el
// servidor de Cloudflare solo entrega las preguntas que ya han salido (y solo a la web publicada
// o a localhost). El profesor nunca ve ni publica una pregunta futura.
export const API_URL = 'https://test-bombero-api.pedro-ireneo.workers.dev';

export async function cargarBancoPublicado({fetchFn = globalThis.fetch, url = API_URL} = {}) {
  let r;
  try { r = await fetchFn(`${url}/datos`, {cache: 'no-store'}); }
  catch { throw new Error('sin-servidor'); }
  if (!r || !r.ok) throw new Error('sin-servidor');
  const x = await r.json();
  return (Array.isArray(x && x.banco) ? x.banco : []).filter(p => p && Number.isInteger(p.c) && Array.isArray(p.o) && p.o.length >= 3);
}

export const AVISO_SIN_BANCO = 'Las preguntas del banco son privadas y solo las entrega el servidor a la web publicada. Desde este archivo puedes preguntar dudas libres; las preguntas del banco funcionarán cuando el profesor esté dentro de la web.';
