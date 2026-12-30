// Agua caliente individual con apoyo solar: los 3 circuitos. Manual de ACS, apartado de producción individual con apoyo solar.
import {flujo} from './anim-ascenso.js?v=1';
export const titulo='Agua caliente con apoyo solar';
export const fluye='01111';
export const pasos=[['Tres circuitos','Sol, depósito y grifo. El {c:fluido del captador} y el agua de casa nunca se mezclan.'],['1. Primario solar','El {c:fluido} se calienta en el {a:captador}, entra por arriba al intercambiador, cede calor y vuelve.'],['2. Se carga el depósito','Otra bomba pasa el agua por el intercambiador, y el depósito la guarda {r:caliente}.'],['3. Se abre el grifo','La válvula mezcladora da prioridad al agua {r:caliente} del depósito. La {z:fría} entra si hace falta.'],['La caldera pone lo que falta','El agua ya llega {r:caliente} del sol: la caldera gasta menos gas.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',G3='#aebbb9',G4='#dfe7e5',F='#0b100f';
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
// Llama de base en (x,y), ancho w y alto h, que ondea con f
const llama=(x,y,w,h,f,o=1)=>{const u=(q,k,c)=>{const a=w*k/2,b=h*k,d=Math.sin(f+q)*w*.12;return `<path d="M${n1(x-a)} ${n1(y)}C${n1(x-a*1.25)} ${n1(y-b*.45)} ${n1(x-a*.2+d)} ${n1(y-b*.5)} ${n1(x+d)} ${n1(y-b)}C${n1(x+a*.35+d)} ${n1(y-b*.6)} ${n1(x+a*1.3)} ${n1(y-b*.45)} ${n1(x+a)} ${n1(y)}Z" fill="${c}"/>`;};return h<.6?'':`<g opacity="${o.toFixed(2)}">${u(0,1,C)}${u(1.3,.58,A)}</g>`;};
const svg=(que,s)=>`<svg viewBox="-130 -100 260 200" role="img" aria-label="${que}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">${s}</svg>`;
// pri, sec, con: cuánto circula cada circuito · cal: parte del depósito que ya está caliente · fue: llama de la caldera
export const est=t=>({ini:1-ease(t*3),pri:ease(t*3)*(1-ease((t-2.1)/.4)*.6),sec:ease((t-1)*3)*(1-ease((t-2.1)/.4)*.6),con:ease((t-2.1)/.3),cal:ease((t-1.15)/.85),fue:ease((t-3.1)/.4)});
const PRI=[[-104,-54],[-94,-80],[-82,-80],[-90,-54],[-78,-54],[-68,-80],[-56,-80],[-62,-60],[-50,-60],[-50,-34],[-86,-34],[-86,56],[-118,56],[-118,-54],[-104,-54]],SEF=[[-34,32],[-50,32],[-50,66],[-70,66],[-70,20]],SEC=[[-70,20],[-70,-18],[-34,-18]],SOL=[[6,-22],[26,-22],[26,38],[54,38]],FRI=[[62,96],[62,46]],MEZ=[[62,30],[62,-14],[62,-30],[84,-30],[84,38],[108,38],[108,52]];
export const dibuja=t=>{const e=est(t),f=(t+flujo.n)*14,tubo=(L,c,o)=>lin(L,F,10)+lin(L,c,7,.2+.25*o),i=e.ini,bo=(x,y,o)=>`<circle cx="${x}" cy="${y}" r="7.500" fill="${F}" stroke="${G4}" stroke-width="1.400"/><path transform="translate(${x} ${y}) rotate(${n1(f*180/7*o)})" d="M0 -4.500L4 3H-4Z" fill="${G4}"/>`,nivel=mz(-34,40,e.cal);
  return svg('Producción individual de agua caliente con apoyo solar',`<circle cx="-117" cy="-86" r="7" fill="${A}"/>${[0,1,2].map(k=>lin([[-107+k*2,-90+k*5],[-101+k*2,-88+k*4]],A,1.8)).join('')}
  <path d="M-108 -48L-94 -88H-44L-58 -48Z" fill="#2a3338" stroke="${A}" stroke-width="1.600" stroke-linejoin="round"/>${lin(PRI,F,8)}${lin(PRI,C,5,.35+.25*Math.max(i,e.pri))}${tubo(SEF,Z,Math.max(i,e.sec))}${tubo(SEC,R,Math.max(i,e.sec))}
  <rect x="-94" y="-6" width="32" height="50" rx="3" fill="${F}" fill-opacity=".7" stroke="${G3}" stroke-width="1.300"/>${lin([[-78,-5],[-78,43]],G3,1.6)}
  ${tubo(SOL,R,Math.max(i,e.con))}${tubo(FRI,Z,Math.max(i,e.con))}${tubo(MEZ,R,Math.max(i,e.con))}
  <rect x="-36" y="-40" width="44" height="82" rx="9" fill="#34506a"/><clipPath id="so"><rect x="-36" y="-40" width="44" height="82" rx="9"/></clipPath><rect clip-path="url(#so)" x="-36" y="-42" width="44" height="${n1(nivel+42)}" fill="${R}" fill-opacity=".62"/><rect x="-36" y="-40" width="44" height="82" rx="9" fill="none" stroke="${G4}" stroke-width="1.500"/>
  <path d="M46 -58H100V-12H46Z" fill="#1d2829" fill-opacity=".85" stroke="${G4}" stroke-width="1.500"/>${[56,66,76,86].map((x,k)=>llama(x,-15,8,11*e.fue,f+k*2)).join('')}
  ${corre(PRI,C,f,e.pri,9,1.8)}${corre(SEF,Z,f,e.sec)}${corre(SEC,R,f,e.sec)}${corre(SOL,R,f,e.con)}${corre(FRI,Z,f*.4,e.con*.8)}${corre(MEZ,R,f,e.con)}
  ${bo(-118,20,e.pri)}${bo(-60,66,e.sec)}<circle cx="62" cy="38" r="9.500" fill="${F}" stroke="${G4}" stroke-width="1.600"/><path d="M57 34L67 42M57 42L67 34" stroke="${G4}" stroke-width="1.800" stroke-linecap="round"/>
  <path d="M100 44h16v6h-3v8h-10v-8h-3z" fill="${G3}"/><path d="M108 44v-6M102 37h12" stroke="${G3}" stroke-width="3" stroke-linecap="round"/>${e.con>.05?corre([[108,60],[108,80]],R,f,e.con,6,2):''}
  ${fle(-50,-44,90,C,i)}${fle(-52,-18,0,R,i)}${fle(26,8,90,R,i)}${fle(62,72,-90,Z,i)}${fle(62,12,-90,R,i)}
  ${txt(-38,-74,'Captador',A,'start')}${txt(-78,88,'Intercambiador',G4)}${txt(-14,5,'Depó-',G4)}${txt(-14,17,'sito',G4)}${txt(73,-41,'Caldera',G4)}${txt(50,62,'Válvula',G4,'end')}${txt(50,74,'mezcladora',G4,'end')}${txt(70,94,'Agua fría',Z,'start')}`);};
