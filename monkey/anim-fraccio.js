// Paso de un fraccionamiento en descenso, con comba normal. Manual ANETVA, cap. III, 3.5: se resuelve como un cambio de línea.
// Simplificado: solo está fraccionada la cuerda de trabajo, así que el anticaídas no cambia de cuerda.
import {ease,mez} from './anim-ascenso.js?v=1';
import {p,linea,persona,halo,descensor,ventral,puno,anti,nom,marco,A,Z,C,R,GRIS} from './anim-nudo.js?v=1';
export const titulo='Paso de un fraccionamiento en descenso';
export const pasos=[['Llega al fraccionamiento','Se queda un poco por debajo del nudo. El círculo marca de dónde cuelga: del {c:descensor}.'],['Pone los bloqueadores','El {a:puño} y el {z:ventral} van en la cuerda que sale por debajo del nudo.'],['Cuelga de los bloqueadores','Acciona el {c:descensor} y baja hasta que lo sujetan el {a:puño} y el {z:ventral}.'],['Cambia el descensor','Lo quita de la cuerda de arriba y lo pone debajo del {z:ventral}.'],['Cuelga del descensor','Quita el {z:ventral} y el {a:puño}, y sigue bajando.']];
const T=130,B=156,S=184,N=22;
// t: 0 en el descensor, cuerda de arriba · 1 bloqueadores puestos · 2 cuelga de ellos · 3 descensor en la de abajo · 4 bloqueadores fuera
export const est=t=>{const pu=ease(t/.5),ve=ease((t-.5)/.45),pasa=ease((t-1.1)/.9),ca=ease((t-2.15)/.75),sube=ease((t-3)/.2)-ease((t-3.3)/.25),qv=ease((t-3.15)/.25),qp=ease((t-3.55)/.2),fin=ease((t-3.72)/.28);
  // Al ceder el descensor, el cuerpo se va hacia la cuerda de abajo
  const aro=[117+26*pasa,112+12*pasa-7*sube+5*ease((t-3.3)/.25)+10*fin],tx=T+9*pasa,des=mez([tx,aro[1]-19],[B,aro[1]+16-22*ease((t-3.2)/.35)],ca);
  des[0]-=30*Math.sin(Math.PI*ca);
  return{aro,pu:pu-qp,ve:ve-qv,puno:mez(mez([98,140],[B,58],pu),[aro[0]-16,aro[1]+26],qp),ventral:mez(mez([121,118],[B,117],ve),[aro[0]+2,aro[1]+8],qv),des,ca,fin,peso:t<1.75?'d':t<3.35?'v':'d',anti:[S,50+8*pasa+8*fin]};};
export const dibuja=t=>{const e=est(t),[ax,ay]=e.aro,cad=[ax-13,ay+7],bajo=[e.des[0]-2,e.des[1]+13],v=(a,b)=>ease((t-a)/.12)-ease((t-b)/.12);
  let m1=mez([ax+12,ay+20],[e.puno[0]-3,e.puno[1]+4],v(.02,.5)+v(3.5,3.75));m1=mez(m1,[e.ventral[0]-3,e.ventral[1]+6],v(.5,1.05)+v(3.1,3.45));m1=mez(m1,[e.puno[0]-3,e.puno[1]+4],v(1.1,3.05));
  const [at,cu,br]=persona(e.aro,m1,bajo,[ax+24,ay+32],[ax+9,ay+45]);
  // La cuerda de arriba: tensa hasta el descensor y luego la comba, que sube al nudo. Sin él, cuelga floja.
  const k=e.ca,yd=k<.02?e.des[1]:95+30*ease(k/.3),y2=t<1.1?162:162-8*ease(t-1.1),suelta=k>=.02;
  const comba=`<path d="M${T} -20L${suelta?`${T} 70C${T} 120 ${T-6} 168 ${T+4} 171`:`${p(e.des)}C${T} ${(yd+40).toFixed(1)} ${T-4} ${(y2+6).toFixed(1)} ${T+4} ${(y2+9).toFixed(1)}`}S${B-14} 60 ${B-4} ${N+3}" fill="none" stroke="#7d8b89" stroke-width="3"/>`;
  const tensa=(x,a,b)=>`<path d="M${x} ${a}V${b.toFixed(1)}" stroke="#f3f7f6" stroke-width="3"/>`,arr=t<1.75,carga=e.peso==='v'?e.ventral[1]:e.des[1];
  return marco(titulo,`<path d="M${S} -20V200" stroke="${GRIS}" stroke-width="2.6"/>${comba}<path d="M${B} ${N}V200" stroke="#7d8b89" stroke-width="3"/>${arr?`<path d="M${T} -20L${p(e.des)}" stroke="#f3f7f6" stroke-width="3"/>`:tensa(B,N,carga)}
  <rect x="${B-11}" y="${N-23}" width="22" height="9" rx="2.500" fill="#6d7c81"/><circle cx="${B}" cy="${N-18.5}" r="2.600" fill="#0b100f"/><rect x="${B-4}" y="${N-17}" width="8" height="15" rx="4" fill="none" stroke="#dfe7e5" stroke-width="2.400"/><rect x="${B-6}" y="${N-5}" width="12" height="13" rx="5" fill="#f3f7f6"/><path d="M${B-5} ${N-2}l10 6M${B-5} ${N+4}l10 -6" stroke="#6d7c81" stroke-width="1.400"/>
  <g fill="${GRIS}"><text x="${T-6}" y="-7" text-anchor="end">Trabajo</text><text x="${S+7}" y="-7">Seguridad</text></g>
  ${at}${cu}${linea([[ax-8,ay-31],[S-7,e.anti[1]+2]],R,2)}<path d="M${p(e.aro)}Q${((ax+e.puno[0])/2+8).toFixed(1)} ${((ay+e.puno[1])/2+14).toFixed(1)} ${p([e.puno[0]-1,e.puno[1]+10])}" fill="none" stroke="${A}" stroke-opacity=".7" stroke-width="1.500" opacity="${Math.min(1,e.pu*4).toFixed(2)}"/>
  ${linea([e.aro,e.ventral],Z,2.4,`opacity="${Math.min(1,e.ve*4).toFixed(2)}"`)}${linea([e.aro,[e.des[0]-2,e.des[1]+6]],C,2.4)}${e.peso==='d'?halo(e.des):halo([B,e.ventral[1]])+halo(e.puno)}
  ${descensor(e.des)}${ventral(e.ventral,Math.min(1,e.ve*5))}${puno(e.puno,Math.min(1,e.pu*5))}${anti(e.anti)}${br}
  <text x="194" y="${N}" fill="#dfe7e5">Nudo</text><path d="M190 ${N-4}L${B+8} ${N+1}" stroke="#dfe7e5" stroke-width=".9"/>${nom(e.anti[1],S+8,e.anti[1],R,'Anticaídas',1,197)}${nom(80,B+8,e.puno[1]+4,A,'Puño',e.pu>.9?1:0)}${nom(108,B+6,e.ventral[1],Z,'Ventral',e.ve>.9?1:0)}
  ${nom(136,e.des[0]+13,e.des[1]+2,C,'Descensor',k>0&&k<1?0:1)}`);};
