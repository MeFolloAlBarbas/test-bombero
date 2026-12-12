// Página del profesor IA (12/12/2026, decisión del usuario): solo el profesor del servidor, como una
// conversación. Sin clave, sin modelo en el navegador y sin respuestas armadas con las fichas: si el
// servidor no puede responder, se dice claro por qué.
import {formatear, esc} from './formato.js';
import {preguntarServidor, valorarServidor} from './servidor-web.js';

const $ = id => document.getElementById(id);
const EJEMPLOS = [
  '¿Por qué es más peligrosa la corriente alterna que la continua?',
  '¿Qué es el factor de caída y por qué importa tanto?',
  '¿Por qué el agua apaga el fuego?',
  '¿En qué se diferencian el backdraft y el flashover?',
];
const SEGUIR = [
  ['Más fácil', 'No lo he entendido del todo. Explícamelo más fácil, como si no supiera nada del tema.'],
  ['Un ejemplo', 'Ponme un ejemplo práctico de una intervención de bomberos.'],
  ['Para el examen', '¿Qué es lo que suelen preguntar de esto en el examen y qué trampas hay?'],
];
let historial = [], ocupado = false;

const hilo = () => $('hilo');
function bajar() { hilo().lastElementChild?.scrollIntoView({behavior: 'smooth', block: 'start'}); }

function pintarInicio() {
  hilo().innerHTML = `<div class="inicio"><p>Pregunta lo que no entiendas del temario, con tus palabras. Te lo explico con el porqué y te digo en qué página del manual está.</p>
    <div class="ejemplos">${EJEMPLOS.map(e => `<button class="sec ej" data-duda="${esc(e)}">${esc(e)}</button>`).join('')}</div></div>`;
}

function burbujaAlumno(texto) {
  hilo().querySelector('.inicio')?.remove();
  hilo().insertAdjacentHTML('beforeend', `<div class="msg alumno">${esc(texto)}</div>`);
}

function burbujaProfesor(r) {
  const meta = ['Profesor IA', r.modelo, r.guardada ? 'respuesta ya preparada (no gasta duda)' : ''].filter(Boolean).map(esc).join(' · ');
  const fuentes = r.fuentes.length ? `<details class="fuentes"><summary>Material consultado (${r.fuentes.length})</summary><ul>${r.fuentes.map(f => `<li>${esc(f)}</li>`).join('')}</ul></details>` : '';
  const valorar = r.id ? `<span class="votos" data-id="${esc(r.id)}"><button class="voto" data-voto="1" title="Me ha servido" aria-label="Me ha servido">👍</button><button class="voto" data-voto="-1" title="No me ha servido" aria-label="No me ha servido">👎</button></span>` : '';
  hilo().insertAdjacentHTML('beforeend', `<div class="msg profe"><p class="meta">${meta}</p><div class="texto">${formatear(r.texto)}</div>${fuentes}
    <div class="acciones">${SEGUIR.map(([t, d]) => `<button class="sec mini" data-duda="${esc(d)}">${esc(t)}</button>`).join('')}${valorar}</div></div>`);
}

function burbujaError(r) {
  hilo().insertAdjacentHTML('beforeend', `<div class="msg error"><p>${esc(r.error)}</p>${r.detalle ? `<small>${esc(r.detalle)}</small>` : ''}</div>`);
}

function cupo(quedan) {
  if (quedan == null) return;
  $('cupo').textContent = quedan === 0 ? 'Hoy ya no te quedan dudas. Mañana puedes seguir.' : `Te quedan ${quedan} ${quedan === 1 ? 'duda' : 'dudas'} hoy.`;
}

async function preguntar(texto) {
  const duda = String(texto ?? $('duda').value).trim();
  if (ocupado) return;
  if (duda.length < 3) { $('duda').focus(); return; }
  ocupado = true; $('preguntar').disabled = true; $('duda').value = '';
  burbujaAlumno(duda);
  hilo().insertAdjacentHTML('beforeend', '<div class="msg profe pensando" id="pensando"><span></span><span></span><span></span> Pensando…</div>');
  bajar();
  const r = await preguntarServidor({duda, historial});
  $('pensando')?.remove();
  if (r.ok) {
    historial = [...historial, {role: 'user', content: duda}, {role: 'assistant', content: r.texto}].slice(-6);
    burbujaProfesor(r);
  } else burbujaError(r);
  cupo(r.quedan);
  bajar();
  ocupado = false; $('preguntar').disabled = false; $('duda').focus();
}

hilo().addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.duda) { preguntar(b.dataset.duda); return; }
  if (b.dataset.voto) {
    const caja = b.closest('.votos'); if (caja.dataset.hecho) return;
    caja.dataset.hecho = '1';
    const ok = await valorarServidor({id: caja.dataset.id, voto: Number(b.dataset.voto)});
    caja.innerHTML = `<small>${ok ? (b.dataset.voto === '1' ? '¡Gracias!' : 'Gracias: la revisaremos.') : 'No se ha podido guardar.'}</small>`;
  }
});
$('preguntar').addEventListener('click', () => preguntar());
$('duda').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); preguntar(); } });
$('nueva').addEventListener('click', () => { historial = []; pintarInicio(); $('duda').value = ''; $('duda').focus(); });
pintarInicio();
