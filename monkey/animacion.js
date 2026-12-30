// Animaciones que explican un mecanismo, a pantalla completa y por pasos (Pedro, 30/12): el dibujo sale al momento y avanza quien estudia.
// Si hay que ver las piezas por dentro, el mecanismo trae además un modelo 3D: se descarga al abrirlo y sustituye al dibujo cuando está listo.
// Un mecanismo: titulo, pasos [título, explicación], dibuja(t) y, si es en 3D, modelo(THREE, escena, cámara) y separa.
const MEC={gorjas:()=>import('./anim-gorjas.js?v=1'),ascenso:()=>import('./anim-ascenso.js?v=1'),cilindro:()=>import('./anim-cilindro.js?v=1'),descenso:()=>import('./anim-descenso.js?v=1'),bomba:()=>import('./anim-bomba.js?v=1')};
export const NOMBRES=Object.keys(MEC);
let tres=null;
const cargaTres=()=>tres||=new Promise((si,no)=>{const s=document.createElement('script'),u=new URL('./vendor/three/three.min.js',import.meta.url);u.searchParams.set('v','128');s.src=u.href;s.onload=()=>si(window.THREE);s.onerror=()=>{s.remove();tres=null;no(new Error('three'));};document.head.append(s);});
const quieto=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
// w: la hoja donde se pinta. Devuelve la función que lo para todo al cerrarla.
export async function anima(nombre,w){
  const M=await MEC[nombre]();if(!w.isConnected)return ()=>{};
  const ico=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`,SIG=ico('<path d="M5 12h14M13 6l6 6-6 6"/>'),OTRA=ico('<path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5"/>');
  const dice=([a,b])=>`<h2>${a}</h2><p>${b.replace(/\{(\w):(.*?)\}/g,'<b class="co-$1">$2</b>')}</p>`;
  // Todos los textos ocupan el mismo hueco, el del más largo: al pasar de paso no se mueve nada.
  w.innerHTML=`<div class="an-c"><div class="an-v"><div class="an-d"></div><button type="button" class="an-x" aria-label="Cerrar">${ico('<path d="M6 6l12 12M18 6 6 18"/>')}</button></div><div class="an-i"><div class="an-t"><div aria-live="polite"></div>${M.pasos.map(p=>`<div aria-hidden="true">${dice(p)}</div>`).join('')}</div><div class="an-p"><div>${M.pasos.map((p,i)=>`<button type="button" aria-label="${p[0]}, paso ${i+1} de ${M.pasos.length}"><i><s></s></i></button>`).join('')}</div><button type="button" class="an-a" aria-label="Paso anterior">${ico('<path d="M19 12H5M11 6l-6 6 6 6"/>')}</button><button type="button" class="an-n"></button></div></div></div>`;
  const $=q=>w.querySelector(q),v=$('.an-d'),B=[...w.querySelectorAll('.an-p>div button')],L=B.map(b=>b.querySelector('s')),txt=$('.an-t>div'),fin=B.length-1;let t=0,meta=0,raf=0,pinta=x=>{v.innerHTML=M.dibuja(x);},suelta=()=>{},vivo=true;
  const ve=i=>{cancelAnimationFrame(raf);if(i===t)t=Math.max(0,i-1);meta=i;txt.innerHTML=dice(M.pasos[i]);txt.animate?.([{opacity:0},{opacity:1}],220);B.forEach((b,k)=>{b.setAttribute('aria-current',k===i?'step':'false');});
    $('.an-a').disabled=!i;const n=$('.an-n');n.innerHTML=i<fin?SIG:OTRA;n.setAttribute('aria-label',i<fin?'Paso siguiente':'Verlo otra vez');
    // La raya de cada paso se llena mientras se mueve: dice cuánto dura y dónde estás.
    // Hacia atrás, el mismo movimiento al revés (Pedro, 30/12), y acaba como empezó.
    const de=t,va=i<de?-1:1,t0=performance.now(),f=n=>{const x=Math.max(0,n-t0)/1500;t=quieto()||x>=Math.abs(i-de)?i:de+va*x;pinta(t);L.forEach((s,k)=>{s.style.transform=`scaleX(${k?Math.max(0,Math.min(1,t-k+1)):1})`;});if(t!==i)raf=requestAnimationFrame(f);};f(t0);};
  B.forEach((b,i)=>{b.onclick=()=>ve(i);});$('.an-a').onclick=()=>ve(meta-1);$('.an-n').onclick=()=>{if(meta<fin)return ve(meta+1);t=0;ve(0);};ve(0);
  if(M.modelo)cargaTres().then(T=>{if(!vivo)return;
    const r=new T.WebGLRenderer({antialias:true}),s=new T.Scene(),cam=new T.PerspectiveCamera(30,4/3,1,2000);r.setPixelRatio(Math.min(2,devicePixelRatio));r.outputEncoding=T.sRGBEncoding;s.background=new T.Color('#0b100f');
    const pon=M.modelo(T,s,cam),c=r.domElement,l=document.createElement('button');let a=-.5,b=.26,ag=null,sep=.35,lejos=false,mueve=0;l.type='button';l.className='an-s';l.innerHTML=ico('<path d="M12 3 3 8l9 5 9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5"/>')+`<span>${M.separa[0]}</span>`;$('.an-v').append(l);
    const dib=()=>{pon(t,sep,a,b);r.render(s,cam);},mide=()=>{const k=v.clientWidth,h=v.clientHeight;if(!k||!h)return;r.setSize(k,h,false);cam.aspect=k/h;cam.updateProjectionMatrix();dib();};
    c.setAttribute('role','img');c.setAttribute('aria-label',`${M.titulo}, modelo 3D. Arrastra para girarlo`);v.replaceChildren(c);
    // Al señalar una pieza sale su nombre (Pedro, 30/12); con el dedo, al tocarla. Lo escondido no cuenta.
    const q=document.createElement('span'),ray=new T.Raycaster();q.className='an-q';q.hidden=true;$('.an-v').append(q);
    const seVe=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true;},calla=()=>{q.hidden=true;},nombra=e=>{const r=c.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;ray.setFromCamera({x:x/r.width*2-1,y:1-y/r.height*2},cam);
      const h=ray.intersectObjects(s.children,true).find(h=>h.object.userData.di&&seVe(h.object)),n=h?.object.userData.di;if(!n)return calla();q.textContent=typeof n==='function'?n(h.object.worldToLocal(h.point.clone())):n;q.hidden=false;
      q.style.transform=`translate(${Math.round(Math.max(8,Math.min(r.width-q.offsetWidth-8,x-q.offsetWidth/2)))}px,${Math.round(y>46?y-q.offsetHeight-14:y+22)}px)`;};
    c.onpointerleave=e=>{if(e.pointerType==='mouse')calla();};
    c.onpointerdown=e=>{ag=[e.clientX,e.clientY,a,b];c.setPointerCapture(e.pointerId);};c.onpointermove=e=>{if(!ag){if(e.pointerType==='mouse')nombra(e);return;}if(Math.hypot(e.clientX-ag[0],e.clientY-ag[1])>5)calla();a=ag[2]+(e.clientX-ag[0])*.009;b=Math.max(-.9,Math.min(1.1,ag[3]+(e.clientY-ag[1])*.007));dib();};c.onpointerup=e=>{const toque=ag&&Math.hypot(e.clientX-ag[0],e.clientY-ag[1])<=5;ag=null;if(toque)nombra(e);};c.onpointercancel=()=>{ag=null;};
    l.onclick=()=>{lejos=!lejos;l.lastChild.textContent=M.separa[+lejos];cancelAnimationFrame(mueve);const de=sep,a=lejos?1:.35,t0=performance.now(),f=n=>{const x=quieto()?1:Math.min(1,Math.max(0,n-t0)/420);sep=de+(a-de)*(1-(1-x)**4);dib();if(x<1)mueve=requestAnimationFrame(f);};f(t0);};const ro=new ResizeObserver(mide);ro.observe(v);pinta=()=>{calla();dib();};mide();
    suelta=()=>{cancelAnimationFrame(mueve);ro.disconnect();s.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});r.dispose();r.forceContextLoss();};
  }).catch(()=>{});   // sin conexión o sin 3D: se queda el dibujo, que explica lo mismo
  return Object.assign(()=>{vivo=false;cancelAnimationFrame(raf);suelta();},{paso:d=>ve(Math.max(0,Math.min(B.length-1,meta+d)))});
}
