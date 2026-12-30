// Anticaídas deslizante (dispositivo de regulación de cuerda tipo A). Manual ANETVA, cap. II, 6.2, y cap. III, 1.3: mecanismo de guía y bloqueo automático.
import {ease,mez} from './anim-ascenso.js?v=1';
import {p,linea,persona,descensor,anti,C,Z,R,A,GRIS,ROJO} from './anim-nudo.js?v=1';
export const titulo='Anticaídas deslizante';
export const pasos=[['Va en la cuerda de seguridad','El {r:anticaídas} va por encima de la cabeza, unido a la anilla esternal o dorsal del arnés.'],['Acompaña al usuario','Baja con él sin que lo toque: el {z:mecanismo de guía} lo lleva libre por la cuerda.'],['Falla la cuerda de trabajo','El cuerpo cae y da un tirón brusco hacia abajo.'],['Se bloquea solo','La {a:leva} aprieta la cuerda y para la caída. Puede deslizar hasta 1 metro.']];
const T=74,S=100;
// t: 0 quieto · 1 ha bajado · 2 se rompe la cuerda y empieza a caer · 3 bloqueado. leva: 0 suelta, 1 apretada
export const est=t=>{const baja=20*ease(t),rompe=ease((t-1.15)/.12),cae=8*ease((t-1.3)/.7)+20*ease((t-2)/.55),y=90+baja+cae;
  // Al caer, el cuerpo estira primero el conector y luego arrastra el aparato
  const an=15+baja+3*ease((t-1.45)/.55)+17*ease((t-2)/.55);return{y,an,rompe,leva:.12*ease((t-1.5)/.5)+.88*ease((t-2)/.6),ten:ease((t-1.45)/.4)};};
export const dibuja=t=>{const e=est(t),ay=e.y,aro=[61,ay],es=[53,ay-31],des=[T,ay-18],roto=e.rompe,cx=192,cy=76;
  const m1=mez([76,ay+16],[84,ay-34],ease((t-1.3)/.5)),m2=mez([72,ay+4],[80,ay-6],ease((t-1.3)/.5)),[at,cu,br]=persona(aro,m1,m2,[83,ay+31],[69,ay+43]),yr=30;
  const cuerda=roto<.02?`<path d="M${T} -20V${(ay-18).toFixed(1)}" stroke="#f3f7f6" stroke-width="3"/><path d="M${T} ${(ay-18).toFixed(1)}V200" stroke="#7d8b89" stroke-width="3"/>`:
   `<path d="M${T} -20V8q1 5 -2 9" fill="none" stroke="#f3f7f6" stroke-width="3"/><path d="M${T-5} 20l2 -4M${T-1} 22v-5M${T+3} 20l-2 -4" stroke="${ROJO}" stroke-width="1.6"/><path d="M${T-4} ${(ay-52).toFixed(1)}q5 6 4 14V200" fill="none" stroke="#7d8b89" stroke-width="3"/>`;
  // Detalle: la cuerda pasa entre la guía y la leva. El conector tira del brazo de la leva
  const g=-58+68*e.leva,marcas=Array.from({length:14},(_,i)=>{const y=-62+((i*12-(e.an-15)*1.8)%168+168)%168-20;return y>-58&&y<58?`<path d="M-15.500 ${y.toFixed(1)}l9 5" stroke="#6d7c81" stroke-width="1.6"/>`:'';}).join('');
  const giro=g*Math.PI/180;
  const det=`<g transform="translate(${cx} ${cy})"><circle r="60" fill="#141d1c" stroke="${R}" stroke-width="1.6"/><clipPath id="lu"><circle r="59"/></clipPath><g clip-path="url(#lu)">
   <rect x="-34" y="-42" width="72" height="80" rx="13" fill="${R}" fill-opacity=".28" stroke="${R}" stroke-width="1.6"/><rect x="-16" y="-62" width="10" height="124" fill="#dfe7e5"/>${marcas}
   <rect x="-26" y="-30" width="9" height="56" rx="4" fill="${Z}"/>
   <g transform="translate(14 8) rotate(${g.toFixed(1)})"><path d="M-9.800 13.700C-19 13.500 -23 2 -15.500 -7C-11 -11.500 -4 -10 2 -7L31 -5a5.500 5.500 0 0 1 0 11L6 8C1 12 -3 14 -9.800 13.700Z" fill="${A}"/><circle r="3.600" fill="#5c4a10"/><circle cx="31" cy=".5" r="2.800" fill="#5c4a10"/></g>
   </g></g>`;
  const ga=[cx+14+31*Math.cos(giro),cy+8+31*Math.sin(giro)],fl=e.ten;
  return `<svg viewBox="0 -20 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <path d="M${S} -20V200" stroke="${GRIS}" stroke-width="2.8"/>${cuerda}<g fill="${GRIS}"><text x="${T-6}" y="-7" text-anchor="end">Trabajo</text><text x="${S+7}" y="-7">Seguridad</text></g>
  ${at}${cu}${linea([es,[S-7,e.an+3]],R,2.2)}${linea([aro,[des[0]-2,des[1]+6]],C,2.4)}${descensor(des)}${anti([S,e.an])}${br}
  <path d="M${S+9} ${(e.an-6).toFixed(1)}L${cx-54} ${cy-26}M${S+9} ${(e.an+7).toFixed(1)}L${cx-57} ${cy+18}" stroke="${R}" stroke-width=".9" stroke-dasharray="3 3"/>${det}
  <path d="M${p(ga)}l${(-6*(1-fl)).toFixed(1)} ${(26+6*fl).toFixed(1)}" stroke="${R}" stroke-width="3" stroke-linecap="round"/><path d="M${p([ga[0],ga[1]+38])}v14m-5 -5l5 5l5 -5" fill="none" stroke="${ROJO}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" opacity="${fl.toFixed(2)}"/>
  <text x="${cx-38}" y="${cy+76}" text-anchor="middle" fill="${Z}">Guía</text><path d="M${cx-38} ${cy+65}L${cx-22} ${cy+22}" stroke="${Z}" stroke-width=".9"/><text x="${cx+4}" y="${cy+88}" text-anchor="middle" fill="${A}">Leva</text><path d="M${cx+4} ${cy+77}L${cx+8} ${cy+20}" stroke="${A}" stroke-width=".9"/></svg>`;};
