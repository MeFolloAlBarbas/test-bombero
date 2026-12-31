// La viga (Pedro, 31/12/2026): la prueba 9 de las físicas, desplazamiento de carga con maza, como una ficha técnica. Nada que rellenar ni que guardar (Pedro, 14:41).
// La prueba y las medidas salen de las bases del 18/12/2026 (BOAM 10.276, anexo IV). Las láminas están a escala: 1 unidad = 1 cm.
// Con kilos encima, el avance de un golpe baja con el cuadrado de la masa: viga de unos 100 kg y maza de 5. Con la velocidad, sube con el cuadrado.
export const masDura=kg=>Math.round((((105+kg)/105)**2-1)*100);
// Lo que hay que ganar en velocidad para compensar el avance que se come el caucho.
export const compensa=p=>Math.round((1/Math.sqrt(1-p/100)-1)*100);
export const BAREMO=[[5,40,52],[6,36,46.8],[7,32,41.6],[8,28,36.4],[9,24,31.2],[10,20,26]];

// Cada parte: nombre, clave, error, cómo se corrige y qué trabaja.
const FASES=[
  ['Colócate','La cara de la viga, a la altura de tus talones. Ahí la maza pasa por lo más bajo del arco y pega plana.','Tener la viga delante de las punteras: la maza llega pronto y pega de canto.','Dobla por la cadera, no por la espalda. Los bomberos con experiencia tiran así, y la columna sufre menos.','Femorales y lumbares, sujetando'],
  ['Sube','Estira la cadera y la maza sube con ella, solo hasta el hombro. La mano de abajo no se mueve; la de arriba resbala un palmo.','Levantarla por encima de la cabeza, como para un único golpe enorme. Con tantos golpes, pierdes el ritmo y te vacías.','Corta arriba y baja sin parar. Que la suba la cadera, no los hombros.','Glúteos y espalda alta'],
  ['Golpea','Cadera atrás y tronco abajo a la vez. La maza llega a la placa en su punto más rápido.','Tirar solo de brazos, o frenar justo antes de pegar.','Apunta 20 cm por detrás de la placa y suelta el aire en cada golpe.','Dorsales, abdomen y tríceps'],
  ['Sigue','La viga va primero y tú detrás. Da el paso cuando la cara haya pasado tus talones.','Dar un paso en cada golpe, o empujar la viga con la maza: eso es arrastrar, y elimina.','Despega la maza en cuanto oigas el golpe y súbela mientras colocas los pies.','Antebrazos y glúteos']];

// Plan de 12 semanas en tres bloques. Cada sesión: nombre, descanso entre series y ejercicios (nombre, dosis, para qué).
export const BLOQUES=[
  {n:'Fuerza',que:'Más fuerza en cadera, espalda y manos. Con la maza, solo técnica.',s:[
    ['Día 1 · Cadera y tirón','3 min',[['Peso muerto','4 × 5','El gesto del golpe, con peso'],['Dominadas con lastre','4 × 5','Tiran de la maza hacia abajo'],['Press de banca','3 × 6','En una prueba casi igual, quien hacía más repeticiones tardaba menos'],['Paseo del granjero','4 × 30 m','Que la mano no se abra']]],
    ['Día 2 · Maza','90 s',[['Golpes sueltos','8 × 6','Que todos suenen secos. Si falla uno, para y colócate'],['Viga entera','1 × 200 cm','Sin prisa y grabada de lado']]],
    ['Día 3 · Postura','2 min',[['Sentadilla búlgara','3 × 8 por pierna','Sostiene la posición'],['Remo con barra','4 × 8','Sube la maza'],['Pullover en polea','3 × 10','Brazos casi rectos, como al bajar'],['Rueda abdominal','3 × 8','Une cadera y brazos']]]]},
  {n:'Velocidad',que:'La misma fuerza, más deprisa. Es lo que más avance da en cada golpe.',s:[
    ['Día 1 · Potencia','3 min',[['Peso muerto','4 × 3','Pesado y subiendo rápido'],['Swing con pesa rusa','5 × 6','Con 16 kg, los glúteos llegan al 76 % de su máximo'],['Dominadas con lastre','4 × 3','Subiendo rápido'],['Press de banca','3 × 4','Subiendo rápido']]],
    ['Día 2 · Maza','3 a 5 min',[['5 golpes con 6 kg, 5 con 4 kg y 5 con 5 kg','4 rondas','En béisbol, alternar bates pesados y ligeros sube la velocidad del golpe'],['Golpes seguidos, sin parar arriba','4 × 20 s','Recorrido corto y el mismo ritmo de principio a fin'],['Viga entera','2 × 200 cm','A tope']]],
    ['Día 3 · Lanzar y saltar','2 min',[['Balón medicinal contra el suelo','5 × 5','De 4 o 5 kg, lo más fuerte que puedas'],['Salto al cajón','4 × 4','Extensión rápida de cadera'],['Pullover en polea','3 × 8','Mantiene el tirón'],['Paseo del granjero','4 × 20 m','Más pesado que en el bloque anterior']]]]},
  {n:'Viga dura',que:'Peor viga que la del examen, y cansado. Para que ese día no te sorprenda nada.',s:[
    ['Día 1 · Mantener','3 min',[['Peso muerto','3 × 3','La fuerza se mantiene con poco'],['Dominadas con lastre','3 × 3','Igual'],['Swing con pesa rusa','3 × 6','La velocidad de la cadera']]],
    ['Día 2 · Con lastre','3 a 5 min',[['Viga con caucho y 10 kg encima','2 × 200 cm','Átalos bien, en el centro'],['Viga con caucho y 20 kg encima','2 × 100 cm','Para antes si pierdes la postura'],['Golpes seguidos contra una rueda','3 × 40 s','Lo que dura la prueba en el límite. El ritmo no baja']]],
    ['Día 3 · Como el examen','5 min',[['Los 10 sacos de la prueba 8','1 vez','En el examen van justo antes'],['Viga entera, con todo el equipo','1 × 200 cm','Un solo intento, como ese día'],['Viga entera','2 × 200 cm','La técnica, ya cansado']]]]}];

const FUERA=[['Tiempo','Más de 40 s (hombres) o 52 s (mujeres)'],['Distancia','No llegar a 200 cm'],['Arrastre','Mover la viga empujando con la maza o con el cuerpo'],['Maza al suelo','Perder el contacto de las dos manos con el mango']];
const DIA=[
  ['Lleva tu maza','Cabeza de 5 kg y mango a tu gusto, sin tocar el del fabricante. La misma con la que has entrenado.'],
  ['Decide antes lo de los tablones','Puedes pedir que los quiten. Si eres alto y te doblas mucho, sin ellos el centro de la placa te queda unos 7 cm más arriba.'],
  ['Los dos primeros golpes, para coger el sitio','La viga aún está delante y avanzan menos. No te desesperes ni cambies el gesto.'],
  ['Vigila la marca, no el reloj','El tiempo se para cuando dices «fin». Si dudas, un golpe más: cuesta algo más de un segundo; quedarte corto, la oposición.'],
  ['Cuenta con una viga lenta','Si avanza poco, no levantes más la maza: mismo ritmo y baja más rápido. Y no mires cómo les va a los demás: el caucho no está igual para todos.']];
const FUENTES=[
  ['Notas de los 263 aprobados de 2026','https://s4straining.com/notas-fisicas-bomberos-ayuntamiento-madrid-2025/'],
  ['Un opositor cuenta su maza de octubre de 2026 (vídeo)','https://www.youtube.com/watch?v=TTeJ5PMC4p0'],
  ['La técnica en la prueba de los bomberos de EE. UU. (vídeo, en inglés)','https://www.youtube.com/watch?v=3lx6h7To34M'],
  ['Forma física y tiempo con la maza en 89 aspirantes (estudio)','https://pmc.ncbi.nlm.nih.gov/articles/PMC8625752/'],
  ['Cómo cuidan la espalda los bomberos al empujar y tirar (estudio)','https://backfitpro.com/medical-scientific-articles/2006/[114]Lett,K.(2006)Pushing-and-pulling-Personal-mechanics-influence-spine-loads[Ergonomics].pdf'],
  ['Músculos y carga lumbar en el swing con pesa rusa (estudio)','https://www.semanticscholar.org/paper/Kettlebell-Swing,-Snatch,-and-Bottoms-Up-Carry:-and-McGill-Marshall/c9f9b6f774741584868c5252f65387ba3a49a9ec'],
  ['Qué entrenamiento sube la velocidad del golpe (revisión)','https://doi.org/10.1177/17479541251397649']];

const NOCHE='--pan:#41698c;--pan2:#2f4f6c;--bot:#8b8f91;--ace:#8d9da2;--ace2:#66767b;--gu:#b9c6c7';
const CSS=`.vg{position:relative;max-width:720px;margin:0 auto;font:16px/1.5 var(--bt);--piel:#d9a27e;--pan:#24405a;--pan2:#1a3046;--cam:#c9532f;--cam2:#a84325;--cam3:#dd6c48;--bot:#2a2a2a;--ace:#7c8b90;--ace2:#5f6d72;--mad:#c99c62;--cas:#e9b93a;--gu:#3b4a4c}:root[data-theme=dark] .vg{${NOCHE}}
.vg h2{margin:0;padding:8px 52px 0 0;font:500 clamp(26px,7vw,34px)/1.12 var(--bt);letter-spacing:-.015em}.vg button{font-family:var(--bt);cursor:pointer;touch-action:manipulation}
.vg-n{display:flex;gap:4px;margin:18px 0 22px;padding:4px;border:1px solid var(--line);border-radius:999px;background:var(--surf)}.vg-n button{flex:1;min-height:44px;border:0;border-radius:999px;background:none;color:var(--mut);font-size:16px;font-weight:600}.vg-n [aria-selected=true]{background:var(--nvac);color:var(--bg)}
.vg h3{margin:40px 0 0;font:600 21px/1.2 var(--bt);letter-spacing:-.01em;text-transform:none}.vg h3+p{margin:6px 0 14px;color:var(--mut)}
.vg-lam{position:relative;border:1px solid var(--line);border-radius:20px;overflow:hidden;background:var(--surf)}.vg-lam svg{display:block;width:100%;height:auto}.vg-lam text{font:500 11px var(--bt);fill:var(--ink)}.vg-lam .gr text{font-size:13.5px}.vg-lam .q{stroke:var(--line);stroke-width:.5;opacity:.55}.vg-lam .c{fill:none;stroke:var(--nvac);stroke-width:1}.vg-lam .p{fill:var(--nvac)}.vg-lam .t{fill:var(--nvac);font-weight:600}
.vg-pl{position:absolute;left:10px;top:10px;display:grid;place-items:center;width:48px;height:48px;border:0;border-radius:50%;background:var(--nvac);color:var(--bg)}.vg-pl svg{width:22px;height:22px;margin-left:3px}
.vg-f{display:grid;grid-template-columns:repeat(var(--n,4),1fr);margin:4px 0 0;border-bottom:1px solid var(--line)}.vg-f button{min-height:48px;padding:0 2px;border:0;border-radius:0;background:none;color:var(--mut);font-size:16px}.vg-f [aria-pressed=true]{color:var(--ink);font-weight:600;box-shadow:inset 0 -2px var(--nvac)}
.vg-t{margin:0}.vg-t>div{display:grid;grid-template-columns:104px 1fr;gap:14px;padding:12px 0;border-bottom:1px solid var(--line)}.vg-t dt{color:var(--mut)}.vg-t dd{margin:0}.vg-t .cl dd{font-size:18px;line-height:1.4}
.vg-2{display:grid;grid-template-columns:1fr 1fr;gap:12px}.vg-2 p{margin:8px 2px 0;font-size:15px;line-height:1.35;color:var(--mut)}.vg-2 b{display:block;color:var(--ink);font-weight:600}
.vg-b{margin:0 0 26px;padding:0;list-style:none}.vg-b li{display:grid;grid-template-columns:112px 1fr 56px;align-items:center;gap:12px;min-height:38px}.vg-b i{display:block;height:14px;border-radius:0 7px 7px 0;background:var(--nvac)}.vg-b b{font:700 23px/1 var(--bc);text-align:right;font-variant-numeric:tabular-nums}
.vg-w{display:grid;grid-template-columns:repeat(12,1fr);gap:3px;margin:16px 0 0}.vg-w i{height:26px;border-radius:4px;background:var(--line)}.vg-w .on{background:var(--nvac)}.vg-w .on.d{background:color-mix(in srgb,var(--nvac) 42%,var(--bg))}.vg-w+p{display:flex;justify-content:space-between;margin:4px 0 0;font-size:14.5px;color:var(--mut)}
.vg-s{margin:24px 0 0}.vg-s h4{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin:0;padding-bottom:8px;border-bottom:1px solid var(--ink);font:600 17px/1.25 var(--bt);letter-spacing:0;text-transform:none}.vg-s h4 small{font-size:14.5px;font-weight:400;color:var(--mut)}
.vg-l{margin:0;padding:0;list-style:none}.vg-l li{display:flex;align-items:center;gap:16px;padding:10px 0;border-bottom:1px solid var(--line)}.vg-l div{flex:1;min-width:0}.vg-l b{font-weight:600}.vg-l small{display:block;font-size:15px;line-height:1.4;color:var(--mut)}.vg-l span{flex:none;max-width:42%;text-align:right;font:700 20px/1.1 var(--bc);font-variant-numeric:tabular-nums}
.vg-m{width:100%;table-layout:fixed;border-collapse:collapse;font-variant-numeric:tabular-nums}.vg-m th,.vg-m td{padding:9px 2px;border-bottom:1px solid var(--line);text-align:right;font-size:15px}.vg-m th:first-child{width:25%;text-align:left;font-weight:400;color:var(--mut)}.vg-m thead th{font:700 23px/1 var(--bc);color:var(--ink)}.vg-m thead th:first-child{font:400 15px var(--bt);color:var(--mut)}
.vg-r{position:relative;height:8px;margin:44px 0 8px;border-radius:4px;background:linear-gradient(90deg,var(--card),var(--nvac))}.vg-r i{position:absolute;top:-6px;left:26%;width:3px;height:20px;border-radius:2px;background:var(--ink)}.vg-r span{position:absolute;bottom:18px;left:26%;transform:translateX(-26%);font-size:15px;white-space:nowrap}.vg-r+p{display:flex;justify-content:space-between;margin:0;font-size:14.5px;color:var(--mut)}
.vg-nt{margin:18px 0 0;font-size:15px;color:var(--mut)}.vg details{margin:36px 0 0;padding:0;border:0;border-top:1px solid var(--line);border-radius:0;background:none}.vg summary{display:flex;align-items:center;min-height:52px;padding:0;color:var(--mut);font:500 15.5px var(--bt);cursor:pointer;list-style:none}.vg summary::-webkit-details-marker{display:none}.vg summary::after{content:'';width:8px;height:8px;margin:0 6px 4px auto;border:solid;border-width:0 2px 2px 0;transform:rotate(45deg)}.vg details[open]>summary::after{transform:rotate(-135deg);margin-bottom:-4px}.vg details a{display:flex;align-items:center;min-height:44px;color:var(--nvac);font-size:15.5px;line-height:1.3}
@media(min-width:700px){.vg-lam text{font-size:8.5px}.vg-lam .gr text{font-size:9.5px}}
@media(max-width:360px){.vg-t>div{grid-template-columns:84px 1fr}.vg-b li{grid-template-columns:88px 1fr 56px}.vg-m th,.vg-m td{font-size:13.5px}.vg-f button{font-size:15px}}`;

// ----- El dibujo: 1 unidad = 1 cm. Una persona de 1,75 m de lado; la viga se va hacia atrás, entre las piernas.
// Cada postura: cadera, hombro, mano del final del mango, ángulo del mango y cuánto ha resbalado la otra mano.
// Recorrido corto (Pedro, 31/12, 14:48): son muchísimos golpes, la maza no pasa del hombro y la mano de arriba resbala solo un palmo.
const POSE={golpe:[180,142,205,95,203,146,92.5,13],pasa:[179,142,204,95,200,147,97,13],vuelve:[184,139,207,93,222,134,42,18],alto:[189,135,204,87,229,119,-36,24],baja:[184,139,207,93,229,125,20,18]};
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
// Por dónde va la cabeza de la maza.
const cabeza=u=>{const [,,,,x,y,a]=postura(u).p,r=a*Math.PI/180;return [x+Math.cos(r)*72,y+Math.sin(r)*72]};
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

// Cotas de cada parte. e: rótulo en dos líneas y línea hasta lo que señala.
const e=(x,y,a,b,px,py,der)=>`<text x="${x}" y="${y}">${a}<tspan x="${x}" dy="13">${b}</tspan></text><path class="c" d="M${der?x-4:x} ${y+(der?2:18)}${der?'':`h${Math.max(a.length,b.length)*4.6}`}L${px} ${py}"/><circle class="p" cx="${px}" cy="${py}" r="2.2"/>`;
const maza=(u,o)=>{const [x,y]=cabeza(u),a=postura(u).p[6];return `<g opacity="${o}" transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})"><rect x="-3.700" y="-8.500" width="7.400" height="17" rx="1.300" fill="none" stroke="var(--nvac)" stroke-width="1.200"/></g>`};
const arco=()=>{let d='';for(let u=.62;u<1;u+=.01){const [x,y]=cabeza(u);d+=(d?'L':'M')+f1(x)+' '+f1(y)}return d};
const COTAS=[
  ()=>`<path class="c" stroke-dasharray="4 3" d="M190.500 168V236"/>${e(58,150,'Cara de la viga,','a la altura del talón',188,200)}${e(58,78,'Espalda larga,','cadera atrás',178,122)}`,
  ()=>`${e(58,110,'La cadera','empuja',179,136)}<text x="226" y="30">Hasta el hombro,<tspan x="226" dy="13">no más</tspan></text><path class="c" d="M268 48L282 65"/><circle class="p" cx="282" cy="65" r="2.2"/>${e(268,142,'Resbala','un palmo',250,107,1)}${e(246,182,'Fija','',230,122,1)}`,
  ()=>`<path class="c" stroke-dasharray="4 3" d="${arco()}"/>${[.62,.70,.76,.80,.90,.95].map((u,i)=>maza(u,.35+i*.1)).join('')}${e(58,110,'Cadera atrás,','tronco abajo',176,140)}`,
  ()=>`${e(58,150,'Primero,','la viga',120,203)}${e(258,203,'Después,','el pie',216,226,1)}`];
const PARADA=[.999,.62,.84,.32];   // dónde se queda el dibujo en cada parte: al pegar, arriba, bajando y con la viga ya pasada
let papel='';for(let x=50;x<=330;x+=10)papel+=`M${x} 0V250`;for(let y=6;y<250;y+=10)papel+=`M50 ${y}H330`;

// Las dos formas de llegar a la placa, de cerca.
const contacto=mal=>`<svg viewBox="0 0 160 130" aria-hidden="true"><rect x="0" y="20" width="44" height="90" fill="var(--ace)"/><rect x="44" y="20" width="10" height="90" fill="var(--ace2)"/><rect x="54" y="20" width="4" height="90" fill="var(--bot)"/><g transform="translate(${mal?'59 45':'59 65'}) rotate(${mal?-24:0})"><rect x="0" y="${mal?0:-16}" width="66" height="32" rx="3" fill="var(--ace2)"/><rect x="27" y="${mal?-60:-90}" width="12" height="${mal?60:74}" fill="var(--mad)"/></g>${mal?'<circle cx="59" cy="45" r="6" fill="none" stroke="var(--kol)" stroke-width="2.500"/>':'<path d="M59 49V81" stroke="var(--okl)" stroke-width="4" stroke-linecap="round"/>'}</svg>`;
// El mismo golpe contra acero y contra caucho: lo que rebota la maza y lo que avanza la viga.
const rebote=blando=>`<svg viewBox="0 0 160 112" aria-hidden="true"><path d="M0 92H160" stroke="var(--ace2)" stroke-width="6"/><rect x="0" y="40" width="${blando?66:58}" height="49" fill="var(--ace)"/><rect x="${blando?66:58}" y="40" width="7" height="49" fill="var(--ace2)"/>${blando?'<path fill="var(--bot)" d="M73 40h9v13q-6 11 0 22v14h-9z"/><rect x="79" y="52" width="32" height="24" rx="3" fill="var(--ace2)"/>':'<rect x="94" y="52" width="32" height="24" rx="3" fill="var(--ace2)"/><path class="c" stroke-width="2" d="M70 64H86"/><path class="p" d="M92 64l-9-5v10z"/>'}<path class="c" d="M${blando?40:52} 26H${blando?28:14}"/><path class="p" d="M${blando?21:7} 26l9-4.500v9z"/></svg>`;
// La viga de frente, con las medidas de las bases: a la izquierda, el pie sobre el tablón; a la derecha, en el suelo.
export function seccion(){const X=c=>f1(180+c*3.3),Y=c=>f1(158-c*3.3),R=(a,b,c,d,f,m='')=>`<rect x="${X(a)}" y="${Y(d)}" width="${f1((b-a)*3.3)}" height="${f1((d-c)*3.3)}" fill="var(--${f})" ${m}/>`;
  const bota=(c,h)=>R(c-4.500,c+4.500,h+9,h+30,'pan')+`<path fill="var(--bot)" d="M${X(c-5.5)} ${Y(h)}V${Y(h+8)}Q${X(c-5.5)} ${Y(h+12)} ${X(c)} ${Y(h+12)}T${X(c+5.5)} ${Y(h+8)}V${Y(h)}Z"/>`;
  const cota=(x,a,b,t,l)=>`<path class="c" d="M${X(x-1.5)} ${Y(a)}h10M${X(x-1.5)} ${Y(b)}h10M${X(x)} ${Y(a)}V${Y(b)}"/><text class="t" x="${X(x)-(l?6:-9)}" y="${+Y((a+b)/2)+4}" text-anchor="${l?'end':'start'}">${t}</text>`;
  return `<svg class="gr" viewBox="0 0 360 196" role="img" aria-label="La viga de frente. El centro de la placa queda a unos 12 centímetros del pie con tablón y a 19 sin él">
<path d="M0 158.500H360" stroke="var(--line)" stroke-width="1.500"/>${bota(-26,7)}${bota(26,0)}${R(-36,-16,0,7,'mad')}${R(-15,15,0,1,'ace2')}${R(-15,-13.4,0,10,'ace2')}${R(13.4,15,0,10,'ace2')}${R(-10,10,1,8,'mad')}${R(-11,11,8,30,'ace','rx="1"')}
<path d="M${X(-9)} ${Y(28)}H${X(9)}M${X(0)} ${Y(28)}V${Y(10)}M${X(-9)} ${Y(10)}H${X(9)}" stroke="var(--ace2)" stroke-width="4" fill="none"/>
<path class="c" stroke-dasharray="4 3" d="M${X(-41)} ${Y(19)}H${X(41)}"/><circle cx="180" cy="${Y(19)}" r="6" fill="var(--surf)" stroke="var(--nvac)" stroke-width="2"/><circle class="p" cx="180" cy="${Y(19)}" r="2.200"/>
${cota(-41,7,19,'12 cm',1)}${cota(41,0,19,'19 cm')}<path class="c" d="M${X(-11)} ${Y(33)}H${X(11)}M${X(-11)} ${Y(31.5)}v-10M${X(11)} ${Y(31.5)}v-10"/><text class="t" x="180" y="${Y(35)}" text-anchor="middle">22 cm</text>
<text x="${X(-26)}" y="180" text-anchor="middle">Con tablón</text><text x="${X(26)}" y="180" text-anchor="middle">Sin tablón</text></svg>`}
const recorrido=`<svg class="gr" viewBox="0 0 360 92" role="img" aria-label="La viga, de un metro, avanza 200 centímetros en un carril de tres metros"><rect x="15" y="62" width="330" height="9" fill="var(--ace2)"/><rect x="15" y="34" width="110" height="27" fill="none" stroke="var(--ace)" stroke-dasharray="4 3"/><rect x="235" y="34" width="110" height="27" fill="var(--ace)"/><path class="c" d="M345 18v14M125 18v14M341 22H131"/><path class="p" d="M125 22l9-4v8z"/><text class="t" x="235" y="16" text-anchor="middle">200 cm</text><text x="345" y="86" text-anchor="end">Inicio</text><text x="125" y="86" text-anchor="end">Fin</text></svg>`;
const barras=(L)=>`<ul class="vg-b">${L.map(([t,v,max])=>`<li><span>${t}</span><i style="width:${f1(v/max*100)}%"></i><b>+${v} %</b></li>`).join('')}</ul>`;
const lista=L=>`<ul class="vg-l">${L.map(([a,b,c])=>`<li><div><b>${a}</b>${b?`<small>${b}</small>`:''}</div>${c?`<span>${c}</span>`:''}</li>`).join('')}</ul>`;
const seg=v=>v.toLocaleString('es-ES');

// h: app y cruz (html para salir).
export function crear(h){
  const {app}=h,$=s=>app.querySelector('.vg '+s),$$=s=>app.querySelectorAll('.vg '+s),aqui=()=>location.hash==='#viga'&&!!app.querySelector('.vg'),quieto=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
  let tab='tecnica',fase=0,blo=0,raf=0;const para=()=>{cancelAnimationFrame(raf);raf=0};
  addEventListener('hashchange',()=>{if(location.hash!=='#viga')para()});
  function abrir(){tab='tecnica';fase=blo=0;pinta();scrollTo(0,0)}
  function pinta(){para();
    app.innerHTML=`<style>${CSS}</style><section class="vg">${h.cruz}<h2>La viga</h2><div class="vg-n" role="tablist" aria-label="La viga">${[['tecnica','Técnica'],['entreno','Entreno'],['examen','Examen']].map(([k,t])=>`<button type="button" role="tab" id="vg-${k}" aria-controls="vgP" aria-selected="${tab===k}"${tab===k?'':' tabindex="-1"'}>${t}</button>`).join('')}</div><div id="vgP" role="tabpanel" aria-labelledby="vg-${tab}">${{tecnica,entreno,examen}[tab]()}${tab==='examen'?fuentes():''}</div></section>`;
    const T=[...$$('[role=tab]')];T.forEach((b,i)=>{b.onclick=()=>{tab=b.id.slice(3);pinta();$('#vg-'+tab).focus({preventScroll:true})};b.onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d)T[(i+d+3)%3].click()}});
    if(tab==='tecnica')ataTecnica();if(tab==='entreno')$$('[data-b]').forEach(b=>b.onclick=()=>{blo=+b.dataset.b;pinta();$(`[data-b="${blo}"]`).focus({preventScroll:true})})}
  const ficha=()=>{const [,k,er,co,mu]=FASES[fase];return `<div class="cl"><dt>Clave</dt><dd>${k}</dd></div><div><dt>Error típico</dt><dd>${er}</dd></div><div><dt>Corrección</dt><dd>${co}</dd></div><div><dt>Trabaja</dt><dd>${mu}</dd></div>`};
  const mandos=(L,k,v)=>`<div class="vg-f" style="--n:${L.length}" role="group">${L.map((t,i)=>`<button type="button" data-${k}="${i}" aria-pressed="${i===v}">${t}</button>`).join('')}</div>`;

  function tecnica(){return `<div><div class="vg-lam"><svg class="vg-d" viewBox="50 6 280 236" role="img" aria-label="Una persona golpea la viga con la maza, con una pierna a cada lado"></svg><button type="button" class="vg-pl" aria-label="Ver el golpe entero"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 3.500v17L20 12z"/></svg></button></div>
    <div>${mandos(FASES.map(f=>f[0]),'f',fase)}<dl class="vg-t" aria-live="polite">${ficha()}</dl></div></div>
    <h3>El caucho se come el golpe</h3><p>Es lo que la ha hecho tan dura, y las bases nuevas lo dejan fijo: EPDM de 1 cm en cada punta.</p><div class="vg-2"><div><div class="vg-lam">${rebote()}</div><p><b>Acero</b>La maza rebota: empuja más y te ayuda a subirla</p></div><div><div class="vg-lam">${rebote(1)}</div><p><b>Caucho</b>Se hunde y casi no rebota: menos avance, y los 5 kg los subes tú</p></div></div>
    ${lista([['No esperes el rebote','Súbela con la cadera desde el primer golpe. Quien cuenta con los brazos se vacía a mitad de prueba'],['Pega con toda la cara','De canto, el caucho se hunde en un punto y se traga mucho más'],['Muchos golpes y todos iguales','Recorrido corto y sin parar arriba. Cuenta lo que avanza la viga en cada segundo, no en cada golpe']])}
    <h3>Se compensa con velocidad</h3><p>Cuánto más rápido tienes que bajar la maza para recuperar lo que se come el caucho.</p>${barras([20,33,50].map(p=>['Pierde '+p+' %',compensa(p),41]))}<p class="vg-nt" style="margin-top:-12px">Esa velocidad sale de la cadera al bajar, no de levantar más la maza.</p>
    <h3>Plana, siempre</h3><p>Se oye: plana suena seco; de canto, a roce.</p><div class="vg-2"><div><div class="vg-lam">${contacto()}</div><p><b>Plana</b>Toda la cara empuja y la viga sale recta</p></div><div><div class="vg-lam">${contacto(1)}</div><p><b>De canto</b>La maza gira, la viga se tuerce y roza el carril</p></div></div>
    <h3>La mano de arriba, casi quieta</h3><p>Resbala un palmo, no medio mango como al partir leña.</p>${lista([['Ganas ritmo','Cada subida es más corta y la maza vuelve siempre por el mismo sitio'],['Cuanto más cansado, menos resbala','Si empiezas a fallar la placa, déjala quieta: un golpe plano mueve más que uno fuerte de canto']])}`}
  function ataTecnica(){const s=$('.vg-d');let u=PARADA[fase];const pon=(v,q)=>{u=v;s.innerHTML=`<path class="q" d="${papel}"/>${dibujo(v)}${q?COTAS[fase]():''}`};pon(u,1);
    // Hasta la postura elegida se llega siguiendo el golpe, nunca marcha atrás. vueltas: golpes enteros de más. Las cotas, solo con el dibujo quieto.
    const va=(vueltas,ms)=>{const a=PARADA[fase];para();if(quieto()){pon(a,1);return}const de=u,l=((a-de)%1+1)%1+vueltas,t0=performance.now(),paso=t=>{if(!aqui()||tab!=='tecnica')return;const k=Math.min(1,(t-t0)/(ms*Math.max(l,.15)));if(k<1){pon((de+l*k)%1);raf=requestAnimationFrame(paso)}else pon(a,1)};raf=requestAnimationFrame(paso)};
    $$('[data-f]').forEach(b=>b.onclick=()=>{fase=+b.dataset.f;$$('[data-f]').forEach((x,i)=>x.setAttribute('aria-pressed',i===fase));$('.vg-t').innerHTML=ficha();va(0,1700)});
    $('.vg-pl').onclick=()=>va(6,1000)}

  function entreno(){const b=BLOQUES[blo];
    return `${mandos(BLOQUES.map(b=>b.n),'b',blo)}<div class="vg-w" aria-hidden="true">${Array.from({length:12},(_,i)=>`<i class="${Math.floor(i/4)===blo?'on':''}${i%4===3?' d':''}"></i>`).join('')}</div><p><span>Semanas ${blo*4+1} a ${blo*4+4} de 12</span><span>${blo<2?`La ${blo*4+4}, mitad de series`:'La 12, llegar descansado'}</span></p>
    <p style="margin:16px 0 0;font-size:18px;line-height:1.4">${b.que}</p>${b.s.map(([t,d,E])=>`<div class="vg-s"><h4>${t}<small>Descanso, ${d}</small></h4>${lista(E.map(([n,x,p])=>[n,p,x]))}</div>`).join('')}
    <h3>Entrena con el caucho del examen</h3><p>Es lo primero que hay que conseguir. Sin él, tus tiempos no valen.</p>${lista([['Plancha de EPDM de 1 cm','Dureza de 60 a 70 Shore A y 22 × 22 cm. Se vende por metros en tiendas de goma industrial'],['Atornillada a la placa','Si se mueve, absorbe más que la del examen'],['Cámbiala cuando se marque','Con muchos golpes se aplasta y la viga vuelve a correr']])}
    <h3>Y hazla más dura todavía</h3><p>Cuánto más dura se vuelve con discos encima.</p>${barras([10,20,30].map(k=>[k+' kg',masDura(k),65]))}
    <h3>Reglas del plan</h3><p>Valen para los tres bloques.</p>${lista([['Deja 2 repeticiones sin hacer','Si te sobran más, sube 2,5 kg la próxima vez'],['Un día libre entre sesiones','La maza, nunca al día siguiente del peso muerto'],['10 minutos antes de la maza','Cadera, hombros y muñecas, y tres series de 5 golpes, cada una más fuerte'],['La última viga a tope, 5 a 7 días antes','Esa semana, los mismos kilos y la mitad de series'],['Si no tienes viga','Una rueda de camión tumbada en suelo liso, con 20 kg encima, y el mismo golpe entre las piernas. Cada dos semanas, una viga de verdad']])}
    <p class="vg-nt">Entrena con gafas, guantes y botas. Si te duele la espalda al golpear, o el dolor baja por la pierna, para y que te vea un médico o un fisio.</p>`}

  function examen(){return `<div class="vg-lam">${recorrido}</div>${lista([['Conjunto de 1 m y unos 100 kg','Perfil HEB 220 sobre un tablón, con 1 cm de caucho en cada punta'],['Maza de 5 kg','El mango, el que quieras'],['Un solo intento','El sentido lo elige el tribunal']])}
    <h3>La nota</h3><p>Segundos para mover la viga 200 cm. Vale un 6 % de la nota final.</p><table class="vg-m"><thead><tr><th scope="col">Nota</th>${BAREMO.map(x=>`<th scope="col">${x[0]}</th>`).join('')}</tr></thead><tbody>${[['Hombres',1],['Mujeres',2]].map(([t,i])=>`<tr><th scope="row">${t}</th>${BAREMO.map(x=>`<td>${seg(x[i])}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <div class="vg-r"><i></i><span>Media de los aprobados en 2026: <b>6,30</b></span></div><p><span>5</span><span>10</span></p><p class="vg-nt" style="margin-top:8px">Fue la peor de todas las pruebas y nadie sacó un 10.</p>
    <h3>Dónde pegar</h3><p>Al centro de la placa. Los tablones de los pies cambian la altura a la que te queda.</p><div class="vg-lam">${seccion()}</div>
    <h3>Ese día</h3><p>La haces justo después de los sacos.</p>${lista(DIA)}
    <h3>Te eliminan por</h3><p>Pegar fuera de la placa no elimina.</p>${lista(FUERA)}`}
  const fuentes=()=>`<details><summary>De dónde sale</summary><p class="vg-nt" style="margin:0 0 6px">La prueba, las medidas y las notas, de las bases del 18/12/2026 (BOAM 10.276, anexo IV).</p>${FUENTES.map(([t,u])=>`<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}<p class="vg-nt">El peso de la viga, las alturas y los porcentajes son cálculos con esas medidas. El plan es una propuesta de entrenamiento: no está probado con opositores.</p></details>`;
  return {abrir}}
