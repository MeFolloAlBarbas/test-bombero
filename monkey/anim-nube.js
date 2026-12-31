// La enjambrazón según el manual de la Comunidad (tema 30, p. 12 a 14): se posan cerca, las exploradoras informan y viajan en nube hasta el sitio definitivo.
import {ease,mez,flujo} from './anim-ascenso.js?v=1';
import {colmena} from './anim-enjambre.js?v=1';
export const titulo='La enjambrazón';
export const fluye='111111';
export const pasos=[['Falta sitio','Buen tiempo y mucha comida: la población crece y no cabe. La «barba» puede ser un aviso.'],['Crían reinas nuevas','Van en celdas especiales, las {r:realeras}. Las que se marchan se llenan el buche de {a:miel}.'],['Sale el enjambre','La {r:reina} vieja se va con la mitad de la colonia. Se posan cerca, en forma de racimo.'],['Las exploradoras informan','Vuelven al racimo y cuentan qué sitio han encontrado con la {z:danza del ocho}.'],['Viajan en una nube','No van agrupadas. El sitio suele estar a 400 metros como mucho, aunque a veces a kilómetros.'],['La casa nueva','Hacen panales y la {r:reina} pone huevos. En la colmena vieja, otra reina.']];
const A='#f4d35e',Z='#9fc3e8',R='#f08fa8',B='#dfe7e5',N=88,az=i=>{const s=Math.sin(i*127.1)*43758.5;return s-Math.floor(s);},n=v=>v.toFixed(1);
const PIQ=[100,176],RAMA=[142,88],NUBE=[166,48],HUECO=[227,117];
// Dónde está cada abeja que se va: barba, racimo, nube y casa nueva
const barba=i=>[97+az(i)*13+(i%3)*2,168+az(i+50)*24-Math.abs(az(i)-.5)*8];
const racimo=i=>{const k=i/N;return[RAMA[0]+(az(i+9)*2-1)*16*Math.sin(Math.PI*Math.min(1,.22+k*.8)),RAMA[1]+3+k*44];};
const nube=i=>{const a=i*2.4,r=Math.sqrt((i+.5)/N);return[NUBE[0]+Math.cos(a)*r*46,NUBE[1]+Math.sin(a)*r*25];};
const casa=i=>[HUECO[0]-17+az(i+20)*34,HUECO[1]-6+az(i+31)*13];
const pasa=(p,k,via)=>{const q=[(1-k)*(1-k),2*k*(1-k),k*k];return[0,1].map(j=>q[0]*p[0][j]+q[1]*via[j]+q[2]*p[1][j]);};
export const est=t=>{const pos=i=>{const re=az(i+3)*.3,k2=ease((t-1.1-re)/.6),k3=ease((t-3.05-re)/.6),k4=ease((t-4.05-re)/.6);
    return k4>0?pasa([nube(i),casa(i)],k4,[222,70]):k3>0?mez(racimo(i),nube(i),k3):k2>0?pasa([barba(i),racimo(i)],k2,[122,70]):barba(i);};
  let q=mez([52,152],PIQ,ease((t-1.05)/.25));q=t>1.3?pasa([q,[RAMA[0],RAMA[1]+22]],ease((t-1.3)/.55),[122,70]):q;q=mez(q,NUBE,ease((t-3.15)/.6));if(t>4.1)q=pasa([NUBE,HUECO],ease((t-4.1)/.6),[222,70]);
  return{pos,q,celda:ease((t-.1)/.6),va:ease((t-2.05)/.4)-ease((t-2.5)/.35),ocho:ease((t-2.8)/.2)*(1-ease((t-3)/.2)),vuelo:ease((t-1.05)/.2)*(1-ease((t-1.8)/.2))+ease((t-3.05)/.4)*(1-ease((t-4.6)/.4)),panal:ease((t-4.6)/.4),nueva:ease((t-4.5)/.4)};};
const tx=(x,y,c,s,o=1,a='middle')=>o<.02?'':`<text x="${x}" y="${y}" fill="${c}" text-anchor="${a}" opacity="${o.toFixed(2)}">${s}</text>`;
export const dibuja=t=>{const e=est(t),f=(t+flujo.n)*9,abeja=(p,c=A,r=2)=>`<circle cx="${n(p[0])}" cy="${n(p[1])}" r="${r}" fill="${c}"/>`,ver=(a,b)=>ease((t-a)/.2)*(1-ease((t-b)/.2));
  const reina=([x,y],o=1)=>`<ellipse cx="${n(x)}" cy="${n(y)}" rx="6.500" ry="3.200" fill="${R}" stroke="#0b100f" opacity="${o.toFixed(2)}"/>`;
  const ab=Array.from({length:N},(_,i)=>{const p=e.pos(i),w=.5+3.2*e.vuelo;return abeja([p[0]+Math.sin(f*(.7+az(i))+i*5)*w,p[1]+Math.cos(f*(.6+az(i+4))+i*3)*w]);}).join('');
  // Las exploradoras salen del racimo, miran tres sitios y vuelven
  const de=[RAMA[0]+8,RAMA[1]+18],exp=e.va<.01?'':[[196,34],[HUECO[0]-20,HUECO[1]],[186,168]].map(v=>{const p=mez(de,v,e.va);return `<path d="M${de.map(n).join(' ')}L${p.map(n).join(' ')}" stroke="${Z}" stroke-width="1.300" stroke-dasharray="2 4"/>${abeja(p,Z,3)}`;}).join('');
  // La danza: un ocho sobre el racimo
  const oc=a=>[RAMA[0]+Math.sin(a)*15,RAMA[1]+24+Math.sin(2*a)*8];let d='';for(let i=0;i<=40;i++)d+=(i?'L':'M')+oc(i*Math.PI/20).map(n).join(' ');
  const celdillas=[0,1,2].map(i=>`<path d="M${HUECO[0]-13+i*11} ${HUECO[1]-8}v${n(13*e.panal)}" stroke="${A}" stroke-width="6" opacity="${(.55*e.panal).toFixed(2)}"/>`).join('');
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Cómo se divide una colonia de abejas" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <rect y="194" width="260" height="6" fill="#2f3a2c"/><path d="M172 196C174 160 171 130 175 84" fill="none" stroke="#6b5140" stroke-width="9" stroke-linecap="round"/><path d="M174 98C164 88 150 86 128 88" fill="none" stroke="#6b5140" stroke-width="5" stroke-linecap="round"/><circle cx="178" cy="82" r="12" fill="#33452f"/><circle cx="188" cy="90" r="9" fill="#33452f"/>
  <path d="M203 104H252V194H203Z" fill="#2b383b" stroke="#6d7c81" stroke-width="2"/><path d="M196 105L227.500 80L259 105Z" fill="#46555a"/><rect x="207" y="108" width="41" height="19" rx="1.500" fill="#141a1b" stroke="#aebbb9" stroke-width="1.600"/><path d="M210 128H245V160H210Z" fill="#20323f" stroke="#6d7c81" stroke-width="1.500"/><path d="M227.500 128V160" stroke="#6d7c81" stroke-width="1.500"/>
  ${colmena(e.celda)}${celdillas}${e.nueva>.01?reina([66,150],e.nueva):''}${exp}${ab}${reina(e.q)}
  ${e.ocho>.02?`<g opacity="${e.ocho.toFixed(2)}"><path d="${d}" fill="none" stroke="#0b100f" stroke-width="5"/><path d="${d}" fill="none" stroke="${Z}" stroke-width="1.600"/>${abeja(oc(f*.35),Z,3.4)}</g>`:''}
  ${tx(53,101,B,'Colmena')}${tx(124,184,A,'Barba',1-ease((t-1)/.15),'start')}${tx(104,150,R,'Realeras',ver(.6,1),'start')}${ver(.6,1)>.02?`<path d="M101 150Q90 158 83 172" fill="none" stroke="${R}" opacity="${ver(.6,1).toFixed(2)}"/>`:''}
  ${tx(142,77,A,'Racimo',ver(1.8,2.1))}${tx(146,32,Z,'Exploradoras',ver(2.25,2.6))}${tx(162,77,Z,'Danza del ocho',e.ocho,'end')}${tx(NUBE[0],16,A,'Nube',ver(3.7,4.05))}
  ${tx(227,74,B,'Sitio nuevo',ver(4.6,9))}${tx(104,152,R,'Otra reina',ver(4.7,9),'start')}${ver(4.7,9)>.02?`<path d="M101 149H74" stroke="${R}" opacity="${ver(4.7,9).toFixed(2)}"/>`:''}</svg>`;};
