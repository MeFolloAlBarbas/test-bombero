// Animaciones que explican un mecanismo, a pantalla completa y por pasos (Pedro, 30/12): el dibujo sale al momento y avanza quien estudia.
// Si hay que ver las piezas por dentro, el mecanismo trae además un modelo 3D: se descarga al abrirlo y sustituye al dibujo cuando está listo.
// Un mecanismo: titulo, pasos [botón, explicación], dibuja(t) y, si es en 3D, modelo(THREE, escena, cámara) y separa.
const MEC={gorjas:()=>import('./anim-gorjas.js?v=1')};
export const NOMBRES=Object.keys(MEC);
let tres=null;
const cargaTres=()=>tres||=new Promise((si,no)=>{const s=document.createElement('script'),u=new URL('./vendor/three/three.min.js',import.meta.url);u.searchParams.set('v','128');s.src=u.href;s.onload=()=>si(window.THREE);s.onerror=()=>{s.remove();tres=null;no(new Error('three'));};document.head.append(s);});
const quieto=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
// w: la hoja donde se pinta. Devuelve la función que lo para todo al cerrarla.
export async function anima(nombre,w){
  const M=await MEC[nombre]();if(!w.isConnected)return ()=>{};
  w.innerHTML=`<div class="an-c"><header><h2>${M.titulo}</h2><button type="button" class="an-x" aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header><div class="an-v"></div><p class="an-t" aria-live="polite"></p><div class="an-p">${M.pasos.map((p,i)=>`<button type="button" data-i="${i}">${p[0]}</button>`).join('')}</div></div>`;
  const $=q=>w.querySelector(q),v=$('.an-v'),B=[...w.querySelectorAll('.an-p button')];let t=0,meta=0,raf=0,pinta=x=>{v.innerHTML=M.dibuja(x);},suelta=()=>{},vivo=true;
  const ve=i=>{cancelAnimationFrame(raf);if(i<=t)t=Math.max(0,i-1);meta=i;$('.an-t').textContent=M.pasos[i][1];B.forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
    const de=t,t0=performance.now(),f=n=>{t=quieto()?i:Math.min(i,de+Math.max(0,n-t0)/1500);pinta(t);if(t<i)raf=requestAnimationFrame(f);};f(t0);};
  B.forEach((b,i)=>{b.onclick=()=>ve(i);});ve(0);
  if(M.modelo)cargaTres().then(T=>{if(!vivo)return;
    const r=new T.WebGLRenderer({antialias:true}),s=new T.Scene(),cam=new T.PerspectiveCamera(30,4/3,1,2000);r.setPixelRatio(Math.min(2,devicePixelRatio));r.outputEncoding=T.sRGBEncoding;s.background=new T.Color('#0b100f');
    const pon=M.modelo(T,s,cam),c=r.domElement,l=document.createElement('label');let a=-.5,b=.26,ag=null;l.className='an-s';l.innerHTML=`${M.separa}<input type="range" min="0" max="100" value="45">`;$('.an-p').after(l);const sep=l.querySelector('input');
    const dib=()=>{pon(t,sep.value/100,a,b);r.render(s,cam);},mide=()=>{const k=v.clientWidth,h=v.clientHeight;if(!k||!h)return;r.setSize(k,h,false);cam.aspect=k/h;cam.updateProjectionMatrix();dib();};
    c.setAttribute('role','img');c.setAttribute('aria-label',`${M.titulo}, modelo 3D. Arrastra para girarlo`);v.replaceChildren(c);
    c.onpointerdown=e=>{ag=[e.clientX,e.clientY,a,b];c.setPointerCapture(e.pointerId);};c.onpointermove=e=>{if(!ag)return;a=ag[2]+(e.clientX-ag[0])*.009;b=Math.max(-.9,Math.min(1.1,ag[3]+(e.clientY-ag[1])*.007));dib();};c.onpointerup=c.onpointercancel=()=>{ag=null;};
    sep.oninput=dib;const ro=new ResizeObserver(mide);ro.observe(v);pinta=dib;mide();
    suelta=()=>{ro.disconnect();s.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});r.dispose();r.forceContextLoss();};
  }).catch(()=>{});   // sin conexión o sin 3D: se queda el dibujo, que explica lo mismo
  return Object.assign(()=>{vivo=false;cancelAnimationFrame(raf);suelta();},{paso:d=>ve(Math.max(0,Math.min(B.length-1,meta+d)))});
}
