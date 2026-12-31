// Pistón de tiro indirecto, 2:1. Comunidad, tema 31, p. 7 y 8.
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Pistón de tiro indirecto, 2:1';
export const pasos=[['El pistón empuja una polea','Los {a:cables} van de un punto fijo a la {c:cabina} y pasan por la {r:polea} del {z:pistón}.'],['El pistón sube 1 metro','La {c:cabina} sube 2 metros a la vez: el doble.'],['Por qué el doble','La {r:polea} sube 1 metro, y además pasa 1 metro de {a:cable} al lado del punto fijo.'],['Otro metro más','Siempre igual: por cada metro del {z:pistón}, 2 de la {c:cabina}. Es la relación 2:1.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',B='#dfe7e5',G='#6d7c81',M=26,SU=184,n=v=>v.toFixed(1),PX=112,RP=13;
// p: metros que ha subido el pistón. El cable no estira: la cabina sube 2p
export const est=t=>({p:ease(t)+ease(t-2),exp:ease((t-1.1)/.4)*(1-ease((t-2)/.25)),med:ease((t-.7)/.3)});
export const dibuja=t=>{const e=est(t),yp=122-M*e.p,yc=142-2*M*e.p,xa=PX-RP,xb=PX+RP,tx=(x,y,c,q,o=1,a='middle')=>o<.02?'':`<text x="${x}" y="${n(y)}" fill="${c}" text-anchor="${a}" opacity="${o.toFixed(2)}">${q}</text>`;
  const regla=(x,y0,c,q)=>{let s=`<path d="M${x} ${y0}V${y0-M*q}" stroke="${G}" stroke-width="1.400"/>`;for(let i=0;i<=q;i++)s+=`<path d="M${x-4} ${y0-M*i}h8" stroke="${c}" stroke-width="1.800"/>`+(i?`<text x="${x+(x<100?-8:8)}" y="${y0-M*i+4}" fill="${c}" text-anchor="${x<100?'end':'start'}">${i} m</text>`:'');return s;};
  const sub=(x,y0,y1,c)=>Math.abs(y1-y0)<1?'':`<path d="M${x} ${y0}V${n(y1)}" stroke="${c}" stroke-width="4"/><circle cx="${x}" cy="${n(y1)}" r="4" fill="${c}"/>`;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Pistón con polea que sube la cabina el doble" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <path d="M60 6V${SU}H204V6" fill="none" stroke="#46555a" stroke-width="3"/><path d="M144 10V${SU}M190 10V${SU}" stroke="#2f3b3e" stroke-width="3"/>
  <rect x="${PX-6}" y="140" width="12" height="${SU-140}" fill="#33413f" stroke="${G}" stroke-width="1.500"/><rect x="${PX-3.5}" y="${n(yp)}" width="7" height="${n(SU-8-yp)}" fill="#5c7890" stroke="${Z}" stroke-width="1.300"/>
  <path d="M${xa} ${SU-10}V${n(yp)}A${RP} ${RP} 0 0 1 ${xb} ${n(yp)}V${n(yc+36)}H146" fill="none" stroke="${A}" stroke-width="2.800"/>
  ${e.exp>.02?`<g opacity="${e.exp.toFixed(2)}" stroke="#fff" stroke-width="5" stroke-linecap="round"><path d="M${xa} ${n(yp)}V${n(yp+M)}"/></g>`:''}
  <circle cx="${PX}" cy="${n(yp)}" r="${RP-2}" fill="#3a2028" stroke="${R}" stroke-width="3"/><path d="M-7 0H7M0 -7V7" stroke="${R}" stroke-width="2" transform="translate(${PX} ${n(yp)}) rotate(${n(e.p*M/RP*57.3)})"/>
  <path d="M${xa-7} ${SU-9}h14l-3 9h-8z" fill="${B}"/><rect x="146" y="${n(yc)}" width="42" height="40" rx="3" fill="#3b2a1d" stroke="${C}" stroke-width="2.400"/><text x="167" y="${n(yc+24)}" text-anchor="middle" fill="${C}" font-size="11">Cabina</text>
  ${regla(48,122,Z,2)}${sub(48,122,yp,Z)}${regla(216,142,C,4)}${sub(216,142,yc,C)}
  ${tx(6,150,Z,'Pistón',1,'start')}${tx(56,196,B,'Punto fijo',1,'start')}${tx(PX,yp-18,R,'Polea',1-e.exp)}${tx(90,yp+M/2+4,'#fff','+1 m',e.exp,'end')}${tx(214,160,C,'Sube',1,'start')}</svg>`;};
