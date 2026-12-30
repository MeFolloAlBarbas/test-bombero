// Pretensor pirotécnico que actúa en la hebilla del cinturón. Manual DGT-APRAT, fase 1, «Pretensor de los cinturones»: sus 6 elementos.
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Pretensor pirotécnico en la hebilla';
export const pasos=[['En reposo','La {r:hebilla} cuelga de un cable que pasa por una guía y llega al {c:pistón}, dentro de su envoltura.'],['La unidad de control lo dispara','Llega la señal eléctrica y se enciende el {a:generador de gas}.'],['El gas tensa el cinturón','El {z:gas} empuja el {c:pistón}, que tira del cable. La {r:hebilla} baja y el cinturón se tensa.'],['El cono lo bloquea','El cinturón tira hacia arriba, pero el {c:cono de enclavamiento} se clava y el {c:pistón} no vuelve.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',M='#aebbb9',G='#6d7c81',n=v=>v.toFixed(1),azar=i=>(Math.sin(i*51.7+4)*43758.5453%1+1)%1;
// d: lo que recorre el pistón, y baja la hebilla. se: la señal. en: encendido. cl: el cono, clavado. ti: el cinturón tira.
export const est=t=>({d:52*ease((t-1.12)/.7)-5*ease((t-2.2)/.3),se:t/.6,en:ease((t-.6)/.2),gas:ease((t-.95)/.4),cl:ease((t-2.35)/.25),ti:ease((t-2.15)/.3)});
export const dibuja=t=>{const e=est(t),hy=44+e.d,px=124+e.d,te=Math.min(1,e.d/47),X=58,Y=154;
  const flecha=(x0,y0,x1,y1,c,o)=>{const a=Math.atan2(y1-y0,x1-x0)*180/Math.PI,l=Math.hypot(x1-x0,y1-y0);return o<.05?'':`<g opacity="${n(o)}" transform="translate(${x0} ${y0}) rotate(${n(a)})"><path d="M0 0H${n(l-5)}" stroke="${c}" stroke-width="4"/><path d="M${n(l-9)} -7L${n(l)} 0L${n(l-9)} 7Z" fill="${c}"/></g>`;};
  // Cinturón: flojo hace panza; tenso, recto
  const cin=`M${X} ${n(hy-8)}Q${n(150-10*te)} ${n(76-54*(1-(1-te)**1.4)+(hy-44)*.5)} 262 14`;
  const gas=Array.from({length:64},(_,i)=>{const w=px-16-92,x=94+azar(i)*w,y=Y-9+azar(i+70)*18;return i/64<e.gas?`<circle cx="${n(x)}" cy="${n(y)}" r="2.300" fill="${Z}"/>`:'';}).join('');
  const se=e.se>0&&e.se<1?`<circle cx="${n(e.se<.5?170-124*e.se:108)}" cy="${n(e.se<.5?92:92+(e.se-.5)*36)}" r="4.500" fill="#fff"/>`:'';
  return `<svg viewBox="0 0 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <path d="${cin}" fill="none" stroke="#46555a" stroke-width="13"/><path d="${cin}" fill="none" stroke="#7d8b89" stroke-width="1.600" stroke-dasharray="5 4"/>
  <path d="M${X} ${n(hy+18)}V142A12 12 0 0 0 ${X+12} ${Y}H${n(px-6)}" fill="none" stroke="#dfe7e5" stroke-width="4"/>
  <g transform="translate(${X} ${n(hy)})"><path d="M-7 -14H7V0H-7Z" fill="#dfe7e5"/><rect x="-12" y="-6" width="24" height="30" rx="4" fill="${R}"/><rect x="-7" y="-2" width="14" height="6" rx="1.500" fill="#7a2f42"/></g>
  <circle cx="${X+12}" cy="142" r="9.500" fill="#1d2829" stroke="${M}" stroke-width="3"/><circle cx="${X+12}" cy="142" r="2" fill="${M}"/>
  <rect x="88" y="${Y-13}" width="150" height="26" rx="3" fill="#1d2829" stroke="${G}" stroke-width="4"/><path d="M90 ${Y}H${n(px-6)}" stroke="#dfe7e5" stroke-width="4"/>${gas}
  <rect x="98" y="112" width="20" height="28" rx="3" fill="${A}"/>${e.en>0&&e.en<=1&&t<1.5?`<path transform="translate(108 146) scale(${n(Math.max(.1,1.3*e.en*(1-ease((t-1.1)/.4))))})" d="M0 -10L3 -4L10 -6L5 0L10 7L3 4L0 11L-3 4L-10 7L-5 0L-10 -6L-3 -4Z" fill="#fff3c4"/>`:''}
  <path d="M108 112V92H176" fill="none" stroke="#dfe7e5" stroke-width="2"/>${se}<rect x="170" y="82" width="26" height="20" rx="3" fill="#46555a" stroke="${M}" stroke-width="1.600"/>
  <g transform="translate(${n(px)} ${Y})"><path d="M-14 -4.500L4 -10V10L-14 4.500Z" fill="${C}"/><rect x="4" y="-10.500" width="12" height="21" rx="1.500" fill="${C}"/>${[-1,1].map(q=>`<circle cx="${n(-9+6*e.cl)}" cy="${n(q*(8.200+.6*e.cl))}" r="3.200" fill="#fff" stroke="#5b3517"/>`).join('')}</g>
  ${flecha(n(px+22),Y,n(Math.min(234,px+48)),Y,Z,e.d>4&&t<2.1?1-ease((t-1.9)/.2):0)}${flecha(28,46,28,82,R,t>1.2?ease((t-1.2)/.2)*(1-ease((t-2.05)/.15)):0)}${flecha(28,82,28,48,'#dfe7e5',e.ti)}
  ${e.cl>0?`<path d="M${n(px-3)} ${Y-15}V${Y-24}M${n(px-3)} ${Y+15}V${Y+22}" stroke="#fff" stroke-width="2.400" opacity="${n(e.cl)}"/>`:''}
  <text x="4" y="${t>.9?36:n(hy+10)}" fill="${R}">Hebilla</text><text x="122" y="128" fill="${A}">Generador</text><text x="201" y="97" fill="#dfe7e5">Unidad de</text><text x="201" y="111" fill="#dfe7e5">control</text><text x="${n(px+2)}" y="188" text-anchor="middle" fill="${C}">Pistón con cono</text><text x="4" y="174" fill="${M}">Guía</text><path d="M30 168L${X+3} 151" stroke="${M}"/><text x="88" y="28" fill="${M}">Cinturón</text></svg>`;};
