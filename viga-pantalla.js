// La viga (Pedro, 31/12/2026): la prueba 9 de las físicas, desplazamiento de carga con maza, como una ficha técnica. Nada que rellenar ni que guardar (Pedro, 14:41).
// La prueba y las medidas salen de las bases del 18/12/2026 (BOAM 10.276, anexo IV). Las láminas están a escala: 1 unidad = 1 cm.
import {FASES,BLOQUES,EJER,ritmo} from './viga-datos.js?v=1';
import {CARA,f1,golpe,ejercicio,cabezaMaza,estado,PARADA,ERRORES} from './viga-figura.js?v=1';
// Con kilos encima, el avance de un golpe baja con el cuadrado de la masa: viga de unos 100 kg y maza de 5.
export const masDura=kg=>Math.round((((105+kg)/105)**2-1)*100);
// Lo que hay que ganar en velocidad para compensar el avance que se come el caucho.
export const compensa=p=>Math.round((1/Math.sqrt(1-p/100)-1)*100);
export const BAREMO=[[5,40,52],[6,36,46.8],[7,32,41.6],[8,28,36.4],[9,24,31.2],[10,20,26]];
const FUERA=[['Tiempo','Más de 40 s (hombres) o 52 s (mujeres)'],['Distancia','No llegar a 200 cm'],['Arrastre','Mover la viga empujando con la maza o con el cuerpo'],['Maza al suelo','Perder el contacto de las dos manos con el mango']];
const DIA=[
  ['Lleva tu maza','Cabeza de 5 kg y mango a tu gusto, sin tocar el del fabricante.'],
  ['Decide antes lo de los tablones','Si eres alto y te doblas mucho, pide que los quiten.'],
  ['Los dos primeros golpes, para coger el sitio','Encuentra el ángulo y ya no cambies el gesto.'],
  ['Vigila la marca, no el reloj','El tiempo se para cuando dices «fin». Si dudas, un golpe más.'],
  ['Si avanza poco, no subas más la maza','Mismo ritmo y baja más rápido.']];
const FUENTES=[
  ['Notas de los 263 aprobados de 2026','https://s4straining.com/notas-fisicas-bomberos-ayuntamiento-madrid-2025/'],
  ['Un opositor cuenta su maza de octubre de 2026 (vídeo)','https://www.youtube.com/watch?v=TTeJ5PMC4p0'],
  ['La técnica en la prueba de los bomberos de EE. UU. (vídeo, en inglés)','https://www.youtube.com/watch?v=3lx6h7To34M'],
  ['Forma física y tiempo con la maza en 89 aspirantes (estudio)','https://pmc.ncbi.nlm.nih.gov/articles/PMC8625752/'],
  ['Cómo cuidan la espalda los bomberos al empujar y tirar (estudio)','https://backfitpro.com/medical-scientific-articles/2006/[114]Lett,K.(2006)Pushing-and-pulling-Personal-mechanics-influence-spine-loads[Ergonomics].pdf'],
  ['Músculos y carga lumbar en el swing con pesa rusa (estudio)','https://www.semanticscholar.org/paper/Kettlebell-Swing,-Snatch,-and-Bottoms-Up-Carry:-and-McGill-Marshall/c9f9b6f774741584868c5252f65387ba3a49a9ec'],
  ['Qué entrenamiento sube la velocidad del golpe (revisión)','https://doi.org/10.1177/17479541251397649']];

const NOCHE='--cu:#6d8387;--cu2:#46585c;--luz:#8ea3a6;--pan:#54696d;--bot:#34474c;--sue:#22343a;--ace:#8d9da2;--ace2:#5b6b70;--mus:#ff8038;--fu:#ffa468';
const CSS=`.vg{--c1:var(--nvac);position:relative;max-width:720px;margin:0 auto;font:16px/1.5 var(--bt);--cu:#b4c2c4;--cu2:#8fa0a3;--luz:#cdd8d9;--pan:#6f8286;--bot:#3d4d50;--sue:#1f2a2c;--mus:#f0641e;--fu:#c2410c;--ace:#7c8b90;--ace2:#5f6d72;--mad:#c99c62;--cas:#e9b93a;--gu:#3b4a4c}:root[data-theme=dark] .vg{${NOCHE}}
.vg h2{margin:0;padding:8px 172px 0 0;font:500 clamp(26px,7vw,34px)/1.12 var(--bt);letter-spacing:-.015em}.vg button{font-family:var(--bt);cursor:pointer;touch-action:manipulation}
.vg-n{display:flex;gap:4px;margin:18px 0 22px;padding:4px;border:1px solid var(--line);border-radius:999px;background:var(--surf)}.vg-n button{flex:1;min-height:44px;border:0;border-radius:999px;background:none;color:var(--mut);font-size:16px;font-weight:600}.vg-n [aria-selected=true]{background:var(--nvac);color:var(--bg)}
.vg h3{margin:40px 0 0;font:600 21px/1.2 var(--bt);letter-spacing:-.01em;text-transform:none}.vg h3+p{margin:6px 0 14px;color:var(--mut)}
.vg-lam{position:relative;border:1px solid var(--line);border-radius:20px;overflow:hidden;background:var(--surf)}.vg-lam svg{display:block;width:100%;height:auto}.vg-lam text{font:500 11px var(--bt);fill:var(--ink)}.vg-lam .gr text{font-size:13.5px}.vg-lam .q{stroke:var(--line);stroke-width:.5;opacity:.55}.vg-lam .c{fill:none;stroke:var(--nvac);stroke-width:1}.vg-lam .p{fill:var(--nvac)}.vg-lam .t{fill:var(--nvac);font-weight:600}
.vg-pl{position:absolute;left:10px;top:10px;display:grid;place-items:center;width:48px;height:48px;border:0;border-radius:50%;background:var(--nvac);color:var(--bg)}.vg-pl.der{left:auto;right:8px;top:8px}.vg-pl svg{width:22px;height:22px;margin-left:3px}
.vg-f{display:grid;grid-template-columns:repeat(var(--n,4),1fr);margin:4px 0 0;border-bottom:1px solid var(--line)}.vg-f button{min-height:48px;padding:0 2px;border:0;border-radius:0;background:none;color:var(--mut);font-size:16px}.vg-f [aria-pressed=true]{color:var(--ink);font-weight:600;box-shadow:inset 0 -2px var(--nvac)}
.vg-x{min-height:7.6em;padding:16px 0 0}.vg-x p{margin:0;font-size:19px;line-height:1.4}.vg-x p+p{margin-top:10px;font-size:16px;color:var(--mut)}
.vg-be{position:absolute;right:10px;top:10px;display:flex;padding:3px;border:1px solid var(--line);border-radius:999px;background:var(--bg)}.vg-be button{min-width:62px;min-height:44px;padding:0 12px;border:0;border-radius:999px;background:none;color:var(--mut);font-size:15px;font-weight:600}.vg-be [aria-pressed=true]{background:var(--card);color:var(--ink)}.vg-be [data-e="1"][aria-pressed=true]{color:var(--kol)}
.vg-be.quien{position:static;width:max-content;margin:0 0 12px;background:var(--surf)}.vg-be.quien button{min-width:96px}
.vg-lam .mal .c{stroke:var(--kol)}.vg-lam .mal .p{fill:var(--kol)}.vg-lam .m{fill:var(--fu);font-weight:600}.vg-lam .cm{stroke:var(--mus)}.vg-lam .pm{fill:var(--mus)}
.vg-2{display:grid;grid-template-columns:1fr 1fr;gap:12px}.vg-2 p{margin:8px 2px 0;font-size:15px;line-height:1.35;color:var(--mut)}.vg-2 b{display:block;color:var(--ink);font-weight:600}
.vg-b{margin:0 0 26px;padding:0;list-style:none}.vg-b li{display:grid;grid-template-columns:112px 1fr 56px;align-items:center;gap:12px;min-height:38px}.vg-b i{display:block;height:14px;border-radius:0 7px 7px 0;background:var(--nvac)}.vg-b b{font:700 23px/1 var(--bc);text-align:right;font-variant-numeric:tabular-nums}
.vg-w{display:grid;grid-template-columns:repeat(12,1fr);gap:3px;margin:16px 0 0}.vg-w i{height:26px;border-radius:4px;background:var(--line)}.vg-w .on{background:var(--nvac)}.vg-w .on.d{background:color-mix(in srgb,var(--nvac) 42%,var(--bg))}.vg-w+p{display:flex;justify-content:space-between;margin:4px 0 0;font-size:14.5px;color:var(--mut)}
.vg-s{margin:24px 0 0}.vg-s h4{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin:0;padding-bottom:8px;border-bottom:1px solid var(--ink);font:600 17px/1.25 var(--bt);letter-spacing:0;text-transform:none}.vg-s h4 small{font-size:14.5px;font-weight:400;color:var(--mut)}
.vg-l{margin:0;padding:0;list-style:none}.vg-l .ej{flex:none;width:112px;height:112px;margin:-2px 0;padding:0;border:1px solid var(--line);border-radius:16px;background:var(--surf);overflow:hidden}.vg-l .ej svg{display:block;width:100%;height:100%}.vg-l .con{gap:16px;padding:10px 0}.vg-l em{display:block;margin:3px 0 5px;font:700 24px/1 var(--bc);font-variant-numeric:tabular-nums}.vg-l li{display:flex;align-items:center;gap:16px;padding:10px 0;border-bottom:1px solid var(--line)}.vg-l div{flex:1;min-width:0}.vg-l b{font-weight:600}.vg-l small{display:block;font-size:15px;line-height:1.4;color:var(--mut)}.vg-l span{flex:none;max-width:42%;text-align:right;font:700 20px/1.1 var(--bc);font-variant-numeric:tabular-nums}
.vg-m{width:100%;table-layout:fixed;border-collapse:collapse;font-variant-numeric:tabular-nums}.vg-m th,.vg-m td{padding:9px 2px;border-bottom:1px solid var(--line);text-align:right;font-size:15px}.vg-m th:first-child{width:25%;text-align:left;font-weight:400;color:var(--mut)}.vg-m thead th{font:700 23px/1 var(--bc);color:var(--ink)}.vg-m thead th:first-child{font:400 15px var(--bt);color:var(--mut)}
.vg-rit{display:grid;grid-template-columns:repeat(3,1fr);margin:0;border-bottom:1px solid var(--line)}.vg-rit div{padding:14px 4px;text-align:center}.vg-rit div+div{border-left:1px solid var(--line)}.vg-rit dt{font-size:14.5px;color:var(--mut)}.vg-rit dd{margin:0;font:800 34px/1 var(--bc);font-variant-numeric:tabular-nums}.vg-rit dd small{font-size:.55em;font-weight:700}.vg-rel{position:absolute;right:16px;top:12px;font:800 38px/1 var(--bc);font-variant-numeric:tabular-nums}
.vg-m .me{background:var(--nvacb)}
.vg-nt{margin:18px 0 0;font-size:15px;color:var(--mut)}.vg details{margin:36px 0 0;padding:0;border:0;border-top:1px solid var(--line);border-radius:0;background:none}.vg summary{display:flex;align-items:center;min-height:52px;padding:0;color:var(--mut);font:500 15.5px var(--bt);cursor:pointer;list-style:none}.vg summary::-webkit-details-marker{display:none}.vg summary::after{content:'';width:8px;height:8px;margin:0 6px 4px auto;border:solid;border-width:0 2px 2px 0;transform:rotate(45deg)}.vg details[open]>summary::after{transform:rotate(-135deg);margin-bottom:-4px}.vg details a{display:flex;align-items:center;min-height:44px;color:var(--nvac);font-size:15.5px;line-height:1.3}
@media(min-width:700px){.vg-lam text{font-size:8.5px}.vg-lam .gr text{font-size:9.5px}.vg-l .ej{width:132px;height:132px}}
@media(max-width:360px){.vg-t>div{grid-template-columns:84px 1fr}.vg-b li{grid-template-columns:88px 1fr 56px}.vg-m th,.vg-m td{font-size:13.5px}.vg-f button{font-size:15px}}`;
// Las dos formas de llegar a la placa, de cerca.
const contacto=mal=>`<svg viewBox="0 0 160 130" aria-hidden="true"><rect x="0" y="20" width="44" height="90" fill="var(--ace)"/><rect x="44" y="20" width="10" height="90" fill="var(--ace2)"/><rect x="54" y="20" width="4" height="90" fill="var(--bot)"/><g transform="translate(${mal?'59 45':'59 65'}) rotate(${mal?-24:0})"><rect x="0" y="${mal?0:-16}" width="66" height="32" rx="3" fill="var(--ace2)"/><rect x="27" y="${mal?-60:-90}" width="12" height="${mal?60:74}" fill="var(--mad)"/></g>${mal?'<circle cx="59" cy="45" r="6" fill="none" stroke="var(--kol)" stroke-width="2.500"/>':'<path d="M59 49V81" stroke="var(--okl)" stroke-width="4" stroke-linecap="round"/>'}</svg>`;
// El mismo golpe contra acero y contra caucho. t de 0 a 1: llega, pega y sale. La viga avanza menos con caucho y la maza casi no rebota.
export const rebote=(blando,t=1)=>{const g=.38,ido=t<g?0:1-(1-Math.min(1,(t-g)/.4))**2,av=(blando?9:20)*ido,x=74-av,hun=blando?4*Math.max(0,1-Math.abs(t-g-.04)/.12):0,mz=t<g?74+62*(1-(t/g)**2)-hun*0:74-(blando?av*.75:0)+(blando?3:30)*ido-hun;
  return `<path d="M0 92H170" stroke="var(--ace2)" stroke-width="6"/><path d="M74 100v6M54 100v6M65 100v6" stroke="var(--mut)" stroke-width="1.500"/><rect x="${(x-90).toFixed(1)}" y="40" width="78" height="49" fill="var(--ace)"/><path d="M${(x-90).toFixed(1)} 40h78v5h-78zM${(x-90).toFixed(1)} 84h78v5h-78z" fill="var(--ace2)"/><rect x="${(x-12).toFixed(1)}" y="40" width="7" height="49" fill="var(--ace2)"/>${blando?`<path fill="var(--bot)" d="M${(x-5).toFixed(1)} 40h7v12q${(-hun*1.4).toFixed(1)} 12 0 24v13h-7z"/>`:''}<rect x="${(mz+(blando?2:-5)).toFixed(1)}" y="52" width="34" height="24" rx="3" fill="var(--ace2)"/><rect x="${(mz+(blando?2:-5)).toFixed(1)}" y="52" width="34" height="4" rx="2" fill="var(--ace)"/>${t===1?`<path class="c" stroke-width="1.500" d="M74 24H${(x+7).toFixed(1)}M74 19v10"/><path class="p" d="M${x.toFixed(1)} 24l8-4v8z"/>`:''}`};
// La viga de frente, con las medidas de las bases: a la izquierda, el pie sobre el tablón; a la derecha, en el suelo.
export function seccion(){const X=c=>f1(180+c*3.3),Y=c=>f1(158-c*3.3),R=(a,b,c,d,f,m='')=>`<rect x="${X(a)}" y="${Y(d)}" width="${f1((b-a)*3.3)}" height="${f1((d-c)*3.3)}" fill="var(--${f})" ${m}/>`;
  const bota=(c,h)=>R(c-4,c+4,h+11,h+30,'pan')+`<path fill="var(--bot)" d="M${X(c-4.9)} ${Y(h+1.5)}C${X(c-5.2)} ${Y(h+6)} ${X(c-4.2)} ${Y(h+8)} ${X(c-4.2)} ${Y(h+13)}H${X(c+4.2)}C${X(c+4.2)} ${Y(h+8)} ${X(c+5.2)} ${Y(h+6)} ${X(c+4.9)} ${Y(h+1.5)}Z"/>`+R(c-5.1,c+5.1,h,h+1.8,'sue','rx="1.5"');
  const cota=(x,a,b,t,l)=>`<path class="c" d="M${X(x-1.5)} ${Y(a)}h10M${X(x-1.5)} ${Y(b)}h10M${X(x)} ${Y(a)}V${Y(b)}"/><text class="t" x="${X(x)-(l?6:-9)}" y="${+Y((a+b)/2)+4}" text-anchor="${l?'end':'start'}">${t}</text>`;
  return `<svg class="gr" viewBox="0 0 360 196" role="img" aria-label="La viga de frente. El centro de la placa queda a unos 12 centímetros del pie con tablón y a 19 sin él">
<path d="M0 158.500H360" stroke="var(--line)" stroke-width="1.500"/>${bota(-26,7)}${bota(26,0)}${R(-36,-16,0,7,'mad')}${R(-15,15,0,1,'ace2')}${R(-15,-13.4,0,10,'ace2')}${R(13.4,15,0,10,'ace2')}${R(-10,10,1,8,'mad')}${R(-11,11,8,30,'ace','rx="1"')}
<path d="M${X(-9)} ${Y(28)}H${X(9)}M${X(0)} ${Y(28)}V${Y(10)}M${X(-9)} ${Y(10)}H${X(9)}" stroke="var(--ace2)" stroke-width="4" fill="none"/>
<path class="c" stroke-dasharray="4 3" d="M${X(-41)} ${Y(19)}H${X(41)}"/><circle cx="180" cy="${Y(19)}" r="6" fill="var(--surf)" stroke="var(--nvac)" stroke-width="2"/><circle class="p" cx="180" cy="${Y(19)}" r="2.200"/>
${cota(-41,7,19,'12 cm',1)}${cota(41,0,19,'19 cm')}<path class="c" d="M${X(-11)} ${Y(33)}H${X(11)}M${X(-11)} ${Y(31.5)}v-10M${X(11)} ${Y(31.5)}v-10"/><text class="t" x="180" y="${Y(35)}" text-anchor="middle">22 cm</text>
<text x="${X(-26)}" y="180" text-anchor="middle">Con tablón</text><text x="${X(26)}" y="180" text-anchor="middle">Sin tablón</text></svg>`}
const barras=(L)=>`<ul class="vg-b">${L.map(([t,v,max])=>`<li><span>${t}</span><i style="width:${f1(v/max*100)}%"></i><b>+${v} %</b></li>`).join('')}</ul>`;
const lista=L=>`<ul class="vg-l">${L.map(([a,b,c])=>`<li><div><b>${a}</b>${b?`<small>${b}</small>`:''}</div>${c?`<span>${c}</span>`:''}</li>`).join('')}</ul>`;

const papel=(()=>{let d='';for(let x=50;x<=330;x+=10)d+=`M${x} -40V250`;for(let y=-34;y<250;y+=10)d+=`M50 ${y}H330`;return d})();
// Rótulo con su línea. x, y: el texto; px, py: lo que señala; der: el texto queda a la derecha. m: músculo.
const e=(x,y,L,px,py,der,m)=>{const s=m?'m':'';return `<text class="${s}" x="${x}" y="${y}">${L.map((t,i)=>`<tspan x="${x}" dy="${i?13:0}">${t}</tspan>`).join('')}</text><path class="c${m?' cm':''}" d="M${der?x-4:x} ${der?y-3:y+L.length*13-8}${der?'':`h${Math.max(...L.map(t=>t.length))*5}`}L${px} ${py}"/><circle class="p${m?' pm':''}" cx="${px}" cy="${py}" r="2.200"/>`};
const arco=()=>{let d='';for(let u=.62;u<1;u+=.01){const [x,y]=cabezaMaza(u);d+=(d?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)}return d};
const COTAS=[
  ()=>`<path class="c" stroke-dasharray="4 3" d="M${CARA+.5} 172V236"/>${e(58,158,['Talones, un poco','detrás de la cara'],190,227)}${e(58,96,['Lumbares y','femorales'],184,119,0,1)}<path class="c" stroke-dasharray="4 3" d="M170 138V76"/><path class="c" d="M170 88A54 54 0 0 1 211 107"/><text class="t" x="176" y="81">50°</text>`,
  ()=>`${e(58,104,['Glúteos'],180,134,0,1)}${e(58,68,['Espalda alta'],198,92,0,1)}${e(276,122,['Resbala','un palmo'],248,93,1)}${e(254,168,['Fija'],225,120,1)}`,
  ()=>`<path class="c" stroke-dasharray="4 3" d="${arco()}"/>${[.62,.70,.76,.80,.91,.955].map((u,i)=>{const [x,y,a]=cabezaMaza(u);return `<rect opacity="${.35+i*.1}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)})" x="-3.700" y="-8.500" width="7.400" height="17" rx="1.300" fill="none" stroke="var(--nvac)" stroke-width="1.200"/>`}).join('')}${e(58,96,['Dorsales'],189,122,0,1)}${e(58,140,['Cuádriceps'],196,163,0,1)}${e(58,176,['Rodillas','dobladas'],208,184)}`,
  ()=>`${e(58,164,['Primero,','la viga'],120,203)}${e(262,206,['Después,','el pie'],218,226,1)}`];
const COTAS_MAL=[
  ()=>`${e(262,176,['Delante de','los pies'],234,204,1)}${e(58,96,['Lumbares,','de más'],186,119)}`,
  ()=>`${e(262,64,['Demasiado','alta'],204,38,1)}${e(58,68,['Hombros'],190,88)}`,
  ()=>`${e(58,96,['Tronco','quieto'],186,110)}${e(238,176,['Todo a','los brazos'],222,112,1)}`,
  ()=>`${e(232,186,['Apoyada','y empujando'],180,214,1)}<path class="c" stroke-width="2" d="M150 192H112"/><path class="p" d="M104 192l11-5.500v11z"/>`];

const seg=v=>v.toLocaleString('es-ES',{maximumFractionDigits:1}),TRI='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 3.500v17L20 12z"/></svg>',PLAY=t=>`<button type="button" class="vg-pl" aria-label="${t}">${TRI}</button>`;

// h: app, cruz (html para salir) y comparte (el menú de compartir del móvil o, si no hay, copiar el enlace).
export function crear(h){
  const {app}=h,$=s=>app.querySelector('.vg '+s),$$=s=>app.querySelectorAll('.vg '+s),aqui=()=>location.hash==='#viga'&&!!app.querySelector('.vg'),quieto=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
  let tab='tecnica',fase=0,mal=0,blo=0,nota=10,quien=1,vez=0;
  // Mueve algo durante ms. Lo que se empieza después en el mismo sitio (cual) para lo anterior; cambiar de apartado lo para todo.
  const mov={},mueve=(cual,ms,f,fin)=>{const v=mov[cual]=(mov[cual]||0)+1,ses=vez,t0=performance.now(),paso=t=>{if(v!==mov[cual]||ses!==vez||!aqui())return;const k=Math.min(1,Math.max(0,(t-t0)/ms));f(k);if(k<1)requestAnimationFrame(paso);else fin?.()};requestAnimationFrame(paso)};
  addEventListener('hashchange',()=>{if(location.hash!=='#viga')vez++});
  function abrir(){tab='tecnica';fase=mal=blo=0;nota=10;quien=1;pinta();scrollTo(0,0)}
  function pinta(){vez++;
    app.innerHTML=`<style>${CSS}</style><section class="vg"><button type="button" class="comp">Compartir</button>${h.cruz}<h2>Cómo follarte la viga</h2><div class="vg-n" role="tablist" aria-label="Cómo follarte la viga">${[['tecnica','Técnica'],['entreno','Entreno'],['examen','Examen']].map(([k,t])=>`<button type="button" role="tab" id="vg-${k}" aria-controls="vgP" aria-selected="${tab===k}"${tab===k?'':' tabindex="-1"'}>${t}</button>`).join('')}</div><div id="vgP" role="tabpanel" aria-labelledby="vg-${tab}">${{tecnica,entreno,examen}[tab]()}</div></section>`;
    $('.comp').onclick=()=>h.comparte({title:'Cómo follarte la viga',text:'Cómo follarte la viga: técnica y entreno para la prueba de la maza.',url:'https://mefollolaviga.es/#viga'});
    const T=[...$$('[role=tab]')];T.forEach((b,i)=>{b.onclick=()=>{tab=b.id.slice(3);pinta();$('#vg-'+tab).focus({preventScroll:true})};b.onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d)T[(i+d+3)%3].click()}});
    ({tecnica:ataTecnica,entreno:ataEntreno,examen:ataExamen})[tab]()}
  const mandos=(L,k,v)=>`<div class="vg-f" style="--n:${L.length}" role="group">${L.map((t,i)=>`<button type="button" data-${k}="${i}" aria-pressed="${i===v}">${t}</button>`).join('')}</div>`,marca=(q,v)=>$$(q).forEach((b,i)=>b.setAttribute('aria-pressed',i===v));

  // ----- Técnica
  const texto=()=>{const f=FASES[fase];return mal?`<p>${f[3]}</p><p>${f[4]}</p>`:`<p>${f[1]}</p><p>${f[2]}</p>`};
  function tecnica(){return `<div class="vg-lam"><svg class="vg-d" viewBox="50 -32 280 274" role="img" aria-label="Una persona golpea la viga con la maza, con una pierna a cada lado. En naranja, los músculos que trabajan"></svg>${PLAY('Ver el golpe entero')}<div class="vg-be" role="group" aria-label="Cómo se hace">${['Bien','Error'].map((t,i)=>`<button type="button" data-e="${i}" aria-pressed="${i===mal}">${t}</button>`).join('')}</div></div>
    ${mandos(FASES.map(f=>f[0]),'f',fase)}<div class="vg-x" aria-live="polite">${texto()}</div>
    <h3>El caucho se come el golpe</h3><p>Es lo que la ha hecho tan dura, y las bases nuevas lo dejan fijo: EPDM de 1 cm en cada punta. El mismo golpe, contra las dos.</p><div class="vg-2" id="vgR"><div><div class="vg-lam"><svg viewBox="0 -24 160 136" aria-hidden="true">${rebote(0)}</svg>${PLAY('Repetir el golpe').replace('vg-pl','vg-pl der')}</div><p><b>Acero</b>La maza rebota: empuja más y te ayuda a subirla</p></div><div><div class="vg-lam"><svg viewBox="0 -24 160 136" aria-hidden="true">${rebote(1)}</svg></div><p><b>Caucho</b>Se hunde y casi no rebota: avanza menos y los 5 kg los subes tú</p></div></div>
    ${lista([['No esperes el rebote','Súbela con la cadera desde el primer golpe'],['Pega con toda la cara','De canto, el caucho se hunde en un punto y se traga mucho más'],['Muchos golpes y todos iguales','Cuenta lo que avanza en cada segundo, no en cada golpe']])}
    <h3>Se compensa con velocidad</h3><p>Cuánto más rápido hay que bajar la maza para recuperar lo que se come. Sale de la cadera, no de levantarla más.</p>${barras([20,33,50].map(p=>['Pierde '+p+' %',compensa(p),41]))}
    <h3>Plana, siempre</h3><p>Se oye: plana suena seco; de canto, a roce.</p><div class="vg-2"><div><div class="vg-lam">${contacto()}</div><p><b>Plana</b>Toda la cara empuja y la viga sale recta</p></div><div><div class="vg-lam">${contacto(1)}</div><p><b>De canto</b>La maza gira, la viga se tuerce y roza el carril</p></div></div>${fuentes()}`}
  function ataTecnica(){const s=$('.vg-d'),fondo=`<path class="q" d="${papel}"/>`,carril='<rect x="0" y="226" width="360" height="10" fill="var(--ace2)"/><path fill="var(--line)" d="M0 236h360v1.500H0z"/>';let u=PARADA[fase];   // golpes dados y por dónde va el siguiente
    const pon=(v,q)=>{u=v;const x=estado(v);let m='';for(let k=(x.d*(Math.floor(v)+x.paso))%10-10;k<380;k+=10)m+=`M${k.toFixed(1)} 229v3.500`;s.innerHTML=fondo+golpe(x,undefined,'',!q)+carril+`<path d="${m}" stroke="var(--surf)" opacity=".7"/>`+(q?COTAS[fase]():'')};
    const ponMal=(k,q)=>{const a=estado(u),b=ERRORES[fase],c=CARA-a.av+a.d*a.paso,z=(m,n)=>m+(n-m)*k,act={};for(const g of new Set([...Object.keys(a.act),...Object.keys(b.act)]))act[g]=z(a.act[g]||0,b.act[g]||0);s.innerHTML=fondo+golpe({p:a.p.map((v,i)=>z(v,b.p[i])),act,pies:a.pies.map(q=>q.map(v=>z(v,0)))},z(c,b.cara))+carril+(q?`<g class="mal">${COTAS_MAL[fase]()}</g>`:'')};
    // Hasta la postura elegida se llega siguiendo el golpe, nunca marcha atrás. vueltas: golpes enteros de más. Los rótulos, solo con el dibujo quieto.
    const va=(vueltas,ms)=>{const a=PARADA[fase],de=u,l=((a-de)%1+1)%1+vueltas;if(quieto())return pon(de+l,1);mueve('g',ms*Math.max(l,.15),k=>pon(de+l*k,k===1))},cambia=()=>{marca('[data-e]',mal);marca('[data-f]',fase);$('.vg-x').innerHTML=texto()};
    pon(u,1);
    $$('[data-f]').forEach(b=>b.onclick=()=>{fase=+b.dataset.f;mal=0;cambia();va(0,1700)});
    $$('[data-e]').forEach(b=>b.onclick=()=>{const n=+b.dataset.e;if(n===mal)return;mal=n;cambia();u=Math.floor(u)+PARADA[fase];if(quieto())return n?ponMal(1,1):pon(u,1);mueve('g',380,k=>{const q=k*k*(3-2*k);k<1?ponMal(n?q:1-q):n?ponMal(1,1):pon(u,1)})});
    $('.vg-pl').onclick=()=>{mal=0;cambia();va(6,900)};
    const R=$$('#vgR svg[viewBox="0 -24 160 136"]');$('#vgR .der').onclick=()=>{if(!quieto())mueve('r',1500,k=>R.forEach((x,i)=>{x.innerHTML=rebote(i,k)}))}}

  // ----- Entreno
  function entreno(){const b=BLOQUES[blo];
    return `${mandos(BLOQUES.map(b=>b.n),'b',blo)}<div class="vg-w" aria-hidden="true">${Array.from({length:12},(_,i)=>`<i class="${Math.floor(i/4)===blo?'on':''}${i%4===3?' d':''}"></i>`).join('')}</div><p><span>Semanas ${blo*4+1} a ${blo*4+4} de 12</span><span>${blo<2?`La ${blo*4+4}, mitad de series`:'La 12, llegar descansado'}</span></p>
    <p style="margin:16px 0 0;font-size:19px;line-height:1.4">${b.que}</p>${b.s.map(([t,d,E])=>`<div class="vg-s"><h4>${t}<small>Descanso, ${d}</small></h4><ul class="vg-l">${E.map(([k,x,p])=>`<li class="con"><button type="button" class="ej" data-k="${k}" aria-label="Ver el movimiento: ${EJER[k][0]}"><svg viewBox="0 -14 206 206" aria-hidden="true"></svg></button><div><b>${EJER[k][0]}</b><em>${x}</em><small>${p||EJER[k][1]}</small></div></li>`).join('')}</ul></div>`).join('')}
    <h3>Primero, el caucho del examen</h3><p>Sin él, la viga de entrenar engaña.</p>${lista([['Plancha de EPDM de 1 cm','De 60 a 70 Shore A y 22 × 22 cm, atornillada a la placa'],['Cámbiala cuando se marque','Con muchos golpes se aplasta y la viga vuelve a correr']])}
    <h3>Y luego, discos encima</h3><p>Cuánto más dura se vuelve.</p>${barras([10,20,30].map(k=>[k+' kg',masDura(k),65]))}
    <h3>Reglas del plan</h3><p>Valen para los tres bloques.</p>${lista([['Deja 2 repeticiones sin hacer','Si te sobran más, sube 2,5 kg la próxima vez'],['Un día libre entre sesiones','La maza, nunca al día siguiente del peso muerto'],['10 minutos antes de la maza','Cadera, hombros y muñecas, y tres series de 5 golpes, cada una más fuerte'],['La última viga a tope, 5 a 7 días antes','Esa semana, los mismos kilos y la mitad de series'],['Si no tienes viga','Una rueda de camión tumbada en suelo liso, con 20 kg encima, y el mismo golpe entre las piernas']])}
    <p class="vg-nt">Entrena con gafas, guantes y botas. Si te duele la espalda al golpear, o el dolor baja por la pierna, para y que te vea un médico o un fisio.</p>`}
  function ataEntreno(){$$('[data-b]').forEach(b=>b.onclick=()=>{blo=+b.dataset.b;pinta();$(`[data-b="${blo}"]`).focus({preventScroll:true})});
    $$('.ej').forEach((b,i)=>{const k=b.dataset.k,s=b.firstElementChild,maza=['sueltos','viga','seguidos','pesos','lastre','neumatico'].includes(k),fin=maza?.62:1,pon=(u,m)=>{s.innerHTML=ejercicio(k,u,m)};pon(fin);
      b.onclick=()=>{if(quieto())return pon(b.dataset.a=b.dataset.a==='0'?fin:'0');maza?mueve('e'+i,2700,t=>pon(t<1?.62+t*3:fin,t<1)):mueve('e'+i,3600,t=>pon(t<1?.5+.5*Math.cos(t*4*Math.PI):1))}})}

  // ----- Examen
  const tiempo=()=>BAREMO.find(x=>x[0]===nota)[quien],cifras=()=>{const r=ritmo(tiempo());return [['Golpes',r.n,''],['Cada golpe',seg(r.cm),' cm'],['Tiempo',seg(tiempo()),' s']].map(([a,b,c])=>`<div><dt>${a}</dt><dd>${b}<small>${c}</small></dd></div>`).join('')};
  function examen(){return `<h3 style="margin-top:0">El ritmo de cada nota</h3><p>A tiempo real, con un golpe cada 0,8 segundos.</p><div class="vg-be quien" role="group" aria-label="Baremo">${['Hombres','Mujeres'].map((t,i)=>`<button type="button" data-q="${i}" aria-pressed="${i===quien-1}">${t}</button>`).join('')}</div><div class="vg-lam"><svg class="gr" id="vgS" viewBox="0 -42 430 300" role="img" aria-label="La viga avanza 200 centímetros a golpes, a la velocidad de la nota elegida"></svg>${PLAY('Ver el ritmo a tiempo real')}<div class="vg-rel" aria-hidden="true"></div></div>
    ${mandos(['5','7','10'].map(x=>'Un '+x),'t',[5,7,10].indexOf(nota))}<dl class="vg-rit">${cifras()}</dl>
    <h3>La nota</h3><p>Segundos para mover la viga 200 cm. Vale un 6 % de la nota final.</p><table class="vg-m"><thead><tr><th scope="col">Nota</th>${BAREMO.map(x=>`<th scope="col">${x[0]}</th>`).join('')}</tr></thead><tbody>${[['Hombres',1],['Mujeres',2]].map(([t,i])=>`<tr><th scope="row">${t}</th>${BAREMO.map(x=>`<td>${seg(x[i])}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p class="vg-nt">En octubre de 2026, los 263 aprobados sacaron de media un <b style="color:var(--ink)">6,30</b>: la peor de todas las pruebas. Nadie sacó un 10.</p>
    <h3>Dónde pegar</h3><p>Al centro de la placa. Los tablones de los pies cambian la altura a la que te queda.</p><div class="vg-lam">${seccion()}</div>
    <h3>Ese día</h3><p>La haces justo después de los sacos, con un solo intento. El sentido lo elige el tribunal.</p>${lista(DIA)}
    <h3>Te eliminan por</h3><p>Pegar fuera de la placa no elimina.</p>${lista(FUERA)}${fuentes()}`}
  function ataExamen(){const s=$('#vgS'),rel=$('.vg-rel'),X=112;
    // k golpes dados y u, por dónde va el siguiente. La viga y la persona avanzan juntas sobre el carril, que no se mueve.
    const pon=(k,u,d,t)=>{const x=estado(k+u,d),b=-((k-1)*d+d*x.paso);s.innerHTML=`<g transform="translate(${(X+b).toFixed(1)} 0)">${golpe(x,undefined,'',t>0&&t<tiempo())}</g><rect x="8" y="226" width="414" height="10" fill="var(--ace2)"/><path class="c" stroke-width="1.500" d="M${X+CARA} 222v20M${X+CARA-200} 222v20"/><text x="${X+CARA}" y="253" text-anchor="middle">Inicio</text><text x="${X+CARA-200}" y="253" text-anchor="middle">Fin</text>`;rel.textContent=seg(t).replace(/^(\d+)$/,'$1,0')+' s'};
    const reposo=()=>{const r=ritmo(tiempo());pon(0,.62,r.cm,0)};reposo();
    const cambia=()=>{marca('[data-t]',[5,7,10].indexOf(nota));marca('[data-q]',quien-1);$('.vg-rit').innerHTML=cifras();mov.s=(mov.s||0)+1;reposo()};
    $$('[data-t]').forEach(b=>b.onclick=()=>{nota=[5,7,10][b.dataset.t];cambia()});$$('[data-q]').forEach(b=>b.onclick=()=>{quien=+b.dataset.q+1;cambia()});
    $('.vg-pl').onclick=()=>{const T=tiempo(),r=ritmo(T),ciclo=T/(r.n-.42);let dado=0;const f=t=>{const q=.62+t/ciclo,k=Math.min(r.n,Math.floor(q));if(k>dado){dado=k;navigator.vibrate?.(12)}pon(k,k===r.n?Math.min(.3,q-k):q%1,r.cm,Math.min(T,t))};
      if(quieto())return f(T);mueve('s',T*1000,p=>f(p*T))}}
  const fuentes=()=>`<details><summary>De dónde sale</summary><p class="vg-nt" style="margin:0 0 6px">La prueba, las medidas y las notas, de las bases del 18/12/2026 (BOAM 10.276, anexo IV).</p>${FUENTES.map(([t,u])=>`<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}<p class="vg-nt">El peso de la viga, las alturas, los golpes de cada nota y los porcentajes son cálculos con esas medidas. El plan es una propuesta de entrenamiento: no está probado con opositores.</p></details>`;
  return {abrir}}
