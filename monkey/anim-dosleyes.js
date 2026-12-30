// Quién decide en la Ley de Bases (arts. 21, 22 y 23) y en la Ley de Capitalidad (arts. 11, 14 y 17). Manual del tema 2.
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Quién decide: Ley de Bases y Ley de Capitalidad';
export const pasos=[['Ley de Bases','En {a:amarillo}, lo que cambia en Madrid. Casi todo es del Alcalde; la Junta solo le ayuda.'],['Ley de Capitalidad','En Madrid, la gestión pasa a la Junta de Gobierno: es lo {a:amarillo}.'],['Lo que no cambia','En {z:azul}: el Alcalde sigue con los bandos y la policía; el Pleno, con el dinero y las normas.']];
const mez=(a,b,k)=>a+(b-a)*k,A='#f4d35e',Z='#9fc3e8',X=[2,89,176],W=82;
// [texto, columna y altura en la Ley de Bases, altura en la Junta]
const VAN=[['Licencias',0,44,44],['Sanciones',0,67,67],['Oferta de|empleo',0,90,90],['Separación|del servicio',0,123,123],['Puestos|de trabajo',2,44,156]],SIGUEN=[['Bandos',0,162],['Policía',0,185],['Presupuestos',2,162],['Ordenanzas',2,185]];
const ficha=(n,x,y,c,l)=>{const L=n.split('|'),h=L[1]?29:19;return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" opacity="${(.45+.55*l).toFixed(2)}"><rect x="4" width="${W-8}" height="${h}" rx="4" fill="${l>.5?c:'#1b272b'}" stroke="${c}"/><g fill="${l>.5?'#10191c':c}" text-anchor="middle">${L.map((s,i)=>`<text x="${W/2}" y="${13.500+i*11.500}">${s}</text>`).join('')}</g></g>`;};
export const dibuja=t=>{const u=Math.min(1,t),v=Math.max(0,t-1),ley=ease((u-.05)/.2),cab=(n,i,l)=>`<rect x="${X[i]}" y="20" width="${W}" height="188" rx="6" fill="#141d1f" stroke="${l>.5?'#dfe7e5':'#46555a'}"/><text x="${X[i]+W/2}" y="35" fill="#fff" text-anchor="middle">${n}</text>`;
  return `<svg viewBox="0 0 260 212" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="11" font-weight="600">
  <text x="130" y="13" fill="#dfe7e5" text-anchor="middle" opacity="${(1-ley).toFixed(2)}">Ley de Bases: régimen general</text><text x="130" y="13" fill="#dfe7e5" text-anchor="middle" opacity="${ley.toFixed(2)}">Ley de Capitalidad: Madrid</text>
  ${cab('Alcalde',0,0)}${cab('Junta',1,u-v)}${cab('Pleno',2,0)}
  <g fill="#aebbb9" text-anchor="middle" opacity="${(1-ease(u/.12)).toFixed(2)}"><text x="130" y="100">Ayuda al</text><text x="130" y="114">Alcalde</text></g>
  ${SIGUEN.map(([n,c,y])=>ficha(n,X[c],y,Z,ease(v/.5))).join('')}
  ${VAN.map(([n,c,y,z],i)=>{const k=ease((u-.12-i*.13)/.32);return ficha(n,mez(X[c],X[1],k),mez(y,z,k),A,1-ease(v/.5));}).join('')}</svg>`;};
