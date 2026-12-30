// «La ola» (Pedro, 30/12/2026: «me gusta la ola»): el gráfico de «Tu plan» como una curva de luz. Al cambiar los datos se mueve hasta su
// sitio; con el dedo, el ratón o las flechas se lee un punto. No sabe qué pinta: recibe dos listas, el total y la parte de abajo.

// Curva suave que nunca pasa de los puntos: una carga no puede verse más alta de lo que es.
export const curva=p=>p.slice(1).reduce((d,[x,y],i)=>{const [a,b]=p[i],m=(a+x)/2;return `${d}C${m},${b} ${m},${y} ${x},${y}`;},`M${p[0][0]},${p[0][1]}`);
// La misma lista con n puntos, para ir de una a otra aunque no duren lo mismo.
export const estira=(L,n)=>L.length===n?L:Array.from({length:n},(_,i)=>{const k=n>1?i/(n-1)*(L.length-1):0,a=Math.floor(k),b=Math.min(L.length-1,a+1);return L[a]+(L[b]-L[a])*(k-a);});

/** Leer un gráfico con el dedo, el ratón o las flechas. leer(i) recibe el punto, o null al soltar. */
export function lector(caja,cuantos,leer,{fijo=null}={}){let i=fijo;
  const va=k=>{if(k===i)return;i=k;leer(i);if(i!=null)caja.setAttribute('aria-valuenow',i);};
  const toca=e=>{const b=caja.getBoundingClientRect(),n=cuantos();if(n)va(Math.max(0,Math.min(n-1,Math.floor((e.clientX-b.left)/b.width*n))));},suelta=()=>{if(fijo==null)va(null);};
  caja.tabIndex=0;caja.setAttribute('role','slider');caja.setAttribute('aria-valuemin',0);caja.setAttribute('aria-valuenow',i??0);
  caja.addEventListener('pointerdown',toca);caja.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.buttons)toca(e);});
  for(const t of ['pointerleave','pointercancel','blur'])caja.addEventListener(t,suelta);caja.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')suelta();});
  caja.addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key];if(!d)return;e.preventDefault();va(Math.max(0,Math.min(cuantos()-1,(i??(d>0?-1:1))+d)));});}

export function ola(caja,leer){const quieto=matchMedia('(prefers-reduced-motion:reduce)').matches;
  caja.innerHTML=`<svg aria-hidden="true"><defs>${[['r','v',.5,.04],['n','n',.62,.2]].map(([k,c,a,b])=>`<linearGradient id="mk-ola-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--o${c})" stop-opacity="${a}"/><stop offset="1" stop-color="var(--o${c})" stop-opacity="${b}"/></linearGradient>`).join('')}</defs>
    <path data-p="n" fill="url(#mk-ola-n)"/><path data-p="r" fill="url(#mk-ola-r)"/><path data-p="lr" fill="none" stroke="var(--ov)" stroke-width="1.5"/>${[[12,.1],[6,.18],[2.5,1]].map(([w,o])=>`<path data-p="l" fill="none" stroke="var(--on)" stroke-width="${w}" opacity="${o}"/>`).join('')}
    <g hidden><line stroke="currentColor" opacity=".45"/><circle r="11" fill="var(--on)" opacity=".25"/><circle r="5.5" fill="var(--bg)" stroke="var(--on)" stroke-width="2.5"/></g></svg>`;
  const svg=caja.firstElementChild,g=svg.querySelector('g'),p=k=>svg.querySelectorAll(`[data-p=${k}]`);let ve=null,meta=null,cual=null,cuadro=0;
  const dibuja=()=>{const W=svg.clientWidth,H=svg.clientHeight;if(!W||!ve)return;const n=ve.total.length,xy=L=>L.map((v,i)=>[n>1?i/(n-1)*W:0,H-v/(ve.max*1.1)*(H-8)]),t=xy(ve.total),r=xy(ve.abajo),T=curva(t),R=curva(r);
    for(const [k,d] of [['r',`${R}L${W},${H}L0,${H}Z`],['n',`${T}L${r[n-1]}${curva(r.slice().reverse()).slice(1).replace(/^[^C]*/,'')}Z`],['lr',R],['l',T]])for(const x of p(k))x.setAttribute('d',d);
    g.toggleAttribute('hidden',cual==null||!t[cual]);if(cual!=null&&t[cual]){const [x,y]=t[cual],l=g.firstElementChild;l.setAttribute('x1',x);l.setAttribute('x2',x);l.setAttribute('y1',y);l.setAttribute('y2',H);for(const c of g.querySelectorAll('circle')){c.setAttribute('cx',x);c.setAttribute('cy',y);}}};
  const ve_=new ResizeObserver(dibuja);ve_.observe(svg);
  lector(caja,()=>meta?.total.length||0,i=>{cual=i;dibuja();leer(i);});
  return {pon(total,abajo){const n=total.length,de=ve?{total:estira(ve.total,n),abajo:estira(ve.abajo,n),max:ve.max}:{total:total.map(()=>0),abajo:abajo.map(()=>0),max:Math.max(1,...total)},ms=ve?260:700;
    meta={total,abajo,max:Math.max(1,...total)};if(cual>=n)cual=null;caja.setAttribute('aria-valuemax',n-1);cancelAnimationFrame(cuadro);if(quieto){ve=meta;return dibuja();}
    const t0=performance.now(),paso=t=>{const k=Math.max(0,Math.min(1,(t-t0)/ms)),e=1-(1-k)**3,m=(a,b)=>a+(b-a)*e;ve={total:meta.total.map((v,i)=>m(de.total[i],v)),abajo:meta.abajo.map((v,i)=>m(de.abajo[i],v)),max:m(de.max,meta.max)};dibuja();if(k<1&&caja.isConnected)cuadro=requestAnimationFrame(paso);};
    ve=de;cuadro=requestAnimationFrame(paso);}};}
