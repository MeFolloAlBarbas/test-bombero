// Una página por tema con las 10 preguntas de su demo, que ya se ven sin cuenta (servidor/src/demo.js), para que las lean buscadores e IA (Pedro, 30/12/2026).
// Lo ejecuta GitHub al publicar, después de version-contenido.mjs: node scripts/paginas-test.mjs <repo de datos>. Escribe test/*.html, los temas de
// test-bomberos.html y sitemap.xml. Nada de esto se guarda en el repo público.
import fs from 'node:fs';import path from 'node:path';import { pathToFileURL } from 'node:url';
import { TEMA, TEMA_BCM } from '../servidor/src/demo.js';import { EXAMENES } from '../test-reglas.js';
const WEB = 'https://mefollolaviga.es', LETRA = 'ABCD';
// El 33, conductas autolíticas, se queda solo dentro de la web: no se saca a buscadores.
const FUERA = new Set(['33. Conductas autolíticas']);
const NOMBRE = { 'Estatuto CAM': 'Estatuto de Autonomía de Madrid', 'EBEP': 'Estatuto Básico del Empleado Público', 'PRL': 'Prevención de riesgos laborales', 'Reglamento Bomberos': 'Reglamento del Cuerpo de Bomberos', 'ACS': 'Agua caliente sanitaria (ACS)', 'Tráfico (APRAT)': 'Rescate en accidentes de tráfico', 'NRBQ': 'Riesgo NRBQ', 'Trabajos verticales (ANETVA)': 'Trabajos verticales: cuerdas y técnicas', 'Trabajos verticales (NTP)': 'Trabajos verticales: normas NTP', 'Urgencias': 'Urgencias sanitarias', 'EPI': 'Equipos de protección individual (EPI)', 'Vehículos': 'Vehículos de bomberos', 'CTE DB-SI': 'Código Técnico: incendios (CTE DB-SI)', '7. CTE DB-SI': 'Código Técnico: incendios (CTE DB-SI)' };
const DE = { madrid: ['Ayuntamiento de Madrid', TEMA, ''], bcm: ['Comunidad de Madrid', TEMA_BCM, 'comunidad-'] };
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rico = s => esc(s).replace(/&lt;(\/?)(mark|b|br)(?: class=&quot;k&quot;)?&gt;/g, '<$1$2>');   // lo único que llevan las explicaciones
export const nombre = t => NOMBRE[t] || t.replace(/^\d+\. /, '');
export const slug = t => nombre(t).replace(/\(.*?\)/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const icono = ok => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ok ? 'm5 12.5 4.5 4.5L19 7.5' : 'M6 6l12 12M18 6 6 18'}"/></svg>`;

function pregunta(q, i, n) {
  const mal = q.o.map((_, o) => o !== q.c && q.fallo?.[o] ? `<li><b>${LETRA[o]}</b>${rico(q.fallo[o])}</li>` : '').join('');
  return `<section class="tp">
<p class="cu">${i + 1} de ${n}</p><h2>${esc(q.q)}</h2>
${q.img ? `<div class="dib">${q.img}</div>\n` : ''}<ol class="op">${q.o.map((x, o) => `<li><button type="button"${o === q.c ? ' data-ok' : ''}><b>${LETRA[o]}</b><span>${esc(x)}</span>${icono(o === q.c)}</button></li>`).join('')}</ol>
<button type="button" class="btn sig">Siguiente</button>
<div class="pq"><p><b>La ${LETRA[q.c]}.</b> ${rico([q.que, q.porque].filter(Boolean).join('<br>'))}</p>${mal ? `<ul>${mal}</ul>` : ''}<small>${esc(q.f)}</small></div>
</section>`;
}

export function pagina({ tema, opo, L, sig, css }) {
  const [quien, , pre] = DE[opo], N = nombre(tema), url = `${WEB}/test/${pre}${slug(tema)}`, tit = `Test de bomberos: ${N} · ${opo === 'bcm' ? 'Comunidad' : 'Ayuntamiento'} de Madrid`;
  const desc = `${L.length} preguntas de ${N} con la respuesta y por qué falla cada opción. Bombero, ${quien}. Gratis.`;
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(tit)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(tit)}"><meta property="og:description" content="${esc(L[0].q)}"><meta property="og:url" content="${url}"><meta property="og:type" content="website"><meta property="og:image" content="${WEB}/img/og-v5.jpg">
<link rel="icon" href="../img/favicon.png?v=5">
<link rel="stylesheet" href="../fuentes/fuentes.css">
<script>var t='dark';try{if(localStorage.getItem('bm-tema')==='light')t='light'}catch(e){}document.documentElement.dataset.theme=t;document.documentElement.classList.add('js')</script>
<link rel="stylesheet" href="../${css}">
</head>
<body>
<header class="w"><h1>Test: ${esc(N)}<small>Bombero · ${quien}</small></h1><a href="../test-bomberos">Temas</a></header>
<main class="w tema">
${L.map((q, i) => pregunta(q, i, L.length)).join('\n')}
<section class="tp fin"><h2 id="nota" tabindex="-1">${esc(N)}</h2><p>En plaza sale una pregunta nueva cada hora, gratis.</p><nav><a class="btn" href="../?de=go">Ir a la de ahora</a><a class="mas" href="${pre}${slug(sig)}">Siguiente tema: ${esc(nombre(sig))}</a></nav></section>
</main>
<script>
const P=[...document.querySelectorAll('.tp')];let i=0,bien=0;P[0].classList.add('va');
P.forEach((s,n)=>{const B=[...s.querySelectorAll('.op button')];
B.forEach(b=>b.onclick=()=>{B.forEach(x=>{x.disabled=true;if('ok' in x.dataset)x.classList.add('ok')});if('ok' in b.dataset)bien++;else b.classList.add('ko');s.dataset.ya='';s.querySelector('.sig').focus({preventScroll:true})});
const g=s.querySelector('.sig');if(g)g.onclick=()=>{s.classList.remove('va');P[++i].classList.add('va');scrollTo(0,0);const h=P[i].querySelector('h2');if(i===P.length-1)h.textContent=bien+' de '+i;h.tabIndex=-1;h.focus({preventScroll:true})}});
</script>
</body>
</html>
`;
}

export function hacer(datos, raiz, hoy) {
  const lee = f => JSON.parse(fs.readFileSync(path.join(datos, f), 'utf8')), banco = new Map([...lee('preguntas.json'), ...lee('comunidad.json')].map(q => [q.id, q]));
  const luego = new Set(Object.entries(lee('plan.json')).filter(([d]) => d >= hoy).flatMap(([, L]) => L));   // las que aún van a salir en Hoy, no
  let html = fs.readFileSync(path.join(raiz, 'test-bomberos.html'), 'utf8');const css = html.match(/test-bomberos\.css\?v=\w+/)[0], urls = [];
  fs.rmSync(path.join(raiz, 'test'), { recursive: true, force: true });fs.mkdirSync(path.join(raiz, 'test'));
  for (const opo in DE) {
    const [, F, pre] = DE[opo], de = t => (F[t] || []).map(id => banco.get(id)).filter(q => q && !q.fuera && !luego.has(q.id)), temas = EXAMENES[opo].TEMAS.filter(t => !FUERA.has(t) && de(t).length >= 5);
    temas.forEach((tema, i) => {
      const f = `test/${pre}${slug(tema)}`;if (urls.includes(f)) throw new Error('Dos temas con la misma dirección: ' + f);
      fs.writeFileSync(path.join(raiz, f + '.html'), pagina({ tema, opo, L: de(tema), sig: temas[(i + 1) % temas.length], css }));urls.push(f);
    });
    const lista = Object.entries(EXAMENES[opo].BLOQUES).map(([b, T]) => `<details name="${opo}"><summary>${b}</summary><ul>${Object.keys(T).filter(t => temas.includes(t)).map(t => `<li><a href="test/${pre}${slug(t)}">${esc(nombre(t))}</a></li>`).join('')}</ul></details>`).join('\n');
    const antes = html;html = html.replace(`<!--${opo}--><!--/${opo}-->`, () => lista);if (html === antes) throw new Error('Falta la marca de ' + opo + ' en test-bomberos.html');
  }
  fs.writeFileSync(path.join(raiz, 'test-bomberos.html'), html);
  const s = path.join(raiz, 'sitemap.xml');fs.writeFileSync(s, fs.readFileSync(s, 'utf8').replace('</urlset>', urls.map(u => `<url><loc>${WEB}/${u}</loc></url>\n`).join('') + '</urlset>'));
  return urls;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) console.log(hacer(process.argv[2], process.argv[3] || '.', new Date().toISOString().slice(0, 10)).length, 'páginas de test');
