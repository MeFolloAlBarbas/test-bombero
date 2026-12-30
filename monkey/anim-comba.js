// Paso de un fraccionamiento en descenso con comba corta. Manual ANETVA, cap. III, 3.5: la misma maniobra, pero anclándose a la cabecera del fraccionamiento.
// Solo está fraccionada la cuerda de trabajo, así que el anticaídas no cambia de cuerda.
import {ease,mez} from './anim-ascenso.js?v=1';
import {p,linea,persona,halo,descensor,anti,nom,marco,A,Z,C,R,GRIS} from './anim-nudo.js?v=1';
export const titulo='Fraccionamiento con comba corta, en descenso';
export const pasos=[['La comba es corta','No da para pasar como en un cambio de línea. Cuelga del {c:descensor}: lo marca el círculo.'],['Se cuelga de la cabecera','Engancha el {z:amarre} al anclaje y acciona el {c:descensor} hasta que lo sujeta el {z:amarre}.'],['Cambia el descensor','Quita el {c:descensor} de la cuerda de arriba y lo pone en la que sale por debajo.'],['Pisa el pedal','Pone el {a:pedal} en la cabecera, pisa y recupera cuerda: ya cuelga del {c:descensor}.'],['Sigue bajando','Retira el {a:pedal} y el {z:amarre}, y continúa el descenso.']];
const T=130,B=162,S=184,N=44,H=[147,N];
// Dos movimientos en el primer paso: engancha el amarre y se deja caer en él
const hora=t=>t<1?2*t:t+1;
export const est=u=>{const t=hora(u),en=ease((t-.1)/.6),baja=ease((t-1.1)/.75),ca=ease((t-2.15)/.7),pe=ease((t-3)/.25),pisa=ease((t-3.25)/.3),sienta=ease((t-3.7)/.25),qp=ease((t-4.05)/.25),qa=ease((t-4.3)/.25),sig=ease((t-4.55)/.45);
  const aro=[115+26*baja,82+24*baja-19*pisa+9*sienta+32*sig],des=mez([T+3*baja,aro[1]-19+4*baja],[B,121],ca);des[0]-=22*Math.sin(Math.PI*ca);
  if(t>3){des[1]=121-(121-79)*ease((t-3.3)/.35)+32*sig;}
  return{aro,en:en-qa,baja,ca,des,pe:pe-qp,pisa:pisa-ease((t-3.95)/.15),sig,anti:[S,28+14*baja-8*pisa+4*sienta+28*sig],peso:t<1.8?'d':t<3.75?'a':'d'};};
export const dibuja=u=>{const e=est(u),t=hora(u),[ax,ay]=e.aro,ver=k=>Math.min(1,Math.max(0,k*5)),v=(a,b)=>ease((t-a)/.12)-ease((t-b)/.12);
  // El amarre: su mosquetón va del arnés al anclaje
  const am=mez([ax-3,ay+16],H,e.en),largo=63,d=Math.hypot(am[0]-ax,am[1]-ay),flecha=d<largo?Math.sqrt(largo*largo-d*d)*.55:0,ped=mez([ax-6,ay+22],[H[0]-6,N],e.pe),pie0=[ax+24,ay+32],suelo=[149,155],pie=mez(pie0,suelo,ease((t-3.12)/.18)*(1-ease((t-3.95)/.15)));
  let m1=mez([ax+12,ay+20],[am[0]-2,am[1]+5],v(.02,.95)+v(4.25,4.6));m1=mez(m1,[e.des[0]-3,e.des[1]-2],v(1,2.95));m1=mez(m1,[ped[0]-1,ped[1]+5],v(2.98,3.28)+v(4,4.27));m1=mez(m1,[B-2,e.des[1]-20+12*Math.sin(t*22)*v(3.4,3.68)],v(3.3,3.9));
  const [at,cu,br]=persona(e.aro,m1,[e.des[0]-2,e.des[1]+14],pie,[ax+9,ay+45]);
  // Cuerda de arriba: tensa hasta el descensor; luego la comba corta sube al nudo
  const suelta=e.ca>=.02,fx=suelta?T-2*e.ca:e.des[0],fy=suelta?70+20*e.ca:e.des[1],arriba=e.peso==='d'&&!suelta;
  const comba=`<path d="M${p([fx,fy-(suelta?26:0)])}C${p([fx-1,fy+16])} ${p([fx+3,fy+34])} ${p([fx+12,fy+34])}S${p([B-9,N+44])} ${p([B-3,N+16])}" fill="none" stroke="#7d8b89" stroke-width="3"/>`;
  const carga=e.peso==='d'&&!arriba;
  return marco(titulo,`<path d="M${S} -20V200" stroke="${GRIS}" stroke-width="2.6"/><path d="M${T} -20L${p([fx,fy-(suelta?26:0)])}" stroke="${arriba?'#f3f7f6':'#7d8b89'}" stroke-width="3"/>${comba}<path d="M${B} ${N+8}V200" stroke="#7d8b89" stroke-width="3"/>${carga?`<path d="M${B} ${N+8}V${e.des[1].toFixed(1)}" stroke="#f3f7f6" stroke-width="3"/>`:''}
  <rect x="139" y="${N-8}" width="33" height="10" rx="2.500" fill="#6d7c81"/><circle cx="${H[0]}" cy="${N-3}" r="2.600" fill="#0b100f"/><circle cx="${B}" cy="${N-3}" r="2.600" fill="#0b100f"/><rect x="${B-4}" y="${N-3}" width="8" height="15" rx="4" fill="none" stroke="#dfe7e5" stroke-width="2.400"/><rect x="${B-6}" y="${N+9}" width="12" height="13" rx="5" fill="#f3f7f6"/><path d="M${B-5} ${N+12}l10 6M${B-5} ${N+18}l10 -6" stroke="#6d7c81" stroke-width="1.400"/>
  <g fill="${GRIS}"><text x="${T-6}" y="-7" text-anchor="end">Trabajo</text><text x="${S+7}" y="-7">Seguridad</text></g>
  ${at}${cu}<g opacity="${ver(e.pe).toFixed(2)}">${linea([ped,[pie[0]+3-8*(1-e.pisa),Math.max(ped[1]+20,mez(pie0,suelo,e.pe)[1]-5)]],A,2)}<path d="M${p([pie[0]-7,pie[1]+4.5])}h17" stroke="${A}" stroke-width="3.400" stroke-linecap="round"/></g>
  ${linea([[ax-8,ay-31],[S-7,e.anti[1]+2]],R,2)}<g opacity="${ver(e.en).toFixed(2)}"><path d="M${p(e.aro)}Q${p([(ax+am[0])/2+4,(ay+am[1])/2+flecha])} ${p([am[0],am[1]+7])}" fill="none" stroke="${Z}" stroke-width="3.200"/></g>${linea([e.aro,[e.des[0]-2,e.des[1]+6]],C,2.4)}
  ${e.peso==='d'?halo(e.des):halo([H[0],N+3])}<g opacity="${ver(e.en).toFixed(2)}"><rect x="${(am[0]-4).toFixed(1)}" y="${(am[1]-5).toFixed(1)}" width="8" height="14" rx="4" fill="none" stroke="${Z}" stroke-width="2.600"/></g>${descensor(e.des)}${anti(e.anti)}${br}
  ${nom(e.anti[1],S+8,e.anti[1],R,'Anticaídas',1,197)}${nom(N+16-24*e.sig,B+7,N+15,'#dfe7e5','Nudo',1,190)}${nom(82,(ax+am[0])/2+6,(ay+am[1])/2,Z,'Amarre',ease((e.en-.9)*10))}${nom(136,e.des[0]+13,e.des[1]+2,C,'Descensor',e.ca>0&&e.ca<1?0:1)}${nom(162,pie[0]+12,pie[1]+4,A,'Pedal',e.pe>.9&&(e.pisa>.9||t>3.9)?1:0)}`);};
