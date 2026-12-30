// Arco eléctrico al abrir un interruptor de potencia y cómo se apaga. Manual de Infraestructuras eléctricas, «¿Cómo funciona un interruptor de potencia?».
import {flujo} from './anim-ascenso.js?v=1';
export const titulo='El arco eléctrico al abrir';
export const fluye='11111';
export const pasos=[['Cerrado','Los dos {c:contactos} se tocan. La corriente pasa.'],['Se separan y salta el arco','La corriente no se corta: cruza el hueco. Eso es el {a:arco}.'],['El gas también conduce','El {a:arco} lo calienta a miles de grados. El {z:gas} se ioniza y deja pasar la corriente.'],['El gas sopla el arco','El calor da presión y mueve el {z:gas}: se lleva los {a:iones} y enfría el {a:arco}.'],['Arco apagado','El {a:arco} se rompe. Ahora sí: ya no pasa corriente.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',G1='#46555a',G2='#6d7c81',G3='#aebbb9',G4='#dfe7e5',F='#0b100f';
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
const mz=(a,b,k)=>a+(b-a)*k;
const n1=v=>v.toFixed(1);
const pt=L=>L.map(p=>n1(p[0])+' '+n1(p[1])).join('L');
const lin=(L,c,w=2,o=1,x='')=>`<path d="M${pt(L)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o.toFixed(2)}" ${x}/>`;
// Un recorrido de puntos: su largo y dónde cae la distancia d
const via=L=>{const l=L.slice(1).map((p,i)=>Math.hypot(p[0]-L[i][0],p[1]-L[i][1]));return{T:l.reduce((a,b)=>a+b,0),en:d=>{let i=0;while(i<l.length-1&&d>l[i])d-=l[i++];const k=l[i]?d/l[i]:0;return[mz(L[i][0],L[i+1][0],k),mz(L[i][1],L[i+1][1],k)];}};};
// Puntos que avanzan por un recorrido; f: cuántos huecos llevan andados
const corre=(L,c,f,o=1,sep=10,r=1.9)=>{if(o<.02)return '';const v=via(L),n=Math.max(1,Math.round(v.T/sep));let s='';for(let i=0;i<n;i++){const p=v.en((((i+f)%n+n)%n)/n*v.T);s+=`<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${r}"/>`;}return `<g fill="${c}" opacity="${o.toFixed(2)}">${s}</g>`;};
const fle=(x,y,g,c,o=1,k=1)=>`<path transform="translate(${n1(x)} ${n1(y)}) rotate(${g}) scale(${k})" d="M-4 -5L3 0L-4 5" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="${o.toFixed(2)}"/>`;
const txt=(x,y,s,c=G3,a='middle',o=1)=>`<text x="${n1(x)}" y="${n1(y)}" text-anchor="${a}" fill="${c}" opacity="${o.toFixed(2)}">${s}</text>`;
const svg=(que,s)=>`<svg viewBox="-130 -100 260 200" role="img" aria-label="${que}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">${s}</svg>`;
// hueco: separación de los contactos · arco: fuerza del arco · ion: gas que conduce · sop: gas en movimiento · pasa: corriente
export const est=t=>{const hueco=26*ease((t-.1)/.9)+16*ease(t-1)+10*ease(t-3),corta=ease((t-3.25)/.4);return{hueco,ion:ease((t-1.1)/.7)*(1-ease((t-2.5)/1.1)),sop:ease((t-2.1)/.4)*(1-ease((t-3.7)/.3)),arco:hueco<.3?0:Math.min(1,hueco/6)*(1+.35*ease(t-1)-.65*ease((t-2.2)/.8))*(1-corta),pasa:1-corta};};
const Y=-22,CX=12;
const chorro=q=>[[CX+q*37,84],[CX+q*37,44],[CX+q*26,20],[CX+q*9,8],[CX+q*10,-10],[CX+q*24,-28],[CX+q*37,-50],[CX+q*37,-84]];
export const dibuja=t=>{const e=est(t),y2=Y+e.hueco,f=(t+flujo.n)*26,rayo=(k,w,c,o)=>{const n=7,L=[];for(let i=0;i<=n;i++){const u=i/n,b=Math.sin(u*Math.PI)*(3+k*2.6);L.push([CX+b*Math.sin(f*.9+i*2.3+k*2.1),mz(Y-1,y2+1,u)]);}return lin(L,c,w,o);};
  // Gas quieto: puntos repartidos por la cámara, fuera de los contactos
  let gas='';for(let i=0;i<54;i++){const q=i%2?1:-1,x=CX+q*(17+(i*7.3)%28),y=-82+(i*29.7)%166;gas+=`<circle cx="${n1(x+Math.sin(f*.12+i)*1.4)}" cy="${n1(y+Math.cos(f*.1+i*2)*1.4)}" r="1.900"/>`;}
  // Iones: gas que el arco ha vuelto conductor; el soplo se los lleva hacia arriba
  let ion='';for(let i=0;i<16;i++){const q=i%2?1:-1,u=(i*.618)%1,s=ease((t-2.15)/.8),x=CX+q*(7+(i*3.7)%11+s*14),y=mz(Y+2,y2-2,u)-s*(30+(i*5)%22);ion+=`<circle cx="${n1(x+Math.sin(f*.5+i)*1.500)}" cy="${n1(y)}" r="2.600"/>`;}
  const cir=[[CX,-86],[CX,-94],[-112,-94],[-112,94],[CX,94],[CX,86]],cond=[[CX,86],[CX,-86]],on=e.pasa;
  return svg('Interruptor por dentro: contactos, gas y arco eléctrico',`${lin(cir,G1,3)}${corre(cir.slice().reverse(),G4,-f*.6,on*.95,11,2)}
  <rect x="${CX-50}" y="-88" width="100" height="176" rx="12" fill="#16222b" stroke="${G2}" stroke-width="2"/>
  <g fill="${Z}" opacity="${(.6-.35*e.sop).toFixed(2)}">${gas}</g>${corre(chorro(1),Z,f*.8,e.sop,7.5,2.2)}${corre(chorro(-1),Z,f*.8,e.sop,7.5,2.2)}
  ${e.arco>.02?`<radialGradient id="ar"><stop offset=".2" stop-color="${A}"/><stop offset="1" stop-color="${A}" stop-opacity="0"/></radialGradient><ellipse cx="${CX}" cy="${n1((Y+y2)/2)}" rx="${n1(12+20*e.ion+6*e.arco)}" ry="${n1(e.hueco/2+5)}" fill="url(#ar)" opacity="${(.3+.25*e.ion+.1*e.arco).toFixed(2)}"/>`:''}<g fill="${A}" opacity="${e.ion.toFixed(2)}">${ion}</g>
  <path d="M${CX-11} -88H${CX+11}V${Y-6}Q${CX+11} ${Y} ${CX} ${Y}Q${CX-11} ${Y} ${CX-11} ${Y-6}Z" fill="${C}"/><path d="M${CX-11} 88H${CX+11}V${n1(y2+6)}Q${CX+11} ${n1(y2)} ${CX} ${n1(y2)}Q${CX-11} ${n1(y2)} ${CX-11} ${n1(y2+6)}Z" fill="${C}"/>
  ${e.hueco<.3?'':rayo(2,2.2*e.arco,A,.75)+rayo(1,3.4*e.arco,A,1)+rayo(0,1.8*e.arco,'#fff',1)}
  ${corre(cond.slice(0,1).concat([[CX,y2+4]]),'#5b3517',f*.6,on,11,2)}${corre([[CX,Y-4],[CX,-86]],'#5b3517',f*.6,on,11,2)}
  <circle cx="-112" cy="0" r="13" fill="${F}" stroke="${on>.5?G4:G2}" stroke-width="2"/><circle cx="-112" cy="0" r="${n1(9*on)}" fill="${G4}"/>
  ${txt(-94,-3,on>.5?'Pasa':'No pasa',on>.5?G4:G3,'start')}${txt(-94,11,'corriente',on>.5?G4:G3,'start')}
  ${txt(70,-46,'Contacto',C,'start')}${txt(70,-33,'fijo',C,'start')}${txt(70,58,'Contacto',C,'start')}${txt(70,71,'móvil',C,'start')}
  ${lin([[CX+16+12*e.ion,(Y+y2)/2],[66,4]],A,1,Math.min(1,e.arco*2))}${txt(70,8,'Arco',A,'start',Math.min(1,e.arco*2))}
  ${lin([[-36,54],[-44,54]],Z,1)}${txt(-48,58,'Gas',Z,'end')}${e.hueco>1&&t<1?fle(CX,72,90,F,1-t):''}`);};
