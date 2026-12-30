// Las soluciones del psicotécnico, en movimiento (Pedro, 30/12/2026): series, cuadros y piezas; el cubo, en cubo3d.js.
// Series y cuadros salen de los dibujos que ya hay. Las piezas necesitan su forma, q.geo (comunidad/psicotecnico/geo.py, en el repo de datos).
import {por,parte,eje,YO} from './cubo3d.js?v=1';
const quieta=()=>matchMedia('(prefers-reduced-motion:reduce)').matches,trozo=(svg,x,y,w,h)=>svg.replace(/viewBox="[^"]+"/,`viewBox="${x} ${y} ${w} ${h}"`).replace('<svg',`<svg aria-hidden="true" style="aspect-ratio:${w}/${h}"`);
const alVerse=(caja,f)=>{const O=new IntersectionObserver(L=>{if(L.some(x=>x.isIntersecting)){O.disconnect();f();}},{threshold:.5});O.observe(caja);};
function serie(caja,q){
  const F=[...q.sol.matchAll(/<text x="4" [^>]*>([^<]*)</g)].map(m=>m[1]);if(!F.length)return false;const P=['1.ª','2.ª','3.ª','4.ª','Sigue'];
  const entera=P.map((_,n)=>n<4?trozo(q.img,.5+85*n,2,85,84):trozo(q.img,.5+85*q.c,138,85,84)),filas=F.map((_,i)=>P.map((_,n)=>trozo(q.sol,59+56*n,22+36*i,56,36).replace(/<rect[^>]*fill="#e8871e"[^>]*>/,'')));
  caja.classList.add('m-s');caja.innerHTML=`<div class="m-v" role="img" aria-label="La serie, paso a paso"></div><div class="m-p">${P.map((t,n)=>`<button type="button" data-n="${n}">${t}</button>`).join('')}</div><div class="m-e" role="group" aria-label="Qué se mueve">${['Entera',...F].map((t,i)=>`<button type="button" data-i="${i}">${t}</button>`).join('')}</div>`;
  const V=caja.querySelector('.m-v');let que=0,t;
  V.innerHTML=[entera,...filas].map(L=>L.map(s=>`<div>${s}</div>`).join('')).join('');const D=[...V.children];
  const ve=n=>{D.forEach((d,k)=>d.classList.toggle('on',k===que*5+n));caja.querySelectorAll('.m-p button').forEach((b,k)=>b.setAttribute('aria-current',k===n));V.classList.toggle('fin',n===4);caja.querySelectorAll('.m-e button').forEach((b,k)=>b.setAttribute('aria-pressed',k===que));};
  const anda=()=>{clearInterval(t);if(quieta())return ve(4);let n=0;ve(0);t=setInterval(()=>{ve(++n);if(n===4)clearInterval(t);},750);};
  caja.querySelector('.m-p').onclick=e=>{const b=e.target.closest('button');if(b){clearInterval(t);ve(+b.dataset.n);}};caja.querySelector('.m-e').onclick=e=>{const b=e.target.closest('button');if(b){que=+b.dataset.i;anda();}};
  ve(0);alVerse(caja,anda);return true;}
function cuenta(caja,q){if(!q.sol.includes('fill="#e8871e"'))return false;
  caja.classList.add('m-c');caja.innerHTML=q.sol+'<div class="m-b"><output></output><button type="button">Repetir</button></div>';
  const xy=r=>[+r.getAttribute('y'),+r.getAttribute('x')],R=[...caja.querySelectorAll('rect[fill="#e8871e"]')].sort((a,b)=>xy(a)[0]-xy(b)[0]||xy(a)[1]-xy(b)[1]),o=caja.querySelector('output');let t;
  const ve=n=>{R.forEach((r,i)=>r.style.opacity=i<n?1:0);o.textContent=n;};
  const anda=()=>{clearTimeout(t);if(quieta())return ve(R.length);let n=0;ve(0);const paso=()=>{ve(++n);if(n<R.length)t=setTimeout(paso,xy(R[n])[0]!==xy(R[n-1])[0]?420:170);};t=setTimeout(paso,500);};
  caja.querySelector('button').onclick=anda;ve(quieta()?R.length:0);alVerse(caja,anda);return true;}
function compara(caja,q){if(!/Fila \d+, columna \d+/.test(q.sol))return false;
  const h=+/<rect x="2" y="15"[^>]*height="(\d+)"/.exec(q.img)[1],y2=+[...q.img.matchAll(/<rect x="2" y="(\d+)"/g)][1][1],eje=(re,a)=>{const L=[...new Set([...q.img.matchAll(re)].map(m=>+m[1]))].sort((x,y)=>x-y).filter(v=>v>a);return L[0]-a;},al=eje(/M2 (\d+)h336/g,15),an=eje(/M(\d+) 15v/g,2);
  const M=[...q.sol.matchAll(/Fila (\d+), columna (\d+)/g)].map(m=>`<rect x="${2+an*(m[2]-1)+1}" y="${1.5+al*(m[1]-1)}" width="${an-2}" height="${al-2}" rx="4" fill="none" stroke="#e8871e" stroke-width="3"/>`).join('');
  caja.classList.add('m-k');const pie=caja.nextElementSibling;if(pie)pie.textContent='Los dos cuadros se turnan en el mismo sitio. En naranja, lo que cambia.';caja.innerHTML=`<div class="m-dos">${trozo(q.img,0,14,340,h+2)}${trozo(q.img,0,y2-1,340,h+2)}<svg class="m-m" viewBox="0 0 340 ${h+2}" aria-hidden="true">${M}</svg></div><div class="m-b"><output></output><button type="button">Repetir</button></div>`;
  const [a,b]=caja.querySelectorAll('.m-dos svg'),o=caja.querySelector('output'),marcas=caja.querySelector('.m-m');let t;
  const ve=k=>{b.style.opacity=k;a.style.opacity=1-k;o.textContent='Cuadro '+'AB'[k];};
  const anda=()=>{clearInterval(t);let n=0;ve(0);marcas.style.opacity=0;t=setInterval(()=>{ve(++n%2);if(n===4)marcas.style.opacity=1;if(n===13)clearInterval(t);},800);};
  caja.querySelector('button').onclick=anda;ve(0);if(!quieta())alVerse(caja,anda);return true;}
// Piezas: se dibujan de lejos a cerca, casilla a casilla, como en el enunciado. Los dos cuerpos giran a la vez con el dedo.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],CARAS=[0,1,2].flatMap(e=>[0,1].map(v=>{const [a,b]=[0,1,2].filter(x=>x!==e),n=[0,0,0];n[e]=v?1:-1;return {n,f:[[0,0],[1,0],[1,1],[0,1]].map(([i,j])=>{const p=[0,0,0];p[e]=v;p[a]=i;p[b]=j;return p;})};}));
export const cuerpo=c=>({c:c.slice(0,3),k:c[3]||8,m:c[6],F:c[3]?c[4].map((f,i)=>({f,n:c[5][i]})):CARAS});
export function dibuja(P,K,L,marca,letra){const [de,ab,ojo]=K,m=[0,1,2].map(i=>P.reduce((s,x)=>s+x.c[i]+.5,0)/P.length),p=(v,c)=>{const w=v.map((x,i)=>x+c[i]-m[i]);return [dot(w,de)*L,dot(w,ab)*L];};
  let s='';for(const x of [...P].sort((a,b)=>{for(let i=0;i<3;i++){const d=(a.c[i]-b.c[i])*(ojo[i]>0?1:-1);if(d)return d;}return 0;})){const mia=marca.has(x.c+'');
    for(const {n,f} of x.F){if(dot(n,ojo)<=1e-6)continue;const l=Math.max(0,Math.min(1,.18+.95*dot(n,[0,1,2].map(i=>-.35*ab[i]-.25*de[i]+.6*ojo[i])))),g=120+135*l,col=mia?`rgb(${190+65*l},${95+75*l},${20+40*l})`:`rgb(${g},${g},${g})`,liso=x.k===24&&Math.max(...n.map(Math.abs))<.999;
      s+=`<path d="M${f.map(v=>p(v,x.c).map(z=>z.toFixed(1)).join(' ')).join('L')}Z" fill="${col}" stroke="${liso?col:'#111'}" stroke-width="${liso?.6:1.3}" stroke-linejoin="round"/>`;}
    if(x.k===24){const V=[...new Map(x.F.flatMap(q=>q.f).map(v=>p(v,x.c)).map(v=>[v.map(z=>z.toFixed(2))+'',v])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),H=[];for(const S of [V,[...V].reverse()]){const k=H.length;for(const q of S){while(H.length-k>=2&&(H.at(-1)[0]-H.at(-2)[0])*(q[1]-H.at(-2)[1])-(H.at(-1)[1]-H.at(-2)[1])*(q[0]-H.at(-2)[0])<=0)H.pop();H.push(q);}H.pop();}s+=`<path d="M${H.map(v=>v.map(z=>z.toFixed(1)).join(' ')).join('L')}Z" fill="none" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/>`;}
    if(x.m&&dot(x.m[2],ojo)>1e-6){const [a,up,n]=x.m,d=[up[1]*n[2]-up[2]*n[1],up[2]*n[0]-up[0]*n[2],up[0]*n[1]-up[1]*n[0]],o=p(a.map((v,i)=>v-d[i]/2+up[i]/2),x.c);s+=`<text transform="matrix(${[dot(d,de)*L,dot(d,ab)*L,-dot(up,de)*L,-dot(up,ab)*L,...o].map(z=>z.toFixed(2)).join(' ')})" x=".5" y=".79" font-size=".82" font-weight="700" text-anchor="middle" font-family="Verdana,Arial,sans-serif">${letra}</text>`;}}
  return s;}
const lado=P=>{const m=[0,1,2].map(i=>P.reduce((s,x)=>s+x.c[i]+.5,0)/P.length);return Math.max(...P.map(x=>Math.hypot(...x.c.map((v,i)=>v+.5-m[i]))))+.87;};
function pieza(caja,q){if(!q.geo)return false;const G=q.geo,A=G.p.map(cuerpo),B=G.w.map(cuerpo),mA=new Set(G.dp.map(String)),mB=new Set(G.dw.map(String)),L=80/Math.max(lado(A),lado(B)),T=M=>[0,1,2].map(i=>M.map(r=>r[i])),de0=G.ks[q.c],a0=G.k0,fin=G.v||a0/* si lo que cambia queda tapado, otra cercana en la que se ve */,giro=por(fin,T(de0)),suyo=por(fin,T(a0));
  caja.classList.add('m-3');caja.innerHTML=`<svg viewBox="0 0 340 178" role="img" aria-label="El modelo y la ${'ABCD'[q.c]}, en 3D"><text x="86" y="14" font-size="13" font-weight="600">Modelo</text><text x="254" y="14" font-size="13" font-weight="600">La ${'ABCD'[q.c]}</text><g transform="translate(86 98)"/><g transform="translate(254 98)"/></svg><div class="m-b"><button type="button"></button></div>`;
  const [ga,gb]=caja.querySelectorAll('g'),svg=caja.querySelector('svg'),b=caja.querySelector('button');let k=0,libre=YO,id=0;const nada=new Set();
  const pinta=()=>{ga.innerHTML=dibuja(A,por(libre,por(parte(suyo,k),a0)),L,k>.98?mA:nada,G.le);gb.innerHTML=dibuja(B,por(libre,por(parte(giro,k),de0)),L,k>.98?mB:nada,G.le);};
  const va=a=>{cancelAnimationFrame(id);b.textContent=a?'Como en el enunciado':'Poner en la misma postura';b.dataset.k=a;const de=k,l0=parte(libre,1),t0=performance.now(),D=quieta()?1:1500,f=t=>{const x=Math.min(1,Math.max(0,(t-t0)/D)),s=x<.5?4*x**3:1-(2-2*x)**3/2;k=de+(a-de)*s;if(!a)libre=parte(l0,1-s);pinta();if(x<1&&svg.isConnected)id=requestAnimationFrame(f);};id=requestAnimationFrame(f);};
  b.onclick=()=>va(+b.dataset.k?0:1);let u=null;svg.addEventListener('touchstart',e=>e.stopPropagation(),{passive:true});
  svg.onpointerdown=e=>{u=[e.clientX,e.clientY];svg.setPointerCapture(e.pointerId);};svg.onpointerup=svg.onpointercancel=()=>{u=null;};svg.onpointermove=e=>{if(!u)return;const x=e.clientX-u[0],y=e.clientY-u[1];u=[e.clientX,e.clientY];libre=por(por(eje([1,0,0],-y*.011),eje([0,1,0],x*.011)),libre);pinta();};
  b.dataset.k=0;b.textContent='Poner en la misma postura';pinta();alVerse(caja,()=>setTimeout(()=>{if(!+b.dataset.k)va(1);},500));return true;}
// Lo pone dentro de `caja`, que ya tiene la solución quieta. Si el dibujo no se entiende, se queda ese.
export const monta=(caja,q)=>({'Series':serie,'Piezas en 3D':pieza,'Cuadros':q.psi==='Comparar cuadros'?compara:cuenta}[q.t]?.(caja,q)||false);
