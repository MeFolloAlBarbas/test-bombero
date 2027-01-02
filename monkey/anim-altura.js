// Altura de los anclajes (nota de Pedro, 2/1/2027). NTP 1.109, «Altura de los anclajes»: alta por la cuerda y el peto; baja, sobre elementos estructurales, por el efecto palanca.
import {ease,mez} from './anim-ascenso.js?v=1';
export const titulo='Altura de los anclajes';
export const pasos=[['Anclaje bajo: cuesta salir','La {a:cuerda} se dobla mucho sobre el {z:peto} y aprieta fuerte en ese punto.'],['Alto: se entra mejor','Por encima de la cabeza, el {c:ángulo} se abre: entras mejor y el {z:peto} sufre menos.'],['Pero alto hace palanca','En un elemento estructural, cuanto más arriba tiras, más sufre el anclaje.'],['Ahí, lo más bajo posible','Con el anclaje abajo, la {c:palanca} es corta y resiste mejor.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#ff8b7a',G='#dfe7e5',n=v=>v.toFixed(1);
// y: altura del anclaje junto al peto. h: altura del anclaje en el pilar. b: qué escena se ve.
export const est=t=>({y:112-84*ease((t-.1)/.8),b:ease((t-1.1)/.3),h:106-78*(1-ease((t-2.1)/.75)),tira:ease((t-1.45)/.45)});
const flecha=(x,y,dx,dy,c,w=3)=>{const l=Math.hypot(dx,dy),u=dx/l,v=dy/l,X=x+dx,Y=y+dy;return `<path d="M${n(x)} ${n(y)}L${n(X)} ${n(Y)}M${n(X-7*u-5*v)} ${n(Y-7*v+5*u)}L${n(X)} ${n(Y)}L${n(X-7*u+5*v)} ${n(Y-7*v-5*u)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;};
const anclaje=(x,y)=>`<circle cx="${n(x)}" cy="${n(y)}" r="6" fill="#0b100f" stroke="${G}" stroke-width="3"/>`;
const suelo=x=>`<path d="M0 132H${x}V200H0Z" fill="#202b2e"/><path d="M0 132H${x}" stroke="#6d7c81" stroke-width="3"/>`;
const borde=e=>{const P=[176,100],a=Math.atan2(e.y-P[1],78-P[0]),r=24,g=Math.round((Math.PI*2-((a+Math.PI*2)%(Math.PI*2))+Math.PI/2)*180/Math.PI)%360,f=2*Math.cos((g>180?360-g:g)*Math.PI/360);
  return `${suelo(176)}<path d="M164 100H176V200H164Z" fill="#46555a" stroke="${Z}" stroke-width="1.500"/><path d="M78 132V18" stroke="#46555a" stroke-width="8" stroke-linecap="round"/>
  <g><path d="M26 130L29 101L37 130" fill="none" stroke="#4b6470" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M30 99V80" stroke="#5f7f8b" stroke-width="13" stroke-linecap="round"/><path d="M31 80L38 92L45 97" fill="none" stroke="#6d8f9c" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/><circle cx="31" cy="64" r="7" fill="#d8a88a"/><path d="M22 63a9 9.500 0 0 1 18 0z" fill="#e9efee"/></g>
  <path d="M14 53H92" stroke="${G}" stroke-opacity=".45" stroke-width="1.200" stroke-dasharray="3 4"/>
  <path d="M${P[0]} ${P[1]}L${n(P[0]+r*Math.cos(a))} ${n(P[1]+r*Math.sin(a))}A${r} ${r} 0 0 0 ${P[0]} ${P[1]+r}Z" fill="${C}" fill-opacity=".38" stroke="${C}" stroke-width="1.500"/>
  <path d="M78 ${n(e.y)}L${P[0]+1} ${P[1]-1}V200" fill="none" stroke="${A}" stroke-width="3" stroke-linejoin="round"/>${anclaje(78,e.y)}
  ${flecha(P[0]+12+30*(f-.6),P[1]-10-26*(f-.6),-30*(f-.6),26*(f-.6),R,2+2.5*(f-.6))}
  <text x="8" y="47" fill="${G}">Cabeza</text><text x="90" y="${n(e.y>90?e.y+15:e.y+1)}" fill="${G}">Anclaje</text><text x="158" y="150" text-anchor="end" fill="${Z}">Peto</text><text x="186" y="168" fill="${A}">Cuerda</text><text x="186" y="128" fill="${C}">Ángulo</text><text x="${n(P[0]+16+30*(f-.6))}" y="${n(P[1]-14-26*(f-.6))}" fill="${R}">Aprieta</text>`;};
const pilar=e=>{const B=132,L=B-e.h,d=e.tira*L*L/620,x0=96,tx=y=>{const k=(B-y)/108;return d*(L/104)*k*k*.9;},X=x0+tx(e.h),top=x0+tx(24),s=e.tira*L/104;
  return `${suelo(260)}<path d="M${x0} ${B}Q${x0} 82 ${n(top)} 24" fill="none" stroke="#8b989b" stroke-width="15"/>
  <path d="M${x0-11} ${B}H${x0+11}" stroke="${R}" stroke-width="${n(3+5*s)}" stroke-linecap="round" opacity="${n(.25+.75*s)}"/>${s>.45?`<path d="M${x0-9} ${B-2}l5 -8l-3 -6M${x0-15} ${B-12}l-6 -5M${x0-17} ${B-3}h-8" fill="none" stroke="${R}" stroke-width="2.200" stroke-linecap="round" opacity="${n((s-.45)/.5)}"/>`:''}
  ${flecha(X+6,e.h,24+46*e.tira,0,A,3.2)}${anclaje(X,e.h)}
  <path d="M52 ${B}V${n(e.h)}M46 ${B}H58M46 ${n(e.h)}H58" stroke="${C}" stroke-width="2.600" stroke-linecap="round"/>
  <text x="45" y="${n((B+e.h)/2+4)}" text-anchor="end" fill="${C}">Palanca</text><text x="${n(X+12)}" y="${n(e.h-10)}" fill="${A}">Tira la cuerda</text><text x="${x0+18}" y="152" fill="${R}" opacity="${n(s>.5?1:.0)}">Aquí sufre</text><path d="M${x0} 168V138" stroke="${G}" stroke-width="1"/><text x="${x0}" y="182" text-anchor="middle" fill="${G}">Elemento estructural</text>`;};
export const dibuja=t=>{const e=est(t);return `<svg viewBox="0 0 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">${e.b<1?`<g opacity="${n(1-e.b)}">${borde(e)}</g>`:''}${e.b>0?`<g opacity="${n(e.b)}">${pilar(e)}</g>`:''}</svg>`;};
