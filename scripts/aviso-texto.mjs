// Lo que dice el aviso de cada hora: el tema arriba y la pregunta debajo. x: la respuesta de /datos.
import '../dia.js';
export function textoPregunta(x, dia, hora) {
  const q = (x.banco || []).find(b => b.id === globalThis.Dia.idDeHora(x.plan?.[dia], hora));
  if (!q?.q) return { title: `Pregunta de las ${hora}:00`, body: 'Hasta las 00:00' };
  return { title: q.t ? `${hora}:00 · ${q.t}` : `Pregunta de las ${hora}:00`, body: q.q.length > 300 ? q.q.slice(0, 299).trimEnd() + '…' : q.q };   // un aviso no puede pasar de 4 KB
}
