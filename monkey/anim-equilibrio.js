// Equilibrio de un objeto apoyado. Manual de Edificaciones I, 2.3: estable si la vertical del centro de gravedad cae en la base; si se aleja poco, vuelve; si se sale, gira hasta otra posición.
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Equilibrio de un objeto apoyado';
export const pasos=[['Equilibrio estable','La {z:vertical} del {a:centro de gravedad} cae dentro de la {c:base de apoyo}.'],['Un empujón pequeño','Se inclina, pero la {z:vertical} sigue dentro de la {c:base}. Si lo sueltas, vuelve a su sitio.'],['Se sale de la base','La {z:vertical} cae fuera de la {c:base}: ya no vuelve.'],['Vuelca','Gira hasta una nueva posición de equilibrio, con otra {c:base}.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',X=122,Y=158,W=52,H=94,rad=Math.PI/180;
// Giro en grados sobre la esquina de abajo a la derecha: se inclina, vuelve, se pasa y cae
export const est=t=>{const g=t<=1?17*ease((t-.1)/.8):t<=1.45?17*(1-ease((t-1)/.45)):t<=2?37*ease((t-1.5)/.48):37+53*ease((t-2)/.55)**2,c=Math.cos(g*rad),s=Math.sin(g*rad);return {g,cx:X-W/2*c+H/2*s,cy:Y-W/2*s-H/2*c};};
export const dibuja=t=>{const e=est(t),caido=e.g>89,b=caido?[X,X+H]:[X-W,X],fuera=!caido&&e.cx>X;
  const yl=e.g>37?80-8*(e.g-37)/53:e.cy-14,em=t>.1&&t<=1?ease((t-.1)/.25):t>1.5&&t<=2?1:0;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="600">
  <path d="M10 ${Y+1}H250" stroke="#6d7c81" stroke-width="2"/><rect x="${b[0]}" y="${Y+1}" width="${b[1]-b[0]}" height="7" rx="2" fill="${C}"/>
  <g transform="rotate(${e.g.toFixed(2)} ${X} ${Y})"><rect x="${X-W}" y="${Y-H}" width="${W}" height="${H}" rx="3" fill="#46555a" stroke="#aebbb9" stroke-width="2"/></g>
  <path d="M${e.cx.toFixed(1)} ${e.cy.toFixed(1)}V${Y+14}" stroke="${fuera?'#ff6b5e':Z}" stroke-width="2.600" stroke-dasharray="5 4"/><path d="M${(e.cx-5).toFixed(1)} ${Y+11}L${e.cx.toFixed(1)} ${Y+18}L${(e.cx+5).toFixed(1)} ${Y+11}Z" fill="${fuera?'#ff6b5e':Z}"/>
  <circle cx="${e.cx.toFixed(1)}" cy="${e.cy.toFixed(1)}" r="6" fill="${A}" stroke="#0b100f" stroke-width="2"/>
  <g opacity="${em}" fill="none" stroke="#dfe7e5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M34 72H58M51 65L58 72L51 79"/></g><text x="46" y="57" text-anchor="middle" fill="#dfe7e5" opacity="${em}">Empuje</text>
  <path d="M${(e.cx+7).toFixed(1)} ${(e.cy-3).toFixed(1)}L188 ${(yl+4).toFixed(1)}" stroke="${A}" stroke-width="1"/><text x="192" y="${yl.toFixed(1)}" fill="${A}"><tspan x="192">Centro de</tspan><tspan x="192" dy="13">gravedad</tspan></text>
  <text x="${(b[0]+b[1])/2}" y="${Y+34}" text-anchor="middle" fill="${C}">Base de apoyo</text><text x="${e.cx>X&&!caido?Math.max(166,e.cx+32):166}" y="${Y+20}" text-anchor="middle" fill="${fuera?'#ff6b5e':Z}" opacity="${caido?0:1}">${fuera?'Fuera':'Dentro'}</text></svg>`;};
