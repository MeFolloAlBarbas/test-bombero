// Bomba de calor en invierno, para calefacción y ACS. Manual de ACS: las 4 fases del ciclo y sus 4 componentes.
import {flujo} from './anim-ascenso.js?v=1';
export const titulo='Bomba de calor';
export const fluye='11111';
export const pasos=[['Mueve el calor, no lo fabrica','Un refrigerante da vueltas: coge el calor de la calle y lo suelta en el agua de casa. Sigue el punto blanco.'],['1. Compresión','El {a:compresor} sube la presión del gas y, con ella, su temperatura.'],['2. Condensación','En el {c:condensador}, el gas caliente cede su calor al agua y se vuelve líquido.'],['3. Expansión','La {r:válvula de expansión} le quita presión al líquido y se enfría.'],['4. Evaporación','En el {z:evaporador}, el líquido frío coge calor de la calle y vuelve a ser gas.']];
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x),A='#f4d35e',C='#eda46a',Z='#9fc3e8',R='#f08fa8';
// El circuito: un rectángulo que se recorre en el sentido del reloj, desde la salida del evaporador
const X=62,Y=52,L=[[-X,0],[-X,-Y],[0,-Y],[X,-Y],[X,0],[X,Y],[0,Y],[-X,Y],[-X,0]],TR=L.slice(1).map((p,i)=>Math.hypot(p[0]-L[i][0],p[1]-L[i][1])),TOT=TR.reduce((a,b)=>a+b);
export const punto=u=>{let d=((u%1)+1)%1*TOT;for(let i=0;i<TR.length;i++){if(d<=TR[i]||i===TR.length-1){const k=d/TR[i];return[L[i][0]+(L[i+1][0]-L[i][0])*k,L[i][1]+(L[i+1][1]-L[i][1])*k];}d-=TR[i];}};
// Dónde está el punto en cada paso: a la salida de la pieza que toca
const largo=(Y+X)/TOT,PARA=[.02,largo+.1,.5+.1,largo+.5+.1,1.02];
export const est=t=>{const i=Math.min(3,Math.floor(t)),k=ease(t-i);return{u:PARA[i]+(PARA[i+1]-PARA[i])*k};};
export const estado=u=>{u=((u%1)+1)%1;return u<largo?['Gas frío',Z,1]:u<.5?['Gas caliente',C,1]:u<largo+.5?['Líquido templado',R,0]:['Líquido frío',Z,0];};
const flecha=(x,y,c,o)=>`<path d="M${x} ${y}h15m-5 -5l5 5l-5 5" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`;
export const dibuja=t=>{const {u}=est(t),n=Math.round(t),act=t<.5?-1:n-1,fuera=t<.5?1:0;
  const tubo=(a,b,c)=>{let d='';for(let i=0;i<=24;i++)d+=(i?'L':'M')+punto(a+(b-a)*i/24.001).map(v=>v.toFixed(1)).join(' ');return `<path d="${d}" fill="none" stroke="${c}" stroke-opacity=".32" stroke-width="9" stroke-linejoin="round"/>`};
  const gotas=Array.from({length:32},(_,i)=>{const w=u+i/32+flujo.n*.25,p=punto(w),e=estado(w);return `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${e[2]?1.5:2.7}" fill="${e[1]}"/>`}).join(''),yo=punto(u),es=estado(u);
  const o=i=>act<0||act===i?1:.45,serp=(x,c,i)=>`<g opacity="${o(i)}"><rect x="${x-19}" y="-30" width="38" height="60" rx="8" fill="#0b100f" stroke="${c}" stroke-width="${act===i?2.4:1.4}"/><path d="M${x} -30v6h-10v8h20v8h-20v8h20v8h-20v8h20v8h-10v6" fill="none" stroke="${c}" stroke-opacity=".5" stroke-width="1.6"/></g>`;
  const cal=i=>act<0?.8:act===i?1:.18,nom=(x,y,c,s,i,a='middle')=>`<text x="${x}" y="${y}" text-anchor="${a}" fill="${c}" opacity="${o(i)}">${s}</text>`,dx=yo[0]<0?1:-1;
  return `<svg viewBox="-130 -92 260 200" role="img" aria-label="Circuito de una bomba de calor" font-family="Barlow,sans-serif" font-size="11.5" font-weight="500">
  <rect x="26" y="-92" width="104" height="200" fill="#241d18"/><rect x="-130" y="-92" width="104" height="200" fill="#121c24"/><text x="-120" y="-74" fill="#aebbb9">Calle</text><text x="58" y="-74" fill="#aebbb9">Casa</text>
  ${tubo(0,largo,Z)}${tubo(largo,.5,C)}${tubo(.5,largo+.5,R)}${tubo(largo+.5,.99999,Z)}${serp(-X,Z,3)}${serp(X,C,1)}${gotas}
  <g opacity="${o(0)}"><circle cy="${-Y}" r="17" fill="#0b100f" stroke="${A}" stroke-width="${act===0?2.4:1.4}"/><path d="M-9 ${-Y-9}L11 ${-Y-4}M-9 ${-Y+9}L11 ${-Y+4}" stroke="${A}" stroke-width="1.8" stroke-linecap="round"/></g>
  <g opacity="${o(2)}"><path d="M-13 ${Y-10}L13 ${Y+10}V${Y-10}L-13 ${Y+10}Z" fill="#0b100f" stroke="${R}" stroke-width="${act===2?2.4:1.4}" stroke-linejoin="round"/></g>
  ${[-14,0,14].map(y=>flecha(-104,y,Z,cal(3))+flecha(88,y,C,cal(1))).join('')}
  <circle cx="${yo[0].toFixed(1)}" cy="${yo[1].toFixed(1)}" r="5.5" fill="#fff"/>
  ${nom(0,-76,A,'Compresor',0)}${nom(0,80,R,'Válvula de expansión',2)}${nom(-X,96,Z,'Evaporador',3)}${nom(X,96,C,'Condensador',1)}
  <text y="4" text-anchor="middle" fill="${es[1]}">${es[0].split(' ')[0]}</text><text y="17" text-anchor="middle" fill="${es[1]}">${es[0].split(' ')[1]}</text></svg>`};
