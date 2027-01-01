// «Temas» (Pedro, 1/1/2027): en cada puerta, el que se está haciendo y el que viene; tocando, se elige otro. Quien estrena elige por dónde empieza.
// Solo pinta: las filas las da filasTemas (hoy.js) y las reglas están en abiertos.js. Modifica «temas» y avisa con cambia().
export function pintaTemas(host, { filas, temas, titulo, nombre, esc, cambia = () => {} }) {
  const boton = (clave, m, extra = '') => `<button type="button" class="mk-tm-p sig" data-fila="${clave}"><i></i><span>${esc(nombre(m))}${extra}</span><b>›</b></button>`;
  function lista() {
    host.innerHTML = filas(temas).map(f => {
      const m = f.despues, rec = m && f.opciones[0] === m ? '<small>Recomendado</small>' : '';
      const ahora = f.ahora ? `<div class="mk-tm-p ya"><i></i><span>${esc(nombre(f.ahora))}</span><em style="--p:${Math.round(f.ahora.parte * 100)}%"></em></div>` : '';
      return ahora || m ? `<section class="mk-tm"><h4>${esc(titulo(f.clave))}</h4><div class="mk-tm-ru${ahora && m ? ' dos' : ''}">${ahora}${m ? boton(f.clave, m, ahora ? '' : rec) : ''}</div></section>` : '';
    }).join('');
  }
  function elige(clave) {
    const f = filas(temas).find(f => f.clave === clave);
    host.innerHTML = `<p class="mk-tm-de">${f.ahora ? `Después de ${esc(nombre(f.ahora))}` : `${esc(titulo(clave))}: el primero`}</p>` + f.opciones.map(m =>
      `<button type="button" class="mk-tm-e${m === f.despues || m.id === f.despues?.id ? ' on' : ''}" data-tema="${m.p}" data-de="${clave}">${esc(nombre(m))}</button>`).join('');
    host.querySelector('.on')?.focus();
  }
  host.addEventListener('click', x => {
    const d = x.target.closest('button')?.dataset;
    if (d?.fila) elige(d.fila);
    else if (d?.tema) { temas[d.de] = Number(d.tema); lista(); cambia(); }
  });
  lista();
}
