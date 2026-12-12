// Genera profesor/probar.html: página para probar el profesor IA, en un solo archivo.
// Uso: node scripts/profesor-probar.mjs
import {writeFileSync} from 'node:fs';
import {empaquetar, CSS} from './empaquetar.mjs';

const dir = new URL('../profesor/', import.meta.url);
const EXTRA = `
.fila2{display:flex;flex-wrap:wrap;gap:10px;align-items:end}.fila2 label{flex:1 1 140px}
textarea{font:inherit;font-size:16px;padding:10px 12px;border-radius:12px;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);min-height:70px;width:100%}
.check{display:flex;gap:8px;align-items:center;font-weight:600}.check input{min-height:auto;width:20px;height:20px}
#modos{display:flex;flex-wrap:wrap;gap:8px}#modos button{font-size:16px}
.enun{font-weight:500;font-size:18px;margin:4px 0 10px}
.op{display:flex;gap:10px;width:100%;text-align:left;align-items:flex-start;background:var(--surf);color:var(--ink);border:1.5px solid var(--line);font:16px/1.4 Barlow,system-ui,sans-serif;text-transform:none;letter-spacing:0;padding:10px 12px;margin:6px 0;min-height:44px}
.op b{font-family:'Barlow Condensed',Barlow,sans-serif;color:var(--nvac)}.op.ok{border-color:var(--ok)}.op.ko{border-color:var(--ko)}
#respuesta .origen{font-size:13px;color:var(--mut);margin:0 0 6px}#respuesta .texto{font-size:16.5px;line-height:1.6}
#respuesta .fuentes{font-size:13px;color:var(--mut)}.mut{color:var(--mut)}
`;

const HTML = codigo => `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Profesor IA · probar</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@700;800&display=swap" rel="stylesheet">
<style>${CSS}${EXTRA}</style></head><body><main>
<h1>Probar el profesor IA</h1><i></i>
<p>Pregunta una duda o elige una pregunta del banco, respóndela y pide que te la explique. Todo ocurre en tu ordenador. Las explicaciones salen de las <b>fichas del profesor</b> y del <b>temario</b>, con su página; la IA local, si la activas, solo ayuda a decirlo de otra forma.</p>
<p id="equipo">Comprobando tu ordenador…</p>
<section class="panel">
<label>Clave del temario<input id="clave" type="password" autocomplete="off" placeholder="La misma que usas en la página del temario"></label>
<label class="check"><input id="usar-ia" type="checkbox"> Usar la IA del ordenador (descarga 0,7–2,3 GB la primera vez)</label>
<div class="fila"><button id="abrir">Abrir el profesor</button></div>
<progress id="barra" hidden max="1" value="0"></progress>
<p id="estado" role="status" aria-live="polite">Cargando…</p>
</section>
<section id="trabajo" hidden>
<p id="sin-banco" class="mut" hidden></p>
<div id="banco"><h2>Pregunta del banco (opcional)</h2>
<div class="fila2"><label>Id de la pregunta<input id="id" inputmode="numeric" placeholder="p. ej. 246"></label><button id="cargar" class="sec">Cargar</button><button id="azar" class="sec">Al azar</button><button id="quitar" class="sec">Quitar</button></div>
<div id="pregunta"></div></div>
<h2>Tu duda</h2>
<textarea id="duda" placeholder="Por ejemplo: no entiendo el factor de caída"></textarea>
<div class="fila"><button id="preguntar-ia">Preguntar al profesor IA</button><button id="nueva" class="sec">Conversación nueva</button></div>
<p class="mut">El profesor IA responde cualquier duda del temario con un modelo en el servidor (hay un límite de dudas al día). Sin conexión, o si se acaba el cupo, responden las fichas.</p>
<h2>O, solo con las fichas: ¿cómo te lo explico?</h2>
<div id="modos"></div>
<h2>Respuesta</h2>
<div id="respuesta" class="panel"><p class="mut">Aquí aparecerá la explicación.</p></div>
</section>
</main>
<script type="module">
const __m = {};
${codigo}
</script></body></html>
`;

const {modulos, codigo} = empaquetar('probar-app');
writeFileSync(process.env.SALIDA || new URL('probar.html', dir), HTML(codigo));
console.log(`profesor/probar.html: ${modulos.join(', ')} (${(codigo.length / 1024).toFixed(0)} KB)`);
