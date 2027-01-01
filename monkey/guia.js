// Cómo funciona Monkey, para quien acaba de comprar los mazos (Pedro, 30/12/2026: «alguien nuevo debe entenderlo todo bien, como si un profesional
// y diseñador se lo explicase»). Se aprende haciéndolo: los plazos salen del algoritmo de verdad, pero nada se guarda. Se vuelve a ver en Ajustes.
import { answerCard, classifyCard, formatInterval, pasoTras, previewAnswers } from './core.js?v=1';

const esc = t => globalThis.Texto.esc(t), num = n => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' }), DIA = 864e5;
/** Los pasos de una tarjeta que siempre se acierta, hasta el máximo: 1, 2, 3, 5, 8, 12, 16. */
export function pasos(max) { const L = []; for (let d = 0; d < max;) L.push(d = pasoTras(d, max)); return L; }
/** Dónde cae un plazo en la línea, de 0 (hoy mismo) a 1 (el máximo). Entre dos pasos, en su parte. */
export function sitio(dias, L) {
  if (dias < 1) return dias / L.length;
  const i = L.findIndex(x => x >= dias); if (i < 0) return 1;
  return (i + 1 - (i ? (L[i] - dias) / (L[i] - L[i - 1]) : 0)) / L.length;
}
/** El plazo dicho entero: «15 minutos», «1 día». */
export const plazo = ms => { const [n, u] = formatInterval(ms).split(' '), T = { min: ['minuto', 'minutos'], h: ['hora', 'horas'], d: ['día', 'días'] }[u]; return `${n} ${T[n === '1' ? 0 : 1]}`; };

const NOTAS = [['again', 'No la sabía'], ['hard', 'He dudado'], ['good', 'La sabía']];
const DUDAS = [
  ['¿Y si un día no puedo estudiar?', 'No pierdes nada: lo que quedó te espera. Si ya sabes qué días libras, márcalos en «Plan» y no te tocará nada en ellos.'],
  ['¿Me he equivocado de botón?', 'La flecha de arriba, al estudiar, deshace la última respuesta.'],
  ['¿De dónde sale una respuesta?', 'Al ver la respuesta, el libro de arriba abre esa parte del temario. Si no sale, esa tarjeta no lo tiene.'],
  ['¿Puedo estudiar un solo tema?', 'Sí. Entra en su bloque y toca el tema. Si aún no se ha abierto, no tendrá tarjetas nuevas.'],
  ['¿Puedo cambiar de móvil a ordenador?', 'Sí, en dos dispositivos con la misma cuenta. Sigues donde lo dejaste.'],
  ['¿Funciona sin conexión?', 'Sí, con las tarjetas que ya se han guardado en el dispositivo. Al volver la conexión se envía lo que hayas hecho.'],
  ['¿Y si una tarjeta tiene un error?', 'Al corregirla nosotros, te llega sola y no pierdes lo que llevas.'],
];

/** config: los ajustes de Monkey. temas: {ahora:[{nombre,bloque}],luego: los siguientes que caben,quedan: cuántos detrás}, o null si no van en orden. plan: {n,dias,fin,semana,julio}, o null si no hay que
 *  proponerlo: entonces acaba con las dudas. elige(sitio): quien estrena escoge ahí por dónde empieza (elige-tema.js), en vez de solo verlo. abre y cierra: la entrada del historial. Devuelve 'vale', 'cambiar' o null si se cierra. */
export function abrirGuia(root, { config = {}, max = 16, temas = null, plan = null, elige = null, abre = () => {}, cierra = () => {} } = {}) {
  const w = document.createElement('div'), quieto = matchMedia('(prefers-reduced-motion:reduce)').matches, L = pasos(max);
  w.className = 'mk-sheet-wrap mk-guia'; w.dataset.noswipe = '';
  const orden = ['tarjeta', 'vuelve', 'hoy', ...(temas?.ahora.length ? ['temas'] : []), plan ? 'plan' : 'dudas'];
  let i = 0, carta = { phase: 'new' }, ahora = Date.now(), ms = 0, veces = 0, cuadro = 0;
  w.innerHTML = `<section role="dialog" aria-modal="true" aria-label="Cómo funciona Monkey"><header><button type="button" class="mk-back" data-g="atras" aria-label="Atrás"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>
    <div class="mk-g-pasos" role="img">${orden.map(() => '<i></i>').join('')}</div><button type="button" class="mk-g-salta" data-g="salta"></button></header><div class="mk-g-cuerpo"></div></section>`;
  const q = s => w.querySelector(s), cuerpo = q('.mk-g-cuerpo'), sigue = t => `<button type="button" class="mk-reveal" data-g="sigue">${t}</button>`;
  const cabeza = (t, p) => `<div class="mk-g-dice" aria-live="polite"><h3 tabindex="-1">${t}</h3><p>${p}</p></div>`;
  const dice = (t, p) => { q('.mk-g-dice').outerHTML = cabeza(t, p); };
  const botones = () => `<div class="mk-ratings">${previewAnswers(carta, config, ahora).map(p => `<button type="button" class="mk-rate ${p.grade}" data-g="nota" data-n="${p.grade}"><span>${p.display}</span><b>${p.label}</b></button>`).join('')}</div>`;
  const pie = h => `<div class="mk-g-pie">${h}</div>`;

  const PANTALLA = {
    tarjeta: () => cabeza('Cada tarjeta es una pregunta', 'Respóndela de cabeza, sin mirar. Después, compruébala.')
      + `<div class="mk-card-area mk-g-carta"><p>¿En cuántos litros de vapor se convierte 1 litro de agua, a 100 °C?</p><b hidden>Unos 1.700</b></div>` + pie('<button type="button" class="mk-reveal" data-g="destapa">Mostrar respuesta</button>'),
    vuelve: () => cabeza('Cuanto mejor la sabes, más tarda en volver', 'Imagina que pasan los días y te vuelve a salir. Sigue respondiendo.')
      + `<div class="mk-g-vuelve"><p>Vuelve en</p><b></b></div><div class="mk-g-linea" aria-hidden="true"><s></s>${[0, ...L].map((d, k) => `<i style="left:${k / L.length * 100}%"><small>${d || 'hoy'}</small></i>`).join('')}<em></em></div><p class="mk-g-dias" aria-hidden="true">días</p>`
      + pie(`<div class="mk-g-notas">${botones()}</div>${sigue('Siguiente')}`),
    hoy: () => cabeza('Un día cualquiera', 'Al entrar ves cuántas te tocan. Pulsa Estudiar.')
      + `<div class="mk-b-total"><b>120</b><span class="hoy">para hoy</span><div class="mk-b-n"><span class="new">40</span><span class="learning">50</span><span class="review">30</span></div><button type="button" class="mk-primary mk-b-ir" data-g="estudia">Estudiar</button></div>
      <ul class="mk-g-colores"><li class="new"><b>Nuevas</b><span>No las has visto nunca</span></li><li class="learning"><b>Aprendiendo</b><span>Aún vuelven a menudo</span></li><li class="review"><b>Casi sabidas</b><span>Ya tardan en volver</span></li></ul>` + pie(''),
    temas: () => elige ? cabeza('¿Por dónde empiezas?', 'Te recomendamos estos. Toca uno si prefieres otro. Al acabarlos se abren los siguientes, solos.') + '<div class="mk-g-elige"></div>' + pie(sigue('Siguiente')) : cabeza('Los temas se abren solos', 'Empiezas por estos y luego se abren los demás. Lo que aprendes en uno te sirve para los siguientes: primero lo fácil y después lo difícil.')
      + `<ul class="mk-g-temas">${temas.ahora.map(t => `<li><b>${esc(t.nombre)}</b><span>${esc(t.bloque)}</span></li>`).join('')}${temas.luego.map((t, k) => `<li class="luego" style="--k:${k}"><b>${esc(t.nombre)}</b><span>${esc(t.bloque)}</span></li>`).join('')}${temas.quedan ? `<li class="luego resto" style="--k:${temas.luego.length}"><b>${temas.quedan === 1 ? '1 tema más' : `${temas.quedan} temas más`}</b></li>` : ''}</ul>` + pie(sigue('Siguiente')),
    plan: () => cabeza('Tu plan ya está hecho', `${plan.julio ? 'Con él las habrás visto todas para julio. ' : ''}Se cambia en «Plan», y esta explicación queda en Ajustes.`)
      + `<div class="mk-cifra"><b>${num(plan.n)}<small>${plan.n === 1 ? 'nueva' : 'nuevas'} al día</small></b></div><dl class="mk-g-plan"><div><dt>Días de estudio</dt><dd>${esc(plan.dias)}</dd></div>${plan.fin ? `<div><dt>Todas vistas</dt><dd>${esc(plan.fin)}</dd></div>` : ''}<div><dt>Al día, en la semana más cargada<small>Las nuevas de ese día y las que vuelven</small></dt><dd>${num(plan.semana)}</dd></div></dl>`
      + pie(`<button type="button" class="mk-quiet" data-g="cambiar">Cambiarlo</button><button type="button" class="mk-reveal" data-g="vale">Me vale</button>`),
    dudas: () => cabeza('Por si te lo preguntas', 'Esta explicación está siempre en Ajustes.')
      + `<div class="mk-g-dudas">${DUDAS.map(([a, b]) => `<details name="mk-dudas"><summary>${a}</summary><p>${b}</p></details>`).join('')}</div>` + pie('<button type="button" class="mk-reveal" data-g="vale">Entendido</button>'),
  };

  function pinta(d = 1) {
    cancelAnimationFrame(cuadro); const id = orden[i], fin = i === orden.length - 1;
    if (id === 'tarjeta') { carta = { phase: 'new' }; ahora = Date.now(); veces = 0; }
    cuerpo.innerHTML = PANTALLA[id](); cuerpo.dataset.p = id; cuerpo.scrollTop = 0;
    const p = q('.mk-g-pasos'); p.setAttribute('aria-label', `Paso ${i + 1} de ${orden.length}`); [...p.children].forEach((x, k) => x.classList.toggle('on', k <= i));
    q('[data-g=atras]').style.visibility = i ? '' : 'hidden'; const s = q('.mk-g-salta'); s.textContent = plan ? 'Saltar' : 'Cerrar'; s.style.visibility = plan && fin ? 'hidden' : '';
    if (id === 'vuelve') marca(null); if (id === 'temas') elige?.(q('.mk-g-elige'));
    if (!quieto) cuerpo.animate([{ opacity: 0, transform: `translateX(${20 * d}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' });
    q('h3').focus({ preventScroll: true });
  }
  // La marca salta hasta el día en que vuelve la tarjeta, con el color que tendrá ese día.
  function marca(de) {
    const m = q('.mk-g-linea em'), x = sitio(ms / DIA, L) * 100; m.style.left = x + '%'; m.className = classifyCard(carta) || 'new'; q('.mk-g-linea s').style.width = x + '%';
    q('.mk-g-vuelve b').textContent = plazo(ms);
    if (de == null || quieto) return;
    const px = (de - x) / 100 * m.parentElement.clientWidth;
    m.animate([{ transform: `translate(${px}px,0)` }, { transform: `translate(${px / 2}px,-30px)`, offset: .5 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,.7,.3,1)' });
  }
  function responde(nota) { const r = answerCard(carta, nota, ahora, config); carta = r.card; ms = r.intervalMs; ahora = r.due.dueAt + 36e5; veces++; }
  function nota(n) {
    if (orden[i] === 'tarjeta') { responde(n); i++; return pinta(); }
    const de = sitio(ms / DIA, L) * 100, tenia = ms; responde(n); marca(de);
    const lleno = Math.round(ms / DIA) >= max;
    dice(n === 'again' ? 'Si la fallas, vuelve hoy mismo' : n === 'hard' ? 'Si dudas, vuelve antes' : lleno ? 'Esta ya la tienes' : 'Cuanto mejor la sabes, más tarda en volver',
      n === 'again' ? (tenia >= 2 * DIA ? 'Pero no empiezas de cero: al acertarla recupera parte de lo que llevaba.' : 'Hasta que te salga.') : lleno ? `Aun así la verás cada ${max} días de estudio, como mucho, para que no se te olvide. Ese máximo se cambia en «Plan».` : n === 'hard' ? 'Con «Bien» habría tardado más.' : 'Así repasas lo que te cuesta y no lo que ya sabes.');
    q('.mk-g-notas').innerHTML = botones(); q(`.mk-g-notas [data-n=${n}]`).focus({ preventScroll: true });
  }
  function estudia(b) {
    const T = q('.mk-b-total>b'), C = [...w.querySelectorAll('.mk-b-n span')], de = C.map(x => +x.textContent), filas = w.querySelectorAll('.mk-g-colores li'), t0 = performance.now(); b.disabled = true;
    const paso = t => { const k = quieto ? 1 : Math.min(1, Math.max(0, t - t0) / 1500), v = de.map(x => Math.round(x * (1 - k))); C.forEach((x, j) => { x.textContent = v[j]; filas[j].classList.toggle('ya', !v[j]); }); T.textContent = v.reduce((a, x) => a + x, 0);
      if (k < 1) { cuadro = requestAnimationFrame(paso); return; }
      dice('A cero, has terminado', 'Salen mezcladas y no hay que hacer nada más. Mañana te esperan las siguientes.'); b.style.visibility = 'hidden'; q('.mk-g-pie').innerHTML = sigue('Siguiente'); q('[data-g=sigue]').focus({ preventScroll: true }); };
    cuadro = requestAnimationFrame(paso);
  }

  return new Promise(ok => {
    const fin = v => { cancelAnimationFrame(cuadro); document.removeEventListener('keydown', tecla, true); cierra(w); w.classList.remove('in'); setTimeout(() => w.remove(), 200); ok(v); };
    const tecla = e => {
      if (e.key === 'Escape') { e.preventDefault(); fin(null); }
      else if (e.key === 'Tab') {   // el foco no sale a lo que hay detrás
        const F = [...w.querySelectorAll('button:not(:disabled),summary')].filter(x => x.offsetParent && getComputedStyle(x).visibility !== 'hidden'), a = F[0], z = F.at(-1), en = document.activeElement;
        if (e.shiftKey ? en === a || !F.includes(en) : en === z) { e.preventDefault(); (e.shiftKey ? z : a)?.focus(); }
      }
    };
    w.addEventListener('click', e => { const b = e.target.closest('[data-g]'), a = b?.dataset.g;
      if (a === 'destapa') { q('.mk-g-carta b').hidden = false; q('.mk-g-carta').classList.add('ya'); dice('Ahora di si la sabías', 'Sé sincero: de eso depende cuándo vuelve a salir. Lo pone en cada botón.');
        q('.mk-g-pie').innerHTML = `<div class="mk-g-que">${NOTAS.map(([, t]) => `<span>${t}</span>`).join('')}</div>${botones()}`; q('h3').focus({ preventScroll: true }); }
      else if (a === 'nota') nota(b.dataset.n);
      else if (a === 'estudia') estudia(b);
      else if (a === 'sigue') { i++; pinta(); }
      else if (a === 'atras') { if (q('.mk-tm-de')) return pinta(-1); i--; if (orden[i] === 'vuelve' && !veces) i--; pinta(-1); }
      else if (a === 'salta') { if (plan) { i = orden.length - 1; pinta(); } else fin(null); }
      else if (a === 'vale' || a === 'cambiar') fin(a); });
    document.addEventListener('keydown', tecla, true); root.append(w); abre(w); pinta(); requestAnimationFrame(() => w.classList.add('in'));
  });
}
