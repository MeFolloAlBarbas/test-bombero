// Obstáculo que sobresale, visto desde arriba. Comunidad, tema 34, p. 8 y 9.
import {ease,flujo} from './anim-ascenso.js?v=1';
export const titulo='Agua contra una roca que sobresale';
export const fluye='1111';
export const pasos=[['Delante, la almohada','El agua choca, frena y se acumula. Se ve un poco de espuma aguas arriba de la roca.'],['A los lados, acelera','El {z:agua} rodea la roca y pasa más deprisa por los laterales.'],['Detrás, la contracorriente','Queda una depresión y el agua vuelve hacia la roca. Es el {a:eddy}, nuestro lugar seguro.'],['La línea de remanso','La {r:eddy line} separa la corriente, con más presión, del {a:remanso}, con menos.']];
const A='#f4d35e',Z='#9fc3e8',R='#f08fa8',B='#dfe7e5',CX=112,CY=100,RO=25,n=v=>v.toFixed(1),mod=(a,b)=>(a%b+b)%b;
// Cuánto aparta la roca a cada línea de agua, en cada punto: se abre deprisa al llegar y se cierra despacio detrás
const ap=x=>{const d=x-CX;return d<0?Math.exp(-((d/34)**2)):Math.exp(-((Math.max(0,d-38)/44)**2));},linea=(y0,x)=>CY+Math.sign(y0)*Math.sqrt(y0*y0+(RO+5)**2*ap(x));
const vel=x=>1+.75*Math.exp(-(((x-CX-8)/40)**2)),V=[0];for(let i=-10;i<275;i++)V.push(V[V.length-1]+1/vel(i+.5));const TOT=V[V.length-1];
const donde=v=>{let a=0,b=V.length-1;while(b-a>1){const m=a+b>>1;V[m]>v?b=m:a=m;}return a-10+(v-V[a])/(V[b]-V[a]);};
export const est=t=>({alm:1-ease((t-.1)/.4)*.35,lad:ease((t-.2)/.5)*(1-ease((t-1.1)/.4)),edd:ease((t-1.2)/.6),lin:ease((t-2.2)/.6)});
export const dibuja=t=>{const e=est(t),f=t+flujo.n,tx=(x,y,c,q,o=1,a='middle')=>o<.02?'':`<text x="${x}" y="${y}" fill="${c}" text-anchor="${a}" opacity="${Math.min(1,o).toFixed(2)}" paint-order="stroke" stroke="#16293a" stroke-width="4" stroke-linejoin="round">${q}</text>`;
  let ag='';[-74,-60,-46,-32,-19,-7,7,19,32,46,60,74].forEach((y0,j)=>{for(let i=0;i<15;i++){const x=donde(mod(i*TOT/15+j*7.3+f*95,TOT)),y=linea(y0,x),y2=linea(y0,x-7*vel(x)),cer=Math.exp(-(((x-CX-8)/34)**2))*Math.max(0,1-Math.abs(y0)/50);ag+=`<path d="M${n(x-6*vel(x))} ${n(y2)}L${n(x)} ${n(y)}" stroke-width="${n(2.2+1.6*cer*e.lad)}" stroke="${e.lad*cer>.35?'#fff':Z}"/>`;}});
  // Los dos remolinos de detrás: por el borde de fuera van con la corriente; por el centro, vuelven a la roca
  let ed='';for(const q of [-1,1])for(let i=0;i<13;i++){const r=i%3?1:.5,a=mod(i/13*6.283+f*(r<1?3.4:2.300),6.283),p=b=>[CX+RO+22-Math.cos(b)*21*r,CY+q*(10.5+Math.sin(b)*9.5*r)],[x,y]=p(a),[x0,y0]=p(a-.32);ed+=`<path d="M${n(x0)} ${n(y0)}L${n(x)} ${n(y)}"/>`;}
  let es='';for(let i=0;i<26;i++){const a=(i/25-.5)*2.3,r=RO+4+(i*7%5)*1.7+Math.sin(f*7+i*2)*1.300;es+=`<circle cx="${n(CX-Math.cos(a)*r)}" cy="${n(CY+Math.sin(a)*r*1.02)}" r="${n(1.7+(i%3)*.8)}"/>`;}
  const borde=q=>{let d='';for(let x=CX+4;x<=CX+92;x+=4)d+=(d?'L':'M')+x+' '+n(CY+q*Math.max(2,(Math.sqrt((RO+3)**2*ap(x))-1)*(.72+.28*ease((x-CX-4)/26))));return d;},len=1-e.lin;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Agua que rodea una roca, vista desde arriba" font-family="Barlow,sans-serif" font-size="12" font-weight="600">
  <rect width="260" height="200" fill="#1d3549"/><path d="M0 0H260V10Q200 18 130 11T0 14Z" fill="#3a4a35"/><path d="M0 200H260V189Q190 183 120 190T0 187Z" fill="#3a4a35"/>
  <g fill="none" stroke-linecap="round" opacity=".9">${ag}</g><path d="${borde(-1)}L${borde(1).slice(1).split('L').reverse().join('L')}Z" fill="#16293a"/>
  <path d="${borde(-1)}L${borde(1).slice(1).split('L').reverse().join('L')}Z" fill="${A}" opacity="${(.2*e.edd).toFixed(2)}"/><g fill="none" stroke="${A}" stroke-width="2.400" stroke-linecap="round" opacity="${(.25+.75*e.edd).toFixed(2)}">${ed}</g>
  <g fill="none" stroke="${R}" stroke-width="3" stroke-linecap="round" opacity="${e.lin.toFixed(2)}"><path d="${borde(-1)}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${n(len)}"/><path d="${borde(1)}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${n(len)}"/></g>
  <path d="M${CX-24} ${CY+4}Q${CX-22} ${CY-20} ${CX-4} ${CY-24}Q${CX+16} ${CY-24} ${CX+23} ${CY-6}Q${CX+27} ${CY+12} ${CX+12} ${CY+22}Q${CX-10} ${CY+27} ${CX-24} ${CY+4}Z" fill="#6d7c81"/><path d="M${CX-14} ${CY-6}Q${CX-6} ${CY-16} ${CX+8} ${CY-14}" fill="none" stroke="#97a5a9" stroke-width="3" stroke-linecap="round"/>
  <g fill="#fff" opacity="${e.alm.toFixed(2)}">${es}</g>
  ${tx(62,62,'#fff','Almohada',1-ease((t-.1)/.3))}${tx(CX+6,54,'#fff','Más deprisa',e.lad)}${tx(CX+6,156,'#fff','Más deprisa',e.lad)}${tx(204,104,A,'Eddy',e.edd*(1-ease((t-2.1)/.2)),'start')}${tx(214,104,A,'Remanso',ease((t-2.4)/.3))}${tx(196,60,R,'Eddy line',ease((t-2.5)/.3))}
  <path d="M10 30h26m-6 -5l6 5l-6 5" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/>${tx(42,34,'#fff','Río abajo',1,'start')}</svg>`;};
