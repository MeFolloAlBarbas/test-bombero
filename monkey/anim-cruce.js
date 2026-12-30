// Cable de baja tensión enterrado que cruza una vía. Manual de Infraestructuras, cruces: 1,3 m bajo la cara inferior de la traviesa y 1,5 m más allá de la vía por cada extremo. A escala: 34 unidades por metro.
import {ease,flujo} from './anim-ascenso.js?v=1';
export const titulo='Cable enterrado bajo la vía del tren';
export const fluye='1111';
export const pasos=[['En tubos con hormigón','El {a:cable} va dentro de un tubo recubierto de hormigón. Si se puede, perpendicular a la vía.'],['Hacia abajo: 1,30 m','Se mide desde la cara inferior de la {c:traviesa}. Es la profundidad mínima.'],['Hacia los lados: 1,5 m','El tubo {r:sobresale} de la vía 1,5 m por cada extremo.'],['No los confundas','{z:1,30 m} hacia abajo. {r:1,5 m} hacia cada lado.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',T=[33,227];
export const est=t=>({ab:ease((t-.15)/.7),la:ease((t-1.15)/.7),k:t<=1?1:t<=2?1-.8*ease((t-1)/.5):.2+.8*ease((t-2)/.6)});
export const dibuja=t=>{const e=est(t);
  // Flecha doble que crece desde a
  const fl=(x,y,x1,y1,c)=>{const l=Math.hypot(x1-x,y1-y),g=Math.atan2(y1-y,x1-x)*180/Math.PI;return l<3?'':`<g transform="translate(${x} ${y}) rotate(${g.toFixed(1)})" fill="none" stroke="${c}" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="M1.500 0H${(l-1.5).toFixed(1)}M6 -4L1.500 0L6 4M${(l-6).toFixed(1)} -4L${(l-1.5).toFixed(1)} 0L${(l-6).toFixed(1)} 4"/></g>`;};
  const raya=(x,c,o)=>`<path d="M${x} 66V152" stroke="${c}" stroke-width="1.200" stroke-dasharray="3 3" opacity="${o}"/>`;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="600">
  <rect y="74" width="260" height="126" fill="#2a221c"/><path d="M0 74H72L82 64H178L188 74H260" fill="none" stroke="#6d7c81" stroke-width="2"/><path d="M72 74L82 62H178L188 74Z" fill="#46555a"/>
  <path d="M94 50V16Q94 6 104 6H156Q166 6 166 16V50Z" fill="#46555a"/><rect x="102" y="14" width="56" height="17" rx="4" fill="#0b100f"/><circle cx="106" cy="41" r="3" fill="#dfe7e5"/><circle cx="154" cy="41" r="3" fill="#dfe7e5"/><path d="M103 50h10v5h-10zM147 50h10v5h-10z" fill="#6d7c81"/>
  <path d="M105 55h6v7h-6zM149 55h6v7h-6z" fill="#dfe7e5"/><rect x="85" y="62" width="90" height="10" rx="1.500" fill="${C}"/>
  <text x="80" y="58" text-anchor="end" fill="${C}">Traviesa</text>
  <rect x="${T[0]}" y="117" width="${T[1]-T[0]}" height="26" rx="2" fill="#8b9896"/><rect x="${T[0]}" y="123" width="${T[1]-T[0]}" height="14" fill="#0b100f"/><path d="M0 130H260" stroke="${A}" stroke-width="5"/><path d="M0 130H260" stroke="#6b5510" stroke-width="1.800" stroke-dasharray="4 12" stroke-dashoffset="${(-(t+flujo.n)*48).toFixed(1)}"/>
  ${raya(85,R,e.la)}${raya(175,R,e.la)}
  <g opacity="${e.k}">${fl(112,73,112,73+43*e.ab,Z)}<text x="120" y="100" fill="${Z}" font-size="15" font-weight="700" opacity="${e.ab}">1,30 m</text></g>
  ${fl(85,152,85-52*e.la,152,R)}${fl(175,152,175+52*e.la,152,R)}<g fill="${R}" font-size="15" font-weight="700" text-anchor="middle" opacity="${Math.max(0,1.6*e.la-.6)}"><text x="59" y="169">1,5 m</text><text x="201" y="169">1,5 m</text></g>
  <text x="4" y="113" fill="${A}">Cable</text><text x="130" y="160" text-anchor="middle" fill="#dfe7e5" opacity="${Math.max(0,1-4*e.la)}">Tubo con hormigón</text></svg>`;};
