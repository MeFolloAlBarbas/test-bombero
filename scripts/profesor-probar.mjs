// Genera profesor/probar.html: la página del profesor IA del servidor, en un solo archivo.
// Uso: node scripts/profesor-probar.mjs
import {writeFileSync} from 'node:fs';
import {empaquetar, CSS} from './empaquetar.mjs';

const dir = new URL('../profesor/', import.meta.url);
const EXTRA = `
main{max-width:820px}
textarea{font:inherit;font-size:16px;padding:12px 14px;border-radius:12px;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);min-height:64px;width:100%;resize:vertical}
textarea:focus-visible{outline:3px solid color-mix(in srgb,var(--nvac) 40%,transparent);outline-offset:2px}
#hilo{display:grid;gap:14px;margin:8px 0 18px}
.inicio p{color:var(--mut)}.ejemplos{display:grid;gap:8px}
button.ej{font:500 16px/1.35 Barlow,system-ui,sans-serif;text-transform:none;letter-spacing:0;text-align:left;padding:10px 14px;color:var(--ink);border-color:var(--line)}
.msg{border-radius:var(--r);padding:12px 16px;max-width:100%}
.msg.alumno{justify-self:end;background:color-mix(in srgb,var(--nvac) 18%,var(--surf));border:1px solid color-mix(in srgb,var(--nvac) 35%,var(--line));max-width:85%;white-space:pre-wrap}
.msg.profe{background:var(--surf);border:1px solid var(--line)}
.msg.error{background:color-mix(in srgb,var(--ko) 10%,var(--surf));border:1px solid var(--ko)}.msg.error p{margin:0 0 4px;font-weight:600}
.meta{font-size:13px;color:var(--mut);margin:0 0 6px}
.texto{font-size:16.5px;line-height:1.6}.texto p{margin:0 0 10px}.texto ul,.texto ol{margin:0 0 10px;padding-left:22px}.texto li{margin:3px 0}
.cita{display:inline-block;font-size:12.5px;line-height:1.3;padding:1px 7px;border-radius:999px;background:var(--card);color:var(--nvac);font-weight:600;white-space:nowrap}
.fuentes{font-size:13px;color:var(--mut);margin:4px 0 8px}.fuentes summary{cursor:pointer}.fuentes ul{margin:6px 0 0;padding-left:20px}
.acciones{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
button.mini{font-size:15px;min-height:36px;padding:0 12px}
.votos{margin-left:auto;display:flex;gap:4px}.voto{background:transparent;border:1px solid var(--line);min-height:36px;padding:0 10px;font-size:17px}
.pensando{color:var(--mut)}.pensando span{display:inline-block;width:7px;height:7px;margin-right:3px;border-radius:50%;background:var(--nvac);animation:p 1.2s infinite}
.pensando span:nth-child(2){animation-delay:.2s}.pensando span:nth-child(3){animation-delay:.4s}
@keyframes p{0%,80%,100%{opacity:.25}40%{opacity:1}}
.caja{position:sticky;bottom:0;background:var(--bg);padding:10px 0 12px;display:grid;gap:8px;border-top:1px solid var(--line)}
#cupo{font-size:13px;color:var(--mut);margin:0}
`;

const HTML = codigo => `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Profesor IA del servidor</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@700;800&display=swap" rel="stylesheet">
<style>${CSS}${EXTRA}</style></head><body><main>
<h1>Profesor IA</h1><i></i>
<div id="hilo" aria-live="polite"></div>
<div class="caja">
<textarea id="duda" placeholder="Escribe tu duda… (Intro para enviar, Mayús+Intro para otra línea)" aria-label="Tu duda"></textarea>
<div class="fila"><button id="preguntar">Preguntar</button><button id="nueva" class="sec">Conversación nueva</button></div>
<p id="cupo">Puedes hacer 10 dudas al día. Las respuestas salen de los manuales del temario de Madrid, con su página.</p>
</div>
</main>
<script type="module">
const __m = {};
${codigo}
</script></body></html>
`;

const {modulos, codigo} = empaquetar('probar-app');
writeFileSync(process.env.SALIDA || new URL('probar.html', dir), HTML(codigo));
console.log(`profesor/probar.html: ${modulos.join(', ')} (${(codigo.length / 1024).toFixed(0)} KB)`);
