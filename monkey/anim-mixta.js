// Caldera mixta: sus 5 tuberías y qué circula en cada modo. Manual de ACS, 2.2.2.
import {flujo} from './anim-ascenso.js?v=1';
export const titulo='Caldera mixta';
export const fluye='01111';
export const pasos=[['Cinco tuberías por debajo','En orden: {c:ida} de calefacción, {r:agua caliente}, {a:gas}, {z:agua fría} y {c:retorno} de calefacción.'],['Pide calefacción','La bomba mueve el {c:agua del circuito}: se calienta en el serpentín, va a los radiadores y vuelve.'],['Se abre un grifo','Un sensor nota que pasa {z:agua fría} y la válvula de 3 vías gira hacia el intercambiador de placas.'],['Sale agua caliente','El {c:agua del circuito} calienta la {z:fría} a través de las placas. Nunca se mezclan.'],['O una cosa o la otra','Nunca hace las dos a la vez: primero, el {r:agua caliente}. Al cerrar el grifo, vuelve la calefacción.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',G1='#46555a',G2='#6d7c81',G3='#aebbb9',G4='#dfe7e5',F='#0b100f';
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
// cal: circula hacia los radiadores · aux: circula por el intercambiador · gri: grifo abierto · val: ángulo de la válvula
export const est=t=>{const gri=ease((t-1)/.3)*(1-ease((t-3.15)/.25)),gira=ease((t-1.45)/.35)-ease((t-3.45)/.3);return{gri,val:90-90*gira,fue:ease(t/.35),cal:ease((t-.2)/.3)*(1-ease(gira*3)),aux:ease((gira-.66)*3),rosa:ease((t-2)/.5)*gri};};
const X=[-88,-44,0,44,88],SERP=[[88,-70],[52,-70],[52,-82],[34,-82],[34,-62],[14,-62],[14,-82],[-6,-82],[-6,-62],[-26,-62],[-26,-82],[-46,-82],[-46,-70],[-88,-70]];
const VUEL=[[88,56],[88,-12]],SUBE=[[88,-12],[88,-70]],BAJA=[[-88,-70],[-88,-12]],IDA=[[-88,-12],[-88,56]],PRI=[[-88,-12],[88,-12]],FRIA=[[44,56],[44,18],[-6,18]],CALI=[[-6,18],[-44,18],[-44,56]],GAS=[[0,56],[0,-44]];
export const dibuja=t=>{const e=est(t),f=(t+flujo.n)*15,ini=1-ease(t*3),tubo=(L,c,o)=>lin(L,F,11)+lin(L,c,8,.16+.24*o),vivo=Math.max(e.cal,e.aux),
  nom=(i,a,b,c,o)=>`<circle cx="${X[i]}" cy="63" r="8" fill="${c}" opacity="${(.45+.55*o).toFixed(2)}"/><text x="${X[i]}" y="67.200" text-anchor="middle" fill="${F}">${i+1}</text>`+txt(X[i],83,a,c,'middle',.6+.4*o)+txt(X[i],95,b,c,'middle',.6+.4*o);
  const c1=Math.max(ini,e.cal),c2=Math.max(ini,e.gri),ll=[-26,-13,0,13,26].map((x,i)=>llama(x,-45,10,14*e.fue,f*.9+i*2)).join('');
  return svg('Caldera mixta por dentro',`<rect x="-112" y="-96" width="224" height="140" rx="9" fill="#18211f" stroke="${G1}" stroke-width="1.5"/>
  ${tubo(PRI,C,e.aux)}${tubo(FRIA,Z,c2)}${tubo(CALI,R,c2)}${tubo(VUEL,C,c1)}${tubo(SUBE,C,vivo)}${tubo(BAJA,C,vivo)}${tubo(IDA,C,c1)}${lin(SERP,C,6,.3+.5*vivo)}
  <rect x="-74" y="-21" width="66" height="48" rx="4" fill="${F}" fill-opacity=".72" stroke="${G3}" stroke-width="1.300"/>${tubo(GAS,A,Math.max(ini,e.fue))}
  <rect x="-32" y="-45" width="64" height="5" rx="2" fill="${G2}"/>${ll}
  ${corre([...VUEL,...SUBE.slice(1),...SERP.slice(1),...BAJA.slice(1),...IDA.slice(1)],C,f,e.cal)}${corre([...SERP,...BAJA.slice(1),...PRI.slice(1),[88,-70]],C,f,e.aux)}${corre(FRIA,Z,f,e.gri)}${corre(CALI,Z,f,e.gri*(1-e.rosa))}${corre(CALI,R,f,e.rosa)}${corre(GAS,A,f,e.fue*.9)}
  ${txt(-41,7,'Placas',G4)}
  <circle cx="88" cy="-40" r="11" fill="#18211f" stroke="${G4}" stroke-width="1.600"/><path transform="translate(88 -40) rotate(${n1(f*24*vivo)})" d="M0 -7L6 5H-6Z" fill="${G4}"/>
  <circle cx="-88" cy="-12" r="11" fill="#18211f" stroke="${G4}" stroke-width="1.600"/><path transform="translate(-88 -12) rotate(${n1(e.val)})" d="M-5 0H6M2 -4L6 0L2 4" fill="none" stroke="${G4}" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>
  ${txt(-75,-38,'Válvula',G4,'start')}${txt(-75,-26,'de 3 vías',G4,'start')}${txt(73,-26,'Bomba',G4,'end')}${txt(37,-40,'Llama',A,'start',e.fue)}
  ${fle(-88,40,90,C,c1)}${fle(-44,40,90,R,c2)}${fle(0,38,-90,A,ini)}${fle(44,40,-90,Z,c2)}${fle(88,40,-90,C,c1)}
  ${nom(0,'Ida','',C,c1)}${nom(1,'Agua','caliente',R,c2)}${nom(2,'Gas','',A,Math.max(ini,e.fue))}${nom(3,'Agua','fría',Z,c2)}${nom(4,'Retorno','',C,c1)}`);};
