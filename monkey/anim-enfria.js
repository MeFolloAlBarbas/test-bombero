// Enfriamiento de gases frente a ataque indirecto. Manual de Técnicas de intervención, 1.1 y 1.3.
import {flujo} from './anim-ascenso.js?v=1';
export const titulo='Enfriar gases o ataque indirecto';
export const fluye='11111';
export const pasos=[['Dos usos del agua','Enfriar los {c:gases} hace más seguro avanzar. El ataque indirecto sirve para apagar.'],['Enfriar: pulsaciones cortas','De 1 a 5 segundos y desde dentro. El {z:agua} va a la esquina superior del fondo.'],['Los gases encogen','El {z:agua} se evapora entre los {c:gases}: se enfrían y encogen. Abajo se sigue viendo.'],['Indirecto: desde fuera','De 3 a 20 segundos, con cono cerrado y sin intervinientes dentro del recinto.'],['El vapor lo llena todo','El {z:vapor} inunda el recinto y apaga el fuego. A cambio, se pierde toda la visibilidad.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',G2='#6d7c81',G3='#aebbb9',G4='#dfe7e5';
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
const mz=(a,b,k)=>a+(b-a)*k;
const n1=v=>v.toFixed(1);
const pt=L=>L.map(p=>n1(p[0])+' '+n1(p[1])).join('L');
// Un recorrido de puntos: su largo y dónde cae la distancia d
const via=L=>{const l=L.slice(1).map((p,i)=>Math.hypot(p[0]-L[i][0],p[1]-L[i][1]));return{T:l.reduce((a,b)=>a+b,0),en:d=>{let i=0;while(i<l.length-1&&d>l[i])d-=l[i++];const k=l[i]?d/l[i]:0;return[mz(L[i][0],L[i+1][0],k),mz(L[i][1],L[i+1][1],k)];}};};
// Puntos que avanzan por un recorrido; f: cuántos huecos llevan andados
const corre=(L,c,f,o=1,sep=10,r=1.9)=>{if(o<.02)return '';const v=via(L),n=Math.max(1,Math.round(v.T/sep));let s='';for(let i=0;i<n;i++){const p=v.en((((i+f)%n+n)%n)/n*v.T);s+=`<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${r}"/>`;}return `<g fill="${c}" opacity="${o.toFixed(2)}">${s}</g>`;};
const txt=(x,y,s,c=G3,a='middle',o=1)=>`<text x="${n1(x)}" y="${n1(y)}" text-anchor="${a}" fill="${c}" opacity="${o.toFixed(2)}">${s}</text>`;
// Llama de base en (x,y), ancho w y alto h, que ondea con f
const llama=(x,y,w,h,f,o=1)=>{const u=(q,k,c)=>{const a=w*k/2,b=h*k,d=Math.sin(f+q)*w*.12;return `<path d="M${n1(x-a)} ${n1(y)}C${n1(x-a*1.25)} ${n1(y-b*.45)} ${n1(x-a*.2+d)} ${n1(y-b*.5)} ${n1(x+d)} ${n1(y-b)}C${n1(x+a*.35+d)} ${n1(y-b*.6)} ${n1(x+a*1.3)} ${n1(y-b*.45)} ${n1(x+a)} ${n1(y)}Z" fill="${c}"/>`;};return h<.6?'':`<g opacity="${o.toFixed(2)}">${u(0,1,C)}${u(1.3,.58,A)}</g>`;};
const svg=(que,s)=>`<svg viewBox="-130 -100 260 200" role="img" aria-label="${que}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">${s}</svg>`;
const TY=-68,SU=60,mezc=(a,b,k)=>'#'+[1,3,5].map(i=>Math.round(mz(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),k)).toString(16).padStart(2,'0')).join(''),golpe=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
// a1, a2: agua que sale en cada recinto · fr: cuánto se han enfriado los gases · vap: vapor en el segundo recinto
export const est=t=>({a1:Math.max(golpe(t,.15,.22,.38,.45),golpe(t,.55,.62,.72,.79),golpe(t,.88,.96,1.04,1.14)),fr:.1*ease((t-.3)/.7)+.9*ease((t-1)/.8),a2:golpe(t,2.2,2.35,3.05,3.3),vap:.25*ease((t-2.5)/.5)+.75*ease((t-3)/.75),v1:t<2.1?1:1-ease((t-2.1)/.2)*.55,v2:t<.3?1:t<2?mz(1,.45,ease((t-.3)/.2)):mz(.45,1,ease((t-2)/.2))});
const bombero=(x,y)=>`<g transform="translate(${x} ${y})" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M-3 -17L-6 -3L-16 -3" stroke="#4b6470" stroke-width="7"/><path d="M-3 -17L9 -15L9 -2H14" stroke="#5f7f8b" stroke-width="7"/><path d="M-9 -20L-7 -32" stroke="${G2}" stroke-width="6"/><path d="M-3 -18L1 -33" stroke="#6d8f9c" stroke-width="11"/><circle cx="4" cy="-43" r="6" fill="#d8a88a"/><path d="M-4 -43a8 8.500 0 0 1 16 -1l2 2h-18z" fill="${G4}"/><path d="M-22 0Q-14 -14 4 -24L17 -29" stroke="${G3}" stroke-width="3"/><path d="M2 -31L6 -23L14 -27" stroke="#6d8f9c" stroke-width="6"/><path d="M14 -28L21 -31" stroke="${G4}" stroke-width="5"/></g>`;
const azar=i=>{const v=Math.sin(i*12.9898+4)*43758.5453;return v-Math.floor(v);};
// Cono de agua desde la lanza: gotas que avanzan y se pierden al final
const cono=(x,y,g,ab,L,f,o)=>{if(o<.02)return '';const p=(d,h)=>{const r=(g+h)*Math.PI/180;return[x+Math.cos(r)*d,y-Math.sin(r)*d];};let s='';for(let i=0;i<54;i++){const u=(azar(i)+f*.35+9)%1,h=(azar(i+70)-.5)*ab*1.900,q=p(6+u*L,h);s+=`<circle cx="${n1(q[0])}" cy="${n1(q[1])}" r="${n1(1+u*.9)}" opacity="${(1-u*u*.7).toFixed(2)}"/>`;}return `<g fill="${Z}" opacity="${o.toFixed(2)}"><path d="M${pt([[x,y],p(L,ab),p(L,-ab)])}Z" fill-opacity=".16"/>${s}</g>`;};
export const dibuja=t=>{const e=est(t),f=(t+flujo.n)*9,cuarto=(x0,x1,yn,col,op)=>{const L=[];for(let x=x1;x>=x0;x-=6)L.push([x,yn+Math.sin(x*.09+f*.6)*1.800]);L.push([x0,yn]);return `<path d="M${x0} ${TY}H${x1}L${pt(L)}Z" fill="${col}" fill-opacity="${op}"/>`;};
  const y1=mz(-6,-24,e.fr),y2=mz(-6,SU,ease(e.vap*1.15-.12)),barre=12*Math.sin((t-2.2)*7);
  let puf='',vp='';for(let i=0;i<9;i++){const u=ease((t-1-i*.03)/.6);puf+=`<circle cx="${n1(-84+azar(i)*70)}" cy="${n1(-34-azar(i+20)*12-u*5)}" r="${n1(4+6*u)}" opacity="${(.3*Math.sin(Math.PI*u)).toFixed(2)}"/>`;}
  for(let i=0;i<30;i++){const x=52+(i*31)%70,y=TY+8+(i*47)%Math.max(1,y2-TY-8);vp+=`<circle cx="${n1(x+Math.sin(f*.5+i)*3)}" cy="${n1(y)}" r="${n1(7+i%4*2)}" opacity="${(.2*e.vap).toFixed(2)}"/>`;}
  return svg('Dos recintos: a la izquierda se enfrían los gases y a la derecha se hace un ataque indirecto',`<clipPath id="r1"><rect x="-124" y="${TY}" width="116" height="${SU-TY}"/></clipPath><clipPath id="r2"><rect x="48" y="${TY}" width="78" height="${SU-TY}"/></clipPath>
  <g opacity="${e.v1.toFixed(2)}"><rect x="-124" y="${TY}" width="116" height="${SU-TY}" fill="#1c2827"/>${cuarto(-124,-8,y1,mezc('#8a5030','#5a6261',e.fr),.9)}<g clip-path="url(#r1)">${llama(-24,SU,24,46-4*e.fr,f)}<g fill="${G4}">${puf}</g>${cono(-80,29,51,14,108,f*1.6,e.a1)}</g>
  <path d="M-128 ${TY-2}H-6V${SU+2}H-128" fill="none" stroke="${G2}" stroke-width="5"/>${bombero(-101,SU)}${txt(-66,TY+16,'Gases',G4,'middle')}</g>
  <g opacity="${e.v2.toFixed(2)}"><rect x="48" y="${TY}" width="78" height="${SU-TY}" fill="#1c2827"/>${cuarto(48,126,y2,mezc('#8a5030','#7f929a',e.vap),.92)}<g clip-path="url(#r2)">${llama(108,SU,24,46*(1-ease((t-3.05)/.7)),f)}<g fill="#cfe2f2">${vp}</g></g>${cono(42,29,47+barre*.5,10,96,f*1.6,e.a2)}
  ${corre([[56,-16],[38,-22],[26,-40],[14,-64]],C,f,ease((t-2.5)/.3)*(1-ease((t-3.7)/.3))*.9,8,2.200)}<path d="M46 -28V${TY-2}H128V${SU+2}H6" fill="none" stroke="${G2}" stroke-width="5"/>${bombero(21,SU)}${txt(88,TY+16,e.vap>.5?'Vapor':'Gases',G4)}</g>
  ${txt(-66,-81,'Enfriar gases',G4,'middle',e.v1)}${txt(46,-81,'Ataque indirecto',G4,'middle',e.v2)}
  ${txt(-66,81,'Abajo se ve',G4,'middle',ease((t-1.6)/.3)*e.v1)}${txt(86,81,'No se ve nada',G4,'middle',ease((t-3.6)/.3))}`);};
