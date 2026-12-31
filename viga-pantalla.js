// La viga (Pedro, 31/12/2026): la prueba 9 de las físicas, desplazamiento de carga con maza. Cronómetro con golpes, técnica y plan de 12 semanas.
// Los datos salen de las bases del 18/12/2026 (BOAM 10.276, anexo IV). Las marcas se guardan solo en este dispositivo.
export const CORTE={h:[40,4],m:[52,5.2]};   // segundos del 5 y segundos por cada punto

// Nota de un tiempo, como el baremo: entre dos marcas, en proporción. 0: eliminado.
export function nota(t,quien='h'){const [c,p]=CORTE[quien];return !(t>0)||t>c?0:Math.min(10,Math.floor((5+(c-t)/p)*100+1e-6)/100)}
export const tiempoDe=(n,quien='h')=>CORTE[quien][0]-(n-5)*CORTE[quien][1];
// Cuánto más dura es la viga con kilos encima. Viga de unos 100 kg y maza de 5: el avance de un golpe baja con el cuadrado de la masa.
export const dureza=kg=>((105+(+kg||0))/105)**2;
// Lo que dice una serie. g: momentos de cada golpe, en segundos; o solo cuántos fueron.
export function analiza({t,n,g,kg=0},quien='h'){
  const limpio=t/dureza(kg),x={t,n,kg,limpio,nota:nota(limpio,quien),margen:Math.floor((CORTE[quien][0]/limpio-1)*100+1e-6)};
  if(n>0){x.cm=200/n;x.ritmo=t/n;const sig=Math.min(10,Math.floor(x.nota)+1),meta=x.nota?sig:5,tm=tiempoDe(meta,quien)*dureza(kg);
    if(x.nota<10)x.meta={nota:meta,t:tiempoDe(meta,quien),cm:200/(n*tm/t),ritmo:tm/n}}
  if(g?.length>=9){const d=g.slice(1).map((v,i)=>v-g[i]),k=Math.floor(d.length/3),m=a=>a.reduce((s,v)=>s+v,0)/a.length;x.caida=Math.round((m(d.slice(-k))/m(d.slice(0,k))-1)*100)}
  return x}
export function consejo(x){
  if(!x.n)return 'Cuenta también los golpes: sin ellos no se sabe si te falta fuerza en cada uno o ritmo.';
  if(x.caida>=15)return `Al final golpeas un ${x.caida} % más despacio que al principio. Te falta aguante: haz las series con lastre de las semanas 9 a 12.`;
  if(x.nota>=10)return 'Marca de 10. Ahora, lo mismo con lastre: la del examen puede correr mucho menos.';
  if(x.ritmo>1.7)return 'Tardas mucho entre golpe y golpe. Sube la maza con la cadera nada más pegar, sin pararte a mirar la viga.';
  return 'El ritmo es bueno: te falta avance en cada golpe. Busca más velocidad al bajar y que la maza pegue plana.'}

const FASES=[
  ['Colócate','La cara de la viga, a la altura de tus talones. Así la maza llega en lo más bajo del arco y pega plana. Cadera atrás y espalda larga.'],
  ['Sube','La sube la cadera al estirarte, no los hombros. Una mano, fija al final del mango; la otra resbala hacia la cabeza de la maza.'],
  ['Golpea','Cadera atrás y tronco abajo a la vez, soltando el aire. La mano que resbaló vuelve con la otra. Acelera hasta la placa.'],
  ['Sigue','La viga va primero y tú detrás. Da el paso cuando la cara haya pasado tus talones, no en cada golpe.']];
const CLAVES=[
  ['Velocidad antes que peso','Bajar la maza un 10 % más rápido mueve la viga un 21 % más.'],
  ['Escucha el golpe','Cuando pega plana suena seco. Si suena a roce, has pegado con el borde y ese golpe se pierde.'],
  ['Mango largo o corto','Largo da más velocidad; corto, más golpes. Hazla de las dos formas y quédate con la de menos segundos.'],
  ['Los tablones de los pies','Se pueden quitar. Sin ellos la placa te queda unos 7 cm más alta: prueba así si eres alto y te doblas mucho.'],
  ['Tu maza','La cabeza es de 5 kg y el mango, el que quieras, sin tocar el del fabricante. Entrena con la que vayas a llevar.'],
  ['No pares justo','El reloj se para cuando dices «fin», pero sin los 200 cm estás fuera. Mira la marca o da un golpe más.']];
const FUERA=['Pasar de 40 s (hombres) o 52 s (mujeres)','No llegar a 200 cm','Arrastrar la viga en vez de golpearla','Que se te caiga la maza'];

// Plan: tres bloques de cuatro semanas. La 4 y la 8, de descarga; la 12, de llegar descansado.
export const BLOQUES=[
  {n:'Fuerza',que:'Más fuerza en la cadera, la espalda y las manos. Con la maza, solo técnica.',s:[
    ['Fuerza 1',[['Peso muerto','4 × 5','El gesto del golpe, con peso'],['Dominadas con lastre','4 × 5','Tiran de la maza hacia abajo'],['Press de banca','3 × 6','En una prueba casi igual, quien más hacía tardaba menos'],['Paseo del granjero','4 × 30 m','Para que no se te abra la mano']]],
    ['Maza',[['Golpes sueltos, a que suenen planos','8 × 6','Descansa 90 s. Si falla uno, para y colócate'],['Viga entera, sin prisa','1 × 200 cm','Grábate de lado']]],
    ['Fuerza 2',[['Sentadilla búlgara','3 × 8 por pierna','Sostiene la postura'],['Remo con barra','4 × 8','Sube la maza'],['Pullover en polea','3 × 10','Brazos casi rectos, como al bajar'],['Rueda abdominal','3 × 8','Une la cadera con los brazos']]]]},
  {n:'Velocidad',que:'La misma fuerza, más deprisa. Es lo que más avance da en cada golpe.',s:[
    ['Potencia 1',[['Peso muerto','4 × 3','Pesado y subiendo rápido'],['Swing con pesa rusa','5 × 6','La cadera hace el golpe'],['Dominadas con lastre','4 × 3',''],['Press de banca','3 × 4','Subiendo rápido']]],
    ['Maza',[['5 golpes con 6 kg, 5 con 4 kg y 5 con 5 kg','4 rondas','Descansa 2 min. En béisbol, alternar bates pesados y ligeros sube la velocidad'],['Viga entera, a tope','2 × 200 cm','Descansa 5 min y apunta la marca']]],
    ['Potencia 2',[['Balón medicinal contra el suelo','5 × 5','De 4 o 5 kg, lo más fuerte que puedas'],['Salto al cajón','4 × 4',''],['Pullover en polea','3 × 8',''],['Paseo del granjero','4 × 20 m','Más pesado que antes']]]]},
  {n:'Viga dura',que:'Peor viga que la del examen y cansado, para que ese día no te sorprenda.',s:[
    ['Mantener fuerza',[['Peso muerto','3 × 3',''],['Dominadas con lastre','3 × 3',''],['Swing con pesa rusa','3 × 6','']]],
    ['Maza con lastre',[['Viga con 10 kg encima','2 × 200 cm','Un 20 % más dura. Átalos bien'],['Viga con 20 kg encima','2 × 100 cm','Un 42 % más dura. Descansa 3 min']]],
    ['Como el examen',[['Los 10 sacos de la prueba 8','1 vez','En el examen van justo antes'],['Viga entera con todo el equipo','1 × 200 cm','Casco, gafas, cascos, faja, guantes y botas. Un solo intento'],['Viga entera','2 × 200 cm','Descansa 5 min']]]]}];
export const bloqueDe=s=>BLOQUES[Math.floor((s-1)/4)];
const avisoSemana=s=>s===12?'Semana del examen: haz la mitad de series y la última viga fuerte, 5 a 7 días antes.':s%4===0?'Semana de descarga: los mismos kilos y la mitad de series.':'Deja siempre 2 repeticiones sin hacer. Si te sobran más, sube 2,5 kg.';

const FUENTES=[
  ['Notas de los 263 aprobados de 2026','https://s4straining.com/notas-fisicas-bomberos-ayuntamiento-madrid-2025/'],
  ['Un opositor cuenta su maza de octubre de 2026 (vídeo)','https://www.youtube.com/watch?v=TTeJ5PMC4p0'],
  ['La técnica en la prueba de los bomberos de EE. UU. (vídeo, en inglés)','https://www.youtube.com/watch?v=3lx6h7To34M'],
  ['Forma física y tiempo con la maza en 89 aspirantes (estudio)','https://pmc.ncbi.nlm.nih.gov/articles/PMC8625752/'],
  ['Qué entrenamiento sube la velocidad del golpe (revisión)','https://doi.org/10.1177/17479541251397649']];

const CSS=`.vg{position:relative;max-width:720px;margin:0 auto;font:16px/1.5 var(--bt)}.vg h2{margin:0;padding:8px 52px 0 0;font:500 clamp(26px,7vw,34px)/1.12 var(--bt);letter-spacing:-.015em}
.vg button{font-family:var(--bt);cursor:pointer;touch-action:manipulation}.vg-n{display:flex;gap:4px;margin:18px 0 22px;padding:4px;border:1px solid var(--line);border-radius:999px;background:var(--surf)}.vg-n button{flex:1;min-height:44px;border:0;border-radius:999px;background:none;color:var(--mut);font-size:16px;font-weight:600}.vg-n [aria-selected=true]{background:var(--nvac);color:var(--bg)}
.vg-r{text-align:center}.vg-r .c{font:800 clamp(84px,25vw,120px)/.9 var(--bc);font-variant-numeric:tabular-nums;letter-spacing:-.01em}.vg-r .c small{font-size:.36em;font-weight:700;color:var(--mut);letter-spacing:0}.vg-r .e{margin:8px 0 0;color:var(--mut)}.vg-r .e b{color:var(--ink);font-weight:600}
.vg-q{display:inline-flex;margin:14px 0 0;border-bottom:1px solid var(--line)}.vg-q button{border-radius:0;min-width:96px;min-height:44px;border:0;background:none;color:var(--mut);font-size:15px}.vg-q [aria-pressed=true]{color:var(--ink);font-weight:600;box-shadow:inset 0 -2px var(--nvac)}
.vg-go{display:block;min-width:220px;min-height:56px;margin:24px auto 0;padding:0 32px;border:0;border-radius:999px;background:var(--nvac);color:var(--bg);font-size:19px;font-weight:600}.vg-t{display:block;min-height:44px;margin:4px auto 0;padding:0 16px;border:0;background:none;color:var(--mut);font-size:15.5px}.vg-t:hover{color:var(--ink)}
.vg-p{display:grid;gap:12px;user-select:none;-webkit-user-select:none}.vg-p .pad{display:grid;place-content:center;width:100%;height:min(52dvh,420px);border:1px solid var(--line);border-radius:28px;background:var(--surf);color:var(--ink);text-align:center;touch-action:none}.vg-p .pad:active{background:var(--nvacb);border-color:var(--nvac)}.vg-p .pad b{font:800 clamp(110px,34vw,170px)/.9 var(--bc);font-variant-numeric:tabular-nums}.vg-p .pad span{font-size:18px;color:var(--mut)}.vg-p .rel{text-align:center;font:700 34px/1 var(--bc);font-variant-numeric:tabular-nums}.vg-p .fin{min-height:72px;border:0;border-radius:999px;background:var(--nvac);color:var(--bg);font-size:24px;font-weight:600}
.vg-c{display:grid;grid-template-columns:repeat(3,1fr);margin:24px 0 0;border-block:1px solid var(--line)}.vg-c div{padding:12px 4px;text-align:center}.vg-c div+div{border-left:1px solid var(--line)}.vg-c b{display:block;font:500 25px/1.1 var(--bt);font-variant-numeric:tabular-nums}.vg-c span{font-size:14px;color:var(--mut)}
.vg-k{margin:18px 0 0;font-size:17px}.vg-k+.vg-k{margin-top:8px}.vg h3{margin:30px 0 4px;font:600 18px/1.25 var(--bt);letter-spacing:0;text-transform:none}
.vg-l{margin:0;padding:0;list-style:none}.vg-l li{display:flex;align-items:center;gap:12px;min-height:52px;padding:8px 0;border-top:1px solid var(--line)}.vg-l li>div{flex:1;min-width:0}.vg-l b{font-weight:600}.vg-l small{display:block;font-size:14.5px;line-height:1.35;color:var(--mut)}.vg-l .d{flex:none;color:var(--nvac);font-weight:600;font-variant-numeric:tabular-nums}.vg-l .x{display:grid;place-items:center;flex:none;width:44px;height:44px;margin-right:-12px;border:0;background:none;color:var(--mut)}.vg-l .x svg{width:18px;height:18px}
.vg form{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:20px 0 0}.vg label{font-size:14.5px;color:var(--mut)}.vg input{display:block;box-sizing:border-box;width:100%;min-height:48px;margin-top:4px;padding:0 12px;border:1px solid var(--line);border-radius:12px;background:var(--surf);color:var(--ink);font:500 18px var(--bt)}.vg input:focus-visible{outline:2px solid var(--nvac);outline-offset:1px}.vg form .vg-go{grid-column:1/-1;margin-top:10px}
.vg-d{display:block;width:100%;height:auto;border-radius:22px;background:var(--surf);--piel:#d9a27e;--pan:#24405a;--pan2:#1a3046;--cam:#c9532f;--cam2:#a84325;--cam3:#dd6c48;--bot:#2a2a2a;--ace:#7c8b90;--ace2:#5f6d72;--mad:#c99c62;--cas:#e9b93a;--gu:#3b4a4c}:root[data-theme=dark] .vg-d{--pan:#41698c;--pan2:#2f4f6c;--bot:#8b8f91;--ace:#8d9da2;--ace2:#66767b;--gu:#b9c6c7}@media(prefers-color-scheme:dark){:root:not([data-theme=light]) .vg-d{--pan:#41698c;--pan2:#2f4f6c;--bot:#8b8f91;--ace:#8d9da2;--ace2:#66767b;--gu:#b9c6c7}}
.vg-f{display:grid;grid-template-columns:repeat(4,1fr);margin:6px 0 0}.vg-f button{border-radius:0;min-height:48px;padding:0 2px;border:0;background:none;color:var(--mut);font-size:16px}.vg-f [aria-pressed=true]{color:var(--ink);font-weight:600;box-shadow:inset 0 -2px var(--nvac)}.vg-x{min-height:6em;margin:14px 0 0;font-size:17px}
.vg-s{display:flex;align-items:center;justify-content:space-between}.vg-s button{display:grid;place-items:center;width:48px;height:48px;border:0;border-radius:50%;background:none;color:var(--ink)}.vg-s button:disabled{opacity:.25}.vg-s svg{width:24px;height:24px}.vg-s div{text-align:center;font:500 25px/1.15 var(--bt)}.vg-s small{display:block;font-size:15px;color:var(--mut)}
.vg details{border:0;border-top:1px solid var(--line);border-radius:0;margin:0;padding:0;background:none}.vg summary{display:flex;align-items:center;gap:12px;min-height:56px;padding:0;font:600 18px var(--bt);cursor:pointer;list-style:none}.vg summary::-webkit-details-marker{display:none}.vg summary::after{content:'';width:8px;height:8px;margin:0 6px 4px auto;border:solid var(--mut);border-width:0 2px 2px 0;transform:rotate(45deg)}.vg details[open]>summary::after{transform:rotate(-135deg);margin-bottom:-4px}.vg summary.ok{color:var(--mut)}.vg summary.ok::before{content:'';flex:none;width:6px;height:12px;margin:0 4px 4px;border:solid var(--okl);border-width:0 2.5px 2.5px 0;transform:rotate(45deg)}
.vg .he{display:block;min-height:48px;margin:8px 0 18px;padding:0 24px;border:1.5px solid var(--nvac);border-radius:999px;background:none;color:var(--nvac);font-size:16px;font-weight:600}.vg .vg-nt{margin:22px 0 0;font-size:15px;color:var(--mut)}.vg .fu{margin-top:30px}.vg .fu summary{font-size:15.5px;font-weight:500;color:var(--mut)}.vg .fu a{display:flex;align-items:center;min-height:44px;color:var(--nvac);font-size:15.5px;line-height:1.3}`;

// ----- El dibujo: 1 unidad = 1 cm. Una persona de 1,75 m de lado; la viga se va hacia atrás, entre las piernas.
// Cada postura: cadera, hombro, mano del final del mango, ángulo del mango y cuánto ha resbalado la otra mano.
const POSE={golpe:[180,142,205,95,203,146,92.5,13],pasa:[179,142,204,95,200,147,97,13],vuelve:[186,137,208,93,226,132,35,24],alto:[193,133,199,83,221,97,-76,44],baja:[185,137,207,92,236,112,8,26]};
const mez=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u),suave=u=>u*u*(3-2*u);
// u de 0 a 1: un golpe entero, desde que pega hasta que vuelve a pegar. → postura, avance de la viga y paso.
export function postura(u){
  const p=u<.08?mez(POSE.golpe,POSE.pasa,u/.08):u<.32?mez(POSE.pasa,POSE.vuelve,suave((u-.08)/.24)):u<.62?mez(POSE.vuelve,POSE.alto,suave((u-.32)/.3)):u<.84?mez(POSE.alto,POSE.baja,((u-.62)/.22)**2):mez(POSE.baja,POSE.golpe,(u-.84)/.16);
  return {p,av:14*(1-(1-Math.min(1,u/.2))**2),paso:suave(Math.min(1,Math.max(0,(u-.3)/.3)))}}
const f1=v=>Math.round(v*10)/10;
function miembro(x1,y1,r1,x2,y2,r2,c){const a=Math.atan2(y2-y1,x2-x1)+Math.PI/2,s=Math.sin(a),k=Math.cos(a),P=(x,y,r,g)=>f1(x+k*r*g)+' '+f1(y+s*r*g);
  return `<path fill="var(--${c})" d="M${P(x1,y1,r1,1)}L${P(x2,y2,r2,1)}A${r2} ${r2} 0 0 0 ${P(x2,y2,r2,-1)}L${P(x1,y1,r1,-1)}A${r1} ${r1} 0 0 0 ${P(x1,y1,r1,1)}Z"/>`}
// Codo o rodilla entre dos puntos. l: hacia qué lado dobla.
function dobla(x1,y1,x2,y2,a,b,l){const d=Math.min(Math.hypot(x2-x1,y2-y1),a+b-.1),t=Math.atan2(y2-y1,x2-x1),c=Math.acos(Math.max(-1,Math.min(1,(a*a+d*d-b*b)/(2*a*d))));return [x1+a*Math.cos(t+l*c),y1+a*Math.sin(t+l*c)]}
export function dibujo(u){
  const {p,av,paso}=postura(u),[cx,cy,hx,hy,mx,my,an,re]=p,r=an*Math.PI/180,ux=Math.cos(r),uy=Math.sin(r),suelo=14*paso,vx=190-av+suelo,lev=(i)=>-7*Math.sin(Math.PI*Math.min(1,Math.max(0,paso*2-i)));
  const pierna=(ax,i,c)=>{const ay=219+lev(i),[kx,ky]=dobla(cx,cy,ax,ay,43,42,-1);return miembro(cx,cy,10,kx,ky,7,c)+miembro(kx,ky,7,ax,ay,5,c)+`<path fill="var(--bot)" d="M${f1(ax-7)} ${f1(ay+9)}V${f1(ay-3)}H${f1(ax+5)}L${f1(ax+9)} ${f1(ay+2)}Q${f1(ax+20)} ${f1(ay+3)} ${f1(ax+20)} ${f1(ay+9)}Z"/>`};
  const brazo=(x,y,c)=>{const [ex,ey]=dobla(hx,hy,x,y,29,27,1);return miembro(hx,hy,6.5,ex,ey,5,c)+miembro(ex,ey,4.6,x,y,3.6,'piel')+`<circle cx="${f1(x)}" cy="${f1(y)}" r="5" fill="var(--gu)"/>`};
  const L=72,gx=mx+ux*L,gy=my+uy*L,ox=mx+ux*re,oy=my+uy*re,ta=Math.atan2(hy-cy,hx-cx),qx=hx+Math.cos(ta+.12)*23,qy=hy+Math.sin(ta+.12)*23,incl=(ta*180/Math.PI+90)*.75;
  let marcas='';for(let x=(suelo%14)-14;x<380;x+=14)marcas+=`M${f1(x)} 229v3`;
  return `<path fill="var(--line)" d="M0 236h360v1.500H0z"/>
<g>${pierna(207,1,'pan2')}</g>
<rect x="0" y="229" width="360" height="7" fill="var(--mad)" opacity=".45"/>
<g transform="translate(${f1(vx)} 0)"><rect x="-100" y="227" width="100" height="7" fill="var(--mad)"/><rect x="-97" y="205" width="94" height="22" fill="var(--ace)"/><path d="M-97 205h94v2.200h-94zM-97 224.800h94v2.200h-94z" fill="var(--ace2)"/><path d="M-99.500 205h3v22h-3zM-3.500 205h3v22h-3z" fill="var(--ace2)"/><path d="M-.5 205H.8v22H-.5zM-100.800 205h1.300v22h-1.300z" fill="var(--bot)"/></g>
<rect x="0" y="226" width="360" height="10" fill="var(--ace2)"/><path d="${marcas}" stroke="var(--surf)" stroke-width="1" opacity=".7"/>
${brazo(ox,oy,'cam2')}
${miembro(cx,cy-1,10.500,hx,hy+3,12.500,'cam')}${miembro(cx+Math.cos(ta)*7,cy+Math.sin(ta)*7,11,cx+Math.cos(ta)*15,cy+Math.sin(ta)*15,11.300,'gu')}
<g transform="rotate(${f1(incl)} ${f1(qx)} ${f1(qy)})"><rect x="${f1(qx-5)}" y="${f1(qy+4)}" width="10" height="14" rx="4" fill="var(--piel)"/><path fill="var(--piel)" d="M${f1(qx-8)} ${f1(qy-6)}h17v7l2.500 4-2.500 1v3q0 4-5 4h-5q-7-2-7-9z"/><path fill="var(--cas)" d="M${f1(qx-11)} ${f1(qy-3)}q-1-15 11-15t12 12l5 2v1.500z"/><path fill="var(--gu)" opacity=".8" d="M${f1(qx+2)} ${f1(qy-2)}h8v4h-7z"/></g>
<g>${pierna(199,0,'pan')}</g>
<g transform="translate(${f1(mx)} ${f1(my)}) rotate(${f1(an)})"><rect x="-10" y="-1.700" width="${L+8}" height="3.400" rx="1.700" fill="var(--mad)"/><rect x="${L-3.700}" y="-8.500" width="7.400" height="17" rx="1.300" fill="var(--ace2)"/></g>
${brazo(mx,my,'cam3')}`}
const PARADA=[.999,.62,.84,.24];   // dónde se queda el dibujo en cada fase: al pegar, arriba, bajando y con la viga ya pasada

const SVG=(d,a='')=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${a}><path d="${d}"/></svg>`;
const num=(v,d=1)=>v.toLocaleString('es-ES',{minimumFractionDigits:d,maximumFractionDigits:d});

// h: app, leer(k), guardar(k,x), cruz (html para salir) y confirmar(f,texto).
export function crear(h){
  const {app}=h,$=s=>app.querySelector('.vg '+s),$$=s=>app.querySelectorAll('.vg '+s),aqui=()=>location.hash==='#viga'&&!!app.querySelector('.vg'),quieto=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
  let V={quien:'h',m:[],s:1,he:{},...h.leer('viga')},tab='marca',ver=null,mano=false,fase=0,raf=0,corre=null,luz=null;
  const guarda=()=>h.guardar('viga',V),para=()=>{cancelAnimationFrame(raf);raf=0};
  const deja=()=>{para();corre=null;luz?.release?.().catch(()=>{});luz=null};
  addEventListener('hashchange',()=>{if(location.hash!=='#viga')deja()});
  function abrir(){deja();tab='marca';ver=null;mano=false;pinta();scrollTo(0,0)}
  function pinta(){para();
    app.innerHTML=`<style>${CSS}</style><section class="vg">${h.cruz}<h2>La viga</h2><div class="vg-n" role="tablist" aria-label="La viga">${[['marca','Marca'],['tecnica','Técnica'],['plan','Plan']].map(([k,t])=>`<button type="button" role="tab" id="vg-${k}" aria-controls="vgP" aria-selected="${tab===k}"${tab===k?'':' tabindex="-1"'}>${t}</button>`).join('')}</div><div id="vgP" role="tabpanel" aria-labelledby="vg-${tab}">${{marca,tecnica,plan}[tab]()}</div></section>`;
    const T=[...$$('[role=tab]')];T.forEach((b,i)=>{b.onclick=()=>{tab=b.id.slice(3);pinta();$('#vg-'+tab).focus({preventScroll:true})};b.onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d)T[(i+d+3)%3].click()}});
    ({marca:ataMarca,tecnica:ataTecnica,plan:ataPlan})[tab]()}

  // ----- Marca
  const mejor=()=>V.m.reduce((a,x)=>!a||x.t/dureza(x.kg)<a.t/dureza(a.kg)?x:a,null);
  function marca(){
    const m=ver||mejor(),quien=`<div class="vg-q" role="group" aria-label="Baremo">${[['h','Hombres'],['m','Mujeres']].map(([k,t])=>`<button type="button" data-q="${k}" aria-pressed="${V.quien===k}">${t}</button>`).join('')}</div>`;
    let r;
    if(!m)r=`<div class="vg-r"><div class="c">${tiempoDe(10,V.quien)}<small> s</small></div><p class="e">para el 10. Con más de <b>${CORTE[V.quien][0]} s</b>, fuera.</p>${quien}</div>`;
    else{const x=analiza(m,V.quien);
      r=`<div class="vg-r"><div class="c">${x.nota?num(x.nota,2):'Fuera'}</div><p class="e">${ver?'':'Tu mejor marca: '}<b>${num(m.t,2)} s</b>${m.kg?` con ${m.kg} kg encima; sin ellos, unos <b>${num(x.limpio)} s</b>`:''}</p>${quien}</div>
      ${m.n?`<div class="vg-c"><div><b>${m.n}</b><span>golpes</span></div><div><b>${num(x.cm)}</b><span>cm por golpe</span></div><div><b>${num(x.ritmo)}</b><span>s entre golpes</span></div></div>`:''}
      <p class="vg-k">${consejo(x)}</p>${x.meta?`<p class="vg-k">Para el ${x.meta.nota} (${num(x.meta.t,x.meta.t%1?1:0)} s): ${num(x.meta.cm)} cm por golpe a este ritmo, o un golpe cada ${num(x.meta.ritmo)} s con este avance.</p>`:''}
      ${x.nota?`<p class="vg-k">${x.margen>0?`Aprobarías con una viga hasta un <b>${x.margen} %</b> más dura que la tuya.`:'Apruebas sin margen: con una viga algo más dura, te quedas fuera.'}</p>`:''}`}
    const lista=V.m.length?`<h3>Tus marcas</h3><ul class="vg-l">${V.m.map((x,i)=>({x,i})).reverse().slice(0,12).map(({x,i})=>`<li><div>${num(x.t,2)} s${x.kg?` · ${x.kg} kg`:''}<small>${new Date(x.d).toLocaleDateString('es-ES',{day:'numeric',month:'long'})}${x.n?` · ${x.n} golpes`:''}</small></div><span class="d">${nota(x.t/dureza(x.kg),V.quien)?num(nota(x.t/dureza(x.kg),V.quien),2):'Fuera'}</span><button type="button" class="x" data-b="${i}" aria-label="Borrar la marca de ${num(x.t,2)} segundos">${SVG('M6 6l12 12M18 6 6 18')}</button></li>`).join('')}</ul><p class="vg-nt" style="margin-top:8px">Se guardan solo en este dispositivo.</p>`:'';
    const formu=mano?`<form id="vgM" novalidate><label>Segundos<input name="t" inputmode="decimal" autocomplete="off" required></label><label>Golpes<input name="n" inputmode="numeric" autocomplete="off"></label><label>Kilos encima<input name="kg" inputmode="numeric" autocomplete="off" placeholder="0"></label><button class="vg-go">Guardar</button></form>`:`<button type="button" class="vg-go" id="vgE">Cronometrar</button><p class="vg-r e" style="margin:8px 0 0;color:var(--mut)">Que otro toque la pantalla en cada golpe</p><button type="button" class="vg-t" id="vgA">Apuntar a mano</button>`;
    return r+formu+lista}
  function ataMarca(){
    $$('[data-q]').forEach(b=>b.onclick=()=>{V.quien=b.dataset.q;guarda();pinta();$(`[data-q="${V.quien}"]`).focus({preventScroll:true})});
    $$('[data-b]').forEach(b=>b.onclick=()=>h.confirmar(()=>{const [q]=V.m.splice(+b.dataset.b,1);if(ver===q)ver=null;guarda();if(aqui())pinta()},'¿Borras esta marca?'));
    if($('#vgE'))$('#vgE').onclick=()=>crono();if($('#vgA'))$('#vgA').onclick=()=>{mano=true;pinta();$('#vgM input').focus()};
    if($('#vgM'))$('#vgM').onsubmit=e=>{e.preventDefault();const F=e.target,v=k=>parseFloat(F[k].value.replace(',','.')),t=v('t'),n=Math.round(v('n')),kg=v('kg');
      const mal=!(t>=5&&t<=300)?F.t:F.n.value&&!(n>=1&&n<=200)?F.n:F.kg.value&&!(kg>=0&&kg<=100)?F.kg:null;if(mal){mal.setAttribute('aria-invalid','true');mal.style.borderColor='var(--kol)';mal.focus();return}
      mano=false;apunta({t,n:n||0,kg:kg||0})}}
  function apunta(x){ver={...x,d:Date.now()};V.m.push(ver);V.m=V.m.slice(-200);guarda();pinta();scrollTo(0,0)}
  // Un toque por golpe, al bajar el dedo. El reloj sale con «Ya», no con el primer golpe: subir la maza también cuenta.
  function crono(){corre={t0:0,g:[]};navigator.wakeLock?.request('screen').then(l=>{corre?luz=l:l.release()}).catch(()=>{});
    $('#vgP').innerHTML=`<div class="vg-p"><div class="rel" role="timer">0,0</div><button type="button" class="pad"><b>Ya</b><span>Toca al dar la salida</span></button><button type="button" class="fin" hidden>Fin</button><button type="button" class="vg-t">Cancelar</button></div>`;
    const pad=$('.pad'),fin=$('.fin'),rel=$('.rel'),tic=()=>{if(!corre||!aqui())return;rel.textContent=num((performance.now()-corre.t0)/1000);raf=requestAnimationFrame(tic)};
    const toca=()=>{const a=performance.now();if(!corre.t0){corre.t0=a;fin.hidden=false;pad.innerHTML='<b>0</b><span>Toca en cada golpe</span>';tic()}else{const s=(a-corre.t0)/1000;if(s-(corre.g.at(-1)??-1)<.25)return;corre.g.push(s);pad.firstChild.textContent=corre.g.length}navigator.vibrate?.(12)};
    pad.onpointerdown=e=>{e.preventDefault();toca()};pad.onkeydown=e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();toca()}};
    const acaba=e=>{e.preventDefault();if(!corre?.t0)return;const t=Math.round((performance.now()-corre.t0)/10)/100,g=corre.g.map(v=>Math.round(v*100)/100);deja();if(t<5){pinta();return}apunta({t,n:g.length,g,kg:0})};
    fin.onpointerdown=acaba;fin.onkeydown=e=>{if(e.key===' '||e.key==='Enter')acaba(e)};$('.vg-t').onclick=()=>{deja();pinta()};pad.focus({preventScroll:true});scrollTo(0,0)}

  // ----- Técnica
  function tecnica(){return `<svg class="vg-d" viewBox="60 0 260 242" role="img" aria-label="Una persona golpea la viga con la maza, con una pierna a cada lado"></svg>
    <div class="vg-f" role="group" aria-label="Partes del golpe">${FASES.map(([t],i)=>`<button type="button" data-f="${i}" aria-pressed="${i===fase}">${t}</button>`).join('')}</div><p class="vg-x" aria-live="polite">${FASES[fase][1]}</p>
    <button type="button" class="vg-go" id="vgV" style="margin-top:6px">Ver el golpe</button>
    <h3>Lo que más se nota</h3><ul class="vg-l">${CLAVES.map(([a,b])=>`<li><div><b>${a}</b><small>${b}</small></div></li>`).join('')}</ul>
    <h3>Te eliminan por</h3><ul class="vg-l">${FUERA.map(x=>`<li><div>${x}</div></li>`).join('')}</ul><p class="vg-nt">Pegar fuera de la placa no elimina. Hay un solo intento y el sentido lo elige el tribunal.</p>
    <h3>La del examen no es la tuya</h3><p class="vg-k" style="margin-top:6px">La viga pesa unos 100 kg y lleva 1 cm de caucho en cada punta. La de entrenar, con miles de golpes, suele correr más. En octubre de 2026 la maza fue la peor nota de los 263 aprobados: 6,30 de media y ningún 10.</p>${fuentes()}`}
  const fuentes=()=>`<details class="fu"><summary>De dónde sale</summary><p class="vg-nt" style="margin:0 0 6px">La prueba y las notas, de las bases del 18/12/2026 (BOAM 10.276, anexo IV).</p>${FUENTES.map(([t,u])=>`<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}<p class="vg-nt">El peso de la viga y lo que endurece el lastre son cálculos con las medidas de las bases. El plan es una propuesta de entrenamiento, no está probado con opositores.</p></details>`;
  function ataTecnica(){const s=$('.vg-d');let u=PARADA[fase];const pon=v=>{u=v;s.innerHTML=dibujo(v)};pon(u);
    // Hasta la postura elegida se llega siguiendo el golpe, nunca marcha atrás. vueltas: golpes enteros de más.
    const va=(a,vueltas,ms,acaba)=>{para();if(quieto()){pon(a);acaba?.();return}const de=u,l=((a-de)%1+1)%1+vueltas,t0=performance.now(),paso=t=>{if(!aqui()||tab!=='tecnica')return;const k=Math.min(1,(t-t0)/(ms*Math.max(l,.15)));pon((de+l*k)%1);if(k<1)raf=requestAnimationFrame(paso);else{pon(a);acaba?.()}};raf=requestAnimationFrame(paso)};
    $$('[data-f]').forEach(b=>b.onclick=()=>{fase=+b.dataset.f;$$('[data-f]').forEach((x,i)=>x.setAttribute('aria-pressed',i===fase));$('.vg-x').textContent=FASES[fase][1];va(PARADA[fase],0,1900)});
    $('#vgV').onclick=()=>va(PARADA[fase],4,1300)}

  // ----- Plan
  function plan(){const b=bloqueDe(V.s);
    return `<div class="vg-s"><button type="button" data-s="-1" aria-label="Semana anterior"${V.s===1?' disabled':''}>${SVG('M15 5l-7 7 7 7')}</button><div aria-live="polite">${b.n}<small>Semana ${V.s} de 12</small></div><button type="button" data-s="1" aria-label="Semana siguiente"${V.s===12?' disabled':''}>${SVG('M9 5l7 7-7 7')}</button></div>
    <p class="vg-k" style="margin-top:12px">${b.que}</p><p class="vg-k" style="margin-bottom:18px">${avisoSemana(V.s)}</p>
    <div class="ses">${b.s.map(([t,E],i)=>{const ya=V.he[V.s+'-'+i];return `<details${!ya&&b.s.findIndex((_,j)=>!V.he[V.s+'-'+j])===i?' open':''}><summary${ya?' class="ok"':''}>${t}</summary><ul class="vg-l">${E.map(([n,d,p])=>`<li><div><b>${n}</b>${p?`<small>${p}</small>`:''}</div><span class="d">${d}</span></li>`).join('')}</ul><button type="button" class="he" data-h="${i}">${ya?'Quitar de hechas':'Hecha'}</button></details>`}).join('')}</div>
    <h3>Cómo encajarlo</h3><ul class="vg-l"><li><div><b>Un día libre entre sesión y sesión</b><small>Nunca la maza al día siguiente del peso muerto</small></div></li><li><div><b>Antes de la maza, 10 minutos</b><small>Cadera, hombros y muñecas, y tres series de 5 golpes cada vez más fuertes</small></div></li><li><div><b>Si no tienes viga</b><small>Una rueda de camión tumbada en suelo liso, con 20 kg encima, y el mismo golpe entre las piernas. Cada dos semanas, una viga de verdad</small></div></li><li><div><b>Siempre con gafas, guantes y botas</b><small>Pueden saltar trozos de caucho y de óxido</small></div></li></ul>
    <p class="vg-nt">Si te duele la espalda al golpear, o el dolor baja por la pierna, para y que te vea un médico o un fisio.</p>${fuentes()}`}
  function ataPlan(){$$('[data-s]').forEach(b=>b.onclick=()=>{V.s=Math.min(12,Math.max(1,V.s+ +b.dataset.s));guarda();pinta();($(`[data-s="${b.dataset.s}"]:not(:disabled)`)||$('[data-s]:not(:disabled)')).focus({preventScroll:true})});
    $$('[data-h]').forEach(b=>b.onclick=()=>{const k=V.s+'-'+b.dataset.h;if(V.he[k])delete V.he[k];else{V.he[k]=1;if(V.s<12&&[0,1,2].every(i=>V.he[V.s+'-'+i])){V.s++;scrollTo(0,0)}}guarda();pinta()})}
  return {abrir}}
