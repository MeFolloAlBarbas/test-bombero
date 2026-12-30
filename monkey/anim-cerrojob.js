// Condena de un cerrojo Ezcurra, Amig, IFAM o Lince, visto por dentro. Manual de Accesos forzados, 9.2: con ella, la llave gira, pero no abre.
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Cerrojo con condena';
export const pasos=[['Sin condena','Visto por dentro. La {c:llave} gira la corona, y la corona corre la {z:barra}.'],['La llave abre','La {z:barra} sale del cerradero y la puerta queda libre.'],['Se activa la condena','Con la {z:barra} echada, la {r:condena} la traba. En IFAM y Lince: pestaña en «C».'],['Desde fuera, con llave','La {c:llave} gira, pero se bloquea antes de la vuelta completa: la {z:barra} no se mueve.'],['Solo se quita desde dentro','Se devuelve la {r:condena} a su sitio y la {c:llave} ya abre.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',B='#dfe7e5',REC=40,RC=26,LIBRE=50,TOT=REC/RC*180/Math.PI;
// lla: grados que gira la llave; los primeros van libres hasta que su tope empuja la corona. barra: 1 echada, 0 recogida
export const est=t=>{const abre=ease(t/.9),cierra=ease((t-1)/.5),con=ease((t-1.55)/.45)*(1-ease((t-3.05)/.35)),tr=ease((t-2.25)/.6)*(1-ease((t-3.02)/.2)),fin=ease((t-3.45)/.55);
  const giro=TOT*(abre-cierra+fin),lla=(LIBRE+TOT)*(abre-cierra+fin)+LIBRE*tr;
  return{giro,lla,con,barra:1-giro/TOT,tope:tr,cand:Math.abs(con)};};
const n=v=>v.toFixed(1),tx=(x,y,c,s,o=1,a='middle')=>o<.02?'':`<text x="${x}" y="${y}" fill="${c}" text-anchor="${a}" opacity="${o.toFixed(2)}">${s}</text>`;
export const dibuja=t=>{const e=est(t),X=120,Y=127,by=70,b=(1-e.barra)*-REC;
  const rueda=r=>{let d='';for(let i=0;i<18;i++){const a=i*20*Math.PI/180,g=(q,k)=>n(Math.cos(a+k)*q)+' '+n(Math.sin(a+k)*q);d+=(i?'L':'M')+g(r-4,-.17)+'L'+g(r+3.500,-.08)+'L'+g(r+3.500,.08)+'L'+g(r-4,.17);}return d+'Z';};
  let cre='';for(let x=46;x<=170;x+=9.080)cre+=`M${n(x)} 96l1.500 6h3l1.500 -6`;
  const arc=(r,a0,a1)=>{const p=a=>n(Math.cos(a*Math.PI/180)*r)+' '+n(Math.sin(a*Math.PI/180)*r);return `M${p(a0)}A${r} ${r} 0 0 1 ${p(a1)}`;};
  const abierta=1-e.barra,rojo=e.tope*Math.min(1,e.con*2),fgiro=(o,c)=>o<.02?'':`<path d="M${n(Math.cos(1.536)*39)} ${n(Math.sin(1.536)*39)}A39 39 0 0 0 36.600 13.300m-5.700 4l5.700 -4l1.800 6.700" transform="translate(${X} ${Y})" fill="none" stroke="${c}" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" opacity="${o.toFixed(2)}"/>`;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Condena de un cerrojo visto por dentro" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <rect width="204" height="200" fill="#26302f"/><rect x="208" width="52" height="200" fill="#3d3329"/><rect x="6" y="40" width="194" height="132" rx="8" fill="#141c1c" stroke="#6d7c81" stroke-width="3"/>
  <path d="M212 62h26v48h-26" fill="none" stroke="#aebbb9" stroke-width="5"/>
  <g transform="translate(${n(b)} 0)"><path d="M50 ${by}H229q4 0 4 4v18q0 4 -4 4H86v-14h-16v14H50Z" fill="${Z}"/><path d="${cre}" fill="${Z}" clip-path="url(#sin)"/><text x="168" y="87" fill="#0b100f" text-anchor="middle">Barra</text></g><clipPath id="sin"><path d="M88 90H178V110H88Z"/></clipPath>
  <path d="M20 63H190" stroke="#46555a" stroke-width="3"/>
  <g transform="translate(${X} ${Y})"><g transform="rotate(${n(-e.giro)})"><path d="${rueda(RC)}" fill="#8b999c"/><circle r="17" fill="#141c1c"/><path d="${arc(17,90,150)}" stroke="#8b999c" stroke-width="0"/><path d="M-20 -4h8v8h-8z" fill="#dfe7e5"/></g>
   <g transform="rotate(${n(-e.lla)})"><circle r="10.500" fill="${C}"/><path d="M-3.500 9L-3.500 16.500H3.500L3.500 9Z" transform="rotate(${n(90-LIBRE-24+24)})" fill="${C}"/><rect x="-1.800" y="-7" width="3.600" height="14" rx="1.500" fill="#4a2c10"/></g></g>
  <g transform="translate(78 ${n(118-22*e.con)})"><path d="M-6 -14H6V26H-6Z" fill="${R}"/></g><g transform="translate(78 ${n(150-22*e.con)})"><circle r="10" fill="${R}"/><path d="M-4 0h8" stroke="#5c2233" stroke-width="2.400" stroke-linecap="round"/></g>
  ${fgiro(Math.max(ease((t)/.2)*(1-ease((t-.8)/.2)),rojo),B)}${rojo>.05?`<g opacity="${rojo.toFixed(2)}" stroke="#ff8b7a" stroke-width="3.500" stroke-linecap="round"><path d="M92 180l11 11m0 -11l-11 11"/></g>`:''}
  ${tx(110,31,B,'Lado de dentro')}${tx(64,155,R,'Condena',1,'end')}${tx(161,146,C,'Llave',1,'start')}${tx(154,122,'#aebbb9','Corona',1,'start')}${tx(234,132,B,'Marco')}
  ${tx(140,190,'#ff8b7a','Se bloquea',rojo)}${tx(136,190,B,'Abierta',Math.max(0,abierta*3-2)*(1-rojo))}${tx(78,190,R,'Activada',Math.max(0,e.con*3-2)*Math.max(0,1-e.tope*5))}</svg>`;};
