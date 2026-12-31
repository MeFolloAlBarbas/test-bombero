// Hidráulico y rebufo, de lado. Comunidad, tema 34, p. 10, figuras 8 y 9.
import {ease,flujo} from './anim-ascenso.js?v=1';
export const titulo='Hidráulico y rebufo';
export const fluye='11111';
export const pasos=[['El agua salta el obstáculo','Pasa por encima, se acelera y cae al otro lado. Eso es un {z:hidráulico}.'],['El rebufo','La caída deja una depresión. Arriba, el agua vuelve {r:río arriba}, girando, y retiene.'],['Cuánto recircula','Se mide de la cara a la línea de ebullición. Cuanta más {a:distancia}, más peligro.'],['Ahí flotas menos','El agua se agita y se llena de burbujas de aire: sostiene menos.'],['Primero, un palo','Antes de acercarte, tira algo que flote, como un {c:palo}, y mira qué hace el agua con él.']];
const A='#f4d35e',Z='#9fc3e8',R='#f08fa8',C='#eda46a',n=v=>v.toFixed(1),mod=(a,b)=>(a%b+b)%b,XO=88,EB=206,RC=[166,134],az=i=>mod(Math.sin(i*12.9898+4)*43758.5453,1);
const sua=(P,x)=>{for(let i=1;i<P.length;i++)if(x<=P[i][0]){const [a,b]=P[i-1],[c,d]=P[i];return b+(d-b)*ease((x-a)/(c-a));}return P[P.length-1][1];};
const FON=[[-10,158],[52,158],[80,92],[98,92],[128,176],[270,176]],SUP=[[-10,66],[60,66],[104,78],[136,124],[150,124],[EB,100],[270,104]],TEC=[[-10,68],[60,68],[104,80],[140,150],[168,154],[EB,112],[270,106]];   // lecho, superficie y techo de la corriente que pasa por debajo
const an=x=>sua(FON,x)-sua(TEC,x),V=[0];for(let i=-10;i<270;i++)V.push(V[V.length-1]+Math.max(9,an(i+.5)));const TOT=V[V.length-1];
const donde=v=>{let a=0,b=V.length-1;while(b-a>1){const m=a+b>>1;V[m]>v?b=m:a=m;}return a-10+(v-V[a])/(V[b]-V[a]);};
// El rebufo gira: por arriba va río arriba y por abajo vuelve con la corriente
const giro=(a,r)=>{const c=Math.cos(a)*31*r,s=Math.sin(a)*15*r;return[RC[0]+c+s*.12,RC[1]-c*.27+s];};
export const est=t=>({reb:.35+.65*ease((t-.2)/.6),dist:ease((t-1.2)/.5)*(1-ease((t-2.2)/.3)),bur:.12+.88*ease((t-2.2)/.5)-.5*ease((t-3.2)/.4),palo:ease((t-3.05)/.15)});
export const dibuja=t=>{const e=est(t),f=t+flujo.n,tx=(x,y,c,q,o=1,a='middle')=>o<.02?'':`<text x="${x}" y="${y}" fill="${c}" text-anchor="${a}" opacity="${Math.min(1,o).toFixed(2)}">${q}</text>`,cur=(P,x0=0,x1=262)=>{let d='';for(let x=x0;x<=x1;x+=3)d+=(d?'L':'')+x+' '+n(sua(P,x));return d;};
  let ag='';for(let j=0;j<4;j++)for(let i=0;i<22;i++){const q=(j+.6)/4.2,v=mod(i*TOT/22+j*TOT/51+f*1500,TOT),x=donde(v),x0=Math.max(-10,donde(Math.max(0,v-190))),y=X=>sua(TEC,X)+an(X)*q;ag+=`<path d="M${n(x0)} ${n(y(x0))}L${n(x)} ${n(y(x))}"/>`;}
  let re='';for(let i=0;i<24;i++){const r=[1,.72,.42][i%3],w=[2.200,2.800,3.600][i%3],a=mod(i/24*6.283*3-f*w,6.283),p=giro(a,r),q=giro(a+.42/Math.sqrt(r),r);re+=`<path d="M${n(q[0])} ${n(q[1])}L${n(p[0])} ${n(p[1])}"/>`;}
  let bu='';for(let i=0;i<44;i++){const x=134+az(i)*68,s=sua(SUP,x),h=sua(TEC,x)+8-s,y=s+h*mod(az(i+60)-f*.55*(.5+az(i+9)),1);bu+=`<circle cx="${n(x+Math.sin(f*5+i)*2)}" cy="${n(y)}" r="${n(1.200+az(i+30)*2)}"/>`;}
  // El palo: cae, lo arrastra la caída y se queda dando vueltas
  const u=mod((t>=4?1:Math.max(0,t-3))*.55+flujo.n*.3,1.6),pa=u<.22?[40+u*180,40+Math.pow(u/.22,2)*25-20*Math.sin(u/.22*3.14)]:u<.5?(k=>[79+k*52,sua(SUP,79+k*52)-2])((u-.22)/.28):giro(3.3-(u-.5)*13,.96),gp=u<.22?u*900:u<.5?20+(u-.22)*160:u*420;
  const fl=(x,y,g,c)=>`<path transform="translate(${x} ${y}) rotate(${g})" d="M-13 0H11M5 -5L11 0L5 5" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Agua que salta un obstáculo y vuelve hacia él, vista de lado" font-family="Barlow,sans-serif" font-size="12" font-weight="600">
  <path d="M0 ${n(sua(SUP,0))}L${cur(SUP)}V200H0Z" fill="#1d3549"/><g fill="none" stroke="${Z}" stroke-width="2.200" stroke-linecap="round" opacity=".9">${ag}</g>
  <clipPath id="rb-a"><path d="M0 ${n(sua(SUP,0))}L${cur(SUP)}V200H0Z"/></clipPath><g clip-path="url(#rb-a)"><g fill="none" stroke="${R}" stroke-width="2.600" stroke-linecap="round" opacity="${e.reb.toFixed(2)}">${re}</g><g fill="#fff" opacity="${e.bur.toFixed(2)}">${bu}</g></g>
  <path d="M0 ${n(sua(FON,0))}L${cur(FON)}V200H0Z" fill="#4a3a2a"/><path d="M52 158C62 150 70 94 82 92H97C108 96 116 160 128 176H52Z" fill="#6d7c81"/><path d="M${cur(SUP)}" fill="none" stroke="#dfe7e5" stroke-width="1.800"/>
  ${tx(88,160,'#0b100f','Obstáculo')}${tx(6,34,'#dfe7e5','Río abajo',1,'start')}${`<path d="M64 30h24m-6 -5l6 5l-6 5" fill="none" stroke="#dfe7e5" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>`}
  ${tx(168,82,R,'Rebufo',ease((t-.6)/.3)*(1-ease((t-1.1)/.2)))}<g opacity="${(ease((t-.6)/.3)*(1-ease((t-1.1)/.2))).toFixed(2)}">${fl(168,96,193,R)}</g>
  ${e.dist>.02?`<g opacity="${e.dist.toFixed(2)}"><path d="M126 76V112M${EB} 76V98" stroke="${A}" stroke-width="1.500" stroke-dasharray="3 3"/><path d="M129 78H${EB-3}M135 73L129 78L135 83M${EB-9} 73L${EB-3} 78L${EB-9} 83" fill="none" stroke="${A}" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/></g>`:''}${tx(166,66,A,'Distancia',e.dist)}${tx(120,54,'#fff','Cara',e.dist)}${tx(256,54,'#fff','Línea de ebullición',e.dist,'end').replace('y="54"','y="40"')}
  ${tx(168,86,'#fff','Burbujas de aire',ease((t-2.5)/.3)*(1-ease((t-3.1)/.2)))}
  ${e.palo>.02?`<g transform="translate(${n(pa[0])} ${n(pa[1])}) rotate(${n(gp)})" opacity="${e.palo.toFixed(2)}"><path d="M-11 0H11" stroke="#0b100f" stroke-width="8" stroke-linecap="round"/><path d="M-11 0H11" stroke="${C}" stroke-width="5" stroke-linecap="round"/></g>`:''}</svg>`;};
