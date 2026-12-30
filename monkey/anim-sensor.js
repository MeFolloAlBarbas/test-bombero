// Sensor mecánico de seguridad del airbag. Manual DGT-APRAT, fase 1: masa magnética retenida por un muelle que, por inercia, cierra unos contactos Reed.
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Sensor mecánico de seguridad';
export const pasos=[['En reposo','El {c:muelle} sujeta la {a:masa magnética} en su sitio. Los {z:contactos Reed} están separados.'],['Un frenazo no basta','La {a:masa} se mueve un poco y el {c:muelle} la frena. No se cierra nada: evita disparos erróneos.'],['Un choque sí','El coche se para de golpe y la {a:masa} sigue hacia delante por inercia, aplastando el {c:muelle}.'],['Cierra los contactos','El imán llega bajo los {z:contactos Reed} y los junta: el sensor confirma que el choque es grave.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',M='#aebbb9',n=v=>v.toFixed(1);
// m: cuánto avanza la masa. c: cuánto se cierran los contactos. a: abolladura del coche. v: camino recorrido.
export const est=t=>({m:t<=1?.24*ease((t-.35)/.4):t<=2?.24*(1-ease((t-1)/.3))+.62*ease((t-1.5)/.5):.62+.38*ease((t-2)/.45),c:ease((t-2.3)/.2),a:ease((t-1.5)/.2),v:t<1?150*(1-(1-t)**2):150+90*ease((t-1)/.5),muro:ease((t-1)/.4),se:Math.max(0,Math.min(1,(t-2.5)/.45))});
export const dibuja=t=>{const e=est(t),x=66+88*e.m,B=214;
  const muelle=(a,b)=>{let d=`M${n(a)} 146`;for(let i=1;i<=14;i++)d+=`L${n(a+(b-a)*(i-.5)/14)} ${i%2?134:158}`;return d+`L${b} 146`;};
  const y=3.600*e.c,cx=114+e.a*3,ray=((e.v%26)+26)%26,frena=t>.3&&t<1.1?Math.min(1,(t-.3)*6,(1.1-t)*10):0;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <path d="M0 61H260" stroke="#46555a" stroke-width="2"/><path d="M-26 68H290" stroke="#6d7c81" stroke-width="2" stroke-dasharray="13 13" stroke-dashoffset="${n(ray)}"/>
  <g transform="translate(${n(cx)} 0)"><path d="M-36 52V40Q-34 35 -22 34L-12 22H14L27 34L${n(46-13*e.a)} ${n(37+2*e.a)}Q${n(50-14*e.a)} 40 ${n(49-13*e.a)} 52Z" fill="#6d7c81"/><path d="M-15 34L-8 26H1V34ZM5 26H12L20 34H5Z" fill="#0b100f"/>${[-20,29-4*e.a].map(w=>`<circle cx="${n(w)}" cy="53" r="8" fill="#1d2829" stroke="${M}" stroke-width="2.4"/>`).join('')}
  <rect x="-4" y="40" width="11" height="7" rx="1.500" fill="${A}"/><rect x="-37" y="41" width="5" height="6" rx="1.500" fill="#ff5a4a" opacity="${n(Math.max(frena,e.a))}"/></g>
  <path d="M${n(cx-40)} 38h-14M${n(cx-40)} 46h-10" stroke="#dfe7e5" stroke-width="2" stroke-linecap="round" opacity="${t<1.5?n(1-frena):0}"/>
  <rect x="${n(154+(1-e.muro)*110)}" y="8" width="16" height="53" fill="#8b989b"/><path d="M8 14h24m-6 -5l6 5l-6 5" stroke="#dfe7e5" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="8" y="33" fill="#dfe7e5">Marcha</text>${e.a>.3?'<path d="M150 30l-9 -9M149 24l-3 -11M151 36l-12 -3" stroke="#ff8b7a" stroke-width="2.4" stroke-linecap="round"/>':''}
  <path d="M111 48L38 122M120 48L222 122" stroke="${A}" stroke-opacity=".28"/>
  <rect x="32" y="122" width="196" height="48" rx="7" fill="#1d2829" stroke="#6d7c81" stroke-width="4"/><path d="${muelle(x+20,B+12)}" fill="none" stroke="${C}" stroke-width="2.6" stroke-linejoin="round"/>
  <rect x="${n(x-22)}" y="127" width="42" height="38" rx="4" fill="${A}"/><path d="M${n(x-1)} 127V165" stroke="#5c4a10" stroke-width="1.6"/><text x="${n(x-11.500)}" y="150" text-anchor="middle" fill="#5c4a10" font-weight="700">N</text><text x="${n(x+9.500)}" y="150" text-anchor="middle" fill="#5c4a10" font-weight="700">S</text>
  <g opacity="${n(ease((e.m-.7)/.3)*10)/10}" fill="none" stroke="${A}" stroke-width="1.6" stroke-dasharray="4 3"><path d="M${n(x-20)} 124Q${n(x-18)} 98 ${n(x)} 98T${n(x+18)} 124"/></g>
  <rect x="116" y="88" width="74" height="22" rx="11" fill="${Z}" fill-opacity=".16" stroke="${Z}" stroke-width="1.6"/><path d="M96 99H122L160 ${n(102.600-y)}M210 99H184L148 ${n(95.400+y)}" fill="none" stroke="${e.c>.95?'#fff':Z}" stroke-width="3.200" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M96 99H40M210 99H248" stroke="${e.c>.95?'#fff':'#6d7c81'}" stroke-width="2.4"/>${e.se>0&&e.se<1?`<circle cx="${n(40+208*e.se)}" cy="99" r="5" fill="#fff"/>`:''}
  <text x="248" y="83" text-anchor="end" fill="${Z}">Contactos Reed</text><text x="36" y="188" fill="${A}">Masa magnética</text><text x="226" y="188" text-anchor="end" fill="${C}">Muelle</text></svg>`;};
