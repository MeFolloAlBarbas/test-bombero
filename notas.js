// Notas de mejora mientras se estudia (Pedro, 22/12). Solo la descarga el dueño (ver «notas.js» en index.html). Un lápiz junto a cada
// pregunta y tarjeta abre un cuadro para escribir o dictar; de qué pregunta o tarjeta es lo apunta sola. Se guardan aquí al momento y se
// envían al servidor (/notas) cuando hay red; de ahí las lee Claude. Si falla todo, «Copiar todo».
export function crear({ api, aviso, esc, leer, guardar, contexto }) {
  // {id: {t, ref, ctx, texto, env}} · env: ya está en el servidor · texto vacío: quitada, falta decírselo
  let N = leer() || {}, va = null;
  const pon = () => { guardar(N); pinta(); }, vivas = () => Object.entries(N).filter(([, n]) => n.texto).sort((a, b) => b[1].t - a[1].t);
  const pinta = () => { for (const b of document.querySelectorAll('.nt-lapiz[data-nota]')) { const si = !!N[b.dataset.nota]?.texto; if (b.classList.contains('on') !== si) b.classList.toggle('on', si); } const c = document.getElementById('pfNotas'); if (c) c.textContent = cuantas(); };
  const cuantas = () => { const n = vivas().length; return n ? `Mis notas · ${n}` : 'Mis notas'; };
  // Envía lo que falte y trae lo del otro dispositivo. Lo ya enviado que el servidor no devuelve está hecho: se va.
  function envia() {
    return va ||= (async () => {
      const L = Object.entries(N).filter(([, n]) => !n.env);
      for (let i = 0; i < L.length; i += 40) { const parte = L.slice(i, i + 40); await api('/notas', { notas: parte.map(([id, { t, ref, ctx, texto }]) => ({ id, t, ref, ctx, texto })) });
        for (const [id, n] of parte) if (N[id]?.t === n.t) { if (n.texto) N[id] = { ...n, env: 1 }; else delete N[id]; } }
      const { notas } = await api('/notas'), hay = new Set(notas.map(n => n.id));
      for (const n of notas) if (!(N[n.id]?.t > n.t)) N[n.id] = { t: n.t, ref: n.ref, ctx: n.ctx, texto: n.texto, env: 1 };
      for (const id in N) if (N[id].env && !hay.has(id)) delete N[id];
      pon();
    })().finally(() => { va = null; });
  }
  const luego = () => envia().catch(() => {});   // sin red o sin sesión: se queda aquí y sale la próxima vez
  function hoja(html) {
    const d = document.createElement('dialog'); d.className = 'nt'; d.dataset.noswipe = ''; d.innerHTML = html; d.onclose = () => setTimeout(() => d.remove(), 220); d.onclick = e => { if (e.target === d) d.close(); };
    // Las teclas de Monkey (espacio, 1, 2, 3) no se cuelan mientras se escribe.
    d.addEventListener('keydown', e => e.stopPropagation()); (document.fullscreenElement || document.body).appendChild(d); d.showModal(); return d;
  }
  function abre(id, c) {
    const n = N[id]?.texto ? N[id] : null, ref = c?.ref || n?.ref || 'La web';
    const d = hoja(`<form method="dialog"><p class="nt-ref">${esc(ref)}</p><textarea rows="4" maxlength="2000" aria-label="Qué hay que mejorar" placeholder="Qué hay que mejorar">${esc(n?.texto || '')}</textarea><div class="nt-b">${n ? '<button type="button" class="btn sec" data-x>Quitar</button>' : ''}<button type="button" class="btn sec" data-c>Cancelar</button><button class="btn">Guardar</button></div></form>`);
    const a = d.querySelector('textarea'); a.focus(); a.setSelectionRange(a.value.length, a.value.length);
    const pone = texto => { if (texto || N[id]) N[id] = { t: Date.now(), ref, ctx: c?.ctx || n?.ctx || '', texto }; pon(); luego(); d.close(); };
    d.querySelector('form').onsubmit = e => { e.preventDefault(); const t = a.value.trim(); if (!t && !n) return d.close(); pone(t); aviso(t ? 'Apuntado' : 'Nota quitada', true); };
    a.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) d.querySelector('form').requestSubmit(); };
    d.querySelector('[data-c]').onclick = () => d.close(); const x = d.querySelector('[data-x]'); if (x) x.onclick = () => { pone(''); aviso('Nota quitada'); };
  }
  // Se abre con lo guardado y se rehace al llegar lo nuevo: al cargar la web la sesión puede no estar lista, y las sugerencias entran a cualquier hora.
  function lista() {
    const d = hoja(''); pintaLista(d, 'Buscando nuevas…'); envia().then(() => '', () => 'No se han podido traer las nuevas.').then(x => { if (d.isConnected) pintaLista(d, x); });
  }
  function pintaLista(d, estado) {
    const L = vivas(), sin = L.filter(([, n]) => !n.env).length;
    d.innerHTML = `<h2>Mis notas</h2><div class="nt-l">${L.map(([id, n]) => `<button type="button" data-i="${esc(id)}"><small>${esc(n.ref)}</small><span>${esc(n.texto)}</span></button>`).join('') || '<p class="note">El lápiz junto a cada pregunta y tarjeta apunta aquí qué mejorar.</p>'}</div>${sin ? `<p class="note">${sin} sin enviar todavía</p>` : ''}${estado ? `<p class="note" role="status">${estado}</p>` : ''}<div class="nt-b"><button type="button" class="btn sec" data-w>Sobre la web</button>${L.length ? '<button type="button" class="btn sec" data-k>Copiar todo</button>' : ''}<button type="button" class="btn" data-c>Cerrar</button></div>`;
    for (const b of d.querySelectorAll('[data-i]')) b.onclick = () => { d.close(); abre(b.dataset.i, null); };
    d.querySelector('[data-w]').onclick = () => { d.close(); abre('w:' + Date.now(), { ref: 'La web', ctx: location.hash }); }; d.querySelector('[data-c]').onclick = () => d.close();
    const k = d.querySelector('[data-k]'); if (k) k.onclick = async () => { try { await navigator.clipboard.writeText(L.map(([id, n]) => `[${id}] ${n.ref}\n${n.ctx ? n.ctx + '\n' : ''}→ ${n.texto}`).join('\n\n')); aviso('Copiadas', true); } catch { aviso('El navegador no ha dejado copiar.'); } };
  }
  // En captura: el botón va dentro de desplegables y de Monkey, que tienen su propio clic. Solo el lápiz: los botones de nota de Territorio también llevan data-nota.
  document.addEventListener('click', e => { const b = e.target.closest?.('.nt-lapiz[data-nota]'); if (!b) return; e.preventDefault(); e.stopPropagation(); abre(b.dataset.nota, contexto(b.dataset.nota)); }, true);
  addEventListener('online', luego); luego(); pinta();
  return { lista, cuantas, trae: luego, tiene: id => !!N[id]?.texto };
}
