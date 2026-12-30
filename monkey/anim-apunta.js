// Apuntalamiento con pies derechos y su orden. Manual de Consolidación de estructuras, «Apuntalamiento»: se coloca, se pone en carga y después se arriostra.
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Apuntalar un forjado';
export const pasos=[['¿Dónde apoyar?','El forjado de arriba falla. Su carga tiene que llegar a un elemento que resista.'],['El durmiente, abajo','Recoge la carga de los {a:pies derechos} y la reparte. Se empieza por la planta inferior.'],['Pies derechos y sopanda','Los {a:pies derechos}, a plomo. Encima, la {z:sopanda} reparte la carga entre ellos.'],['Puesta en carga','Un par de {r:cuñas} contrapuestas aprieta cada {a:pie derecho} contra el forjado.'],['Al final, se arriostra','Las riostras en diagonal unen las cabezas: el apeo no se deforma, ni vuelca, ni se desplaza.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',B='#dfe7e5',X=[99,193],L=40,H=16,P=4;
export const est=t=>{const abre=1-ease((t-2.15)/.7),cun=13*abre,alto=H+P-(H-P)*cun/L;   // las cuñas, al juntarse, suben el pie derecho
  return{dur:ease(t/.8),pie:ease((t-1)/.5),sop:ease((t-1.45)/.5),pon:ease((t-1.7)/.3),cun,sube:alto,r1:ease((t-3)/.45),r2:ease((t-3.45)/.45),carga:ease((t-2.8)/.2)};};
const n=v=>v.toFixed(1),tx=(x,y,c,s,o=1,a='middle')=>o<.02?'':`<text x="${x}" y="${y}" fill="${c}" text-anchor="${a}" opacity="${o.toFixed(2)}">${s}</text>`;
const fl=(x,y,a,l,c,o)=>o<.02?'':`<path transform="translate(${n(x)} ${n(y)}) rotate(${a})" d="M0 0H${l}m-5 -4.500l5 4.500l-5 4.500" fill="none" stroke="${c}" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" opacity="${o.toFixed(2)}"/>`;
const veta=(x,y,w)=>`<path d="M${x+5} ${y+4}H${x+w-14}M${x+22} ${y+8}H${x+w-5}" stroke="#0b100f" stroke-opacity=".22" stroke-width="1"/>`;
export const dibuja=t=>{const e=est(t),SU=170,base=SU-12,largo=89,cab=base-e.sube-largo,lad=(i,k)=>(i?1:-1)*(1-k)*130;   // cab: dónde queda la cabeza del pie derecho
  const cuna=x=>{const q=e.cun/2,o=e.pon;return `<g opacity="${o.toFixed(2)}"><path d="M${n(x-L/2-q)} ${base}h${L}v${-P}L${n(x-L/2-q)} ${base-H}Z" fill="${R}"/><path d="M${n(x+L/2+q)} ${n(base-e.sube)}h${-L}v${P}L${n(x+L/2+q)} ${n(base-e.sube+H)}Z" fill="#d06f89"/></g>`;};
  const ria=(a,b,k)=>k<.01?'':`<path d="M${a} ${n(cab+9)}L${n(a+(b-a)*k)} ${n(cab+9+(base-42-cab)*k)}" stroke="${B}" stroke-width="6"/><circle cx="${a}" cy="${n(cab+9)}" r="1.600" fill="#46555a"/>${k>.98?`<circle cx="${b}" cy="${n(base-33)}" r="1.600" fill="#46555a"/>`:''}`;
  const cl=e.carga,ce=1-ease((t-1)/.35);
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Montaje de un apuntalamiento" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <rect y="14" width="260" height="22" fill="#6d7c81"/><path d="M133 36l-4 -6l4 -5l-3 -5" fill="none" stroke="#0b100f" stroke-width="2"/><rect y="${SU}" width="260" height="30" fill="#46555a"/>
  ${tx(8,29,'#0b100f','Forjado dañado',1,'start')}${tx(130,195,B,'Forjado o suelo que resiste')}
  ${[60,130,200].map(x=>fl(x,42,90,24,B,ce)).join('')}${tx(130,84,B,'Carga',ce)}${[60,130,200].map(x=>fl(x,130,90,20,'#6d7c81',ce)).join('')}
  <g transform="translate(${n(-250*(1-e.dur))} 0)"><rect x="65" y="${base}" width="162" height="12" rx="1.500" fill="${C}"/>${veta(65,base,162)}</g>
  <g transform="translate(${n(250*(1-e.sop))} 0)"><rect x="65" y="${n(cab-12)}" width="162" height="12" rx="1.500" fill="${Z}"/>${veta(65,cab-12,162)}</g>
  ${X.map((x,i)=>`<g transform="translate(${n(lad(i,e.pie))} 0)"><rect x="${x-9}" y="${n(cab)}" width="18" height="${largo}" rx="1.500" fill="${A}"/><path d="M${x-3} ${n(cab+6)}v78M${x+4} ${n(cab+14)}v74" stroke="#0b100f" stroke-opacity=".2"/></g>`).join('')}${X.map(cuna).join('')}
  ${ria(X[0],X[1],e.r1)}${ria(X[1],X[0],e.r2)}
  ${tx(60,base+9,C,'Durmiente',ease((t-.7)/.3),'end')}${tx(60,n(cab-1.500),Z,'Sopanda',ease((t-1.8)/.2),'end')}${tx(82,100,A,'Pie',ease((t-1.4)/.3),'end')}${tx(82,114,A,'derecho',ease((t-1.4)/.3),'end')}
  ${tx(146,n(base-26),R,'Cuñas',ease((t-1.85)/.15)*(1-ease((t-3)/.2)))}${tx(209,106,B,'Riostras',ease((t-3.3)/.3),'start')}
  ${X.map(x=>{const o=ease((t-2)/.2)*(1-ease((t-3)/.2));return fl(x-46,base-5,0,16,R,o)+fl(x+46,base-10,180,16,R,o);}).join("")}
  ${X.map(x=>fl(x,cab+16,90,46,'#4a3a08',cl*(1-ease((t-3)/.3)))+fl(x,171,90,9,B,cl)).join('')}</svg>`;};
