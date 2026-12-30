// Maniobra de Rautek, vista desde arriba. Manual DGT-APRAT II, fase 3, «Maniobra de Rautek»: apoyos facial, biaxilar y antebraquial.
import {ease,mez} from './anim-ascenso.js?v=1';
import {p,linea,dobla,Z,C,R,GRIS} from './anim-nudo.js?v=1';
import {va,escena,rotulo} from './anim-pivotar.js?v=1';
export const titulo='Maniobra de Rautek';
export const pasos=[['Mira que los pies estén libres','Abre la puerta más próxima. Los pies de la {z:víctima} no pueden estar enganchados en los pedales.'],['Una mano, a la mandíbula','{r:Una mano} pasa bajo la axila más próxima al exterior y coge el maxilar inferior.'],['El otro brazo, por detrás','{c:El otro} va por la espalda y la otra axila, y coge la muñeca del brazo más próximo al exterior.'],['Cara con cara y gira','Pega su cara a la de la {z:víctima} y la gira hasta apoyar la espalda en su pecho.'],['Tira y la saca','Un solo rescatador la aleja de la zona de peligro.']];
// Vista desde arriba: el morro del coche, arriba. Escala: 100 unidades, 1 metro.
// v: víctima, r: rescatador [x, y, hacia dónde mira en grados]. a1 y a2: brazos del rescatador, de 0 a 1
export const est=t=>{const g=ease((t-2.25)/.75),s=ease((t-3)/.95),ac=ease((t-.1)/.6),ca=ease((t-2)/.3);
  return{v:mez(mez([176,132,-90],[137,132,0],g),[52,138,0],s),r:mez(mez(mez(mez([100,150,-12],[122,141,-4],ac),[126,141,-4],ca),[109,133,0],g),[24,139,0],s),
    pi:mez(mez([165,60,187,60],[208,98,212,116],g),[127,128,127,146],s),a1:ease((t-.35)/.6),a2:ease((t-1.05)/.9),ca,g,s};};
export const dibuja=t=>{const e=est(t),loc=(b,x,y)=>va(va(b,b[2],x),b[2]+90,y),V=(x,y)=>loc(e.v,x,y),S=(x,y)=>loc(e.r,x,y);   // x: hacia delante, y: hacia su derecha
  const torso=(b,w,h,c)=>`<ellipse transform="translate(${p(b.slice(0,2))}) rotate(${b[2].toFixed(1)})" rx="${h}" ry="${w}" fill="${c}"/>`;
  const pier=(y,f)=>{const c=V(2,y),ro=dobla(c,f,43,40,e.g>.5?(y<0?1:-1)*.35:(y<0?-1:1)*.2);return linea([c,ro,f],'#7ba3cb',13)+linea([f,va(f,Math.atan2(f[1]-ro[1],f[0]-ro[0])*180/Math.PI,9)],'#4f6f8f',9);};
  const curva=(L,k)=>{const d=[0];for(let i=1;i<L.length;i++)d.push(d[i-1]+Math.hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]));const m=d[d.length-1]*k,o=[L[0]];for(let i=1;i<L.length;i++){if(d[i]<=m)o.push(L[i]);else{o.push(mez(L[i-1],L[i],(m-d[i-1])/(d[i]-d[i-1])));break;}}return o;};
  // Brazo 1: por delante de él, bajo la axila izquierda de la víctima, hasta la barbilla. Brazo 2: por la espalda, sale bajo la axila derecha y vuelve a la muñeca izquierda
  const h1=S(2,-19),h2=S(0,19),axI=V(7,-25),bar=V(15,-3),mu=V(29,-2),b1=curva([h1,axI,V(17,-14),bar],.3+.7*e.a1),atr=[h2,V(-15,-20),V(-16,8),V(-6,27)],del=[V(-6,27),V(10,27),V(26,16),mu],L=x=>x.slice(1).reduce((a,q,i)=>a+Math.hypot(q[0]-x[i][0],q[1]-x[i][1]),0),l1=L(atr),l2=L(del),k=(.2+.8*e.a2)*(l1+l2);
  const b2=curva(atr,Math.min(1,k/l1)),b3=k>l1?curva(del,(k-l1)/l2):null,mano=(q,c)=>`<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="5.500" fill="${c}" stroke="#0b100f" stroke-width="1"/>`,fin=a=>a[a.length-1];
  const cabV=V(1+2*e.g,-4*e.ca),cabR=mez(S(4,0),va(va(cabV,e.v[2],-9),e.v[2]-90,17),e.ca);
  const caso=q=>`<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="12.500" fill="#e9efee" stroke="#0b100f" stroke-width="1"/><path d="M${p(va(q,e.r[2],-9))}L${p(va(q,e.r[2],13))}" stroke="#aebbb9" stroke-width="2.500"/>`,pl=1-ease((t-.3)/.4);
  return escena(titulo,`<path d="M138 0H260V200H138Z" fill="#1b2426"/><path d="M138 0V40M138 166V200" stroke="#6d7c81" stroke-width="7"/><path d="M138 42L58 20" stroke="#6d7c81" stroke-width="7" stroke-linecap="round"/><path d="M141 34H260" stroke="#46555a" stroke-width="6"/>${rotulo(62,42,GRIS,'Puerta')}
  <rect x="150" y="108" width="54" height="50" rx="9" fill="#34434a"/><rect x="149" y="150" width="56" height="15" rx="7" fill="#46555a"/><rect x="222" y="108" width="44" height="50" rx="9" fill="#28353a"/><rect x="221" y="150" width="50" height="15" rx="7" fill="#34434a"/>
  ${[158,174,190].map(x=>`<rect x="${x-5}" y="41" width="10" height="11" rx="2" fill="#aebbb9"/>`).join('')}
  ${pier(-9,e.pi.slice(0,2))}${pier(9,e.pi.slice(2))}<rect x="153" y="83" width="46" height="8" rx="4" fill="none" stroke="#aebbb9" stroke-width="3"/>
  ${pl>.02?`<ellipse cx="176" cy="55" rx="26" ry="16" fill="none" stroke="#fff" stroke-width="1.600" opacity="${pl.toFixed(2)}"/>${rotulo(207,60,'#fff','Pies',pl)}`:''}
  ${torso(e.r,24,12,'#5f7f8b')}${linea(b2,C,9.5)}${b3?'':mano(fin(b2),'#ffd2a3')}
  ${torso(e.v,24,12.5,Z)}${linea([V(0,21),V(17,25),V(31,17)],'#7ba3cb',8.5)}${mano(V(31,17),'#d8a88a')}
  ${linea(b1,R,9.5)}${b3?linea(b3,C,9.5):''}${linea([V(0,-21),V(18,-25),V(31,-2)],'#7ba3cb',8.5)}${mano(V(33,1),'#d8a88a')}${b3?mano(fin(b3),'#ffd2a3'):''}
  <circle cx="${cabV[0].toFixed(1)}" cy="${cabV[1].toFixed(1)}" r="11" fill="#5d4433"/><path d="M${p(va(cabV,e.v[2]-60,10.5))}A10.500 10.500 0 0 1 ${p(va(cabV,e.v[2]+60,10.5))}L${p(va(cabV,e.v[2],14))}Z" fill="#d8a88a"/>
  ${mano(e.a1>.9?va(cabV,e.v[2]-14,13):fin(b1),'#ffc2d0')}${caso(cabR)}
  ${e.s>.4?`<path d="M96 184H44m9 -7l-9 7l9 7" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="${ease((e.s-.4)/.6).toFixed(2)}"/>`:''}
  ${rotulo(8,176,GRIS,'Rescatador',1-ease((t-2.2)/.3))}${rotulo(208,132,Z,'Víctima',1-ease((t-1.05)/.2))}`);};
