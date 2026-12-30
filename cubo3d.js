// El cubo del psicotécnico en 3D (Pedro, 30/12/2026): el desarrollo de la solución se pliega solo y se gira con el dedo.
// No necesita datos aparte: las seis caras salen del dibujo de la solución, y la postura final, del cubo correcto del enunciado.
const suma=(...L)=>[0,1,2].map(i=>L.reduce((s,[v,k])=>s+v[i]*k,0)),punto=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// Cuadrados del dibujo: [a,b,c,d,x,y, lo de dentro]. En el desarrollo van rectos; en los cubos, inclinados.
const GRUPO=/<g transform="matrix\(([^)]+)\)">(.*?)<\/g>/g,lee=svg=>[...svg.matchAll(GRUPO)].map(m=>[...m[1].split(' ').map(Number),m[2]]),recto=g=>Math.abs(g[1])<.01&&Math.abs(g[2])<.01&&g[0]>0&&g[3]>0;
export function desarrollo(sol){const L=lee(sol).filter(recto);if(L.length!==6)return null;const l=L[0][0],x=Math.min(...L.map(g=>g[4])),y=Math.min(...L.map(g=>g[5])),col=[...sol.matchAll(/fill-opacity="[^"]+" stroke="(#\w+)"/g)].map(m=>m[1]);
  return L.map((g,i)=>({c:Math.round((g[4]-x)/l),f:Math.round((g[5]-y)/l),dentro:g[6],color:col[i]||'#111'}));}
// Dónde está cada cara con los pliegues a k (0, plano; 1, cubo): ux hacia su derecha, uy hacia abajo, n hacia fuera y p, el centro. Cada una gira por el borde de la anterior.
export function pliega(caras,k){const s=Math.sin(k*Math.PI/2),c=Math.cos(k*Math.PI/2),P=new Map([[caras[0],{ux:[1,0,0],uy:[0,1,0],n:[0,0,1],p:[0,0,0]}]]),cola=[caras[0]];
  while(cola.length){const a=cola.pop(),A=P.get(a);for(const b of caras){const dx=b.c-a.c,dy=b.f-a.f;if(P.has(b)||Math.abs(dx)+Math.abs(dy)!==1)continue;
    const e=dx?'ux':'uy',d=dx||dy,v=suma([A[e],c],[A.n,-d*s]);P.set(b,{...A,[e]:v,n:suma([A[e],d*s],[A.n,c]),p:suma([A.p,1],[A[e],d/2],[v,d/2])});cola.push(b);}}
  const m=suma(...[...P.values()].map(x=>[x.p,1/6]));return caras.map(x=>{const y=P.get(x);return {...y,p:suma([y.p,1],[m,-1])};});}
// El giro que deja el cubo como se ve en la opción correcta. Las tres caras de cada opción van en orden: arriba, izquierda y derecha.
const R2=Math.SQRT1_2,R6=1/Math.sqrt(6),R3=1/Math.sqrt(3),VISTA=[{n:[0,-2*R6,R3],e:[[R2,R6,R3],[-R2,R6,R3]]},{n:[-R2,R6,R3],e:[[R2,R6,R3],[0,2*R6,-R3]]},{n:[R2,R6,R3],e:[[-R2,R6,R3],[0,2*R6,-R3]]}];
export function postura(caras,img,c){const L=lee(img).filter(g=>!recto(g)).slice(c*3,c*3+3),F=pliega(caras,1);let mejor=null,top=-1;if(L.length<3)return null;
  for(let i=0;i<6;i++)for(const [e,o] of [[0,1],[1,0]])for(const s of [1,-1])for(const t of [1,-1]){const ux=suma([VISTA[0].e[e],s]),uy=suma([VISTA[0].e[o],t]),n=VISTA[0].n;
    if(punto([ux[1]*uy[2]-ux[2]*uy[1],ux[2]*uy[0]-ux[0]*uy[2],ux[0]*uy[1]-ux[1]*uy[0]],n)<0)continue;   // sería su reflejo en un espejo
    const M=[0,1,2].map(r=>[0,1,2].map(k=>ux[r]*F[i].ux[k]+uy[r]*F[i].uy[k]+n[r]*F[i].n[k])),gira=v=>M.map(r=>punto(r,v));
    let v=0;for(let j=0;j<3;j++){const k=F.findIndex(x=>punto(gira(x.n),VISTA[j].n)>.99);if(caras[k].dentro!==L[j][6]){v=-1;break;}const u=gira(F[k].ux),h=Math.hypot(L[j][0],L[j][1]),q=Math.hypot(u[0],u[1]);v+=Math.hypot(u[0]/q-L[j][0]/h,u[1]/q-L[j][1]/h)<.05;}
    if(v>top){top=v;mejor=M;}}
  return mejor;}
export const por=(A,B)=>A.map(r=>[0,1,2].map(k=>r[0]*B[0][k]+r[1]*B[1][k]+r[2]*B[2][k])),YO=[[1,0,0],[0,1,0],[0,0,1]];
export const eje=([x,y,z],a)=>{const c=Math.cos(a),s=Math.sin(a),t=1-c;return [[t*x*x+c,t*x*y-s*z,t*x*z+s*y],[t*x*y+s*z,t*y*y+c,t*y*z-s*x],[t*x*z-s*y,t*y*z+s*x,t*z*z+c]];};
// De no girar a M, a mitad de camino k: el mismo eje, con menos ángulo.
export function parte(M,k){const a=Math.acos(Math.max(-1,Math.min(1,(M[0][0]+M[1][1]+M[2][2]-1)/2)));if(a<1e-6)return YO;let v=[M[2][1]-M[1][2],M[0][2]-M[2][0],M[1][0]-M[0][1]],l=Math.hypot(...v);
  if(l<1e-6){const i=[0,1,2].reduce((x,j)=>M[j][j]>M[x][x]?j:x,0);v=[0,1,2].map(j=>M[i][j]+(i===j?1:0));l=Math.hypot(...v);}return eje(v.map(x=>x/l),a*k);}
// Lo pone dentro de `caja` (que ya tiene el dibujo plano). Si el dibujo no se entiende, se queda el plano.
export function monta(caja,q){const caras=desarrollo(q.sol),fin=caras&&postura(caras,q.img,q.c);if(!fin)return false;
  const quieta=matchMedia('(prefers-reduced-motion:reduce)').matches;
  caja.classList.add('ps-3d');caja.innerHTML=`<div class="c3" role="img" aria-label="El cubo de la solución, en 3D">${caras.map(x=>`<svg viewBox="0 0 1 1" font-family="Arial,sans-serif" font-weight="700" text-anchor="middle" fill="#111" aria-hidden="true">${x.dentro}<rect x=".06" y=".06" width=".88" height=".88" fill="${x.color}" fill-opacity=".2" stroke="${x.color}" stroke-width=".09"/></svg>`).join('')}</div><button type="button" class="c3-b"></button>`;
  const C=[...caja.querySelectorAll('.c3 svg')],esc=caja.querySelector('.c3'),b=caja.querySelector('button');let k=0,libre=YO,id=0;
  const pinta=()=>{const L=50+34*k/* plano cabe entero; plegado, crece */,G=por(libre,parte(fin,k));pliega(caras,k).forEach((x,i)=>{const [u,v,n,p]=[x.ux,x.uy,x.n,x.p].map(w=>G.map(r=>punto(r,w)));C[i].style.transform=`matrix3d(${[...[u,v,n].flatMap(w=>[...w.map(z=>z*L/66),0]),...p.map(z=>z*L),1].map(z=>+z.toFixed(4))})`;});};
  const va=a=>{cancelAnimationFrame(id);b.textContent=a?'Desplegar':'Plegar';b.dataset.k=a;const de=k,l0=parte(libre,1),t0=performance.now(),D=quieta?1:1100,paso=t=>{const x=Math.min(1,Math.max(0,(t-t0)/D)),s=x<.5?4*x**3:1-(2-2*x)**3/2;k=de+(a-de)*s;libre=parte(l0,1-s);pinta();if(x<1&&esc.isConnected)id=requestAnimationFrame(paso);};id=requestAnimationFrame(paso);};
  b.onclick=()=>va(+b.dataset.k?0:1);
  esc.addEventListener('touchstart',e=>e.stopPropagation(),{passive:true});   // si no, girarlo pasaría de pregunta
  let ult=null;esc.onpointerdown=e=>{ult=[e.clientX,e.clientY];esc.setPointerCapture(e.pointerId);};esc.onpointerup=esc.onpointercancel=()=>{ult=null;};
  esc.onpointermove=e=>{if(!ult)return;const x=e.clientX-ult[0],y=e.clientY-ult[1];ult=[e.clientX,e.clientY];libre=por(por(eje([1,0,0],-y*.011),eje([0,1,0],x*.011)),libre);pinta();};
  // Se pliega cuando llega a la vista: la solución suele quedar más abajo de la pantalla.
  pinta();b.textContent='Plegar';b.dataset.k=0;const O=new IntersectionObserver(L=>{if(L.some(x=>x.isIntersecting)){O.disconnect();if(!+b.dataset.k)va(1);}},{threshold:.7});O.observe(caja);return true;}
