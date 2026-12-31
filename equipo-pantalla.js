// Dúos y tríos para el Open (25/12/2026), con el aspecto que eligió Pedro ese día: un círculo de dos o tres porciones, cada una con la foto de quien ha entrado, que al completarse
// se funden en una. Nada se mueve hasta que se toca algo o se ve por primera vez a alguien que acaba de entrar. Los datos los lleva servidor/src/equipos.js.
// Con el fondo de la web, de día y de noche (Pedro, 25/12, 21:23): el color, solo en el círculo. La racha (racha-pantalla.js) usa el CSS de base con el suyo.
export const CSS=`html:has(body.eq-on){overflow:hidden;scrollbar-gutter:auto}
.eq{position:fixed;inset:0;z-index:46;overflow:clip;background:#0b3a44;color:#fff;font:600 17px/1.35 var(--bt);text-align:center;user-select:none;-webkit-user-select:none;touch-action:manipulation}
.eq-r{position:absolute;left:50%;top:44%;width:190vmax;height:190vmax;margin:-95vmax 0 0 -95vmax;background:repeating-conic-gradient(rgba(255,255,255,.07) 0 7.5deg,transparent 7.5deg 15deg),radial-gradient(circle,#2fb3aa 0,#17808a 14%,#0d4f5b 30%,#082c36 48%)}
.eq-e{position:relative;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;max-width:430px;height:100%;margin:0 auto;padding:max(10px,env(safe-area-inset-top)) 22px max(22px,env(safe-area-inset-bottom))}
.eq-c{display:flex;justify-content:space-between;align-self:stretch;min-height:44px;margin:0 -10px}.eq-c :is(a,button){display:grid;place-items:center;min-width:44px;min-height:44px;padding:0 10px;border:0;background:none;color:#fff;font:600 15px var(--bt);cursor:pointer}
.eq h1{margin:clamp(4px,2dvh,22px) 0 0;color:#fff;font:800 clamp(44px,min(16.5vw,8.6dvh),66px)/.9 var(--bc);letter-spacing:0;text-transform:uppercase;transform:rotate(-4deg);text-shadow:0 2px 0 #083540,0 4px 0 #083540,0 6px 0 #083540,0 12px 18px rgba(0,0,0,.35)}.eq h1 span{display:block;transform:skewX(-9deg)}.eq h1 span+span{color:#ffd34d}
.eq-g{flex:1;min-height:0;display:grid;place-items:center;align-self:stretch;perspective:900px}.eq-g>div{position:relative;width:min(80vw,336px,44dvh);transition:transform .16s ease-out}
.eq-g i{position:absolute;left:-2.87%;top:0;width:105.75%;aspect-ratio:1;margin-top:-2.87%;border-radius:50%;pointer-events:none;opacity:0;transition:transform .16s ease-out,background-position .16s ease-out,opacity .3s}
.eq-g .aro{mix-blend-mode:overlay;background:conic-gradient(transparent 4%,#fff 9%,transparent 14% 30%,rgba(255,255,255,.7) 32%,transparent 34% 54%,#fff 59%,transparent 64% 80%,rgba(255,255,255,.7) 82%,transparent 84%);-webkit-mask:radial-gradient(closest-side,transparent 82%,#000 83%);mask:radial-gradient(closest-side,transparent 82%,#000 83%)}
.eq-g .luz{clip-path:circle(41.3%);background:linear-gradient(115deg,transparent 42%,rgba(255,255,255,.42) 49%,rgba(255,255,255,.1) 52%,rgba(255,255,255,.26) 54%,transparent 60%) 50% 50%/300% 300%}
.eq-g>div::before{content:"";position:absolute;inset:-16%;background:radial-gradient(closest-side,rgba(3,24,30,.62) 62%,transparent)}
.eq svg.eq-s{position:relative;display:block;width:100%;height:auto;overflow:visible}.eq-s .z{transform-box:fill-box;transform-origin:center}.eq-s :is([data-p],[data-h],.uno){cursor:pointer}.eq-s text{font-family:var(--bc);font-weight:800;fill:#fff;text-anchor:middle}
.eq p{margin:0 0 14px;color:#fff;text-wrap:balance}.eq p small{display:block;margin-top:6px;font:500 15px/1.35 var(--bt);color:#bfe3e2}.eq-b{align-self:stretch}
.eq-v{display:grid;place-items:center;box-sizing:border-box;width:100%;min-height:60px;padding:6px 14px;border:0;border-radius:14px;background:#ffc42e;box-shadow:0 7px 0 #a86300,0 15px 22px rgba(0,0,0,.35);color:#15262a;font:800 28px/1 var(--bc);text-transform:uppercase;text-decoration:none;cursor:pointer;transition:transform .07s,box-shadow .07s}.eq-v:active{transform:translateY(6px);box-shadow:0 1px 0 #a86300,0 3px 8px rgba(0,0,0,.35)}.eq-v:disabled{filter:saturate(.5) brightness(.85)}
.eq-w{display:grid;place-items:center;width:100%;min-height:48px;margin-top:19px;border:0;border-radius:12px;background:rgba(4,30,37,.5);color:#fff;font:600 17px var(--bt);text-decoration:none;cursor:pointer}.eq-w:active{background:rgba(255,255,255,.2)}
.eq .mod{align-self:center;width:100%;margin:0}.eq-2{display:flex}.eq-2:has(:nth-child(3)) .eq-re{font-size:clamp(13px,3.9vw,15px);white-space:nowrap}.eq-w+.eq-2 .eq-re{margin-top:8px;background:none;min-height:44px}
.eq :is(a,button):focus-visible{outline:3px solid #fff;outline-offset:3px}.eq-f{position:absolute;inset:0;background:#fff6d6;opacity:0;pointer-events:none}.eq canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
@keyframes eqL{50%{opacity:.3}}@media(prefers-reduced-motion:no-preference){.eq-s .late{animation:eqL 1.6s ease-in-out infinite}}
@media(max-height:600px){.eq-w{margin-top:14px;min-height:44px}.eq-v{min-height:50px;font-size:24px}.eq p{margin-bottom:8px;font-size:15px}.eq p small{font-size:13px;margin-top:2px}}`;
export const FLECHA='<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>';
const LISO=`body:has(.eq.liso){min-height:100dvh}body:has(.eq.liso) header{visibility:hidden}.eq.liso{background:none;color:var(--ink)}.liso .eq-c :is(a,button),.eq.liso h1,.eq.liso p{color:inherit}.eq.liso h1{text-shadow:none}.eq.liso h1 span+span{color:var(--nvac)}.eq.liso p small{color:var(--mut)}
.liso .eq-g{container-type:size}.liso .eq-g>div{width:min(80vw,336px,44dvh,90cqh)}.liso .eq-g>.mod{width:100%}.liso .eq-g>div::before{content:none}.liso .eq-w{border:1px solid var(--line);background:none;color:var(--ink)}.liso .eq-w+.eq-2 .eq-re,.liso .eq-2 .eq-re{border-color:transparent;color:var(--nvac)}.liso .eq-w:active{background:var(--nvacb)}.eq.liso :is(a,button):focus-visible{outline-color:var(--nvac)}
.eq-g>div.mo{--w:min(80vw,336px,44dvh,90cqh);--g:calc(var(--w)*.1);height:calc(var(--w)*1.0517);transform-style:preserve-3d;transform-origin:50% calc(var(--w)*.5);transform:rotateX(16deg);transition:none;touch-action:none;cursor:grab;-webkit-tap-highlight-color:transparent}.mo:active{cursor:grabbing}
.mo>*{-webkit-backface-visibility:hidden;backface-visibility:hidden}.mo>:is(div,svg){position:absolute;left:-2.87%;top:calc(var(--w)*-.0287);width:105.75%;height:calc(var(--w)*1.0575);transform:translateZ(calc(var(--g)*.5))}.mo>svg{transform:rotateY(180deg) translateZ(calc(var(--g)*.5))}
.eq-g .mo i{left:0;top:0;width:100%;margin:0;transition:none}.eq-g .mo>.calor{top:calc(var(--w)*-.0287);left:-2.87%;width:105.75%;background:radial-gradient(closest-side,#fffbe2,rgba(255,211,77,.95) 45%,rgba(255,138,31,0))}
.eq-g .mo>b{position:absolute;left:calc(50% - var(--w)*.0352);top:calc(var(--w)*-.0287 - var(--g)*.5);width:calc(var(--w)*.0704);height:var(--g);transform:translateY(calc(var(--w)*.5287)) rotate(var(--k)) translateY(calc(var(--w)*-.5287)) rotateX(90deg)}`;
// El canto de la moneda: 48 caras estriadas en redondo, con la luz arriba a la izquierda.
const CANTO=Array.from({length:48},(_,i)=>`<b style="--k:${i*7.5}deg;background:repeating-linear-gradient(90deg,rgba(70,34,0,.38) 0 1.5px,transparent 1.5px 4px),hsl(${36+6*Math.cos((i*7.5+40)*Math.PI/180)} 92% ${43+15*Math.cos((i*7.5+40)*Math.PI/180)}%)"></b>`).join('');
const CRUZ='<svg viewBox="-24 -24 368 368" aria-hidden="true"><clipPath id="eqx"><circle cx="160" cy="160" r="152"/></clipPath><circle cx="160" cy="160" r="168" fill="#ffd34d" stroke="url(#eqo)" stroke-width="32"/><image href="img/mascota-360.webp?v=3" x="-31" y="39" width="390" height="413" clip-path="url(#eqx)"/></svg>';
// Las porciones de un trío (TRIO) y de un dúo (DUO): su camino, lo que se separan del centro, dónde va la cara (centro, lado del fondo difuminado y lado de la foto: en un trío, que el redondel que se ve en Perfil quepa entero), el ángulo de su nombre y el color de sus chispas.
const TRIO=[{d:'M160 160L38.8 230A140 140 0 0 1 160 20Z',s:[-6,-3.5],c:[95,122,222,138],n:210,f:'#c2571c',k:['#ffb347','#fff','#ff7a1f']},
  {d:'M160 160L160 20A140 140 0 0 1 281.2 230Z',s:[6,-3.5],c:[225,122,222,138],n:330,f:'#b8326a',k:['#ff4fa0','#fff','#ffd34d']},
  {d:'M160 160L281.2 230A140 140 0 0 1 38.8 230Z',s:[0,7],c:[160,236,244,138],n:90,f:'#12806b',k:['#5ff0d0','#fff','#35c2b8']}];
const DUO=[{...TRIO[0],d:'M160 20A140 140 0 0 0 160 300Z',s:[-6,0],c:[90,160,280,180],n:180},{...TRIO[1],d:'M160 20A140 140 0 0 1 160 300Z',s:[6,0],c:[230,160,280,180],n:0}];
// El nombre va entero y grabado en curva sobre el aro, centrado en su porción, sin tapar la cara. n es el ángulo de ese centro; el de abajo se escribe al revés para que no quede boca abajo.
const lapiz=document.createElement('canvas').getContext('2d'),ancho=t=>{lapiz.font='700 19px Barlow,sans-serif';return lapiz.measureText(t).width+t.length*.6};
const arco=(r,a,b)=>{const q=g=>`${(160+r*Math.cos(g)).toFixed(2)} ${(160+r*Math.sin(g)).toFixed(2)}`;return `M${q(a)}A${r} ${r} 0 0 ${b>a?1:0} ${q(b)}`};
export const ORO=['#ffd34d','#fff','#ff8a1f'],quieto=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;

// El movimiento de estas pantallas (la usa también racha-pantalla.js): golpe con temblor y destello, chispas y confeti en su lienzo. $: busca dentro de la pantalla.
export function movimiento($){
  let ps=[],raf=0,ult=0;
  const anima=(e,f,o)=>e&&!quieto()?e.animate(f,o):null,vibra=x=>{try{navigator.vibrate?.(x)}catch(e){}};
  function golpe(x,y,f,k){vibra(f>1?[30,40,70]:25);anima($('.eq-e'),[0,1,-.8,.55,-.35,.15,0].map(q=>({transform:`translate(${q*3.5*f}px,${q*7*f}px) rotate(${q*.35*f}deg)`})),{duration:340});anima($('.eq-f'),[{opacity:.55*Math.min(1,f)},{opacity:0}],{duration:260,easing:'ease-out'});ps.push({t:'o',x,y,r:150*f,v:0,d:24});chispas(x,y,Math.round(46*f),k,9*f)}
  function chispas(x,y,n,k,f){for(let i=0;i<n;i++){const a=Math.random()*6.283,v=f*(.35+Math.random());ps.push({t:Math.random()<.3?'c':'l',x:x+Math.cos(a)*30,y:y+Math.sin(a)*30,vx:Math.cos(a)*v,vy:Math.sin(a)*v-f*.25,v:0,d:26+Math.random()*34,c:k[i%k.length],s:2+Math.random()*4,g:.3,w:Math.random()*6})}arranca()}
  function confeti(n){for(let i=0;i<n;i++)ps.push({t:'c',x:Math.random()*innerWidth,y:innerHeight+16+Math.random()*160,vx:(Math.random()-.5)*2,vy:-9-Math.random()*9,v:0,d:90+Math.random()*60,c:['#ffd34d','#ff8a1f','#fff','#ff4f6d','#5ff0d0'][i%5],s:4+Math.random()*6,g:.09,w:Math.random()*6});arranca()}
  function arranca(){if(quieto()){ps=[];return}if(!raf){ult=0;raf=requestAnimationFrame(dibuja)}}
  function dibuja(t){raf=0;const cv=$('canvas');if(!cv){ps=[];return}const d=Math.min(2,devicePixelRatio||1),W=innerWidth,H=innerHeight;if(cv.width!==Math.round(W*d)||cv.height!==Math.round(H*d)){cv.width=Math.round(W*d);cv.height=Math.round(H*d)}
    const k=ult?Math.min(3,(t-ult)/16.7):1,g=cv.getContext('2d');ult=t;g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,H);ps=ps.filter(p=>(p.v+=k)<p.d);
    for(const p of ps){const q=1-p.v/p.d;if(p.t==='o'){g.globalAlpha=q;g.strokeStyle='#fff4c4';g.lineWidth=16*q;g.beginPath();g.arc(p.x,p.y,30+p.r*(1-q*q*q),0,6.3);g.stroke();continue}
      p.vx*=Math.pow(.965,k);p.vy=p.vy*Math.pow(.975,k)+p.g*k;p.x+=p.vx*k;p.y+=p.vy*k;g.globalAlpha=Math.min(1,q*2.2);
      if(p.t==='l'){g.strokeStyle=p.c;g.lineWidth=p.s*q+.6;g.lineCap='round';g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x-p.vx*2.4,p.y-p.vy*2.4);g.stroke()}
      else{g.save();g.translate(p.x,p.y);g.rotate(p.w+p.v*.13);g.scale(1,Math.cos(p.w+p.v*.2));g.fillStyle=p.c;g.fillRect(-p.s,-p.s,p.s*2,p.s*2);g.restore()}}
    g.globalAlpha=1;if(ps.length)raf=requestAnimationFrame(dibuja)}
  return {anima,vibra,golpe,chispas,confeti,limpia:()=>{ps=[]}};
}

// h: lo que pone index.html → app, esc, aviso, confirmar, sesion(), entrar(), pid(), api(ruta,datos), publico(ruta), cara(pid,nombre) → {f,ini}, fotos(), modos() (los tres botones para elegir), reglas(), enlace(código), leer(k), guardar(k,x), avisos() ('on', 'ask'…) y activa() (los del móvil)
export function crear(h){
  const {app,esc}=h,$=s=>app.querySelector('.eq '+s),aqui=()=>location.hash==='#equipo'&&!!app.querySelector('.eq');
  const {anima,vibra,golpe,chispas,confeti,limpia}=movimiento($);
  const CARA=new DOMMatrix('rotateX(16deg)');let M=CARA;   // cómo está girada la moneda
  let P=TRIO,G=[],codigo='',busca=null,modo='',fundido=false,ocupado=false,pide=false,tm=[],vez=0;
  const luego=(ms,f)=>tm.push(setTimeout(()=>aqui()&&f(),ms));
  const deja=()=>{tm.forEach(clearTimeout);tm=[];limpia();ocupado=false;if(location.hash!=='#racha')document.body.classList.remove('eq-on')};
  addEventListener('hashchange',()=>{if(location.hash!=='#equipo')deja()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&aqui()&&modo==='equipo'&&G.length<P.length&&!ocupado)trae().catch(()=>{})});   // al volver de WhatsApp, por si ya ha entrado
  const recuerda=()=>h.guardar('eq',codigo&&modo==='equipo'?{pid:h.pid(),codigo,n:P.length,gente:G,busca}:null);
  const talla=n=>{P=n===2?DUO:TRIO};

  // ----- Datos
  // shortcut: quien entra se ve al abrir la pantalla o al volver a ella, no al instante; con avisos, cuando el Open sea por equipos.
  async function trae(){const v=++vez,{modo:n,equipo}=await h.api('');if(!aqui()||v!==vez)return;h.guardar('mod',{pid:h.pid(),n});const c=h.leer('eq-c');
    const solo=equipo&&c&&c.c!==equipo.codigo&&equipo.gente.length<2;   // solo en el suyo: puede pasar al del enlace
    if(equipo&&!solo){if(c&&c.c!==equipo.codigo)h.aviso('Ya estás en otro equipo. Para entrar en el del enlace, sal antes de este.');h.guardar('eq-c',null);return ponEquipo(equipo)}
    codigo='';G=[];modo='';if(!solo)recuerda();
    if(!c)return pinta('crear');
    await invitacion(c.c);if(c.va&&modo==='invita')unirse()}
  // busca: 1, buscando a alguien; 0, completado así. Entonces, quien mira va siempre en la primera porción, y ve caer a los demás.
  function ponEquipo(e,nuevos){if(e.busca!=null)e={...e,gente:[...e.gente].sort((a,b)=>(b.pid===h.pid())-(a.pid===h.pid()))};
    const v=h.leer('eq'),antes=v?.pid===h.pid()&&v.codigo===e.codigo&&v.gente;
    nuevos??=antes?e.gente.map((x,i)=>antes.some(y=>y.pid===x.pid)?-1:i).filter(i=>i>=0):[];const igual=!nuevos.length&&modo==='equipo'&&codigo===e.codigo&&P.length===(e.n===2?2:3)&&busca===(e.busca??null)&&JSON.stringify(G)===JSON.stringify(e.gente);
    if(igual&&$('.eq-s'))return;codigo=e.codigo;G=e.gente;busca=e.busca??null;talla(e.n);pinta('equipo',nuevos);recuerda()}   // si no ha cambiado nada, no se repinta
  async function invitacion(c){try{const r=await h.publico('/ver?c='+c);if(!aqui())return;if(r.gente.length>=r.n)throw Object.assign(new Error('Ese equipo ya está completo.'),{estado:404});codigo=c;G=r.gente;talla(r.n);pinta('invita')}
    catch(e){if(e.estado!==404||!aqui())throw e;h.aviso(e.message);ahoraNo()}}
  function ahoraNo(){h.guardar('eq-c',null);if(h.sesion())trae().catch(e=>h.aviso(e.message));else pinta('crear')}
  async function abrir(){const c=h.leer('eq-c'),v=h.leer('eq');document.body.classList.add('eq-on');
    if(h.sesion()&&v?.pid===h.pid()&&!(c&&c.c!==v.codigo&&v.gente.length<2)){codigo=v.codigo;G=v.gente;busca=v.busca??null;talla(v.n);pinta('equipo')}else{G=[];codigo='';pinta(c?'espera':'crear')}   // con lo último que se vio, sin esperar a la red
    try{if(h.sesion())await trae();else if(c)await invitacion(c.c)}
    catch(e){if(!aqui())return;h.aviso(e.message);if(modo==='espera'||modo==='')pinta('fallo')}
    h.fotos().then(()=>{if(aqui()&&!ocupado&&G.length)caras()},()=>{})}
  function caras(){const s=$('.eq-g>div');if(s){s.className=fundido?'mo':'';s.innerHTML=circulo();atiende()}}
  async function manda(ruta,datos){if(pide)return;pide=ocupado=true;   // mientras cae una porción sí se puede: al contestar se pinta de nuevo
    const b=$('button.eq-v');if(b)b.disabled=true;
    try{const {modo:n,equipo}=await h.api(ruta,datos).finally(()=>{pide=false});h.guardar('eq-c',null);h.guardar('mod',{pid:h.pid(),n});ocupado=false;if(!equipo){h.guardar('eq',null);h.aviso('Apuntado. El Open lo haces solo.',true);location.hash='#open';return}if(!aqui())return;if(ruta!=='/buscar')return ponEquipo(equipo,[equipo.gente.findIndex(x=>x.pid===h.pid())]);
      const antes=G,L=[...equipo.gente].sort((a,b)=>(b.pid===h.pid())-(a.pid===h.pid()));if(b)b.disabled=false;ponEquipo(equipo,L.map((x,i)=>antes.some(y=>y.pid===x.pid)?-1:i).filter(i=>i>=0))}
    catch(e){ocupado=false;if(!aqui())return;if(b)b.disabled=false;h.aviso(e.message);if(e.estado===404||e.estado===409){h.guardar('eq-c',null);trae().catch(()=>{})}}}
  const unirse=()=>manda('/unirse',{c:codigo});
  const invita=()=>void window.open('https://wa.me/?text='+encodeURIComponent((G.length===2?'Solo faltas tú en nuestro trío':P===DUO?'Te quiero de pareja':'Te quiero en mi trío')+' para el Open de bombero, el 30 de enero. Es gratis: '+h.enlace(codigo)),'_blank','noopener');
  const buscar=()=>manda('/buscar',{si:true}),otro=()=>h.confirmar(()=>manda('/buscar',{si:true,otro:codigo}),`¿Dejas el dúo con ${G.find(x=>x.pid!==h.pid())?.nombre}? A los dos os buscamos a otra persona.`,'No','Buscar a otro');
  async function activa(){const b=$('button.eq-v');if(b)b.disabled=true;const r=await h.activa();if(!aqui())return;h.aviso(r||'Avisos activados.',!r);pinta('equipo')}
  function principal(){
    if(modo==='fallo')return abrir();
    if(modo==='equipo')return G.length===P.length?undefined:busca===1?activa():buscar();
    if(h.sesion())return unirse();
    if(modo==='invita')h.guardar('eq-c',{c:codigo,va:1});document.body.classList.remove('eq-on');h.entrar()}
  async function copia(){const t=h.enlace(codigo);try{await navigator.clipboard.writeText(t);h.aviso('Enlace copiado',true)}catch(e){h.aviso(t)}}
  const salir=()=>h.confirmar(async()=>{try{await h.api('/salir',{});h.guardar('mod',{pid:h.pid(),n:null});codigo='';G=[];modo='';recuerda();if(aqui())pinta('crear')}catch(e){h.aviso(e.message)}},'¿Sales del equipo? Tu hueco queda libre para otra persona.','No','Salir');

  // ----- Pantalla
  const titulo=()=>({crear:['¿Cómo vas a','competir en el Open?'],espera:['Open','en equipo'],fallo:['Sin','conexión'],invita:P===DUO?['Te quieren','de pareja']:G.length>1?['Solo','faltas tú']:['Te quieren','en su trío'],equipo:G.length===P.length?[P===DUO?'Dúo':'Trío','completo']:busca===1?['Buscando',P===DUO?'dúo':G.length>1?'a uno más':'trío']:P===DUO?['Te falta','uno']:G.length>1?['Os falta','uno']:['Te faltan','dos']})[modo];
  function pinta(m,nuevos=[]){modo=m;const n=G.length,falta=quieto()?[]:nuevos;const lleno=n===P.length;fundido=m==='equipo'&&lleno&&!falta.length;tm.forEach(clearTimeout);tm=[];ocupado=!!falta.length;
    const bus=m==='equipo'&&!lleno&&busca===1,ask=bus&&h.avisos()==='ask';
    const [a,b]=titulo(),v=m==='espera'||m==='crear'||bus&&!ask?'':m==='equipo'&&lleno?'<a class="eq-v" href="#open">Ver el Open</a>':`<button type="button" class="eq-v">${{invita:h.sesion()?'Unirme':'Unirme con Google',equipo:ask?'Activar avisos':P===DUO?'Busco dúo':n>1?'Nos falta 1':'Busco trío',fallo:'Reintentar'}[m]}</button>`;
    const p={crear:'Open gratis, sábado 30 de enero.',invita:'Open gratis, sábado 30 de enero. Un examen como el de Bombero Especialista de Madrid: 95 preguntas en 95 minutos, desde casa.<small>Por la noche, tu equipo verá lo que has marcado.</small>',equipo:lleno?'Sábado 30 de enero, de 10:00 a 20:00.':!bus?'<small>Por la noche, tu equipo verá lo que has marcado.</small>':h.avisos()==='on'?'Te avisamos cuando haya alguien.':'Lo verás aquí en cuanto haya alguien.'}[m]||'';
    const w=m==='equipo'?bus?'<button type="button" class="eq-w" data-para>Dejar de buscar</button>':!lleno?'<button type="button" class="eq-w" data-wa>Invitar por WhatsApp</button>':P===DUO&&busca===0?'<button type="button" class="eq-w" data-otro>Buscar a otro</button>':'':m!=='invita'?'':h.sesion()?'<button type="button" class="eq-w" data-no>Ahora no</button>':'<a class="eq-w" href="#inicio">Probar antes unas preguntas</a>';
    app.innerHTML=`<style>${CSS}${LISO}</style><section class="eq liso" aria-label="Equipo para el Open"><div class="eq-e"><div class="eq-c"><a href="#inicio" aria-label="Volver">${FLECHA}</a>${m==='equipo'?'<button type="button" data-salir>Salir del equipo</button>':''}</div>
      <h1><span>${a} </span><span>${b}</span></h1><div class="eq-g">${m==='crear'?h.modos():`<div${fundido?' class="mo"':''}>${circulo(falta)}</div>`}</div><div class="eq-b">${p?`<p>${p}</p>`:''}${v}${w}${m==='fallo'||m==='espera'?'':`<div class="eq-2">${m==='equipo'&&!lleno&&!bus?'<button type="button" class="eq-w eq-re" data-copia>Copiar enlace</button>':''}${m==='equipo'&&n<3&&!bus?`<button type="button" class="eq-w eq-re" data-pasa>${P===DUO?'Pasar a trío':'Pasar a dúo'}</button>`:''}<button type="button" class="eq-w eq-re" data-re>Cómo funciona</button></div>`}</div></div><div class="eq-f" aria-hidden="true"></div><canvas aria-hidden="true"></canvas></section>`;
    const e=app.querySelector('.eq'),pon=(s,f)=>{const x=$(s);if(x)x.onclick=f};e.onpointermove=mueve;e.onpointerleave=e.onpointerup=suelta;pon('button.eq-v',principal);pon('[data-copia]',copia);pon('[data-wa]',invita);pon('[data-otro]',otro);pon('[data-para]',()=>manda('/buscar',{si:false}));pon('[data-no]',ahoraNo);pon('[data-re]',h.reglas);pon('[data-pasa]',()=>manda('/modo',{n:P===DUO?3:2}));app.querySelectorAll('.eq .mod button').forEach(b=>b.onclick=()=>h.sesion()?manda('/modo',{n:+b.dataset.n}):(document.body.classList.remove('eq-on'),h.entrar()));pon('[data-salir]',salir);M=CARA;atiende();
    falta.forEach((i,k)=>luego(120+k*620,()=>entra(i,k===falta.length-1)))}
  // La cara en su sitio: la foto, casi entera y con las esquinas rellenas con ella misma difuminada (llenando la porción se perdían los lados), o, si no tiene, su inicial sobre el color de esa porción.
  function cara(x,i,z=1){const {f,ini}=h.cara(x.pid,x.nombre),[cx,cy,l,w]=P[i].c,s=l*z,q=`x="${cx-s/2}" y="${cy-s/2}" width="${s}" height="${s}"`;const m=w*z,o=m*.015,k=(v,e)=>`x="${cx-v/2+e}" y="${cy-v/2+e}" width="${v-2*e}" height="${v-2*e}"`;
    return f?`<mask id="eqf${i}" maskUnits="userSpaceOnUse" ${k(m,0)}><rect ${k(m,o)} rx="${m*.08}" fill="#fff" filter="url(#eqg)"/></mask><image href="${f}" ${q} filter="url(#eqb)"/><image href="${f}" ${k(m,0)} mask="url(#eqf${i})"/>`:`<rect ${q} fill="${P[i].f}"/><text x="${cx}" y="${cy+31}" font-size="92">${esc(ini)}</text>`}
  function circulo(falta=[]){const n=G.length,mia=x=>x.pid===h.pid();
    const hueco=i=>{const [x,y]=P[i].c,tu=modo==='invita'&&i===n,bus=modo==='equipo'&&busca===1,toca=tu||modo==='equipo'&&!bus;
      return `<g transform="translate(${P[i].s.map(v=>v*1.4)})"${toca?` data-h="${i}"`:''}><path d="${P[i].d}" transform="translate(11.2 11.2) scale(.93)" stroke-linejoin="round" ${tu?'fill="#6b5a1c" stroke="#ffd34d" stroke-width="5"':'fill="#0f4450" stroke="#5fc4c0" stroke-width="3" stroke-dasharray="8 8"'}/>${tu?`<text x="${x}" y="${y+18}" font-size="56" style="fill:#ffd34d">Tú</text>`:toca?`<path d="M${x-13} ${y}h26M${x} ${y-13}v26" stroke="#8fe0da" stroke-width="8" stroke-linecap="round"/>`:bus?`<path class="late" d="M${x-19} ${y}h.1M${x} ${y}h.1M${x+19} ${y}h.1" stroke="#8fe0da" stroke-width="13" stroke-linecap="round"/>`:''}</g>`};
    const oculta=i=>falta.includes(i)?' style="opacity:0"':'';
    const pieza=(x,i)=>`<g transform="translate(${P[i].s})"><g class="z" data-p="${i}"${oculta(i)}><g clip-path="url(#eqc${i})">${cara(x,i)}</g><path d="${P[i].d}" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"/></g></g>`;
    const chapa=(x,i)=>{const t=mia(x)?'Tú':String(x.nombre).trim().replace(/\s+/g,' '),l=ancho(t),z=Math.min(1,282/l),g=P[i].n*Math.PI/180,v=i===2?-1:1;   // el de abajo
      return `<g data-n="${i}"${oculta(i)}><path fill="none" id="eqn${i}" d="${arco(168-v*6.7*z,g-v,g+v)}"/><text font-size="${19*z}" letter-spacing=".6" style="font-family:var(--bt);font-weight:700;fill:${fundido?'#4a2600':'#0d2b33'};paint-order:stroke;stroke:rgba(255,255,255,.35);stroke-width:2.5px"><textPath href="#eqn${i}" startOffset="50%">${esc(t)}</textPath></text></g>`};
    const dibujo=`<svg class="eq-s" viewBox="${fundido?'-24 -24 368 368':'-14 -14 348 366'}" role="img" aria-label="${n?'En el equipo: '+esc(G.map(x=>mia(x)?'tú':x.nombre).join(', '))+['','. Queda 1 hueco','. Quedan 2 huecos'][P.length-n]:'Huecos libres'}"><defs>
      <linearGradient id="eqa" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#b9ced2"/><stop offset=".52" stop-color="#a3b9be"/><stop offset=".56" stop-color="#dfeaec"/><stop offset="1" stop-color="#93abb1"/></linearGradient>
      <linearGradient id="eqo" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#fff6c9"/><stop offset=".3" stop-color="#ffd34d"/><stop offset=".52" stop-color="#e08a00"/><stop offset=".56" stop-color="#ffeb9a"/><stop offset="1" stop-color="#d17800"/></linearGradient>
      <linearGradient id="eqv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><radialGradient id="eqk"><stop offset="0" stop-color="#fffbe2"/><stop offset=".45" stop-color="#ffd34d" stop-opacity=".95"/><stop offset="1" stop-color="#ff8a1f" stop-opacity="0"/></radialGradient>
      <filter id="eqb" x="0" y="0" width="1" height="1"><feGaussianBlur stdDeviation="11"/></filter><filter id="eqg"><feGaussianBlur stdDeviation="1.8"/></filter><filter id="eqd" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="13"/></filter>${P.map((x,i)=>`<clipPath id="eqc${i}"><path d="${x.d}"/></clipPath>`).join('')}<clipPath id="eqt"><circle cx="160" cy="160" r="152"/></clipPath>
      ${(P===DUO?['M160 -40H360V360H160Z']:['M160 160V-40H360V275.5Z','M160 160L360 275.5V360H-40V275.5Z']).map((d,i)=>`<mask id="eqm${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="320"><path d="${d}" fill="#fff" filter="url(#eqd)"/></mask>`).join('')}</defs>
      ${fundido?'':'<circle cx="160" cy="174" r="168" fill="none" stroke="#3c565d" stroke-width="32"/>'}<circle cx="160" cy="160" r="168" fill="#06222a" stroke="url(#${fundido?'eqo':'eqa'})" stroke-width="32"/>
      ${fundido?`<g class="z uno"><g clip-path="url(#eqt)">${cara(G[0],0,1.12)}${G.slice(1).map((x,i)=>`<g mask="url(#eqm${i})">${cara(x,i+1,1.14)}</g>`).join('')}</g><path d="M20 128A143 143 0 0 1 300 128C250 96 70 96 20 128Z" fill="url(#eqv)"/></g>`:`<g class="giro" style="transform-origin:160px 160px">${P.map((_,i)=>!G[i]||falta.includes(i)?hueco(i):'').join('')}${G.map(pieza).join('')}</g>`}
      ${fundido?'':'<circle class="z calor" cx="160" cy="160" r="200" fill="url(#eqk)" style="opacity:0;pointer-events:none"/>'}<g pointer-events="none">${G.map(chapa).join('')}</g></svg><i class="aro"></i><i class="luz"></i>`;return fundido?`${CANTO}${CRUZ}<div>${dibujo}</div><i class="calor"></i>`:dibujo}
  function atiende(){const m=$('.mo');if(m)inspecciona(m);app.querySelectorAll('.eq [data-p]').forEach(e=>e.onpointerdown=ev=>{if(ocupado)return;vibra(12);anima(e,[{transform:'scale(1)'},{transform:'scale(.86)',offset:.22},{transform:'scale(1.07)',offset:.55},{transform:'scale(.98)',offset:.8},{transform:'scale(1)'}],{duration:380,easing:'ease-out'});chispas(ev.clientX,ev.clientY,16,P[e.dataset.p].k,6)});
    app.querySelectorAll('.eq [data-h]').forEach(e=>e.onclick=principal)}

  // ----- Movimiento
  function mueve(ev){const g=$('.eq-g>div');if(!g||fundido||quieto())return;const x=ev.clientX/innerWidth-.5,y=ev.clientY/innerHeight-.5;g.style.transform=`rotateX(${-y*40}deg) rotateY(${x*52}deg)`;
    const a=$('.aro'),l=$('.luz');a.style.opacity=l.style.opacity=Math.min(1,Math.hypot(x,y)*4);a.style.transform=`rotate(${(x-y)*170}deg)`;l.style.backgroundPosition=`${50-x*45}% ${50-y*20}%`}
  function suelta(){const g=$('.eq-g>div');if(g&&!fundido){g.style.transform='';$('.aro').style.opacity=$('.luz').style.opacity=''}}
  // Completo, es una moneda que se inspecciona (Pedro, 31/12): gira con el dedo hacia cualquier lado; al soltarla sigue con lo que llevaba y se para en la cara o la cruz, derecha. Tocarla le da la vuelta.
  function inspecciona(m){m.style.transform=M;if(quieto())return;
    const gira=(x,y)=>{const n=Math.hypot(x,y);if(n)M=new DOMMatrix().rotateAxisAngleSelf(-y/n,x/n,0,n).multiplySelf(M)};   // grados, sobre los ejes de la pantalla
    const pon=()=>{m.style.transform=M;const x=M.m31,y=M.m32-CARA.m32,a=m.querySelector('.aro'),l=m.querySelector('.luz');a.style.opacity=l.style.opacity=Math.min(1,Math.hypot(x,y)*2.5);a.style.transform=`rotate(${(x-y)*110}deg)`;l.style.backgroundPosition=`${50-x*50}% ${50-y*25}%`};
    let d=null,w=[0,0],ult=0,raf=0;const sigue=()=>{ult=performance.now();raf||=requestAnimationFrame(paso)};
    function paso(t){raf=0;if(d||!m.isConnected)return;const q=Math.min(40,Math.max(0,t-ult));ult=t;
      if(Math.hypot(...w)>.06){gira(w[0]*q,w[1]*q);w=w.map(v=>v*Math.exp(-q/350))}
      else{const fin=M.m33>0?CARA:CARA.rotateAxisAngle(0,1,0,180),D=fin.multiply(M.inverse()),g=Math.acos(Math.max(-1,Math.min(1,(D.m11+D.m22+D.m33-1)/2)))*180/Math.PI;
        if(g<.2){M=fin;return pon()}
        M=(g>179?new DOMMatrix().rotateSelf(0,0,g*(1-Math.exp(-q/130))):new DOMMatrix().rotateAxisAngleSelf(D.m23-D.m32,D.m31-D.m13,D.m12-D.m21,g*(1-Math.exp(-q/130)))).multiplySelf(M)}
      pon();raf=requestAnimationFrame(paso)}
    const olvida=t=>{const q=Math.max(0,t-d.t);d.t+=q;d.u=d.u.map(v=>v*Math.exp(-q/80))};   // lo de hace un rato ya no cuenta
    m.onpointerdown=e=>{if(d||e.button)return;m.setPointerCapture(e.pointerId);d={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,u:[0,0],va:false}};
    m.onpointermove=e=>{if(e.pointerId!==d?.id)return;const x=e.clientX-d.x,y=e.clientY-d.y;if(!d.va&&Math.hypot(x,y)<6)return;if(!d.va){d.va=true;vibra(8)}olvida(e.timeStamp);d.u=[d.u[0]+x,d.u[1]+y];d.x=e.clientX;d.y=e.clientY;gira(x*.45,y*.45);pon()};
    m.onpointerup=m.onpointercancel=e=>{if(e.pointerId!==d?.id)return;olvida(e.timeStamp);const v=Math.hypot(...d.u)/80*.45,k=Math.min(1,3/(v||1))/80*.45;
      if(d.va)w=d.u.map(q=>q*k);else if(e.type==='pointerup'){w=[.574,0];vibra(12)}d=null;sigue()}}
  const punto=(x,y)=>{const r=$('.eq-s').getBoundingClientRect(),z=r.width/348;return [r.left+(x+14)*z,r.top+(y+14)*z]};   // de las medidas del dibujo a la pantalla
  // Una porción cae desde delante de la pantalla y se encaja; con la última, todas se funden.
  function entra(i,ultima){const e=$(`[data-p="${i}"]`);if(!e)return;e.style.opacity=$(`[data-n="${i}"]`).style.opacity='';
    anima(e,[{transform:`translate(${[-90,90,0][i]}px,${i===2?260:-200}px) scale(2.7) rotate(${[-38,38,24][i]}deg)`,opacity:0,easing:'cubic-bezier(.5,0,1,.6)'},{opacity:1,offset:.25},{transform:'scale(.9)',opacity:1,offset:.55,easing:'ease-out'},{transform:'scale(1.05)',offset:.75},{transform:'scale(1)',opacity:1}],{duration:480});
    anima($('h1'),[{transform:'rotate(-10deg) scale(1.9)',opacity:0},{transform:'rotate(-3deg) scale(.92)',opacity:1,offset:.55},{transform:'rotate(-4.5deg) scale(1.04)',offset:.78},{transform:'rotate(-4deg) scale(1)'}],{duration:360,easing:'ease-in'});
    luego(262,()=>golpe(...punto(P[i].c[0],P[i].c[1]),1,P[i].k));
    if(ultima)luego(G.length===P.length?700:480,()=>{if(G.length===P.length)funde();else ocupado=false})}
  function funde(){const D=950,[x,y]=punto(160,160),fin={duration:D,fill:'forwards'};
    anima($('.giro'),[{transform:'rotate(0) scale(1)'},{transform:'rotate(-14deg) scale(1.03)',offset:.16,easing:'cubic-bezier(.6,0,1,.7)'},{transform:'rotate(1080deg) scale(.8)'}],fin);
    P.forEach((p,i)=>anima($(`[data-p="${i}"]`),[{transform:'none'},{transform:`translate(${p.s[0]*1.2}px,${p.s[1]*1.2}px)`,offset:.16},{transform:`translate(${-p.s[0]}px,${-p.s[1]}px)`}],fin));
    anima($('.calor'),[{opacity:0,transform:'scale(.3)'},{opacity:.25,transform:'scale(.5)',offset:.45},{opacity:1,transform:'scale(1)'}],{...fin,easing:'ease-in'});
    [500,680,820].forEach((t,i)=>luego(t,()=>{vibra(10+i*8);chispas(x,y,14+i*8,ORO,8+i*2)}));
    luego(D-20,()=>{fundido=true;caras();anima($('.uno'),[{transform:'scale(.7) rotate(-60deg)'},{transform:'scale(1.16) rotate(8deg)',offset:.4},{transform:'scale(.96) rotate(-2deg)',offset:.72},{transform:'none'}],{duration:620,easing:'ease-out'});
      anima($('.calor'),[{opacity:1,transform:'translateZ(60px) scale(1.25)'},{opacity:0,transform:'translateZ(60px) scale(1.85)'}],{duration:480,easing:'ease-out'});anima($('.aro'),[{transform:'rotate(0)',opacity:1},{opacity:1,offset:.6},{transform:'rotate(540deg)',opacity:0}],{duration:2200,easing:'cubic-bezier(.1,.7,.2,1)'});anima($('.luz'),[{backgroundPosition:'100% 50%',opacity:1},{backgroundPosition:'0% 50%',opacity:1}],{duration:900,easing:'ease-in-out'});golpe(x,y,1.8,ORO);confeti(90);luego(600,()=>{ocupado=false})})}
  return {abrir};
}
