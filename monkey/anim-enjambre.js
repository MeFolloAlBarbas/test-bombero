// Enjambrazón natural. Manual de Himenópteros, 4.4.1: la colonia crece, se queda sin sitio y se divide en dos.
import {ease,mez} from './anim-ascenso.js?v=1';
export const titulo='La enjambrazón';
export const pasos=[['Falta sitio','Primavera: {a:miel} y {c:cría} llenan el panal. En la piquera cuelgan «barbas» de abejas ociosas.'],['Se prepara la salida','Unos 10 días antes hacen {r:celdas realeras}. Las {z:exploradoras} buscan un sitio nuevo.'],['Sale el enjambre','La {r:reina} más vieja sale con muchas obreras. Suben en círculos, como un tornado.'],['Vuelan como una cometa','En la cabeza, la parte con más abejas, viaja la {r:reina}.'],['Se posa en racimo','Descansan alrededor de la {r:reina}. De una colonia han salido dos.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',B='#dfe7e5',N=92,az=i=>{const s=Math.sin(i*127.1)*43758.5;return s-Math.floor(s);};
const PIQ=[100,176],RAMA=[212,70];
// Dónde está cada abeja que se va: barba, tornado, cometa y racimo
const barba=i=>[97+az(i)*13+(i%3)*2,168+az(i+50)*24-Math.abs(az(i)-.5)*8];
const tornado=(i,g)=>{const h=i/N,a=i*2.4+g*7,r=7+34*h;return[128+Math.cos(a)*r,168-112*h+Math.sin(a)*r*.3];};
const cabeza=[176,58],cometa=i=>{if(i<N*.6){const a=i*2.4,r=3+16*Math.sqrt(i/(N*.6));return[cabeza[0]+Math.cos(a)*r,cabeza[1]+Math.sin(a)*r*.8];}const k=(i-N*.6)/(N*.4);return[cabeza[0]-20-k*66,cabeza[1]+8+k*30+(az(i)-.5)*(17-k*9)];};
const racimo=i=>{const k=i/N,y=k*46,w=17*Math.sin(Math.PI*Math.min(1,.22+k*.8));return[RAMA[0]+(az(i+9)*2-1)*w,RAMA[1]+3+y];};
export const est=t=>{const pos=i=>{const re=az(i+3)*.35;let p=barba(i);const k2=ease((t-1.05-re)/.6),k3=ease((t-2-re*.7)/.75),k4=ease((t-3-re*.7)/.75);
    if(k2>0)p=mez(p,tornado(i,Math.min(t,3)-2),k2);if(k3>0)p=mez(p,cometa(i),k3);if(k4>0)p=mez(p,racimo(i),k4);return p;};
  // La reina vieja: sale del panal por la piquera
  let q=[52,152];const s=ease((t-1.1)/.3),u=ease((t-1.4)/.6);q=mez(q,PIQ,s);q=mez(q,[128,112],u);q=mez(q,cabeza,ease((t-2.1)/.7));q=mez(q,[RAMA[0],RAMA[1]+22],ease((t-3.1)/.7));
  return{pos,q,celda:ease((t-.1)/.5),nueva:ease((t-3.4)/.4),exp:ease((t-.15)/.3)*(1-ease((t-1.1)/.25)),vuelo:ease((t-1)/.3),posado:ease((t-3.7)/.3)};};
const n=v=>v.toFixed(1),tx=(x,y,c,s,o=1,a='middle')=>o<.02?'':`<text x="${x}" y="${y}" fill="${c}" text-anchor="${a}" opacity="${o.toFixed(2)}">${s}</text>`;
const punto=(p,c=A,r=2)=>`<circle cx="${n(p[0])}" cy="${n(p[1])}" r="${r}" fill="${c}"/>`;
// La colmena por dentro. celda: cuánto han crecido las realeras
export const colmena=celda=>{let miel='',cria='';for(let f=0;f<8;f++)for(let c=0;c<10;c++){const x=19+c*7.4+(f%2)*3.700,y=124+f*6.400;if(x>89)continue;const d=Math.hypot((x-52)/30,(y-158)/19);const h=`M${n(x-3)} ${n(y-1.700)}l3 -1.700l3 1.700v3.400l-3 1.700l-3 -1.700z`;d<1?cria+=h:miel+=h;}
  const celdas=[24,40,64,80].map(x=>`<path d="M${x-3.500} 174h7l-1 ${n(9*celda)}q-2.500 ${n(3.500*celda)} -5 0z" fill="${R}"/>`).join('');
  const dentro=Array.from({length:16},(_,i)=>punto([20+az(i+70)*66,126+az(i+90)*46],'#fff3b0',1.8)).join('');
  return `<rect x="8" y="108" width="90" height="7" rx="1.500" fill="#aebbb9"/><path d="M12 115H94V170M94 183V190H12V115" fill="#1a1512" stroke="#8b7355" stroke-width="4"/><rect x="15" y="118" width="77" height="56" fill="#3b2c17"/><path d="${miel}" fill="${A}"/><path d="${cria}" fill="${C}"/>${celdas}${dentro}`;};
export const dibuja=t=>{const e=est(t),abeja=punto;
  const reina=([x,y],o=1)=>`<g transform="translate(${n(x)} ${n(y)})" opacity="${o.toFixed(2)}"><ellipse rx="6.500" ry="3.200" fill="${R}" stroke="#0b100f" stroke-width="1"/></g>`;
  const via=[[150,120,205,60],[140,150,226,112],[126,110,150,60]],exp=via.map((v,j)=>{const k=ease((t-.2-j*.1)/.6),P=u=>[(1-u)*(1-u)*PIQ[0]+2*u*(1-u)*v[0]+u*u*v[2],(1-u)*(1-u)*PIQ[1]+2*u*(1-u)*v[1]+u*u*v[3]];let d='';for(let i=0;i<=14;i++)d+=(i?'L':'M')+P(k*i/14).map(n).join(' ');return `<path d="${d}" fill="none" stroke="${Z}" stroke-width="1.300" stroke-dasharray="2 4"/>${abeja(P(k),Z,3)}`;}).join('');
  const ab=Array.from({length:N},(_,i)=>{const p=e.pos(i),w=e.vuelo*(1-e.posado)*Math.sin(Math.PI*2*t);return abeja([p[0]+Math.sin(i*5)*3*w,p[1]+Math.cos(i*3)*3*w]);}).join('');
  const ver=(a,b)=>ease((t-a)/.25)*(1-ease((t-b)/.25));
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Cómo se divide una colonia de abejas" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <rect y="194" width="260" height="6" fill="#2f3a2c"/><path d="M232 196C236 150 234 110 240 40" fill="none" stroke="#6b5140" stroke-width="13" stroke-linecap="round"/><path d="M238 82C228 68 214 66 190 68" fill="none" stroke="#6b5140" stroke-width="6" stroke-linecap="round"/>${[[236,52,17],[252,66,15],[251,46,14]].map(c=>`<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}" fill="#33452f"/>`).join('')}
  ${colmena(e.celda)}
  ${e.nueva>.01?reina([66,150],e.nueva):''}${e.exp>.02?`<g opacity="${e.exp.toFixed(2)}">${exp}</g>`:''}${ab}${reina(e.q)}
  ${tx(53,101,B,'Colmena')}${tx(126,196,B,'Barbas',1-ease((t-1)/.2),'start').replace('y="196"','y="184"')}${tx(100,150,B,'Piquera',1-ease((t-.1)/.3),'start')}
  ${tx(8,72,R,'Celdas realeras',ver(.5,1.1),'start')}${e.celda*ver(.5,1.1)>.02?`<path d="M20 77C2 110 2 178 20 179" fill="none" stroke="${R}" stroke-width="1" opacity="${ver(.5,1.1).toFixed(2)}"/>`:''}${tx(150,42,Z,'Exploradoras',ver(.5,1.1))}
  ${tx(120,34,R,'Reina vieja',ver(1.7,2.15))}${tx(170,28,R,'Reina, en la cabeza',ver(2.7,3.1)).replace('x="170"','x="160"')}${tx(182,104,A,'Racimo',ver(3.7,9),'end')}${tx(104,152,R,'Reina nueva',ver(3.7,9),'start')}${ver(3.7,9)>.02?`<path d="M101 149H74" stroke="${R}" opacity="${ver(3.7,9).toFixed(2)}"/>`:''}</svg>`;};
