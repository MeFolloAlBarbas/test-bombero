// Página de evaluación del profesor IA (paso 12): el modelo local responde una muestra del banco
// sin ver la solución y se mide cuánto acierta. Corre entera en el ordenador del alumno.
import {diagnosticar} from './diagnostico.js';
import {MotorWebLLM, MODELOS} from './motor.js';
import {abrirTemarioCifrado} from './temario.js';
import {abrirTemaCifrado, indexarFichas} from './libro.js';
import {asociarTemas} from './bateria.js';
import {materialPara, mensajesExamen, leerRespuesta, referencia, puntuar, resumen, muestra} from './bateria-modelo.js';

const REPO = 'https://raw.githubusercontent.com/MeFolloAlBarbas/test-bombero/profesor-ia/';
const BASE = location.protocol === 'file:' ? REPO : new URL('../', location.href).href;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const pct = x => x == null ? '—' : `${Math.round(x * 100)} %`;
let diag = null, parar = false, resultado = null;

function estado(txt, frac = null) {
  $('estado').textContent = txt;
  const b = $('barra');
  if (frac == null) { b.hidden = true; } else { b.hidden = false; b.value = Math.max(0, Math.min(1, frac)); }
}

async function traer(ruta, como = 'json', etiqueta = ruta) {
  const r = await fetch(BASE + ruta, {cache: 'no-cache'});
  if (!r.ok) throw new Error(`No se pudo descargar ${ruta} (${r.status})`);
  const total = Number(r.headers.get('content-length')) || 0;
  if (!r.body || !total) return como === 'json' ? r.json() : r.arrayBuffer();
  const lector = r.body.getReader(), trozos = []; let n = 0;
  for (;;) {
    const {done, value} = await lector.read(); if (done) break;
    trozos.push(value); n += value.length;
    estado(`Descargando ${etiqueta}: ${(n / 1048576).toFixed(1)} de ${(total / 1048576).toFixed(1)} MB`, n / total);
  }
  const buf = new Uint8Array(n); let o = 0; for (const t of trozos) { buf.set(t, o); o += t.length; }
  return como === 'json' ? JSON.parse(new TextDecoder().decode(buf)) : buf.buffer;
}

function opcionesModelo() {
  const f = diag && diag.f16 ? 'f16' : 'f32';
  const nombres = {grande: 'Grande (3B, ~2,3 GB)', mediano: 'Mediano (1,5B, ~1,2 GB)', pequeno: 'Pequeño (0,5B, ~0,7 GB)'};
  $('modelo').innerHTML = Object.keys(MODELOS).map(t =>
    `<option value="${esc(MODELOS[t][f])}"${diag && diag.tamano === t ? ' selected' : ''}>${esc(nombres[t])}${diag && diag.tamano === t ? ' · recomendado' : ''}</option>`).join('');
}

async function iniciar() {
  try { $('clave').value = localStorage.getItem('temarioClave') || ''; } catch { /* sin almacenamiento */ }
  estado('Comprobando tu ordenador…');
  diag = await diagnosticar();
  const gpu = diag.motor === 'webgpu';
  $('equipo').innerHTML = gpu
    ? `Tu ordenador puede ejecutar el modelo con la tarjeta gráfica. Recomendado: el <b>${esc({grande: 'grande', mediano: 'mediano', pequeno: 'pequeño'}[diag.tamano] || diag.tamano)}</b>.`
    : `<b>Este navegador no puede ejecutar el modelo con la tarjeta gráfica.</b> Prueba con Chrome o Edge actualizados en un ordenador. (${esc(diag.motivos.join(' '))})`;
  opcionesModelo();
  $('empezar').disabled = !gpu;
  estado(gpu ? 'Listo para empezar.' : 'No se puede evaluar en este navegador.');
}

async function evaluar() {
  const clave = $('clave').value.trim();
  if (!clave) { estado('Escribe la clave del temario (la misma que usas en la página del temario).'); $('clave').focus(); return; }
  parar = false; resultado = null;
  $('empezar').disabled = true; $('detener').disabled = false; $('descargar').disabled = true; $('copiar').disabled = true;
  $('filas').innerHTML = ''; $('resumen').innerHTML = ''; $('temas').innerHTML = '';
  try {
    const preguntas = await traer('preguntas.json', 'json', 'las preguntas');
    let temario;
    try { temario = await abrirTemarioCifrado(await traer('profesor/temario-indice.json.enc', 'buf', 'el temario cifrado'), clave); }
    catch (e) { if (e.message === 'clave') throw new Error('La clave del temario no es correcta.'); throw e; }
    try { localStorage.setItem('temarioClave', clave); } catch { /* da igual */ }
    let fichas = [];
    try {
      const ix = await traer('profesor/libro/indice.json', 'json', 'el libro');
      for (const t of ix.temas) fichas.push(...(await abrirTemaCifrado(await traer(`profesor/libro/${t.slug}.json.enc`, 'buf', `fichas de ${t.tema}`), clave)).fichas);
    } catch { fichas = []; }
    const indiceFichas = fichas.length ? indexarFichas(fichas) : null;
    estado('Preparando las referencias de cada tema…', null);
    await new Promise(r => setTimeout(r, 30));
    const mapa = asociarTemas(preguntas, temario);
    const lista = muestra(preguntas, {porTema: Number($('tamano').value), semilla: 1});

    const modelo = $('modelo').value;
    const motor = new MotorWebLLM([modelo], {enWorker: false, cacheBackend: location.protocol === 'file:' || typeof caches === 'undefined' ? 'indexeddb' : 'cache'});
    estado('Descargando el modelo (solo la primera vez)…', 0);
    await motor.cargar(p => estado(`Modelo: ${p.texto || 'cargando…'}`, p.fraccion));

    const detalle = [], t0 = performance.now();
    for (let i = 0; i < lista.length && !parar; i++) {
      const q = lista[i];
      estado(`Pregunta ${i + 1} de ${lista.length}`, i / lista.length);
      const mat = materialPara(q, {temario, fichas, indiceFichas});
      const t = performance.now();
      const texto = await motor.generar(mensajesExamen(q, mat), {maxTokens: 40, temperatura: 0});
      const n = (q.o || []).length + (q.o4 ? 1 : 0);
      const d = {...puntuar(q, leerRespuesta(texto, n), referencia(q, temario, mapa)), ms: Math.round(performance.now() - t), salida: String(texto).slice(0, 120)};
      detalle.push(d);
      $('filas').insertAdjacentHTML('afterbegin', `<tr><td>${d.id}</td><td>${esc(d.tema)}</td><td>${d.blanco ? 'En blanco' : esc(d.letra)}</td><td>${esc(d.correcta)}</td><td class="${d.blanco ? '' : d.acierto ? 'ok' : 'ko'}">${d.blanco ? '0' : d.acierto ? '+1' : '−⅓'}</td><td>${d.citaOk == null ? '—' : d.citaOk ? 'Sí' : 'No'}</td><td>${(d.ms / 1000).toFixed(1)} s</td></tr>`);
      pintarResumen(resumen(detalle).global, detalle.length, lista.length);
    }
    await motor.liberar();
    const r = resumen(detalle);
    resultado = {
      tipo: 'bateria-modelo', fecha: new Date().toLocaleString('sv-SE').slice(0, 16), modelo, muestraPorTema: Number($('tamano').value),
      completa: !parar, preguntas: detalle.length, segundosMedios: Math.round((performance.now() - t0) / Math.max(1, detalle.length) / 100) / 10,
      equipo: {motor: diag.motor, tamanoRecomendado: diag.tamano, f16: diag.f16, movil: diag.datos.movil},
      fichas: fichas.length, ...r, detalle,
    };
    pintarResumen(r.global, detalle.length, lista.length);
    $('temas').innerHTML = `<table><thead><tr><th>Tema</th><th>Preg.</th><th>Nota /10</th><th>Precisión</th><th>Blancos</th><th>Citas bien</th></tr></thead><tbody>${
      r.temas.map(t => `<tr><td>${esc(t.tema)}</td><td>${t.n}</td><td>${t.notaSobre10.toFixed(2)}</td><td>${pct(t.precision)}</td><td>${t.blancos}</td><td>${pct(t.citasOk)}</td></tr>`).join('')}</tbody></table>`;
    estado(parar ? 'Detenido. Puedes descargar lo hecho hasta ahora.' : 'Terminado. Descarga el archivo de resultados y pásaselo a Claude.');
    $('descargar').disabled = false; $('copiar').disabled = false;
  } catch (e) {
    estado(`Error: ${e && e.message || e}`);
  } finally {
    $('empezar').disabled = !(diag && diag.motor === 'webgpu'); $('detener').disabled = true;
  }
}

function pintarResumen(g, hechas, total) {
  const cifras = [['Hechas', `${hechas} / ${total}`], ['Nota sobre 10', g.notaSobre10.toFixed(2)], ['Aciertos', g.aciertos], ['Fallos', g.fallos],
    ['En blanco', g.blancos], ['Precisión al contestar', pct(g.precision)], ['Citas bien', pct(g.citasOk)]];
  $('resumen').innerHTML = cifras.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
}

function descargar() {
  if (!resultado) return;
  const blob = new Blob([JSON.stringify(resultado, null, 1)], {type: 'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `profesor-evaluacion-${resultado.fecha.replace(/[: ]/g, '-')}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

async function copiar() {
  if (!resultado) return;
  try { await navigator.clipboard.writeText(JSON.stringify(resultado)); estado('Resultados copiados: pégalos en el chat con Claude.'); }
  catch { estado('No se pudo copiar; usa «Descargar resultados».'); }
}

$('empezar').addEventListener('click', evaluar);
$('detener').addEventListener('click', () => { parar = true; estado('Deteniendo al terminar la pregunta en curso…'); });
$('descargar').addEventListener('click', descargar);
$('copiar').addEventListener('click', copiar);
iniciar().catch(e => estado(`Error: ${e && e.message || e}`));
