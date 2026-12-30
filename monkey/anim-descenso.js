// Cambio de ascenso a descenso: el mismo bombero que en el contrario. Pasos: manual ANETVA, 3.3, y NTP 1.111, figura 7.
import {ease,mez,bombero,CUERDA,DESC} from './anim-ascenso.js?v=1';
export const titulo='Cambio de ascenso a descenso';
export const pasos=[['Cuelga del ventral','Viene subiendo. El círculo marca de dónde cuelga: del {z:ventral}.'],['Pone el descensor','El {c:descensor} va por debajo del {z:ventral}, lo más cerca posible.'],['Baja el puño a la cara','Si no baja el {a:puño}, al sentarse se queda colgado de él y no del {c:descensor}.'],['Abre el ventral y se sienta','Pisa el estribo, se eleva un poco, suelta el {z:ventral} y baja hasta el {c:descensor}.'],['Quita el puño','Cuelga el {a:puño} del arnés y empieza a bajar.']];
// t: 0 en el ventral · 1 descensor puesto · 2 puño abajo · 3 sentado en el descensor · 4 puño fuera
export const est=t=>{const pon=ease(t/.8),baja=ease((t-1)/.8),sube=ease((t-2)/.3),suelta=ease((t-2.3)/.25),sienta=ease((t-2.55)/.42),quita=ease((t-3.2)/.7),pie=ease((t-3)/.25);
  const aro=[125,91-5*sube+38*sienta],puno=mez([CUERDA,30+17*baja],[101,aro[1]+20],quita),desc=mez([106,aro[1]+22],[CUERDA,DESC],pon),ventral=[125+13*(1-suelta),aro[1]-3];
  const m0=[desc[0]-2,desc[1]+7],m2=t<1?m0:t<2?m0:t<2.3?mez(m0,[ventral[0]-3,ventral[1]+7],sube):t<2.6?[ventral[0]-3,ventral[1]+7]:mez([ventral[0]-3,ventral[1]+7],[136,128],sienta);
  return{aro,puno,desc,ventral,m1:[puno[0]-2,puno[1]+4],m2,mete:1-suelta,pon:1,lazo:1-quita,pie:mez([131,156+17*baja],[146,162],pie),peso:t<2.2?'ventral':t<2.93?'puno':'desc',ve:{puno:1-ease((t-3.2)/.2),ventral:1-ease((t-2.35)/.2),desc:ease((t-.7)/.3)}};};
export const dibuja=t=>bombero(est(t),titulo);
