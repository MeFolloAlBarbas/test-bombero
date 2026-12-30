// Pivotar a la víctima sobre la tabla. Manual DGT-APRAT II, fase 3, «Salida 1, pivotar a la víctima sobre la tabla».
import {ease,mez} from './anim-ascenso.js?v=1';
import {p,linea,A,Z,C,R,GRIS} from './anim-nudo.js?v=1';
export const titulo='Pivotar a la víctima sobre la tabla';
export const pasos=[['El respaldo no se reclina','La {z:víctima} está sentada atrás y su {c:respaldo} no se puede bajar.'],['Entra la tabla','La {a:tabla} va entre el {c:respaldo} y la espalda, hasta la base del asiento.'],['La elevan unos centímetros','{r:1 bombero a cada lado}: una mano bajo los glúteos y otra bajo el muslo. {r:Otro} coge la {a:tabla}.'],['Se pivota','La {z:víctima} pasa de vertical a horizontal, ya tumbada sobre la {a:tabla}.']];
// ---- Víctima, manos y tabla, de perfil; las comparten las demás extracciones. Escala: 75 unidades, 1 metro
export const rad=g=>g*Math.PI/180,va=(q,g,d)=>[q[0]+Math.cos(rad(g))*d,q[1]+Math.sin(rad(g))*d];
// h: cadera. tr, mu, pi: hacia dónde van tronco, muslo y pierna, en grados
export const victima=(h,tr,mu,pi)=>{const ho=va(h,tr,38),ca=va(ho,tr,15),ro=va(h,mu,33),to=va(ro,pi,31),n=tr-90,co=va(va(ho,n,7),tr+180,19),ma=va(va(h,mu,13),n,8);
  return linea([to,va(to,pi-82,10)],'#4f6f8f',7)+linea([h,ro,to],'#7ba3cb',12)+linea([h,va(h,tr,36)],Z,19)+linea([va(ho,tr,-1),ca],'#d8a88a',8)+`<circle cx="${ca[0].toFixed(1)}" cy="${ca[1].toFixed(1)}" r="9" fill="#d8a88a"/>`+linea([va(va(ho,tr,4),n,-5),va(va(ho,tr,4),n,6)],'#f3f7f6',6)+linea([va(ho,tr,-3),co,ma],'#7ba3cb',7)+`<circle cx="${ma[0].toFixed(1)}" cy="${ma[1].toFixed(1)}" r="4" fill="#d8a88a"/>`;};
// Mano de un bombero: el antebrazo llega desde la dirección g y se desvanece, porque el resto del cuerpo taparía la maniobra
export const mano=(q,g,o=1,l=26)=>{const m=va(q,g,l*.5),f=va(q,g,l);return `<g opacity="${o.toFixed(2)}">${linea([m,f],R,9,'stroke-opacity=".4"')}${linea([q,m],R,9)}<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="6" fill="#ffc2d0" stroke="#5e2233" stroke-width="1"/></g>`;};
export const tabla=(b,g,l,c=A)=>{const e=va(b,g,l);return linea([b,e],c,5)+linea([va(b,g,8),va(b,g,18)],'#5c4a10',1.6)+linea([va(b,g,l-18),va(b,g,l-8)],'#5c4a10',1.6);};
export const escena=(que,s)=>`<svg viewBox="0 0 260 200" role="img" aria-label="${que}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">${s}</svg>`;
export const rotulo=(x,y,c,s,o=1,a='start')=>`<text x="${x}" y="${y}" text-anchor="${a}" fill="${c}" opacity="${o.toFixed(2)}">${s}</text>`;
// ---- La maniobra. t: 0 sentada · 1 tabla dentro · 2 elevada · 3 horizontal. K: borde de arriba del respaldo
const K=[143,92],LT=135;
export const est=t=>{const en=ease(t/.85),m=ease((t-1.05)/.45),e=ease((t-1.55)/.45),g=ease((t-2)/.95),a=-75+75*g,s=51-19*g;
  const k=[K[0],K[1]-6*e+3*g],b=va(k,a+180,s),bt=va(b,a,150*(1-en));return{a,b,bt,m,g,h:va(va(b,a,7),a-90,12),mu:-175+20*g,pi:95+33*g};};
export const dibuja=t=>{const e=est(t),gl=va(e.h,110-20*e.g,10),mu=va(va(e.h,e.mu,24),e.mu-90,8),ag=va(e.b,e.a,112),v=o=>1-ease(o);
  return escena(titulo,`<path d="M0 116H22L30 122H172L214 128V168H0Z" fill="#232d2f"/><path d="M0 116H22L30 122M172 122L214 128V168H0" fill="none" stroke="#46555a" stroke-width="2.500"/><path d="M8 194H252" stroke="#46555a" stroke-width="2.500"/><circle cx="176" cy="172" r="21" fill="#0b100f" stroke="#6d7c81" stroke-width="5"/><circle cx="176" cy="172" r="7" fill="#6d7c81"/>
  <path d="M22 74L30 122M172 122L177 96" stroke="#46555a" stroke-width="5" stroke-linecap="round"/><path d="M22 70C40 38 60 34 90 34H150C166 40 174 66 178 92" fill="none" stroke="#46555a" stroke-width="2" stroke-dasharray="5 5"/>${rotulo(10,24,GRIS,'Sin techo')}
  <path d="M26 156L38 152L31 92" fill="none" stroke="#46555a" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M84 147H124" stroke="${C}" stroke-opacity=".65" stroke-width="13" stroke-linecap="round"/>${t>0?tabla(e.bt,e.a,LT):''}<path d="M135 146L148 97" stroke="${C}" stroke-width="9" stroke-linecap="round"/>
  ${victima(e.h,e.a,e.mu,e.pi)}${mano(gl,100,e.m)}${mano(mu,115,e.m)}${mano(ag,e.a+78,e.m,30)}
  ${rotulo((38+60*e.g).toFixed(1),(82-31*e.g).toFixed(1),Z,'Víctima')}${rotulo(188,60,A,'Tabla',ease((t-.5)/.4)*v((t-2)/.3)+ease((t-2.8)/.2))}${rotulo(188,142,C,'Respaldo',v((t-2)/.3)*1)}<path d="M186 138L151 118" stroke="${C}" stroke-width=".9" opacity="${v((t-2)/.3).toFixed(2)}"/>`);};
