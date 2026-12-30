// Paso de nudo cuando la cuerda dañada es la de seguridad. Manual ANETVA, cap. III, 3.6: puño y ventral en ella y, con las 2 cuerdas, se pasa el anticaídas.
import {ease,mez} from './anim-ascenso.js?v=1';
export const titulo='Paso de nudo: cuerda de seguridad dañada';
export const pasos=[['El nudo aísla el daño','El {r:anticaídas} no puede pasar por el nudo. El círculo marca de dónde cuelga: del {c:descensor}.'],['Se ancla a la cuerda dañada','Pone en ella el {a:puño} y el {z:ventral}, como en el cambio de línea.'],['Pasa el anticaídas','Ya está anclado a 2 cuerdas: abre el {r:anticaídas} y lo pone al otro lado del nudo.'],['Quita los bloqueadores','Retira el {z:ventral} y el {a:puño}, y sigue bajando con el {r:anticaídas} libre.']];
// ---- Persona y aparatos, que comparten también las demás maniobras de cuerda
export const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',GRIS='#aebbb9',ROJO='#ff6b5e';
export const p=a=>a.map(v=>v.toFixed(1)).join(' '),linea=(L,c,w,x='')=>`<path d="M${L.map(p).join('L')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
// Codo o rodilla: el tercer vértice de un triángulo de lados l1 y l2
export const dobla=(a,b,l1,l2,s)=>{const dx=b[0]-a[0],dy=b[1]-a[1],D=Math.hypot(dx,dy)||1,d=Math.min(D,l1+l2-.01),x=(l1*l1-l2*l2+d*d)/2/d,h=Math.sqrt(Math.max(0,l1*l1-x*x))*s;return[a[0]+(dx*x-dy*h)/D,a[1]+(dy*x+dx*h)/D];};
export const linde=(a,b,m)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]);return d>m?mez(a,b,m/d):b;};
// Cuerpo colgado de la anilla ventral «aro». m1 y m2: las manos. [detrás, cuerpo, brazo de delante]
export const persona=(aro,m1,m2,pie,pie2)=>{const [ax,ay]=aro,cad=[ax-13,ay+7],cue=[ax-22,ay-44],hom=[cue[0]+3,cue[1]+8],cab=[cue[0]+5,cue[1]-14];
  const pierna=(c,f,k,col)=>linea([c,dobla(c,f,35,37,-1),f],col,k)+linea([f,[f[0]+9,f[1]+1]],'#232d2f',8),brazo=(h,m,col)=>{m=linde(h,m,71);return linea([h,dobla(h,m,36,36,1),m],col,9.5)+`<circle cx="${m[0].toFixed(1)}" cy="${m[1].toFixed(1)}" r="5" fill="#d8a88a"/>`;};
  return[pierna([cad[0]-2,cad[1]],pie2,11,'#34474f')+brazo([hom[0]-3,hom[1]+1],m2,'#47606a'),
  linea([cad,mez(cad,cue,.92)],'#5f7f8b',21)+pierna(cad,pie,12.5,'#4b6470')+linea([[cad[0]-9,cad[1]-6],[ax-1,ay+1]],'#dfe7e5',3)+linea([[hom[0]+4,hom[1]-1],[ax-7,ay-31],[ax-1,ay]],'#dfe7e5',2.4)+linea([[cad[0]+2,cad[1]+8],[ax-1,ay+1]],'#dfe7e5',2.4)+
  `<circle cx="${cab[0]}" cy="${cab[1].toFixed(1)}" r="9.5" fill="#d8a88a"/><path d="M${p([cab[0]-12,cab[1]-1])}a12 12.5 0 0 1 24 -1l3 2.5h-27z" fill="#e9efee"/>`,brazo(hom,m1,'#6d8f9c')];};
const en=(q,s,o=1)=>`<g transform="translate(${p(q)})" opacity="${o.toFixed(2)}">${s}</g>`;
export const halo=(q,o=1)=>en(q,'<circle r="17" fill="#fff" fill-opacity=".1" stroke="#fff" stroke-opacity=".75" stroke-width="1.2"/>',o);
export const descensor=(q,o)=>en(q,`<rect x="-8" y="-10" width="16" height="20" rx="6" fill="${C}"/><circle cy="-4" r="2.6" fill="#5b3517"/><circle cy="4" r="2.6" fill="#5b3517"/><path d="M6 -6l8 9" stroke="${C}" stroke-width="3.4" stroke-linecap="round"/>`,o);
export const ventral=(q,o)=>en(q,`<rect x="-5" y="-8" width="10" height="16" rx="3" fill="${Z}"/><path d="M1 -4L1 3" stroke="#28425c" stroke-width="2.6" stroke-linecap="round"/>`,o);
export const puno=(q,o)=>en(q,`<path d="M-9 -11h13a3 3 0 0 1 3 3v17a4 4 0 0 1 -4 4h-9a5 5 0 0 1 -5 -5z" fill="${A}"/><rect x="-5.5" y="-3" width="6" height="11" rx="2.5" fill="#5c4a10"/>`,o);
// ab: abierto de 0 a 1
export const anti=(q,ab=0)=>en(q,`<rect x="-7" y="-8.5" width="14" height="17" rx="4.5" fill="${R}"/><path d="M0 -5V5" stroke="#5e2233" stroke-width="3" stroke-linecap="round"/><g transform="rotate(${(-75*ab).toFixed(1)} 5 8)"><rect x="3.4" y="-8.5" width="4.4" height="17" rx="2" fill="#ffc2d0"/></g>`);
export const nom=(y,x0,y0,c,s,o=1,x=190)=>`<g opacity="${o.toFixed(2)}"><path d="M${p([x0,y0])}L${x-6} ${y.toFixed(1)}H${x}" fill="none" stroke="${c}" stroke-width=".9"/><text x="${x+4}" y="${(y+4).toFixed(1)}" fill="${c}">${s}</text></g>`;
export const marco=(que,s)=>`<svg viewBox="22 -20 260 200" role="img" aria-label="${que}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">${s}</svg>`;
// ---- La maniobra. t: 0 llega al nudo · 1 puño y ventral puestos · 2 anticaídas al otro lado · 3 bloqueadores fuera y baja
const T=138,S=164,N=64;
export const est=t=>{const pu=ease(t/.55),ve=ease((t-.5)/.5),k=t-1,quV=ease((t-2)/.3),quP=ease((t-2.25)/.3),baja=16*ease((t-2.55)/.45),aro=[125,124+baja];
  // El anticaídas: se abre, sale de la cuerda, salva el nudo por fuera y se cierra debajo
  const sale=ease(k/.25)-ease((k-.7)/.2),pasa=ease((k-.25)/.45);
  return{aro,pu:pu-quP,ve:ve-quV,ab:ease(k/.15)-ease((k-.85)/.15),desc:[T,106+baja],anti:[S-17*sale,46+38*pasa+baja*.8],puno:mez([106,150],[S,107],pu-quP),ventral:mez([129,130],[152,131],ve-quV),k};};
export const dibuja=t=>{const e=est(t),[ax,ay]=e.aro,des=[136,128],col=[e.puno[0]-2,e.puno[1]+4];
  const toca=(a,b)=>ease((t-a)/.12)-ease((t-b)/.12);
  // Una mano frena siempre bajo el descensor; la otra pone, pasa y quita
  let m1=mez([139,141+ay-124],col,ease(t/.15));m1=mez(m1,[e.ventral[0]-2,e.ventral[1]+6],toca(.5,1.02));m1=mez(m1,[e.anti[0]-5,e.anti[1]+6],toca(1.02,2));m1=mez(m1,[e.ventral[0]-2,e.ventral[1]+6],toca(2,2.27));m1=mez(m1,[139,ay+17],ease((t-2.5)/.15));
  const [at,cu,br]=persona(e.aro,m1,[des[0],des[1]+ay-124],[147,155+ay-124],[133,168+ay-124]),q=e.ve*12;
  const est_=[117,ay-31],nudo=`<path d="M${S} ${N-4}C176 ${N-20} 190 ${N-14} 190 ${N}S176 ${N+20} ${S} ${N+4}" fill="none" stroke="#dfe7e5" stroke-width="2.8"/><path d="M188.500 ${N-7}Q191.500 ${N} 188.500 ${N+7}" fill="none" stroke="${ROJO}" stroke-width="4"/><path d="M191 ${N-4}l5 -3M191.500 ${N}h5.500M191 ${N+4}l5 3" stroke="${ROJO}" stroke-width="1.2" stroke-linecap="round"/><rect x="${S-6}" y="${N-8}" width="12" height="16" rx="5" fill="#dfe7e5"/><path d="M${S-5} ${N-3}l10 6M${S-5} ${N+3}l10 -6" stroke="#6d7c81" stroke-width="1.4"/>`;
  return marco(titulo,`<path d="M${T} -20V${ay-18}" stroke="#f3f7f6" stroke-width="3"/><path d="M${T} ${ay-18}V200" stroke="#7d8b89" stroke-width="3"/><path d="M${S} -20V${107}L${(S-q).toFixed(1)} 131V200" fill="none" stroke="${GRIS}" stroke-width="2.8" stroke-linejoin="round"/>${nudo}
  <g fill="${GRIS}"><text x="${T-6}" y="-7" text-anchor="end">Trabajo</text><text x="${S+7}" y="-7">Seguridad</text></g>
  ${at}${cu}<path d="M${p(e.aro)}Q${((ax+e.puno[0])/2+2).toFixed(1)} ${((ay+e.puno[1])/2+16).toFixed(1)} ${p([e.puno[0]-3,e.puno[1]+10])}" fill="none" stroke="${A}" stroke-opacity=".7" stroke-width="1.5" opacity="${Math.min(1,e.pu*4).toFixed(2)}"/>
  ${linea([e.aro,e.ventral],Z,2.4,`opacity="${Math.min(1,e.ve*4).toFixed(2)}"`)}${linea([est_,mez(est_,[e.anti[0]-7,e.anti[1]+2],1)],R,2)}${linea([e.aro,[e.desc[0]-2,e.desc[1]+6]],C,2.4)}
  ${halo(e.desc)}${descensor(e.desc)}${ventral(e.ventral,Math.min(1,e.ve*5))}${puno(e.puno,Math.min(1,e.pu*5))}${anti(e.anti,e.ab)}${br}
  <text x="201" y="${N+4}" fill="${ROJO}">Daño</text>${nom(Math.min(34,e.anti[1]-10)+52*ease((t-1.3)/.4)+(ay-124)*.8,e.anti[0]+8,e.anti[1],R,'Anticaídas',1-ease((t-1.15)/.1)+ease((t-1.8)/.15))}${nom(110,S+8,108,A,'Puño',e.pu>.9?1:e.pu*e.pu*.5)}${nom(133,158,132,Z,'Ventral',e.ve>.9?1:e.ve*e.ve*.5)}
  <text x="84" y="${(ay-6).toFixed(1)}" text-anchor="end" fill="${C}">Descensor</text><path d="M87 ${(ay-10).toFixed(1)}L129 ${(ay-18).toFixed(1)}" stroke="${C}" stroke-width=".9"/>`);};
