// Ascensor eléctrico de adherencia. Manual de Ascensores (2026), 2.1.5 a 2.1.7: polea tractora con canales en V, cables y contrapeso.
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Ascensor de adherencia';
export const pasos=[['Cuelgan de los mismos cables','La {c:cabina} va en un extremo de los {z:cables} y el {a:contrapeso}, en el otro.'],['La polea agarra los cables','Los canales en V de la {r:polea tractora} aprietan los {z:cables}: esa es la adherencia.'],['La cabina sube','El motor gira la {r:polea}: la {c:cabina} sube y el {a:contrapeso} baja lo mismo.'],['La cabina baja','El motor gira al revés: la {c:cabina} baja y el {a:contrapeso} sube.'],['El contrapeso ahorra esfuerzo','Pesa lo que la {c:cabina} vacía más el 40-50 % de la carga: el motor gasta menos.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',G='#aebbb9';
// La polea: centro (PX, PY) y radio RP. La cabina recorre VIA y la polea gira justo lo que corre el cable.
const PX=-14,PY=-60,RP=28,VIA=48;
export const est=t=>{const p=t<2?ease(t-1):t<3?1-ease(t-2):.5*ease(t-3);return{p,cab:42-VIA*p,con:-6+VIA*p,giro:VIA*p/RP*180/Math.PI,lupa:ease((t-.15)/.7)*(1-ease((t-3.1)/.5)),
  sube:ease((t-1)*5)*(1-ease((t-2)*8)),baja:ease((t-2.12)*6)*(1-ease((t-3)*6)),peso:ease((t-3.5)/.5)};};
const fle=(x,y,s,c,o)=>o<.02?'':`<path d="M${x} ${y-9*s}V${y+9*s}M${x-6} ${y+3*s}L${x} ${y+9*s}L${x+6} ${y+3*s}" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`;
export const dibuja=t=>{const e=est(t),xa=PX-RP,xb=PX+RP,cy=e.cab+22,ky=e.con+20,ny=Math.max(48,Math.min(60,ky));
  // La lupa: un corte del borde de la polea, con dos cables metidos en sus canales en V
  const canal=x=>`<circle cx="${x}" cy="-6" r="7.4" fill="${Z}"/><path d="M${x-15} 1.500l6 -3m-4.500 -1.200l4.500 1.200l-1.800 4.200M${x+15} 1.500l-6 -3m4.500 -1.200l-4.500 1.200l1.800 4.200" fill="none" stroke="#fff" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"/>`;
  const radios=[0,60,120].map(g=>`<path d="M${-RP+7} 0H${RP-7}" stroke="#7c4152" stroke-width="4" transform="rotate(${g})"/>`).join('');
  return `<svg viewBox="-128 -98 256 197" role="img" aria-label="Ascensor eléctrico de adherencia" font-family="Barlow,sans-serif" font-size="12" font-weight="500"><defs><clipPath id="tl"><circle cx="86" cy="-3" r="33"/></clipPath></defs>
  <path d="M-72 -18V96M-12 -18V96" stroke="#46555a" stroke-width="3"/><path d="M1 -18V96M27 -18V96" stroke="#46555a" stroke-width="2"/>
  <rect x="${PX-36}" y="-90" width="72" height="56" rx="8" fill="#2b383b" stroke="#46555a"/><path d="M-78 -26H${xa-5}M${xa+5} -26H${xb-5}M${xb+5} -26H34" stroke="#46555a" stroke-width="7"/><path d="M${PX-30} -34h12v5h-12zM${PX+18} -34h12v5h-12z" fill="#6d7c81"/>
  <circle cx="${PX}" cy="${PY}" r="${RP-1}" fill="#3a2028" stroke="${R}" stroke-width="5"/><g transform="translate(${PX} ${PY}) rotate(${e.giro.toFixed(2)})">${radios}<circle r="7" fill="${R}"/><circle cy="-15" r="2.600" fill="#fff"/></g>
  <path d="M${xa} ${e.cab}V${PY}A${RP} ${RP} 0 0 1 ${xb} ${PY}V${e.con}" fill="none" stroke="${Z}" stroke-width="3.400"/>
  <rect x="-68" y="${e.cab}" width="52" height="46" rx="3" fill="#3b2a1d" stroke="${C}" stroke-width="2.400"/><path d="M-42 ${e.cab+4}v38" stroke="${C}" stroke-opacity="${.5*(1-e.peso)*(1-e.sube)*(1-e.baja)}" stroke-width="1.400"/>
  <rect x="4" y="${e.con}" width="20" height="42" rx="2" fill="#5c4a10" stroke="${A}" stroke-width="2.400"/>${e.sube+e.baja<.98?`<path d="M5 ${e.con+11}h18M5 ${e.con+21}h18M5 ${e.con+31}h18" stroke="${A}" stroke-width="1.200" opacity="${1-e.sube-e.baja}"/>`:''}
  ${fle(-42,cy+1,-1,'#fff',e.sube)}${fle(-42,cy+1,1,'#fff',e.baja)}${fle(14,ky+1,1,'#fff',e.sube)}${fle(14,ky+1,-1,'#fff',e.baja)}
  <g opacity="${e.peso}" text-anchor="middle" font-size="11.500" fill="#fff"><text x="-42" y="${cy-1}">100 kg</text><text x="-42" y="${cy+13}">+ 150 kg</text><text x="36" y="${ny+18}" text-anchor="start">250 kg</text></g>
  <g opacity="${e.lupa}"><path d="M${PX+14} ${PY-25}L62 -26" stroke="#dfe7e5" stroke-width="1"/><circle cx="86" cy="-3" r="33" fill="#0b100f"/><g clip-path="url(#tl)"><path d="M50 40V-14H58L70 10L82 -14H90L102 10L114 -14H122V40Z" fill="#7c4152" stroke="${R}" stroke-width="2"/>${canal(70)}${canal(102)}</g><circle cx="86" cy="-3" r="33" fill="none" stroke="#dfe7e5" stroke-width="1.600"/><text x="86" y="-44" text-anchor="middle" fill="${R}">Canales en V</text></g>
  <text fill="${R}"><tspan x="28" y="-76">Polea</tspan><tspan x="28" y="-63">tractora</tspan></text><path d="M${PX+20} -78L24 -74" stroke="${R}" stroke-width=".9"/><text x="-56" y="-66" text-anchor="end" fill="${G}">Motor</text><path d="M-53 -70h5" stroke="${G}" stroke-width=".9"/>
  <text x="-80" y="-4" text-anchor="end" fill="${Z}">Cables</text><path d="M-77 -8H${xa-2}" stroke="${Z}" stroke-width=".9"/>
  <text x="-78" y="${Math.max(16,cy+4)}" text-anchor="end" fill="${C}">Cabina</text><text x="36" y="${ny+4}" fill="${A}">Contrapeso</text><path d="M26 ${Math.min(ny,e.con+38)}L33 ${ny}" stroke="${A}" stroke-width=".9"/></svg>`;};
