// Flecha de una línea de anclaje horizontal. Manual ANETVA, cap. III, glosario: distancia máxima entre la recta que une los extremos y el cable deformado.
import {ease} from './anim-ascenso.js?v=1';
import {linea,A,Z,C,GRIS} from './anim-nudo.js?v=1';
export const titulo='Flecha de una línea de anclaje horizontal';
export const pasos=[['El cable entre dos extremos','La {z:recta} une los dos extremos. Sin carga, el {c:cable} casi coincide con ella.'],['El cable se deforma','Una persona se cuelga de la línea y el {c:cable} baja.'],['Se mide desde la recta','Entre la {z:recta} y el {c:cable} hay una distancia distinta en cada punto.'],['La mayor es la flecha','La {a:flecha} es la distancia máxima entre la {z:recta} y el {c:cable} deformado.']];
const X0=24,X1=236,Y=34,XC=130;
// t: 0 sin carga · 1 cargado · 2 distancias · 3 solo la máxima
export const est=t=>({f:4+48*ease((t-.25)/.7),pone:ease(t/.35),mide:ease(t-1),max:ease((t-2)/.8)});
export const alto=(x,e)=>{const k=(x-X0)/(X1-X0),c=e.f,u=ease((e.f-4)/20);return Y+(1-u)*4*c*k*(1-k)+u*c*(x<XC?(x-X0)/(XC-X0):(X1-x)/(X1-XC));};
export const dibuja=t=>{const e=est(t),P=[];for(let x=X0;x<=X1;x+=2)P.push([x,alto(x,e)]);P.push([X1,Y]);
  const y=alto(XC,e),yb=y+22-6*(1-e.pone),op=e.pone,xs=[50,76,102,158,184,210];
  const poste=(x,q)=>`<path d="M${x} ${Y-10}V190" stroke="#46555a" stroke-width="11"/><path d="M${x} ${Y}h${7*q}" stroke="#dfe7e5" stroke-width="5"/><circle cx="${x+7*q}" cy="${Y}" r="4.500" fill="none" stroke="#dfe7e5" stroke-width="2.500"/>`;
  const med=(x,o)=>`<path d="M${x} ${Y+2}V${(alto(x,e)-2.5).toFixed(1)}" stroke="${GRIS}" stroke-width="1.500" stroke-dasharray="3 2.500" opacity="${o.toFixed(2)}"/>`;
  const m=e.mide,fx=e.max,yf=y-5,cabo=yb+4,g=c=>`opacity="${c.toFixed(2)}"`;
  // La persona, de frente, colgada del arnés por el esternón
  const per=`<g ${g(op)}><path d="M${XC} ${y.toFixed(1)}V${(yb+17).toFixed(1)}" stroke="#dfe7e5" stroke-width="2.200"/><g transform="translate(${XC} ${(yb+2).toFixed(1)}) scale(.86)"><path d="M-6 44L-9 66L-7 86M6 44L9 66L7 86" fill="none" stroke="#4b6470" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M-12 16L-20 32L-15 47M12 16L20 32L15 47" fill="none" stroke="#6d8f9c" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><rect x="-14" y="11" width="28" height="36" rx="9" fill="#5f7f8b"/><path d="M-8 11L0 23L8 11M0 23V38M-13 40H13" fill="none" stroke="#dfe7e5" stroke-width="2.400"/><circle r="8.500" cy="2" fill="#d8a88a"/><path d="M-11 0a11 11.500 0 0 1 22 0z" fill="#e9efee"/></g><circle cx="${XC}" cy="${(y+3).toFixed(1)}" r="4" fill="none" stroke="#dfe7e5" stroke-width="2.200"/></g>`;
  return `<svg viewBox="0 -14 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  ${poste(X0-7,1)}${poste(X1+7,-1)}
  ${xs.map(x=>med(x,m*(x===158?1-fx:1-.6*fx))).join('')}<path d="M${X0} ${Y}H${X1}" stroke="${Z}" stroke-width="2" stroke-dasharray="7 4"/>${linea(P,C,3.4)}${per}
  <g ${g(fx)}><path d="M${XC} ${Y+3}V${yf.toFixed(1)}m-5 -6l5 6l5 -6M${XC-5} ${Y+9}l5 -6l5 6" fill="none" stroke="${A}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M${XC-12} ${Y}h24" stroke="${A}" stroke-width="2.600"/><text x="${XC+9}" y="${Y+22}" fill="${A}" font-size="13" font-weight="600">Flecha</text></g>
  ${m>0?`<path d="M${XC} ${Y+3}V${(y-4).toFixed(1)}" stroke="${GRIS}" stroke-width="1.500" stroke-dasharray="3 2.500" ${g(m*(1-fx))}/>`:''}
  <text x="${XC}" y="${Y-12}" text-anchor="middle" fill="${Z}">Recta entre los extremos</text><text x="44" y="${(alto(76,e)+24).toFixed(1)}" fill="${C}">Cable</text></svg>`;};
