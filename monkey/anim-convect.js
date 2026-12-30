// Por qué el fuego sube deprisa una ladera y baja despacio. Manual de Teoría del fuego, 8.2: la convección y la pendiente.
import {flujo} from './anim-ascenso.js?v=1';
export const titulo='El fuego en una pendiente';
export const fluye='1111';
export const pasos=[['El aire caliente sube','Al calentarse pesa menos y sube: es la {c:convección}. Por abajo entra {z:aire fresco}.'],['Cuesta arriba, las alcanza','El {c:aire caliente} sube pegado a la ladera. Seca y calienta las plantas de más arriba.'],['Por eso sube deprisa','Esas plantas ya están secas y calientes: prenden antes y el fuego corre ladera arriba.'],['Cuesta abajo, despacio','Ahí la {c:convección} no llega. Solo calienta la {r:radiación}, y el fuego baja mucho más lento.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',G1='#46555a',G3='#aebbb9',G4='#dfe7e5';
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
const yl=x=>26-.44*x,mezc=(a,b,k)=>'#'+[1,3,5].map(i=>Math.round(mz(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),k)).toString(16).padStart(2,'0')).join('');
// sube, baja: dónde está el fuego en cada sentido · pega: aire caliente pegado a la ladera · rad: radiación cuesta abajo
export const est=t=>({sube:-22+92*ease(t-1)+16*ease(t-2),baja:-30-4*ease(t-1)-10*ease(t-2),pega:ease(t),seca:ease((t-.25)/.7),rad:ease((t-2.15)/.35),uno:1-ease((t-1)/.3)});
export const dibuja=t=>{const e=est(t),f=(t+flujo.n)*13,q=e.sube,b=e.baja;
  let pl='';for(let i=0;i<24;i++){const x=-126+i*11+(i*7)%5,y=yl(x)+1,h=13+(i*5)%8,que=x>b+2&&x<q-2,arriba=x>=q-2?Math.max(0,1-(x-q)/62)*e.seca:0,ab=x<=b+2?Math.max(0,1-(b-x)/16)*e.rad*.8:0,c=que?'#2b2422':mezc('#6f8580',C,Math.max(arriba,ab)*.9),k=que?.45:1;pl+=`<path d="M${n1(x)} ${n1(y)}q-1 ${n1(-h*k*.6)} -6 ${n1(-h*k*.8)}M${n1(x)} ${n1(y)}V${n1(y-h*k)}M${n1(x)} ${n1(y)}q1 ${n1(-h*k*.6)} 6 ${n1(-h*k*.8)}" stroke="${c}"/>`;}
  // El aire caliente: columna que se tumba sobre la ladera
  const col=d=>{const p=e.pega,L=[];for(let i=0;i<=8;i++){const u=i/8,x=q+d+u*mz(18,104,p)*(1-.2*u*p),y=yl(q)-16-u*mz(100,48,p)-Math.pow(u,3)*mz(0,58,p)+(d<0?-8*u:0);L.push([x,y]);}return L;},ent=[[Math.max(-130,b-86),yl(b-86)-26],[b-40,yl(b-40)-23],[b-6,yl(b)-15]];
  const onda=x=>{const L=[];for(let i=0;i<=12;i++)L.push([x-i*1.5,yl(x-i*1.5)-13+Math.sin(i*1.05+f)*2.400]);return L;};
  const fl=(x,g,h,w)=>llama(x,yl(x)+2,w,h,f+g);
  return svg('Fuego en una ladera: sube deprisa y baja despacio',`<path d="M-130 ${n1(yl(-130))}L130 ${n1(yl(130))}V100H-130Z" fill="#1f2a28"/>${lin([[-130,yl(-130)],[130,yl(130)]],G1,3)}${lin([[b,yl(b)],[q,yl(q)]],'#1a1412',5)}
  ${[-9,0,9].map(d=>lin(col(d),C,13,.09)).join('')}${[-9,0,9].map((d,i)=>corre(col(d),C,f+i*.4,.9,11,2.200)).join('')}${corre(ent,Z,f,1-.85*e.rad,10,2.200)}${fle(b-44,yl(b-44)-24,-24,Z,1-.85*e.rad)}
  <g fill="none" stroke-width="2.200" stroke-linecap="round">${pl}</g>
  ${fl(q,0,34,20)}${fl(q-11,2,26,16)}${fl(b,1,mz(26,17,ease(t-2)),14)}${t>1.2?[.33,.66].map(k=>fl(mz(b,q,k),k*9,9*(1-ease((t-1.6)/1.2)),9)).join(''):''}
  ${lin(onda(b-10),R,2.400,e.rad)}${fle(b-31,yl(b-31)-13,156,R,e.rad)}
  ${txt(q+mz(-16,44,e.pega),-66,'Aire caliente',C,'end',e.uno)}${txt(-122,14,'Aire fresco',Z,'start',e.uno)}
  ${lin([[-6,yl(-6)+22],[62,yl(62)+22]],G4,3,ease((t-1.4)/.4))}${fle(63,yl(63)+22,-24,G4,ease((t-1.4)/.4),1.3)}${txt(50,yl(50)+48,'Deprisa',G4,'middle',ease((t-1.4)/.4))}
  ${lin([[-34,yl(-34)+22],[-50,yl(-50)+22]],G4,3,e.rad)}${fle(-51,yl(-51)+22,156,G4,e.rad,1.3)}${txt(-46,yl(-46)+44,'Despacio',G4,'middle',e.rad)}${txt(b-14,yl(b)-31,'Radiación',R,'end',e.rad)}`);};
