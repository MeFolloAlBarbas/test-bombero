// Página de evaluación del profesor IA (paso 12): el modelo local responde una muestra del banco
// sin ver la solución y se mide cuánto acierta. Corre entera en el ordenador del alumno.
import {diagnosticar} from './diagnostico.js';
import {MotorWebLLM, MODELOS, esGPUPerdida} from './motor.js';
import {abrirTemarioCifrado} from './temario.js';
import {abrirTemaCifrado, indexarFichas} from './libro.js';
import {asociarTemas} from './bateria.js';
import {cargarBancoPublicado, AVISO_SIN_BANCO} from './banco-web.js';
import {materialPara, mensajesExamen, leerRespuesta, referencia, puntuar, resumen, muestra} from './bateria-modelo.js';

const REPO = 'https://raw.githubusercontent.com/MeFolloAlBarbas/test-bombero/profesor-ia/';
const BASE = location.protocol === 'file:' ? REPO : new URL('../', location.href).href;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const pct = x => x == null ? '—' : `${Math.round(x * 100)} %`;
let diag = null, parar = false, resultado = null, parcial = null, fase = '', ultimoProgreso = '';
const registro = [];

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

const CLAVE_FALLO = 'profesorEvalGpuPerdida';
function leerFallo() { try { return localStorage.getItem(CLAVE_FALLO) || ''; } catch { return ''; } }
function guardarFallo(m) { try { m ? localStorage.setItem(CLAVE_FALLO, m) : localStorage.removeItem(CLAVE_FALLO); } catch { /* da igual */ } }

function opcionesModelo() {
  const f = diag && diag.f16 ? 'f16' : 'f32';
  // Si la última vez la GPU se reinició con un modelo, se propone el siguiente más pequeño.
  const fallo = leerFallo(), orden = Object.keys(MODELOS);
  const roto = orden.findIndex(t => Object.values(MODELOS[t]).includes(fallo));
  if (roto >= 0 && diag) { const sig = orden[Math.min(roto + 1, orden.length - 1)]; if (orden.indexOf(diag.tamano) <= roto) diag.tamano = sig; }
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
  if (!gpu && leerFallo()) {
    // Tras un reinicio de la GPU, Chrome deja de ofrecer WebGPU hasta que se cierra del todo.
    $('equipo').innerHTML = '<b>La tarjeta gráfica se reinició en el intento anterior y Chrome la ha bloqueado hasta que lo cierres.</b> Cierra Chrome por completo (todas las ventanas; si sigue en la bandeja del sistema, también ahí) o reinicia el ordenador, y vuelve a abrir esta página.';
  }
  opcionesModelo();
  if (gpu && leerFallo() && !Object.values(MODELOS.pequeno).includes(leerFallo())) $('equipo').insertAdjacentHTML('beforeend', ' <b>La última vez la tarjeta gráfica se reinició con un modelo mayor: te propongo uno más pequeño.</b>');
  $('empezar').disabled = !gpu;
  estado(gpu ? 'Listo para empezar.' : 'No se puede evaluar en este navegador.');
}

async function evaluar() {
  const clave = $('clave').value.trim();
  if (!clave) { estado('Escribe la clave del temario (la misma que usas en la página del temario).'); $('clave').focus(); return; }
  parar = false; resultado = null; parcial = null; registro.length = 0; $('detalle').hidden = true;
  $('empezar').disabled = true; $('detener').disabled = false; $('descargar').disabled = true; $('copiar').disabled = true;
  $('filas').innerHTML = ''; $('resumen').innerHTML = ''; $('temas').innerHTML = '';
  try {
    fase = 'descarga de datos';
    estado('Pidiendo al servidor las preguntas que ya han salido…');
    let preguntas;
    try { preguntas = await cargarBancoPublicado(); } catch { throw new Error(AVISO_SIN_BANCO.replace('puedes preguntar dudas libres', 'no se puede evaluar').replace('las preguntas del banco funcionarán', 'la evaluación funcionará')); }
    if (!preguntas.length) throw new Error('El servidor no ha devuelto preguntas.');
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
    fase = 'preparación';
    estado('Preparando las referencias de cada tema…', null);
    await new Promise(r => setTimeout(r, 30));
    const mapa = asociarTemas(preguntas, temario);
    const lista = muestra(preguntas, {porTema: Number($('tamano').value), semilla: 1});

    fase = 'carga del modelo';
    let {motor, modelo} = await cargarModelo($('modelo').value);
    const ligero = !modelo.includes('-3B-') || (diag.datos.gpu && diag.datos.gpu.potencia !== 'alta');
    // Prueba corta antes de empezar: si la GPU no aguanta el modelo, se ve aquí.
    fase = 'prueba corta del modelo';
    estado('Probando el modelo con una respuesta corta…');
    try { await motor.generar([{role: 'user', content: 'Responde solo: listo'}], {maxTokens: 4, temperatura: 0}); }
    catch (e) { if (esGPUPerdida(e)) throw gpuPerdida(modelo, e); throw e; }
    guardarFallo('');

    // Reanudar: si la vez anterior se cortó (p. ej. la GPU se reinició) con el mismo modelo y la misma muestra,
    // se siguen las preguntas que faltan.
    const porTema = Number($('tamano').value);
    const previo = leerAvance();
    const detalle = previo && previo.modelo === modelo && previo.porTema === porTema ? previo.detalle : [];
    const hechas = new Set(detalle.map(d => d.id));
    if (detalle.length) { anotar(`Reanudo: ${detalle.length} preguntas ya hechas.`); detalle.slice().reverse().forEach(pintarFila); }
    const t0 = performance.now();
    for (let i = 0; i < lista.length && !parar; i++) {
      const q = lista[i];
      if (hechas.has(q.id)) continue;
      fase = `pregunta ${i + 1} (id ${q.id})`;
      estado(`Pregunta ${i + 1} de ${lista.length}`, i / lista.length);
      const mat = materialPara(q, {temario, fichas, indiceFichas, k: ligero ? 2 : 3});
      const t = performance.now();
      let texto;
      try { texto = await motor.generar(mensajesExamen(q, mat, {maxFragmento: ligero ? 600 : 900}), {maxTokens: 40, temperatura: 0}); }
      catch (e) {
        if (esGPUPerdida(e)) throw gpuPerdida(modelo, e);
        // La GPU a veces se pierde (falta de memoria, suspensión): se recarga el modelo y se repite una vez.
        anotar(`Fallo en ${fase}: ${e && e.message || e}. Recargo el modelo y repito.`);
        try { await motor.liberar(); } catch { /* da igual */ }
        ({motor, modelo} = await cargarModelo(modelo));
        texto = await motor.generar(mensajesExamen(q, mat, {maxFragmento: ligero ? 600 : 900}), {maxTokens: 40, temperatura: 0});
      }
      const n = (q.o || []).length; // sin la 4.ª opción de sabotaje
      const d = {...puntuar(q, leerRespuesta(texto, n), referencia(q, temario, mapa)), ms: Math.round(performance.now() - t), salida: String(texto).slice(0, 120)};
      detalle.push(d);
      pintarFila(d);
      pintarResumen(resumen(detalle).global, detalle.length, lista.length);
      parcial = {detalle, modelo, t0};
      guardarAvance({modelo, porTema, detalle});
    }
    try { await motor.liberar(); } catch { /* da igual */ }
    if (!parar) guardarAvance(null);
    terminar(detalle, modelo, t0, fichas.length);
  } catch (e) {
    anotar(`Error en ${fase}: ${e && e.stack || e}`);
    estado(e && e.gpuPerdida ? e.message : `Error en ${fase}: ${e && e.message || e}`);
    mostrarDetalle();
    if (parcial && parcial.detalle.length) terminar(parcial.detalle, parcial.modelo, parcial.t0, 0, true);
  } finally {
    $('empezar').disabled = !(diag && diag.motor === 'webgpu'); $('detener').disabled = true;
  }
}

const CLAVE_AVANCE = 'profesorEvalAvance';
function leerAvance() { try { return JSON.parse(localStorage.getItem(CLAVE_AVANCE) || 'null'); } catch { return null; } }
function guardarAvance(v) { try { v ? localStorage.setItem(CLAVE_AVANCE, JSON.stringify(v)) : localStorage.removeItem(CLAVE_AVANCE); } catch { /* da igual */ } }
function pintarFila(d) {
  $('filas').insertAdjacentHTML('afterbegin', `<tr><td>${d.id}</td><td>${esc(d.tema)}</td><td title="${esc(d.salida)}">${d.blanco ? 'En blanco' : esc(d.letra)}${d.valida ? '' : ' ⚠'}</td><td>${esc(d.correcta)}</td><td class="${d.blanco ? '' : d.acierto ? 'ok' : 'ko'}">${d.blanco ? '0' : d.acierto ? '+1' : '−⅓'}</td><td>${d.citaOk == null ? '—' : d.citaOk ? 'Sí' : 'No'}</td><td>${(d.ms / 1000).toFixed(1)} s</td></tr>`);
}

function gpuPerdida(modelo, e) {
  guardarFallo(modelo);
  anotar(`GPU perdida con ${modelo}: ${e && e.message || e}`);
  const nombre = modelo.split('-Instruct')[0];
  const minimo = Object.values(MODELOS.pequeno).includes(modelo);
  const hechas = (leerAvance() || {detalle: []}).detalle.length;
  const err = new Error(minimo
    ? `La tarjeta gráfica se ha reiniciado a mitad de la prueba (${nombre} es el modelo más pequeño). Lo hecho está guardado (${hechas} preguntas). Recarga la página (F5) y pulsa Empezar: seguirá por donde iba. Si dice que no hay tarjeta gráfica, cierra Chrome del todo y vuelve a abrirlo.`
    : `La tarjeta gráfica se ha reiniciado: el modelo ${nombre} es demasiado para ella. Recarga la página (F5): te propondré uno más pequeño.`);
  err.gpuPerdida = true;
  return err;
}

// ---------- Carga del modelo con respaldos ----------
// Prueba el modelo elegido y, si falla, los más pequeños; y con las dos cachés del navegador
// (Cache API, la más probada, e IndexedDB), por si una está dañada o no se puede usar.
async function cachePreferida() {
  try { if (typeof caches === 'undefined') return 'indexeddb'; await caches.open('profesor-prueba'); await caches.delete('profesor-prueba'); return 'cache'; }
  catch { return 'indexeddb'; }
}
function candidatosDesde(modelo) {
  const lista = Object.values(MODELOS).map(m => modelo.includes('q4f32') ? m.f32 : m.f16);
  const i = lista.indexOf(modelo);
  return i < 0 ? [modelo] : lista.slice(i);
}
async function cargarModelo(modelo) {
  const pref = await cachePreferida();
  const caches2 = pref === 'cache' ? ['cache', 'indexeddb'] : ['indexeddb'];
  let ultimo;
  for (const cache of caches2) {
    for (const id of candidatosDesde(modelo)) {
      const motor = new MotorWebLLM([id], {enWorker: false, cacheBackend: cache});
      anotar(`Cargando ${id} (caché: ${cache})`);
      try {
        await motor.cargar(p => { estado(`Modelo ${id.split('-Instruct')[0]}: ${p.texto || 'cargando…'}`, p.fraccion); ultimoProgreso = p.texto; });
        if (id !== modelo) anotar(`El modelo elegido no cargó; uso ${id}.`);
        return {motor, modelo: id};
      } catch (e) {
        ultimo = e;
        anotar(`No cargó ${id} (caché ${cache}) tras «${ultimoProgreso || '—'}»: ${e && e.message || e}`);
        try { await motor.liberar(); } catch { /* da igual */ }
        if (esGPUPerdida(e)) throw gpuPerdida(id, e);
      }
    }
  }
  throw ultimo || new Error('No se pudo cargar ningún modelo');
}

// ---------- Registro técnico para diagnosticar fallos ----------
function anotar(txt) { registro.push(`${new Date().toLocaleTimeString('es-ES')} ${txt}`); if (registro.length > 60) registro.shift(); }
async function mostrarDetalle() {
  let gpu = '';
  try { const a = await navigator.gpu.requestAdapter(); const i = a && (a.info || (a.requestAdapterInfo && await a.requestAdapterInfo())); if (i) gpu = `${i.vendor || ''} ${i.architecture || ''} ${i.description || ''}`.trim(); } catch { /* sin dato */ }
  const texto = [`Navegador: ${navigator.userAgent}`, `GPU: ${gpu || 'desconocida'}`, `Diagnóstico: ${JSON.stringify({motor: diag && diag.motor, tamano: diag && diag.tamano, f16: diag && diag.f16, memoriaGB: diag && diag.datos.memoriaGB, libreMB: diag && diag.datos.almacenamiento && diag.datos.almacenamiento.libreMB})}`,
    `Página: ${location.protocol}`, '', ...registro].join('\n');
  $('detalle').hidden = false;
  $('detalle-texto').textContent = texto;
}

function terminar(detalle, modelo, t0, nFichas, conError = false) {
  const r = resumen(detalle);
  resultado = {
    tipo: 'bateria-modelo', fecha: new Date().toLocaleString('sv-SE').slice(0, 16), modelo, muestraPorTema: Number($('tamano').value),
    completa: !parar && !conError, preguntas: detalle.length, segundosMedios: Math.round((performance.now() - t0) / Math.max(1, detalle.length) / 100) / 10,
    equipo: {motor: diag.motor, tamanoRecomendado: diag.tamano, f16: diag.f16, movil: diag.datos.movil},
    fichas: nFichas, ...r, registro: registro.slice(-20), detalle,
  };
  pintarResumen(r.global, detalle.length, detalle.length);
  $('temas').innerHTML = `<table><thead><tr><th>Tema</th><th>Preg.</th><th>Nota /10</th><th>Precisión</th><th>Blancos</th><th>Citas bien</th></tr></thead><tbody>${
    r.temas.map(t => `<tr><td>${esc(t.tema)}</td><td>${t.n}</td><td>${t.notaSobre10.toFixed(2)}</td><td>${pct(t.precision)}</td><td>${t.blancos}</td><td>${pct(t.citasOk)}</td></tr>`).join('')}</tbody></table>`;
  if (!conError) estado(parar ? 'Detenido. Puedes descargar lo hecho hasta ahora.' : 'Terminado. Descarga el archivo de resultados y pásaselo a Claude.');
  $('descargar').disabled = false; $('copiar').disabled = false;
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
$('copiar-detalle').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('detalle-texto').textContent); estado('Detalle copiado: pégalo en el chat con Claude.'); }
  catch { estado('No se pudo copiar; selecciona el texto del detalle y cópialo a mano.'); }
});
iniciar().catch(e => estado(`Error: ${e && e.message || e}`));
