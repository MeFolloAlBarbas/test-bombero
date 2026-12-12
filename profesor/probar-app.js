// Página para probar el profesor IA: dudas libres o preguntas del banco, con los modos de explicación.
// Corre entera en el ordenador; la IA local es opcional (sin ella, responde con fichas y temario).
import {diagnosticar} from './diagnostico.js';
import {MotorWebLLM, esGPUPerdida, elegirModelo} from './motor.js';
import {abrirTemarioCifrado} from './temario.js';
import {abrirTemaCifrado} from './libro.js';
import {Profesor} from './profesor.js';
import {MODOS} from './pedagogia.js';
import {cargarBancoPublicado, AVISO_SIN_BANCO} from './banco-web.js';
import {preguntarServidor} from './servidor-web.js';

const REPO = 'https://raw.githubusercontent.com/MeFolloAlBarbas/test-bombero/profesor-ia/';
const BASE = location.protocol === 'file:' ? REPO : new URL('../', location.href).href;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const conFormato = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
const LETRAS = 'ABC';
let historial = [];
let diag = null, profesor = null, preguntas = [], actual = null, respondida = false, elegida = null;

function estado(txt, frac = null) {
  $('estado').textContent = txt;
  const b = $('barra'); if (frac == null) b.hidden = true; else { b.hidden = false; b.value = Math.max(0, Math.min(1, frac)); }
}

async function traer(ruta, como = 'json') {
  const r = await fetch(BASE + ruta, {cache: 'no-cache'});
  if (!r.ok) throw new Error(`No se pudo descargar ${ruta} (${r.status})`);
  return como === 'json' ? r.json() : r.arrayBuffer();
}

async function abrir() {
  const clave = $('clave').value.trim();
  if (!clave) { estado('Escribe la clave del temario.'); return; }
  $('abrir').disabled = true;
  try {
    estado('Descargando el temario y las fichas…', 0.1);
    let temario;
    try { temario = await abrirTemarioCifrado(await traer('profesor/temario-indice.json.enc', 'buf'), clave); }
    catch (e) { if (e.message === 'clave') throw new Error('La clave del temario no es correcta.'); throw e; }
    try { localStorage.setItem('temarioClave', clave); } catch { /* da igual */ }
    const fichas = [];
    const ix = await traer('profesor/libro/indice.json');
    for (const t of ix.temas) fichas.push(...(await abrirTemaCifrado(await traer(`profesor/libro/${t.slug}.json.enc`, 'buf'), clave)).fichas);
    const externo = (await traer('profesor/externo.json')).entradas;
    estado('Pidiendo al servidor las preguntas que ya han salido…', 0.6);
    try { preguntas = (await cargarBancoPublicado()).filter(p => p.o.length === 3); } catch { preguntas = []; }
    $('banco').hidden = preguntas.length === 0;
    $('sin-banco').hidden = preguntas.length > 0;
    profesor = new Profesor({temario, fichas, externo});
    $('trabajo').hidden = false;
    estado(`Listo: ${fichas.length} fichas del profesor (${ix.temas.map(t => t.tema).join(', ')}) y el temario completo${preguntas.length ? `, y ${preguntas.length} preguntas ya publicadas` : ''}. Sin IA, responde con las fichas y el temario.`);
    if ($('usar-ia').checked) await cargarIA();
  } catch (e) {
    estado(`Error: ${e && e.message || e}`); $('abrir').disabled = false;
  }
}

async function cargarIA() {
  if (!profesor || profesor.motor || !diag || diag.motor !== 'webgpu') return;
  const modelo = elegirModelo(diag);
  const motor = new MotorWebLLM([modelo], {enWorker: false, cacheBackend: location.protocol === 'file:' ? 'indexeddb' : 'cache'});
  try {
    await motor.cargar(p => estado(`IA del ordenador: ${p.texto || 'cargando…'}`, p.fraccion));
    profesor.motor = motor;
    estado(`IA cargada (${modelo.split('-Instruct')[0]}). Con este modelo la IA ${profesor.politica === 'reformular' ? 'solo reformula las fichas; los datos salen siempre del libro' : 'explica a partir de las fichas y el temario'}.`);
  } catch (e) {
    estado(`La IA no se pudo cargar (${e && e.message || e}). Sigo con las fichas y el temario.`);
    $('usar-ia').checked = false;
  }
}

function pintarPregunta() {
  if (!actual) { $('pregunta').innerHTML = ''; return; }
  $('pregunta').innerHTML = `<p class="enun">${esc(String(actual.q).replace(/<[^>]+>/g, ''))}</p>` +
    actual.o.map((o, i) => {
      let cls = '';
      if (respondida) cls = i === actual.c ? 'ok' : i === elegida ? 'ko' : '';
      return `<button class="op ${cls}" data-i="${i}" ${respondida ? 'disabled' : ''}><b>${LETRAS[i]}</b> ${esc(String(o).replace(/<[^>]+>/g, ''))}</button>`;
    }).join('') + `<small>Id ${actual.id} · ${esc(actual.t)}${respondida ? '' : ' · responde y después pide la explicación'}</small>`;
}

function elegirPregunta(id) {
  actual = id ? preguntas.find(p => p.id === Number(id)) : preguntas[Math.floor(Math.random() * preguntas.length)];
  respondida = false; elegida = null;
  if (!actual) { estado('No encuentro esa pregunta (solo las de 3 opciones con solución).'); }
  pintarPregunta(); $('respuesta').innerHTML = '';
}

const ORIGEN = {libro: 'Del libro del profesor y el temario', modelo: 'Explicado por la IA del ordenador (con el libro)', abstencion: 'Sin evidencia: no se lo inventa', bloqueo: 'Antes de responder no hay explicación'};

async function preguntarProfesor(modo) {
  if (!profesor) return;
  const texto = $('duda').value.trim();
  if (!texto && !actual) { estado('Escribe una duda o elige una pregunta del banco.'); return; }
  $('respuesta').innerHTML = '<p class="mut">Pensando…</p>';
  const r = await profesor.preguntar({modo, texto, pregunta: actual, respondida, elegida,
    onToken: (_, todo) => { $('respuesta').innerHTML = `<p>${conFormato(todo)}</p>`; }});
  if (r.aviso && esGPUPerdida({message: r.aviso})) { profesor.motor = null; $('usar-ia').checked = false; estado('La tarjeta gráfica se ha reiniciado: sigo sin IA, con las fichas y el temario.'); }
  const fuentes = r.fuentes || [];
  $('respuesta').innerHTML = `<p class="origen">${esc(ORIGEN[r.origen] || r.origen)}${r.estrategia ? ` · estrategia: ${esc(r.estrategia)}` : ''}</p>` +
    `<div class="texto">${conFormato(r.texto)}</div>` +
    (fuentes.length ? `<p class="fuentes">Fuente: ${fuentes.map(esc).join(' · ')}</p>` : '');
}

// Profesor IA del servidor: un modelo grande que responde cualquier duda del temario (con límite diario).
// Si no puede (sin conexión, sin cupo o fuera de la web publicada), responde el profesor local.
async function preguntarIA() {
  const duda = $('duda').value.trim();
  if (duda.length < 3) { estado('Escribe tu duda.'); return; }
  $('respuesta').innerHTML = '<p class="mut">Pensando…</p>';
  const r = await preguntarServidor({duda, historial});
  if (r.ok) {
    historial = [...historial, {role: 'user', content: duda}, {role: 'assistant', content: r.texto}].slice(-4);
    $('respuesta').innerHTML = `<p class="origen">Profesor IA del servidor${r.quedan != null ? ` · te quedan ${r.quedan} dudas hoy` : ''}</p>` +
      `<div class="texto">${conFormato(r.texto)}</div>` +
      (r.fuentes.length ? `<p class="fuentes">Material consultado: ${r.fuentes.map(esc).join(' · ')}</p>` : '');
    return;
  }
  estado(`${r.error} Te respondo con las fichas y el temario.`);
  const aviso = `<p class="origen" style="color:var(--ko)">El profesor IA del servidor no ha respondido: ${esc(r.error)}${r.detalle ? ` (${esc(r.detalle)})` : ''}. Abajo, la respuesta de las fichas.</p>`;
  if (profesor) { await preguntarProfesor('facil'); $('respuesta').insertAdjacentHTML('afterbegin', aviso); }
  else $('respuesta').innerHTML = aviso;
}

async function iniciar() {
  try { $('clave').value = localStorage.getItem('temarioClave') || ''; } catch { /* sin almacenamiento */ }
  diag = await diagnosticar();
  const gpu = diag.motor === 'webgpu';
  $('usar-ia').checked = gpu;
  $('usar-ia').disabled = !gpu;
  $('equipo').textContent = gpu
    ? `Tu ordenador puede usar la IA local (modelo ${({grande: 'grande', mediano: 'mediano', pequeno: 'pequeño'})[diag.tamano]}). Puedes desactivarla y usar solo las fichas.`
    : 'Este navegador no puede usar la IA local: el profesor responderá con las fichas y el temario.';
  $('modos').innerHTML = Object.entries(MODOS).map(([k, m]) => `<button class="sec" data-modo="${k}">${esc(m.nombre)}</button>`).join('');
}

$('abrir').addEventListener('click', abrir);
$('usar-ia').addEventListener('change', () => { if ($('usar-ia').checked) cargarIA(); else if (profesor) { profesor.motor = null; estado('IA desactivada: respondo con las fichas y el temario.'); } });
$('azar').addEventListener('click', () => elegirPregunta(null));
$('cargar').addEventListener('click', () => elegirPregunta($('id').value));
$('quitar').addEventListener('click', () => { actual = null; pintarPregunta(); $('respuesta').innerHTML = ''; });
$('pregunta').addEventListener('click', e => {
  const b = e.target.closest('.op'); if (!b || respondida) return;
  elegida = Number(b.dataset.i); respondida = true; pintarPregunta();
  estado(elegida === actual.c ? 'Correcta. Pide la explicación si quieres repasarla.' : `Incorrecta: la buena es la ${LETRAS[actual.c]}. Pide la explicación.`);
});
$('preguntar-ia').addEventListener('click', preguntarIA);
$('nueva').addEventListener('click', () => { historial = []; $('duda').value = ''; $('respuesta').innerHTML = '<p class="mut">Conversación nueva.</p>'; });
$('modos').addEventListener('click', e => { const b = e.target.closest('[data-modo]'); if (b) preguntarProfesor(b.dataset.modo); });
$('sin-banco').textContent = AVISO_SIN_BANCO;
iniciar().catch(e => estado(`Error: ${e && e.message || e}`));
