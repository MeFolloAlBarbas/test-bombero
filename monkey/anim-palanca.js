// La palanca: potencia, resistencia y punto de apoyo. Manual de Edificaciones I, momentos: P · dp = R · dr.
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Palanca';
export const pasos=[['Brazos iguales, misma fuerza','Con el {z:apoyo} en el centro, para una {c:resistencia} de 100 kg hace falta una {a:potencia} de 100 kg.'],['Acercar el apoyo a la carga','El brazo de la {c:resistencia} se acorta y el de la {a:potencia} se alarga: ahora bastan 25 kg.'],['Alargar la barra','Con más brazo de {a:potencia} todavía hace falta menos: 20 kg para la misma carga.'],['Y se levanta','A cambio, el extremo de la {a:potencia} baja mucho y la carga sube poco.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',n=v=>v.toFixed(1),X=36,Y=116,S=158,GR=Math.PI/180;
// f: dónde está el apoyo. fin: hasta dónde llega la barra. P: la potencia que equilibra. g: giro al levantar.
export const est=t=>{const f=111-45*ease(t/.9),fin=186+30*ease((t-1.1)/.75);return{f,fin,P:100*(f-X)/(fin-f),g:11.5*ease((t-2.1)/.8)};};
export const dibuja=t=>{const e=est(t),a=e.g*GR,lej=e.fin-e.f,px=e.f+lej*Math.cos(a),py=Y+lej*Math.sin(a),l=16+e.P*.5,kg=Math.round(e.P);
  const cota=(x0,x1,c)=>`<path d="M${n(x0)} 169V179M${n(x1)} 169V179M${n(x0)} 174H${n(x1)}" stroke="${c}" stroke-width="2.200" fill="none"/>`;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="600">
  <path d="M0 ${S}H260" stroke="#5d6b69" stroke-width="2.400"/>
  <path d="M${n(e.f)} ${Y+3}L${n(e.f+21)} ${S-1}H${n(e.f-21)}Z" fill="${Z}" stroke="${Z}" stroke-width="2" stroke-linejoin="round"/>
  <g transform="rotate(${n(e.g)} ${n(e.f)} ${Y})"><rect x="12" y="${Y-3.500}" width="${n(e.fin-6)}" height="7" rx="3" fill="#dfe7e5"/><rect x="${X-22}" y="${Y-46}" width="44" height="42" rx="3" fill="${C}"/><text x="${X}" y="${Y-27}" text-anchor="middle" fill="#3a2110">100</text><text x="${X}" y="${Y-13}" text-anchor="middle" fill="#3a2110">kg</text></g>
  <path d="M${n(px)} ${n(py-6-l)}V${n(py-10)}" stroke="${A}" stroke-width="6"/><path d="M${n(px-9)} ${n(py-15)}H${n(px+9)}L${n(px)} ${n(py-4)}Z" fill="${A}"/>
  <text x="${n(px)}" y="${n(py-l-27)}" text-anchor="middle" fill="${A}">Potencia</text><text x="${n(px)}" y="${n(py-l-10)}" text-anchor="middle" font-size="17" fill="${A}">${kg} kg</text>
  <text x="8" y="${n(Y-54-(e.f-X)*Math.sin(a))}" fill="${C}">Resistencia</text>
  ${cota(X,e.f-1.200,C)}${cota(e.f+1.200,e.fin,A)}<text x="4" y="194" fill="${C}">Brazo de resistencia</text><text x="256" y="194" text-anchor="end" fill="${A}">Brazo de potencia</text>
  <text x="${n(e.f+27)}" y="150" fill="${Z}">Apoyo</text></svg>`;};
