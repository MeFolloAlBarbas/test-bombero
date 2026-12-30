// Partes de una colmena artificial y su apertura. Manual de Himenópteros, 2 y 3.2: ahumado, apertura, observación y cierre.
import {ease,mez,flujo} from './anim-ascenso.js?v=1';
export const titulo='Abrir una colmena';
export const fluye='01100';
export const pasos=[['Las piezas','Abajo, {c:cámara de cría}. Encima, {z:rejilla} para que no suba la reina y {a:alza} con la miel.'],['Humo en la piquera','Un par de bocanadas y esperar: las abejas van a llenarse de {a:miel} y pican menos.'],['Se abre y se ahúma arriba','Se quita el techo despacio. El humo de arriba hace bajar a las abejas.'],['Primero, el segundo cuadro','El primero está pegado a la pared con cera. El {r:segundo} sale en vertical, sin rozar.'],['Se cierra deslizando','Un poco de humo y la tapa entra de lado, con suavidad: así no aplasta abejas.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',B='#dfe7e5',M='#8b7355',az=i=>{const s=Math.sin(i*127.1)*43758.5;return s-Math.floor(s);};
const X0=62,AN=104,CU=i=>X0+12+i*11.430;   // ocho cuadros vistos de canto
export const est=t=>{const sep=1-ease(t/.4),va=ease((t-1.1)/.45),en=ease((t-2.05)/.35),cie=ease((t-3.55)/.45),ent=ease((t-3.45)/.4);
  return{sep,techo:t<3.4?[150*va,-46*va]:[130*(1-cie),0],entre:t<3.4?[150*en,-40*en]:[130*(1-ent),0],cuadro:ease((t-2.4)/.6)*(1-ease((t-3)/.35)),
    h1:ease((t-.45)/.55)*(1-ease((t-1)/.35)),h2:ease((t-1.55)/.45)*(1-ease((t-2)/.3)),h3:ease((t-3.2)/.2)*(1-ease((t-3.6)/.3)),sube:ease((t-.6)/.4),baja:ease((t-1.65)/.35),ah:ease((t-.35)/.3),arr:ease((t-1.1)/.45)};};
const n=v=>v.toFixed(1),tx=(x,y,c,s,o=1,a='start')=>o<.02?'':`<text x="${x}" y="${n(y)}" fill="${c}" text-anchor="${a}" opacity="${o.toFixed(2)}">${s}</text>`;
export const dibuja=t=>{const e=est(t),s=e.sep,y={fon:178+6*s,cam:116,rej:112-10*s,alz:76-19*s,ent:71-27*s,tec:61-36*s};
  const caja=(yy,h)=>`<rect x="${X0}" y="${n(yy)}" width="${AN}" height="${h}" fill="#1d1712"/><path d="M${X0+2} ${n(yy)}v${h}M${X0+AN-2} ${n(yy)}v${h}" stroke="${M}" stroke-width="4"/>`;
  const cuadro=(i,yy,h,c)=>{const x=CU(i);return `<rect x="${n(x-3)}" y="${n(yy+3)}" width="6" height="${h-5}" rx="1.500" fill="${c}"/><rect x="${n(x-4)}" y="${n(yy)}" width="8" height="4" rx="1" fill="${i===1&&t>2.2&&t<3.6&&h<40?'#fff':'#b89b74'}"/>`;};
  const dos=t>2.2&&t<3.6;
  // Abejas entre los cuadros: con el humo de abajo suben a la miel y se llenan; con el de arriba se meten hacia el interior
  let ab='';for(let i=0;i<40;i++){const h=Math.floor(az(i)*7),x=CU(h)+5.7,alto=i%4===0,p0=[x,alto?82+az(i+20)*26-19*s:122+az(i+40)*46],k=ease(e.sube*1.3-az(i+3)*.3),j=ease(e.baja*1.3-az(i+5)*.3);let p=mez(p0,[x,74+az(i+20)*34],i%5<3?k:0);p=mez(p,[x,(i%3?120:90)+az(i+60)*(i%3?48:16)],j);
    const g=i%5<3?k:0;ab+=`<ellipse cx="${n(p[0])}" cy="${n(p[1])}" rx="${n(1.900+.5*g)}" ry="${n(2.300+1.100*g)}" fill="#ffe9a0" stroke="#3a2c08" stroke-width=".7"/>`;}
  // Humo: abajo entra por la piquera; arriba cae sobre los cuadros
  const nube=(P,o,k)=>o<.02?'':Array.from({length:12},(_,i)=>{const u=(i/12+k)%1,p=P(u,i);return `<circle cx="${n(p[0])}" cy="${n(p[1])}" r="${n(3+7*u)}" fill="#c9d3d1" opacity="${(o*.75*(1-u*.65)).toFixed(2)}"/>`;}).join('');
  const abajo=nube((u,i)=>[46+u*88,172-u*u*30*(az(i))+(az(i+8)-.5)*8],e.h1,(t+flujo.n)*1.5),arriba=(o)=>nube((u,i)=>[56+Math.min(1,u*1.6)*(34+az(i)*44),46+u*u*34+(az(i+8)-.5)*8],o,(t+flujo.n)*1.5);
  const ax=-56*(1-e.ah)-70*ease((t-2.02)/.3)*(1-ease((t-3.05)/.25))-70*ease((t-3.55)/.3),ay=-126*e.arr;
  const ahu=`<g transform="translate(${n(ax)} ${n(ay)})"><path d="M20 160L8 164V188L20 190Z" fill="#8a6a4c"/><rect x="20" y="156" width="19" height="34" rx="3" fill="#aebbb9"/><path d="M20 156Q24 146 36 150L48 164L42 170L36 160V157Z" fill="#dfe7e5"/></g>`;
  const r=s,pega=dos?Math.min(1,(t-2.2)*4)*(1-ease((t-3.2)/.3)):0,fle=o=>o<.02?'':`<path d="M212 ${n(66)}H180m7 -6l-7 6l7 6" fill="none" stroke="#fff" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round" opacity="${o.toFixed(2)}"/>`,ci=ease((t-3.45)/.15);
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Partes y apertura de una colmena" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <rect x="${X0-3}" y="${n(y.fon)}" width="${AN+6}" height="8" rx="1.500" fill="#6d7c81"/>${caja(y.cam,62)}<rect x="${X0-1}" y="168" width="7" height="10" fill="#0b100f"/>${[0,1,2,3,4,5,6,7].map(i=>cuadro(i,y.cam,50,C)).join('')}
  ${caja(y.alz,36)}${[0,1,2,3,4,5,6,7].map(i=>i===1?'':cuadro(i,y.alz,35,A)).join('')}${cuadro(1,y.alz-38*e.cuadro,35,dos?R:A)}
  <path d="M${X0} ${n(y.rej+2)}H${X0+AN}" stroke="${Z}" stroke-width="3.500" stroke-dasharray="5 2"/>
  ${pega>.02?`<g opacity="${pega.toFixed(2)}"><path d="M${X0+4} 84h6M${X0+4} 92h6M${X0+4} 100h6" stroke="#fff" stroke-width="2.400"/>${tx(54,90,'#fff','Pegado',1,'end')}${tx(54,103,'#fff','con cera',1,'end')}</g>`:''}
  ${ab}${abajo}${arriba(e.h2)}${arriba(e.h3)}
  <g transform="translate(${n(e.entre[0])} ${n(e.entre[1])})"><path d="M${X0} ${n(y.ent+2.500)}h44m16 0h44" stroke="#c9a878" stroke-width="4.500"/></g>
  <g transform="translate(${n(e.techo[0])} ${n(e.techo[1])})"><path d="M${X0-4} ${n(y.tec+12)}v-10q0 -3 3 -3h${AN+2}q3 0 3 3v10h-4v-7h-${AN}v7z" fill="${B}"/></g>
  ${ahu}${fle(ci*(1-ease((t-3.96)/.03)*.0))}
  ${tx(176,y.tec+8,B,'Techo',r)}${tx(176,y.ent+7,'#c9a878','Entretapa',r)}${tx(176,79,A,'Alza melaria',r)}${tx(176,103,Z,'Rejilla',r)}${tx(176,116,Z,'excluidora',r)}${tx(176,150,C,'Cámara',r)}${tx(176,163,C,'de cría',r)}${tx(172,192,'#aebbb9','Fondo sanitario',r)}${tx(54,177,B,'Piquera',r,'end')}
  ${tx(3,134,B,'Ahumador',e.ah*(1-ease((t-1.05)/.2)))}${tx(176,98,A,'Miel',(1-r)*(1-ci))}${tx(176,150,C,'Cría',1-r)}${dos?tx(94,34,R,'Segundo cuadro',pega):''}</svg>`;};
