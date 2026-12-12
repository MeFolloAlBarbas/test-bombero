// Formato de las respuestas del profesor IA: un markdown mínimo y seguro (todo se escapa antes).
// Párrafos, **negrita**, *cursiva*, listas con guiones o números y citas [Tema 18, pág. 17] como etiqueta.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

function enLinea(t) {
  return esc(t)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<i>$2</i>')
    .replace(/\[((?:Bloque [IV]+ - )?(?:Tema|Temas|Guía|Ficha|Manual|ANETVA|APRAT|CTE|Ley|RD|Cap)[^\]]{0,80})\]/g, '<span class="cita">$1</span>');
}

export function formatear(texto) {
  const lineas = String(texto ?? '').replace(/\r/g, '').split('\n');
  const html = []; let lista = null, parrafo = [];
  const cerrarP = () => { if (parrafo.length) { html.push(`<p>${parrafo.map(enLinea).join('<br>')}</p>`); parrafo = []; } };
  const cerrarL = () => { if (lista) { html.push(`<${lista.tipo}>${lista.items.map(i => `<li>${enLinea(i)}</li>`).join('')}</${lista.tipo}>`); lista = null; } };
  for (const bruta of lineas) {
    const l = bruta.trim();
    const m = l.match(/^(?:[-*•]|(\d+)[.)])\s+(.*)$/);
    if (!l) { cerrarP(); cerrarL(); continue; }
    if (m) {
      const tipo = m[1] ? 'ol' : 'ul';
      cerrarP(); if (lista && lista.tipo !== tipo) cerrarL();
      if (!lista) lista = {tipo, items: []};
      lista.items.push(m[2]); continue;
    }
    // Títulos de markdown: se quedan como una línea en negrita.
    const t = l.match(/^#{1,6}\s+(.*)$/);
    cerrarL(); parrafo.push(t ? `**${t[1].replace(/\*\*/g, '')}**` : l);
  }
  cerrarP(); cerrarL();
  return html.join('');
}
