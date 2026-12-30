// Las 3 posiciones del vehículo y dónde se estabiliza cada una. Manual DGT-APRAT I, fase 1, «2. Estabilizaciones básicas».
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Posiciones del vehículo: ruedas, lateral y techo';
export const pasos=[['Sobre sus ruedas','La más sencilla. {a:Cuñas} en las ruedas y {a:calzos} bajo los pilares A y C.'],['Sobre un lateral','La más inestable. 1.º {a:calzos} bajo los montantes A, B y C; 2.º {c:puntales} en tensión.'],['Sobre su techo','{a:Tacos} entre el techo y el suelo y {c:puntales} en los laterales: evitan el balanceo.'],['Las 3 posiciones','Arriba, el coche de frente. Abajo, de lado, con los apoyos de cada una.']];
const A='#f4d35e',C='#eda46a',Z='#9fc3e8',FIN=3,X=[46,131,212],G=85,G2=162,K=1.12;
const foco=(t,i)=>{const v=s=>s>=FIN||s===i?1:.24,a=Math.floor(t);return v(a)+(v(Math.min(a+1,FIN))-v(a))*ease(t-a);};
const RUEDA='<rect x="-24.500" y="6" width="8.500" height="15.500" rx="2" fill="#12191b" stroke="#6d7c81" stroke-width="1.200"/><rect x="16" y="6" width="8.500" height="15.500" rx="2" fill="#12191b" stroke="#6d7c81" stroke-width="1.200"/>';
// Coche de frente, con el centro en 0,0
const FRENTE=RUEDA+`<path d="M-26 13V0Q-26 -4 -22.500 -5L-17.500 -19.500Q-16.500 -21.500 -14 -21.500H14Q16.500 -21.500 17.500 -19.500L22.500 -5Q26 -4 26 0V13Q26 15 24 15H-24Q-26 15 -26 13Z" fill="${Z}"/><path d="M-18.500 -5L-14.500 -18H14.500L18.500 -5Z" fill="#20323f"/><rect x="-23" y="-1" width="8" height="4.500" rx="2" fill="#fff"/><rect x="15" y="-1" width="8" height="4.500" rx="2" fill="#fff"/><rect x="-11" y="1" width="22" height="4" rx="1.500" fill="#4d6a86"/><rect x="-7" y="8.500" width="14" height="4" rx="1" fill="#e9efee"/>`;
const PTS=[[-26,0],[26,0],[-26,13],[26,13],[-17,-21.5],[17,-21.5],[-24.5,21.5],[24.5,21.5]];
// Altura del centro para que, girado g grados, el punto más bajo toque el suelo
const alto=g=>{const r=g*Math.PI/180;return Math.max(...PTS.map(([x,y])=>x*Math.sin(r)+y*Math.cos(r)));};
const coche=(x,g)=>`<g transform="translate(${x.toFixed(1)} ${(G-alto(g)*K).toFixed(1)}) scale(${K}) rotate(${g.toFixed(1)})">${FRENTE}</g>`;
// Coche de lado, con el suelo en y=0
const LADO=`<path d="M-37 -7L-37 -15Q-36.500 -18.500 -31 -19L-23 -27.500Q-21.500 -29 -18 -29H2Q5 -29 7.500 -27L17 -19L31 -17Q37 -16 37 -11V-7Q37 -5.500 35 -5.500H-35Q-37 -5.500 -37 -7Z" fill="${Z}"/><path d="M-26.500 -19L-20.500 -26H-8V-19ZM-5 -19V-26H2.500L12 -19Z" fill="#20323f"/>${[-23,23].map(x=>`<circle cx="${x}" cy="-6.700" r="6.700" fill="#12191b" stroke="#6d7c81" stroke-width="1.200"/><circle cx="${x}" cy="-6.700" r="2.500" fill="#6d7c81"/>`).join('')}`;
// Coche tumbado, visto por el techo; abajo, el costado que toca el suelo
const TUMBADO=`<rect x="-37" y="-33" width="74" height="32" rx="7" fill="${Z}"/><path d="M19 -30Q24 -17 19 -4L9 -8V-26ZM-29 -29Q-32 -17 -29 -5L-22 -8V-26ZM-20 -29.500H7L5 -27.500H-18ZM-20 -4.500H7L5 -6.500H-18Z" fill="#20323f"/>`;
const puntal=(x1,y1,x2,y2)=>`<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${C}" stroke-width="3.200" stroke-linecap="round"/><path d="M${x1-4} ${y1}H${x1+4}" stroke="${C}" stroke-width="3" stroke-linecap="round"/>`;
const cala=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="${A}"/><path d="M${x} ${y+h/2}h${w}" stroke="#5c4a10" stroke-width=".9"/>`,letra=(x,y,s)=>`<text x="${x}" y="${y}" text-anchor="middle" font-size="11" font-weight="700" fill="${A}">${s}</text>`;
export const dibuja=t=>{const f=[0,1,2].map(i=>foco(t,i)),k=Math.min(t,2),a=Math.floor(k),m=ease((k-a)/.8),mov=k%1>0,ap=i=>{const o=t>=2.999?1:t<=i?ease((t-i+.22)/.2):1;return o.toFixed(2);};
  // Mientras rueda de una posición a la siguiente se ve un solo coche encendido; las otras quedan apagadas
  const xs=X[a]+(X[Math.min(a+1,2)]-X[a])*m;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="13" font-weight="600">
  <path d="M4 ${G+1}H256M4 ${G2+1}H256" stroke="#46555a" stroke-width="2"/>
  ${[0,1,2].map(i=>`<g opacity="${(mov&&t<2?i===Math.min(a+1,2)?.24*(1-m):.24:f[i]).toFixed(2)}">${coche(X[i],i*90)}</g>`).join('')}
  <g opacity="${f[1].toFixed(2)}"><g opacity="${ap(1)}">${puntal(X[1]-43,G,X[1]-18,G-42)}<path d="M${X[1]+5} ${G}V${G-4}L${X[1]+23} ${G-9.500}V${G}Z" fill="${A}"/></g></g>
  <g opacity="${f[2].toFixed(2)}"><g opacity="${ap(2)}">${puntal(X[2]-42,G,X[2]-28,G-27)}${puntal(X[2]+41,G,X[2]+28,G-27)}</g></g>
  ${mov&&t<2?coche(xs,(a+m)*90):''}
  <g transform="translate(${X[0]} ${G2}) scale(1.05)" opacity="${f[0].toFixed(2)}">${LADO}<path d="M-37 0H-29.500L-29.500 -4ZM-9 0H-16.500L-16.500 -4Z" fill="${A}"/>${cala(-8,-6,8,6)}${cala(7,-6,8,6)}${letra(-23,-32,'C')}${letra(14,-29,'A')}</g>
  <g transform="translate(${X[1]} ${G2}) scale(1.05)" opacity="${f[1].toFixed(2)}">${TUMBADO}<g opacity="${ap(1)}">${[[-21,'C'],[-6,'B'],[9,'A']].map(([x,s])=>cala(x-4,-7,8,7)).join('')}</g>${[[-21,'C'],[-6,'B'],[9,'A']].map(([x,s])=>`<text x="${x}" y="-37" text-anchor="middle" font-size="11" font-weight="700" fill="${A}">${s}</text>`).join('')}</g>
  <g transform="translate(${X[2]} ${G2}) scale(1.05)" opacity="${f[2].toFixed(2)}"><g transform="translate(0 -29) scale(1 -1)">${LADO}</g><g opacity="${ap(2)}"><path d="M8 0V-2L18 -9.500V0Z" fill="${A}"/><path d="M-23 0V-2L-31 -9.500V0Z" fill="${A}"/>${cala(23,-6,9,6)}<path d="M22 -6H33V-11Z" fill="${A}"/></g></g>
  ${['Ruedas','Lateral','Techo'].map((s,i)=>`<text x="${X[i]}" y="${G2+23}" text-anchor="middle" fill="#fff" opacity="${Math.max(.45,f[i]).toFixed(2)}">${s}</text>`).join('')}</svg>`;};
