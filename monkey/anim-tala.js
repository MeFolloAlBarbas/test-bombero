// Tala de un árbol: corte de dirección, corte de tala y charnela que hace de bisagra. Manual de arbolado, «Tipos de corte de tala».
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Cortes para talar un árbol';
export const pasos=[['¿Hacia dónde cae?','Lo decide el {c:corte de dirección}: va en el lado hacia el que queremos que caiga.'],['Corte de dirección','Primero el oblicuo, a 45º; después el horizontal, hasta juntarse. Como mucho, 1/4 del diámetro.'],['Corte de tala','En el lado opuesto, horizontal y algo por encima del vértice. Sin acabarlo: queda la {a:charnela}.'],['La charnela hace de bisagra','Al caer, la {a:charnela} se dobla y guía el tronco hacia el {c:corte de dirección}.']];
const A='#f4d35e',C='#eda46a',Z='#9fc3e8',M='#aebbb9',n=v=>v.toFixed(1),D=48,V=-24,CH=-14.4;   // radio, vértice del corte (1/4) y charnela (10 %)
// ob, ho: cortes oblicuo y horizontal. cu: la cuña que sale. ta: corte de tala. g: grados que ha caído.
export const est=t=>({ob:ease((t-.1)/.32),ho:ease((t-.46)/.26),cu:ease((t-.76)/.24),ta:ease((t-1.2)/.7),g:43*Math.max(0,(t-2.15)/.85)**1.8});
// La espada de la motosierra: la punta en (x,y), viene desde el ángulo a
const sierra=(x,y,a,o=1)=>o<=0?'':`<g transform="translate(${n(x)} ${n(y)}) rotate(${a})${a?' scale(1 -1)':''}" opacity="${n(o)}"><path d="M3 0H66" stroke="${M}" stroke-width="7" stroke-linecap="round"/><path d="M3 0H66" stroke="#46555a" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 5"/><rect x="62" y="-13" width="38" height="24" rx="6" fill="#6d7c81"/><path d="M70 -13V-22H90V-13" fill="none" stroke="#dfe7e5" stroke-width="4" stroke-linejoin="round"/></g>`;
export const dibuja=t=>{const e=est(t),VE=V-D,py=-2.500,px=(V+CH)/2;
  const gi=(x,y)=>{const a=-e.g*Math.PI/180,u=x-px,v=y-py;return n(px+u*Math.cos(a)-v*Math.sin(a))+' '+n(py+u*Math.sin(a)+v*Math.cos(a));},vet=(x,y0,y1)=>`<path d="M${x} ${y0}V${y1}" stroke="#8a6748" stroke-width="1.400"/>`;
  // Lo de arriba: gira sobre la charnela
  const alto=`<path d="M${-D} -250H${D}V${e.ta>0?-5:.6}H${n(D-(D-CH)*e.ta)}V.6H${V}L${-D} ${-(D+V)}Z" fill="#b58a63"/><path d="M${-D} -250V${-(D+V)}M${D} -250V${e.ta>0?-5:.6}" stroke="#5a4333" stroke-width="6"/>${vet(-30,-250,-7)+[-8,12,30].map(x=>vet(x,-250,e.ta>0?-6:1)).join('')}`;
  const cu=e.cu<1?`<g transform="translate(${n(-46*e.cu)} ${n(14*e.cu*e.cu)}) rotate(${n(-24*e.cu)} ${-D} 0)" opacity="${n(1-ease((e.cu-.6)/.4))}"><path d="M${-D} ${-(D+V)}L${V} 0H${-D}Z" fill="#b58a63" stroke="#b58a63"/><path d="M${-D} ${-(D+V)}L${V} 0H${-D}Z" fill="${C}" fill-opacity="${n(e.ob)}"/><path d="M${-D} ${-(D+V)}V0" stroke="#5a4333" stroke-width="6"/></g>`:'';
  const os=t<.44?1:1-(t-.44)*20;
  return `<svg viewBox="-130 -118 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <path d="M-130 66H130V82H-130Z" fill="#241d18"/><path d="M-130 66H130" stroke="#5a4a3c" stroke-width="2"/>
  <path d="M${-D} 0H${D}V44Q${D+4} 60 ${D+16} 67H${-D-16}Q${-D-4} 60 ${-D} 44Z" fill="#b58a63"/><path d="M${-D} 0V44Q${-D-4} 60 ${-D-16} 67M${D} ${e.ta>0?0:-5}V44Q${D+4} 60 ${D+16} 67" stroke="#5a4333" stroke-width="6" fill="none"/>${[-30,-8,12,30].map(x=>vet(x,1,58)).join('')}
  ${e.ta>0?`<path d="M${D+4} -2.500H${n(D-(D-CH)*e.ta)}" stroke="#0b100f" stroke-width="5"/>`:''}
  <g transform="rotate(${n(-e.g)} ${px} ${py})">${alto}</g>${e.ta>.55?`<path d="M${V} 1.500H${CH}L${gi(CH,-6)}L${gi(V,-6)}Z" fill="${A}" opacity="${n(ease((e.ta-.55)/.4))}"/>`:''}${cu}
  ${e.ob<=0?`<path d="M${-D} -40V8" stroke="#5a4333" stroke-width="6"/><path d="M${-D+3} -26H-22V2H${-D+3}Z" fill="#b58a63"/>${vet(-30,-28,3)}`:''}${e.ob>0&&e.cu<=0?`<path d="M${-D-4} ${-(D+V)-4}L${n(-D+(D+V)*e.ob)} ${n(-(D+V)*(1-e.ob))}" stroke="#0b100f" stroke-width="3"/>`:''}${e.ho>0&&e.cu<=0?`<path d="M${-D-4} 0H${n(-D+(D+V)*e.ho)}" stroke="#0b100f" stroke-width="3"/>`:''}
  ${t>.02&&os>0?sierra(-D+(D+V)*e.ob-6*(1-e.ob),-(D+V)*(1-e.ob)-6*(1-e.ob),-135,Math.min(os,t*12)):''}${t>.42&&t<.82?sierra(-D+(D+V)*e.ho-8*(1-e.ho),0,180,Math.min((t-.42)*20,(.82-t)*14,1)):''}${t>1.08&&t<2.2?sierra(D+8-(D+8-CH)*e.ta,-2.500,0,Math.min((t-1.08)*10,(2.2-t)*7,1)):''}
  <g opacity="${n(1-ease((t-2)/.3))}"><path d="M-82 -84H-116m8 -7l-8 7l8 7" stroke="${C}" stroke-width="3.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="-122" y="-98" fill="${C}">Caída</text></g>
  ${t>.9?`<g opacity="${n(ease((t-.92)/.08)*(1-ease((t-2.02)/.2)))}"><text x="-126" y="-22" fill="${C}">Corte de</text><text x="-126" y="-8" fill="${C}">dirección</text></g>`:''}
  ${t>1.85?`<g opacity="${n(ease((t-1.88)/.12))}"><path d="M${px} 3V26H-56" fill="none" stroke="${A}"/><text x="-60" y="30" text-anchor="end" fill="${A}">Charnela</text></g>`:''}
  ${t>1.85?`<text x="58" y="26" fill="#dfe7e5" opacity="${n(ease((t-1.88)/.12))}">Corte de tala</text>`:''}</svg>`;};
