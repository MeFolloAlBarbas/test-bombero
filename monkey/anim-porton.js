// Las 3 opciones de la salida 1 por el portón trasero. Manual DGT-APRAT II, fase 3, «Salida 1 por luna trasera o portón trasero».
import {ease,mez} from './anim-ascenso.js?v=1';
import {linea,A,Z,C,R,GRIS} from './anim-nudo.js?v=1';
import {va,victima,mano,tabla,escena,rotulo} from './anim-pivotar.js?v=1';
export const titulo='Salida 1 por el portón trasero: 3 opciones';
export const pasos=[['Sale por detrás','La {z:víctima} va delante. La {a:tabla} entra por el portón trasero, con los respaldos libres bajados.'],['Opción 1: tracción axilar','La {a:tabla larga} queda por arriba de la pelvis. Luego se desliza a la {z:víctima} sobre ella.'],['Opción 2: con tabla corta','La {z:víctima} baja junto a la {r:tabla corta}, la elevan y entra la {a:larga}.'],['Opción 3: baja con el respaldo','La {z:víctima} baja con su {c:respaldo}, la elevan y la {a:tabla larga} queda por debajo de la pelvis.']];
export const HX=60,HY=128;
// Estado: [sube la víctima, gira su tronco, gira el respaldo, tabla larga x, y, tabla corta dentro, manos axilas, manos bajo el cuerpo]
const F=224,INI=[0,-75,-75,F,126,0,0,0],YT=[126,120];
const f=(x,a,b)=>ease((x-a)/(b-a));
const OPC=[x=>[4*(f(x,0,.2)-f(x,.72,.95)),-75+75*f(x,.72,.98),-75+75*f(x,.25,.5),F-(F-HX-15)*f(x,.45,.75),130,0,f(x,0,.12)-f(x,.94,1),0],
  x=>[4*(f(x,0,.15)-f(x,.3,.5))+12*f(x,.55,.7)-7*f(x,.88,1),-75+75*f(x,.32,.55),-75+75*f(x,.27,.5),F-(F-HX+12)*f(x,.68,.9),130,f(x,.08,.28),f(x,0,.1)-f(x,.5,.58),f(x,.55,.62)-f(x,.95,1)],
  x=>[11*(f(x,.4,.6)-f(x,.85,1)),-75+75*f(x,0,.36),-75+75*f(x,0,.36),F-(F-HX+12)*f(x,.6,.86),130,0,0,f(x,.38,.5)-f(x,.95,1)]];
export const est=t=>{const k=Math.max(0,Math.ceil(t-1e-6)-1),x=t-k,de=k?OPC[k-1](1):INI,v=x<.13?mez(de,INI,ease(x/.13)):OPC[k]((x-.13)/.87);return t<=0?{k:-1,v:INI,x:0}:{k,v,x:Math.max(0,(x-.13)/.87)};};
const LISTA=[['Tracción axilar','Baja el respaldo','Tabla larga y baja la espalda'],['Tracción axilar y tabla corta','Baja el respaldo con las dos','La elevan y entra la larga'],['Baja el respaldo con la víctima','La elevan','Tabla larga bajo la pelvis']],DE=[[0,.25,.5],[0,.3,.57],[0,.4,.62]];
export const dibuja=t=>{const {k,v,x}=est(t),[su,tr,re,lx,ly,co,ax,ba]=v,h=[HX,HY-su],q=(tr+75)/75,larga=va([lx,ly+10],0,0),b=[HX+13,HY+12],fin=k<0?0:ease((x-.86)/.14);
  // La tabla corta llega por detrás y se pega a la espalda
  const pe=va(va(h,tr,8),tr+90,12),cb=mez([270,96],pe,co),ca=mez([0],[tr],co)[0],ho=va(h,tr,33),hm=va(ho,tr+90,2);
  return escena(titulo,`<path d="M0 118H26L34 122H196L216 126V170H0Z" fill="#232d2f"/><path d="M0 118H22M216 126V170H0" fill="none" stroke="#46555a" stroke-width="2.500"/><path d="M22 118C30 84 44 62 70 62H176" fill="none" stroke="#46555a" stroke-width="5" stroke-linecap="round"/><path d="M176 62L232 50" stroke="#6d7c81" stroke-width="6" stroke-linecap="round"/>${rotulo(236,42,GRIS,'Portón',1,'end')}
  <path d="M8 196H252" stroke="#46555a" stroke-width="2.500"/><circle cx="176" cy="174" r="21" fill="#0b100f" stroke="#6d7c81" stroke-width="5"/><circle cx="176" cy="174" r="7" fill="#6d7c81"/>
  <path d="M136 156H200" stroke="#46555a" stroke-width="14" stroke-linecap="round"/>
  <path d="M30 148H68" stroke="${C}" stroke-opacity=".65" stroke-width="13" stroke-linecap="round"/>${linea([va(b,re,2+3*q),va(b,re,54)].map(z=>[z[0]+4,z[1]+8*q]),C,9)}
  ${tabla(larga,0,135)}${co>0?tabla(cb,ca,52,R):''}${victima(h,tr,-172+4*q,95)}
  ${mano(hm,60+60*q,ax,24)}${mano(va(h,100,10),100,ba,24)}${mano(va(va(h,tr,30),tr+90,10),100,ba,24)}
  ${fin>0?`<path d="M${HX} 104V166" stroke="#fff" stroke-width="1.600" stroke-dasharray="4 3" opacity="${fin.toFixed(2)}"/>${rotulo(HX,182,'#fff','Pelvis',fin,'middle')}`:''}
  ${k<0?rotulo(10,20,GRIS,'3 opciones para la misma salida')+rotulo(256,114,A,'Tabla larga',1,'end'):LISTA[k].map((s,i)=>{const o=ease((x-DE[k][i])/.06);return `<circle cx="14" cy="${10+16*i}" r="3" fill="#fff" opacity="${(.25+.75*o).toFixed(2)}"/>${rotulo(23,14+16*i,'#fff',s,.35+.65*o)}`;}).join('')}`);};
