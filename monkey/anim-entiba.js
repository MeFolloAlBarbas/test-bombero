// Entibación de una zanja, trabajando desde arriba. Manual de Consolidación de estructuras, 5.4.1. Sección de la zanja; no está a escala.
import {ease} from './anim-ascenso.js?v=1';
import {depie} from './anim-libera.js?v=1';
export const titulo='Entibar una zanja desde arriba';
export const pasos=[['Medir desde arriba','Nadie baja. Desde unos tablones se mide: el {a:alto} de las velas y el {c:largo} de los codales.'],['Las velas','Las {a:velas} van en vertical, contra las paredes. Se siguen colocando desde arriba.'],['El primer larguero, arriba','El {z:larguero} apoya en las {a:velas} y lleva las {r:cuñas} con el ángulo recto hacia abajo.'],['El codal entra solo','Sus puntas tienen el mismo ángulo que las {r:cuñas}: el peso del {c:codal} lo aprieta.'],['De arriba abajo','{z:Larguero} y {c:codal}, y luego el siguiente. No se entra hasta que la zanja esté asegurada.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',B='#dfe7e5',G='#aebbb9',I=88,D=172,SU=80,FO=188,NI=[92,124,156],n=v=>v.toFixed(1);
export const est=t=>({med:ease(t<.01?1:1-(t-.05)/.25),ve:ease((t-.3)/.6),la:[ease((t-1.3)/.6),ease((t-3.3)/.22),ease((t-3.66)/.18)],co:[ease((t-2.15)/.65),ease((t-3.5)/.18),ease((t-3.82)/.18)],z:ease((t-1)/.4)-ease((t-3)/.3)});
export const dibuja=t=>{const e=est(t),s=1+1.15*e.z,cy=100+(99-100)*e.z,P=(x,y)=>[130+(x-130)*s,100+(y-cy)*s],
  tx=(x,y,c,q,o=1,a='middle')=>o<.02?'':`<text x="${n(x)}" y="${n(y)}" fill="${c}" text-anchor="${a}" opacity="${Math.min(1,o).toFixed(2)}">${q}</text>`,fl=(x,y,g,l,c)=>`<path transform="translate(${x} ${y}) rotate(${g})" d="M1 0H${l-1}M6 -4L1 0L6 4M${l-6} -4L${l-1} 0L${l-6} 4" fill="none" stroke="${c}" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>`;
  const vela=(x,q)=>{const y=-116*(1-e.ve);return `<g opacity="${ease(e.ve*8).toFixed(2)}" transform="translate(${n(q*7*(1-ease(e.ve*3-2)))} ${n(y)})"><rect x="${x}" y="68" width="9" height="118" rx="1" fill="${A}"/><path d="M${x+3} 76V170M${x+6} 90V180" stroke="#0b100f" stroke-opacity=".25"/></g>`;};
  // Larguero visto de punta, con su cuña ya puesta
  const lar=(y,k)=>k<.01?'':`<g transform="translate(0 ${n(-(y+20)*(1-k))})">${[[I+9,1],[D-9,-1]].map(([x,q])=>`<g transform="translate(${n(x+q*5*(1-ease(k*4-3)))} ${y}) scale(${q} 1)"><rect width="9" height="16" fill="${Z}"/><path d="M1.500 1.500L7.500 14.500M7.500 1.500L1.500 14.500" stroke="#28425c" stroke-width="1"/><path d="M9 0V16H17Z" fill="${R}"/><path d="M9 13H12V16" fill="none" stroke="#5e2233" stroke-width=".9"/></g>`).join('')}</g>`;
  const x0=I+18,x1=D-18,cod=(y,k)=>k<.01?'':`<g transform="translate(0 ${n(-(y+20)*(1-k))})"><path d="M${x0} ${y}H${x1}L${x1-8} ${y+16}H${x0+8}Z" fill="${C}"/><path d="M${x0+9} ${y+5}H${x1-14}M${x0+14} ${y+10.500}H${x1-9}" stroke="#0b100f" stroke-opacity=".25"/></g>`;
  const [at,cu,br]=depie([24,-42+6*Math.sin(t*3)],[20,-34],{gu:'#232d2f',inc:3}),m=e.med,z=e.z>.95?1:0,[lx,ly]=P(I+13,NI[0]),q=e.z*2-1,sig=1-2*e.z,fin=ease((t-3.8)/.2);
  const peso=e.co[0]>.98&&t<3.2?`<path d="M130 ${n(P(0,96)[1])}v22m-6 -6l6 6l6 -6" fill="none" stroke="#3d2009" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="${Math.max(0,q).toFixed(2)}"/>`:'';
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Sección de una zanja que se entiba desde arriba" font-family="Barlow,sans-serif" font-size="12" font-weight="500"><g transform="translate(130 100) scale(${s.toFixed(3)}) translate(-130 ${n(-cy)})">
  <path d="M-10 ${SU}H${I}V${FO}H${D}V${SU}H270V210H-10Z" fill="#4a3c30"/><path d="M-10 ${SU}H${I}V${FO}H${D}V${SU}H270" fill="none" stroke="#8a725c" stroke-width="2"/><g fill="#6b5745">${[[20,104],[52,128],[30,160],[66,176],[72,98],[200,100],[236,122],[210,150],[244,172],[190,178]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.400"/>`).join('')}</g>
  <g opacity="${m.toFixed(2)}"><rect x="${I-24}" y="${SU-6}" width="${D-I+48}" height="6" rx="1" fill="${B}"/></g>
  ${vela(I,1)}${vela(D-9,-1)}${NI.map((y,i)=>lar(y,e.la[i])+cod(y,e.co[i])).join('')}
  <g transform="translate(${n(48+30*m)} ${n(SU-6*m)}) scale(.8)">${at}${cu}${br}</g>
  <g opacity="${m.toFixed(2)}">${fl(150,SU+2,90,FO-SU-3,A)}${fl(I+1,SU+18,0,D-I-2,C)}</g></g>${peso}
  ${tx(184,140,A,'Alto',m,'start')}${tx(114,SU+34,C,'Largo',m)}
  ${tx(180,62,A,'Vela',ease((t-.85)/.15)*sig,'start')}
  ${tx(P(D,0)[0]+5,P(0,150)[1]>195?186:170,A,'Vela',q,'start')}${tx(P(I+9,0)[0]+4,ly-6,Z,'Larguero',e.la[0]>.98?q:0,'start')}${tx(lx+14,ly+52,R,'Cuña',e.la[0]>.98?q:0,'start')}${tx(143,ly-6,C,'Codal',e.co[0]>.98?q:0)}
  ${tx(180,NI[0]+12,B,'1.º',fin,'start')}${tx(180,NI[1]+12,B,'2.º',fin,'start')}${tx(180,NI[2]+12,B,'3.º',fin,'start')}</svg>`;};
