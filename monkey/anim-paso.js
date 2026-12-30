// Tensión de contacto y tensión de paso. Manual de Conceptos básicos de electricidad, «Tensión de contacto y tensión de paso».
import {flujo} from './anim-ascenso.js?v=1';
export const titulo='Tensión de contacto y de paso';
export const fluye='11111';
export const pasos=[['Una fuga llega al suelo','La {a:corriente} pasa de la torre a la tierra. El suelo coge tensión: más cuanto más cerca.'],['Tensión de contacto','Toca la torre con la mano y tiene los pies en el suelo: la {a:corriente} le cruza el cuerpo.'],['Tensión de paso','No toca nada. Pero entre un pie y otro, a 1 metro, hay {r:distinta tensión}.'],['Cruza de un pie al otro','La {a:corriente} entra por el pie adelantado, el más cercano, y sale por el retrasado.'],['Cómo alejarse','Pasos muy cortos o arrastrando los pies: casi no hay {r:diferencia} entre un pie y otro.']];
const A='#f4d35e',Z='#9fc3e8',R='#f08fa8',G2='#6d7c81',G3='#aebbb9',G4='#dfe7e5';
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
const mz=(a,b,k)=>a+(b-a)*k;
const n1=v=>v.toFixed(1);
const pt=L=>L.map(p=>n1(p[0])+' '+n1(p[1])).join('L');
const lin=(L,c,w=2,o=1,x='')=>`<path d="M${pt(L)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o.toFixed(2)}" ${x}/>`;
// Un recorrido de puntos: su largo y dónde cae la distancia d
const via=L=>{const l=L.slice(1).map((p,i)=>Math.hypot(p[0]-L[i][0],p[1]-L[i][1]));return{T:l.reduce((a,b)=>a+b,0),en:d=>{let i=0;while(i<l.length-1&&d>l[i])d-=l[i++];const k=l[i]?d/l[i]:0;return[mz(L[i][0],L[i+1][0],k),mz(L[i][1],L[i+1][1],k)];}};};
// Puntos que avanzan por un recorrido; f: cuántos huecos llevan andados
const corre=(L,c,f,o=1,sep=10,r=1.9)=>{if(o<.02)return '';const v=via(L),n=Math.max(1,Math.round(v.T/sep));let s='';for(let i=0;i<n;i++){const p=v.en((((i+f)%n+n)%n)/n*v.T);s+=`<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${r}"/>`;}return `<g fill="${c}" opacity="${o.toFixed(2)}">${s}</g>`;};
const txt=(x,y,s,c=G3,a='middle',o=1)=>`<text x="${n1(x)}" y="${n1(y)}" text-anchor="${a}" fill="${c}" opacity="${o.toFixed(2)}">${s}</text>`;
const svg=(que,s)=>`<svg viewBox="-130 -100 260 200" role="img" aria-label="${que}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">${s}</svg>`;
const S=28,TOR=-86,V=x=>64*18/(18+Math.max(0,x-TOR-14)*.42);   // S: el suelo. V: tensión del suelo en cada punto
// p1: quien toca la torre · p2: quien pasa cerca · pies: dónde pisa · mira: 1 hacia la torre, -1 de espaldas · c1, c2: corriente por el cuerpo
export const est=t=>{const gira=ease((t-3.05)/.3),anda=ease((t-3.4)/.6);return{fuga:1,p1:ease((t-.3)/.3)*(1-ease((t-1.1)/.3)),mano:ease((t-.55)/.3),c1:ease((t-.8)/.2)*(1-ease((t-1.05)/.15)),p2:ease((t-1.4)/.3),dif:ease((t-1.7)/.3),c2:ease((t-2.2)/.3)*(1-ease((t-3)/.15)),cerca:mz(-24,14,ease((t-3)/.35))+16*anda,lejos:mz(20,24,ease((t-3)/.35))+16*anda+1.5*Math.sin(anda*Math.PI*4),mira:mz(1,-1,gira),anda};};
// Persona: f1 y f2 son los pies, h la cadera, m la mano que se ve
const quien=(f1,f2,hx,m,q,o)=>{const hy=S-35+Math.abs(f2-f1)*.1,sh=[hx+q*-1,hy-27],r=(f,c)=>lin([[hx,hy],[(hx+f)/2-q*4,(hy+S)/2],[f,S-3]],c,8)+lin([[f,S-2.500],[f-q*7,S-2.500]],'#232d2f',5);return `<g opacity="${o.toFixed(2)}">${r(f2,'#4b6470')}${r(f1,'#5f7f8b')}${lin([[hx,hy],sh],'#6d8f9c',14)}${lin([[sh[0],sh[1]+1],m[1],m[0]],'#7f9faa',6)}<circle cx="${n1(m[0][0])}" cy="${n1(m[0][1])}" r="3.600" fill="#d8a88a"/><circle cx="${n1(hx-q)}" cy="${n1(hy-42)}" r="7.500" fill="#d8a88a"/><path transform="translate(${n1(hx-q)} ${n1(hy-42)}) scale(${n1(q>=0?-1:1)} 1)" d="M-9 -1a9 9.500 0 0 1 18 0l3 2h-21z" fill="${G4}"/></g>`;};
export const dibuja=t=>{const e=est(t),f=(t+flujo.n)*14;
  let ani='';for(let k=5;k>0;k--)ani+=`<path d="M${TOR-k*30-14} ${S}A${k*30+14} ${k*13+8} 0 0 0 ${TOR+k*30+14} ${S}Z" fill="${A}" opacity="${(e.fuga*.085).toFixed(3)}"/>`;
  const barra=(x,o)=>`<rect x="${n1(x-4)}" y="${S+3}" width="8" height="${n1(V(x)*e.fuga)}" rx="2" fill="${A}" opacity="${o.toFixed(2)}"/>`,curva=[];for(let x=TOR+16;x<=130;x+=6)curva.push([x,S+3+V(x)*e.fuga]);
  const h1=TOR+44,ma=[mz(h1-8,TOR+13,e.mano),mz(0,-24,e.mano)],p1=[[ma[0],ma[1]],[h1-14,-16]],y1=S-35,hx=(e.cerca+e.lejos)/2,y2=S-35+Math.abs(e.lejos-e.cerca)*.1,ma2=[[hx-9*e.mira,y2-3],[hx-6*e.mira,y2-14]];
  const v1=V(e.cerca),v2=V(e.lejos),yb=S+3,xd=e.lejos+13;
  return svg('Torre eléctrica con una fuga a tierra y una persona cerca',`<rect x="-130" y="${S}" width="260" height="${100-S}" fill="#1b2321"/>${ani}${lin([[-130,S],[130,S]],G2,3)}
  ${lin(curva,A,1.500,.75*e.fuga,'stroke-dasharray="3 4"')}
  <g fill="none" stroke="${G3}" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"><path d="M${TOR-14} ${S}L${TOR-5} -88H${TOR+5}L${TOR+14} ${S}M${TOR-12} 6L${TOR+9} -24L${TOR-8} -50L${TOR+6} -76M${TOR+12} 6L${TOR-9} -24L${TOR+8} -50L${TOR-6} -76M${TOR-28} -76H${TOR+28}M${TOR-22} -58H${TOR+22}"/></g>
  ${lin([[-130,-80],[TOR-24,-70]],G2,1.600)}${lin([[TOR+24,-70],[130,-88]],G2,1.600)}${lin([[TOR-24,-76],[TOR-24,-70]],G4,3)}
  ${lin([[TOR,S],[TOR,S+24]],G4,4)}${corre([[TOR+24,-70],[TOR+4,-76],[TOR+4,-50],[TOR+11,S],[TOR,S+2],[TOR,S+26]],A,f,e.fuga,9,2.400)}${[-1,0,1].map(k=>corre([[TOR,S+26],[TOR+k*26,S+(k?36:56)]],A,f,e.fuga*.8,8,2)).join('')}
  ${e.p1>.01?quien(h1-5,h1+6,h1,p1,1,e.p1)+corre([[TOR+13,-24],[h1-14,-16],[h1-1,y1-25],[h1,y1],[h1-3,S+4],[h1-3,S+22]],A,f*1.2,e.c1*e.p1,8,2.600):''}
  ${e.p2>.01?barra(e.cerca,e.p2)+barra(e.lejos,e.p2)+quien(e.cerca,e.lejos,hx,ma2,e.mira,e.p2)+corre([[e.cerca,S+20],[e.cerca,S-2],[(hx+e.cerca)/2-4,(y2+S)/2],[hx,y2],[(hx+e.lejos)/2-4,(y2+S)/2],[e.lejos,S-2],[e.lejos,S+14]],A,f*1.2,e.c2,8,2.600):''}
  ${lin([[e.cerca+5,yb+v1],[xd+4,yb+v1]],R,1.300,e.dif)}${lin([[e.lejos+5,yb+v2],[xd+4,yb+v2]],R,1.300,e.dif)}${lin([[xd,yb+v1],[xd,yb+v2]],R,3.400,e.dif)}
  ${txt(xd+8,yb+(v1+v2)/2+4+9*ease((t-3)/.3),t>3.3?'Casi igual':'Diferencia',R,'start',e.dif)}${txt(e.lejos+15,S-8,t>3.3?'Pasos cortos':'Pies a 1 metro',G4,'start',e.dif*(1-Math.sin(Math.PI*ease((t-3.15)/.3))))}
  ${txt(124,94,'Tensión del suelo',A,'end',e.fuga)}${txt(h1+18,-28,'Mano',G4,'start',e.c1)}${txt(h1+18,16,'Pies',G4,'start',e.c1)}`);};
