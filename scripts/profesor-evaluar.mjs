// Genera profesor/evaluar.html: la página de evaluación del profesor IA en un solo archivo
// (sin imports), para que funcione tanto servida desde la web como abierta como archivo local.
// Uso: node scripts/profesor-evaluar.mjs
import {writeFileSync} from 'node:fs';

import {empaquetar, CSS} from './empaquetar.mjs';

const dir = new URL('../profesor/', import.meta.url);



const HTML = (codigo) => `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Profesor IA · evaluación</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;600;700&family=Barlow+Condensed:wght@700;800&display=swap" rel="stylesheet">
<style>${CSS}</style></head><body><main>
<h1>Evaluar al profesor IA</h1><i></i>
<p>Esta página pone a prueba al profesor: el modelo responde preguntas del banco <b>sin ver la solución</b>, solo con el temario y las fichas, y se calcula su nota como en el examen (acierto +1, fallo −⅓, en blanco 0). Todo ocurre en tu ordenador; no se envía nada a ningún servidor.</p>
<p id="equipo">Comprobando tu ordenador…</p>
<section class="panel">
<label>Clave del temario<input id="clave" type="password" autocomplete="off" placeholder="La misma que usas en la página del temario"></label>
<label>Modelo<select id="modelo"></select></label>
<label>Cuántas preguntas<select id="tamano"><option value="2">Prueba rápida: 2 por tema (~70)</option><option value="5" selected>Normal: 5 por tema (~170)</option><option value="10">Completa: 10 por tema (~340)</option></select></label>
<div class="fila"><button id="empezar" disabled>Empezar</button><button id="detener" class="sec" disabled>Detener</button><button id="descargar" class="sec" disabled>Descargar resultados</button><button id="copiar" class="sec" disabled>Copiar</button></div>
<progress id="barra" hidden max="1" value="0"></progress>
<p id="estado" role="status" aria-live="polite">Cargando…</p>
<div id="detalle" hidden><h2>Detalle técnico del error</h2><pre id="detalle-texto"></pre><button id="copiar-detalle" class="sec">Copiar detalle</button></div>
<small>La primera vez descarga el modelo (0,7 a 2,3 GB según el tamaño); después queda guardado en el navegador. Deja la pestaña abierta y el ordenador enchufado.</small>
</section>
<h2>Resultado</h2><div id="resumen"></div>
<h2>Por tema</h2><div id="temas" class="scroll"></div>
<h2>Pregunta a pregunta</h2>
<div class="scroll"><table><thead><tr><th>Id</th><th>Tema</th><th>Contestó</th><th>Buena</th><th>Puntos</th><th>Cita bien</th><th>Tiempo</th></tr></thead><tbody id="filas"></tbody></table></div>
</main>
<script type="module">
const __m = {};
${codigo}
</script></body></html>
`;

const {modulos, codigo} = empaquetar('evaluar-app');
// SALIDA permite generarla en otra ruta (la prueba lo usa para comprobar que la publicada está al día).
writeFileSync(process.env.SALIDA || new URL('evaluar.html', dir), HTML(codigo));
console.log(`profesor/evaluar.html: ${modulos.join(', ')} (${(codigo.length / 1024).toFixed(0)} KB)`);
