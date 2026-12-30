// De dónde toma el aire y por dónde salen los humos. Manual de ACS, 3.2.3: calderas de combustibles gaseosos.
import {flujo} from './anim-ascenso.js?v=1';
export const titulo='Calderas: aire y humos';
export const fluye='11111';
export const pasos=[['La diferencia está en el aire','Mira de dónde toma cada una el {z:aire} y por dónde salen los {c:humos}.'],['Atmosférica','Toma el {z:aire} de la habitación. Los {c:humos} salen solos: es el tiro natural.'],['Tiro forzado','También gasta {z:aire} de la habitación, pero un ventilador empuja los {c:humos} fuera.'],['Estanca','Cámara cerrada. El {z:aire} baja de la calle por el tubo de fuera; los {c:humos} suben por el de dentro.'],['Cuáles pueden intoxicar','Las dos primeras: no están aisladas de la habitación, y puede quedar monóxido de carbono (CO).']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',G1='#46555a',G2='#6d7c81',G3='#aebbb9',G4='#dfe7e5',F='#0b100f',ROJO='#ff6b5a';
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
// ver: cuánto se ve cada caldera · va: cuánto circula en cada una · co: monóxido de carbono en la habitación
export const est=t=>{const p=i=>ease((t-i+1)*3)*(1-ease((t-i)*3)),co=ease((t-3.2)/.7),ini=1-ease(t*3);return{ver:[1,2,3].map(i=>Math.max(.3,ini,p(i),i<3?co:0)),va:[1,2,3].map(i=>Math.max(p(i),i<3?co:0)),co};};
const X=[-88,-10,68],TECHO=-58;
export const dibuja=t=>{const e=est(t),f=(t+flujo.n)*13,ini=1-ease(t*3);
  const caja=(i)=>{const x=X[i],o=e.ver[i],v=e.va[i],es=i===2,H=[[x,34],[x,-20],[x,-99]],D=q=>es?[[x+q*10,-99],[x+q*10,-26],[x+q*23,-16],[x+q*23,52],[x+q*13,54],[x+q*8,46]]:[[x+q*37,-10],[x+q*37,54],[x+q*31,67],[x+q*14,67],[x+q*8,48]],hum=lin([[x,30],[x,-99]],C,8,.12+.2*v),fan=y=>`<circle cx="${x}" cy="${y}" r="9" fill="${F}" stroke="${G4}" stroke-width="1.500"/><g transform="translate(${x} ${y}) rotate(${n1(f*180/6.5*v)})">${[0,120,240].map(g=>`<ellipse cx="0" cy="-4.200" rx="2.300" ry="3.800" fill="${G4}" transform="rotate(${g})"/>`).join('')}</g>`;
    const ductos=es?`<path d="M${x-14} -100V-27H${x-29}V62H${x+29}V-27H${x+14}V-100" fill="#1b2a35" stroke="${G4}" stroke-width="2.200" stroke-linejoin="round"/><path d="M${x-6} -100V-12L${x-17} 0V20M${x+6} -100V-12L${x+17} 0V20" fill="none" stroke="${G3}" stroke-width="1.700" stroke-linejoin="round"/>`
      :`<path d="M${x-29} 62V-22H${x+29}V62" fill="#1d2829" stroke="${G4}" stroke-width="2.200" stroke-linejoin="round"/>`+(i?`<path d="M${x-7} -100V-22M${x+7} -100V-22" stroke="${G4}" stroke-width="2"/><rect x="${x-6}" y="-24" width="12" height="4" fill="#1d2829"/><path d="M${x-7} -22L${x-18} 0V20M${x+7} -22L${x+18} 0V20" fill="none" stroke="${G3}" stroke-width="1.700"/>`
      :`<rect x="${x-10}" y="-24" width="20" height="4" fill="#1d2829"/><path d="M${x-7} -100V-44L${x-17} -31M${x+7} -100V-44L${x+17} -31" fill="none" stroke="${G4}" stroke-width="2" stroke-linejoin="round"/><path d="M${x-10} -22L${x-18} 0V20M${x+10} -22L${x+18} 0V20" fill="none" stroke="${G3}" stroke-width="1.700"/>`);
    return `<g opacity="${o.toFixed(2)}">${ductos}${hum}<rect x="${x-15}" y="40" width="30" height="4" rx="2" fill="${G2}"/>${[-9,0,9].map((d,k)=>llama(x+d,40,9,17,f*1.1+k*2+i)).join('')}
    ${corre(H,C,f,v,9,2.4)}${[1,-1].map(q=>corre(D(q),Z,f,v,9,2)).join('')}${i?fan(-10):''}${[1,-1].map(q=>es?fle(x+q*10,-74,90,Z,Math.max(ini,.9*(1-v)),.6):fle(x+q*37,30,90,Z,(i?1:-1)===q?ini:0,.8)).join('')}${fle(x,-86,-90,C,ini,.8)}</g>`;};
  let co='';for(const i of [0,1])for(let k=0;k<7;k++){const a=k*2.4+i,r=12+((k*9.700+f*2.200)%26);co+=`<circle cx="${n1(X[i]+(k%2?1:-1)*(19+r*.7))}" cy="${n1(-18+Math.sin(a)*9-r*.12)}" r="2.200" opacity="${(e.co*(1-r/42)).toFixed(2)}"/>`;}
  const n=(i,a,b)=>txt(X[i],83,a,G4,'middle',.35+.65*e.ver[i])+txt(X[i],96,b,G4,'middle',.35+.65*e.ver[i]);
  return svg('Tres calderas de gas: atmosférica, de tiro forzado y estanca',`<rect x="-130" y="-100" width="260" height="${TECHO+100}" fill="#14202b"/><rect x="-130" y="${TECHO}" width="260" height="6" fill="${G1}"/>${X.map((x,i)=>`<rect x="${x-(i===2?14:7)}" y="${TECHO-1}" width="${i===2?28:14}" height="8" fill="#14202b"/>`).join('')}
  ${txt(-49,-84,'Calle',G3)}${txt(-49,-39,'Casa',G3,'middle',1-ease(e.co*3))}${[0,1,2].map(caja).join('')}<g fill="${ROJO}">${co}</g>${txt(-49,-37,'CO',ROJO,'middle',ease(e.co*2-1))}${n(0,'Atmosférica','')}${n(1,'Tiro','forzado')}${n(2,'Estanca','')}`);};
