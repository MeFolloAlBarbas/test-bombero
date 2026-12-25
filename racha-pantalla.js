// Racha compartida (25/12/2026), como la maqueta que eligió Pedro ese día: dos medias fotos que se encienden cuando cada uno responde y, con las dos, se juntan en una llama.
// Nada se mueve hasta que se toca algo o se ve por primera vez el día cumplido. Los datos los lleva servidor/src/rachas.js; el aspecto y el movimiento son los de los equipos.
import {CSS as BASE,FLECHA,ORO,movimiento,quieto} from './equipo-pantalla.js?v=1';
const CSS=BASE+`.ra.eq{background:#360a0c}.ra .eq-r{background:repeating-conic-gradient(rgba(255,255,255,.07) 0 7.5deg,transparent 7.5deg 15deg),radial-gradient(circle,#ff9a4a 0,#c8401a 14%,#7c1c12 30%,#360a0c 48%)}
.ra.eq h1{text-shadow:0 2px 0 #4a0d0c,0 4px 0 #4a0d0c,0 6px 0 #4a0d0c,0 12px 18px rgba(0,0,0,.35)}.ra .eq-g>div{width:min(80vw,330px,38dvh)}.ra .eq-g>div::before{content:none}.ra.eq p small{color:#ffd9c2}.ra .eq-w{background:rgba(45,8,8,.5)}
.ra-m{transition:transform .3s cubic-bezier(.3,1.7,.5,1)}.ra-n{min-height:0;margin:0 0 clamp(8px,1.8dvh,18px);font:800 clamp(56px,11.5dvh,104px)/.9 var(--bc);text-shadow:0 3px 0 #4a0d0c,0 7px 0 #4a0d0c}.ra-n small{display:block;margin-top:.16em;font:600 18px/1.3 var(--bt);text-shadow:none}
.ra-d{position:relative;display:inline-block}.ra-d+.ra-d{margin-left:.01em}.ra-d i{display:inline-block;font-style:normal}.ra-d i.va{position:absolute;left:0;top:0}.ra-l{display:flex;justify-content:center;gap:8px;margin:0 0 clamp(6px,1.6dvh,14px);padding:0;list-style:none}.ra-l button{position:relative;display:grid;place-items:center;width:48px;height:48px;padding:0;border:3px solid transparent;border-radius:50%;background:rgba(45,8,8,.55);color:#fff;font:800 22px var(--bc);cursor:pointer}.ra-l img{width:100%;height:100%;border-radius:50%;object-fit:cover}.ra-l [aria-pressed=true]{border-color:#ffd34d}.ra-l b{position:absolute;right:-6px;bottom:-5px;min-width:22px;padding:2px 4px;box-sizing:border-box;border-radius:9px;background:#ffc42e;color:#15262a;font:800 16px/1 var(--bc)}
@media(max-height:640px){.ra .eq-g>div{width:min(80vw,28dvh)}.ra-n{font-size:48px}.ra-l button{width:44px;height:44px}.ra-n small{font-size:15px}}@media(max-height:480px){.ra.eq h1{margin:-34px 0 0;font-size:34px;transform:none}.ra.eq h1{font-size:28px}.ra h1 span{display:inline-block;margin:0 4px}.ra .eq-g>div{width:26dvh}.ra-n{margin-bottom:4px;font-size:34px}.ra-n small{display:inline;margin-left:8px}}@media(prefers-reduced-motion:reduce){.ra-m{transition:none}}`;
const LLAMA='M100 0C110 50 170 80 170 150C170 205 135 235 100 235C65 235 30 205 30 150C30 115 50 95 60 70C70 90 78 96 84 98C80 60 84 30 100 0Z';
const MEDIA=['M165 74A112 112 0 0 0 165 298Z','M165 74A112 112 0 0 1 165 298Z'],COLOR=['#c2571c','#b8326a'];
const REGLA='Si uno falla, la perdéis los dos';

// h: lo de equipo-pantalla.js, y además hoy(), descansa() (hoy no hay preguntas), inicio() (el Hoy de su oposición), varias() (hay más de una a la vista), abierta() (ya ha salido la primera), yo() (he respondido alguna hoy), cambia() (para repintar Hoy) y sesion().
export function crear(h){
  const {app,esc}=h,$=s=>app.querySelector('.eq '+s),aqui=()=>location.hash==='#racha'&&!!app.querySelector('.ra'),{anima,vibra,golpe,chispas,confeti,vuela,limpia}=movimiento($);
  let L=[],codigo='',modo='',de=null,ocupado=false,junto=false,tm=[],vez=0;
  const luego=(ms,f)=>tm.push(setTimeout(()=>aqui()&&f(),ms)),mia=()=>L.find(r=>r.codigo===codigo),corto=n=>{const s=String(n||'').trim().split(/\s+/)[0];return s.length>9?s.slice(0,8)+'…':s};
  const deja=()=>{tm.forEach(clearTimeout);tm=[];limpia();ocupado=false;if(location.hash!=='#equipo')document.body.classList.remove('eq-on')};
  addEventListener('hashchange',()=>{if(location.hash!=='#racha')deja()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&aqui()&&modo==='racha'&&!ocupado)trae().catch(()=>{})});   // al volver de WhatsApp o de un aviso
  const dato=()=>{const v=h.leer('rd');return v?.pid===h.pid()?v:null};
  const fase=r=>!r.otro?'espera':h.descansa()?'descanso':r.yo&&r.el?'hecha':!r.yo?'toca':r.toque?'tocada':'falta';

  // ----- Datos. Lo último visto se guarda («rd») con el día en que se celebró cada racha: la llama se enciende una sola vez al día.
  function pon(d,c){const v=dato(),antes=v?.rachas||[],celebra=v?.celebra||{};
    for(const r of d.rachas){const a=antes.find(x=>x.codigo===r.codigo);if(a?.n>1&&r.n<a.n-1)h.aviso(`La racha con ${corto(r.otro?.nombre)} se ha roto. Empezáis de cero.`)}
    L=d.rachas;if(c)codigo=c;if(!mia())codigo=(L.find(r=>r.me&&!r.yo)||L.find(r=>r.otro)||L[0])?.codigo||'';
    h.guardar('rd',{pid:h.pid(),t:Date.now(),hoy:d.hoy,descansa:d.descansa,rachas:L,celebra});h.cambia();if(aqui())L.length?racha():pinta('crear')}
  async function trae(){const v=++vez,d=await h.api('');if(v!==vez||!aqui())return;const c=h.leer('rd-c');
    if(!c)return pon(d);
    pon(d);await invitacion(c.c);if(c.va&&modo==='invita')unirse()}
  async function invitacion(c){try{const r=await h.publico('/ver?c='+c);if(!aqui())return;codigo=c;de=r.de;if(h.sesion()&&de.pid===h.pid()){h.guardar('rd-c',null);return racha()}pinta('invita')}
    catch(e){if(!(e.estado===404||e.estado===409)||!aqui())throw e;h.guardar('rd-c',null);const ya=L.some(r=>r.codigo===c);if(ya)codigo=c;else h.aviso(e.message);L.length?racha():pinta('crear')}}
  async function abrir(){const c=h.leer('rd-c'),v=dato();document.body.classList.add('eq-on');codigo='';de=null;
    if(h.sesion()&&v?.rachas.length&&!c){L=v.rachas.map(r=>v.hoy===h.hoy()?r:{...r,yo:false,el:false,toque:false,me:false}).map(r=>r.otro&&!r.yo&&h.yo()?{...r,yo:true,n:r.n+(r.el?1:0)}:r);
      codigo=(L.find(r=>r.me&&!r.yo)||L.find(r=>r.otro)||L[0]).codigo;racha(true)}   // con lo último que se vio, sin esperar a la red
    else{L=[];pinta(c?'espera':'crear')}
    try{if(h.sesion())await trae();else if(c)await invitacion(c.c)}
    catch(e){if(!aqui())return;h.aviso(e.message);if(modo==='espera')pinta('fallo')}
    h.fotos().then(()=>{if(aqui()&&!ocupado&&modo!=='espera')caras()},()=>{})}
  async function manda(ruta,datos,b=$('button.eq-v')){if(ocupado)return;ocupado=true;if(b)b.disabled=true;
    try{const d=await h.api(ruta,datos);h.guardar('rd-c',null);ocupado=false;pon(d,d.codigo||datos.c);return d}
    catch(e){ocupado=false;if(!aqui())return;if(b)b.disabled=false;h.aviso(e.message);if(e.estado===404||e.estado===409){h.guardar('rd-c',null);trae().catch(()=>{})}}}
  const unirse=()=>manda('/unirse',{c:codigo});
  async function toca(){const r=mia(),d=await manda('/toque',{c:codigo});if(!d||!aqui())return;
    vibra([20,40,20]);anima($('[data-m="1"]'),[0,1,-1,.8,-.8,.4,0].map(k=>({transform:`translateX(${k*12}px) rotate(${k*5}deg)`})),{duration:420});chispas(...punto(225,186),20,['#ff4fa0','#fff'],7);
    if(!d.avisados&&mia()?.toque)h.aviso(`${corto(r.otro.nombre)} lo verá al abrir la web.`)}
  function principal(){
    if(modo==='fallo')return abrir();
    if(modo==='racha'){const f=fase(mia());if(f==='espera')window.open('https://wa.me/?text='+encodeURIComponent('¿Mantenemos una racha entre los dos? Una pregunta de bombero al día cada uno, y si uno falla la perdemos los dos. Es gratis: '+h.enlace(codigo)),'_blank','noopener');else if(f==='falta')toca();return}
    if(ocupado)return;if(h.sesion())return modo==='invita'?unirse():manda('/crear',{});
    if(modo==='invita')h.guardar('rd-c',{c:codigo,va:1});document.body.classList.remove('eq-on');h.entrar()}
  async function copia(){const t=h.enlace(codigo);try{await navigator.clipboard.writeText(t);h.aviso('Enlace copiado',true)}catch(e){h.aviso(t)}}
  const salir=()=>{const c=codigo,r=mia();h.confirmar(async()=>{try{const d=await h.api('/dejar',{c});codigo='';pon(d)}catch(e){h.aviso(e.message)}},r.otro?`¿Dejas la racha con ${corto(r.otro.nombre)}? Se borra para los dos.`:'¿Quitas esta invitación? El enlace dejará de valer.','No',r.otro?'Dejarla':'Quitarla')};

  // ----- Pantalla
  // copia: lo guardado, antes de que conteste el servidor. La llama solo se enciende con el dato bueno.
  function racha(copia){const r=mia(),v=dato(),nueva=!copia&&fase(r)==='hecha'&&v?.celebra?.[codigo]!==h.hoy();
    if(nueva)h.guardar('rd',{...v,celebra:{...v?.celebra,[codigo]:h.hoy()}});
    junto=fase(r)==='hecha'&&(copia?v?.celebra?.[codigo]===h.hoy():!nueva||quieto());pinta('racha');
    if(nueva&&!quieto()){ocupado=true;luego(350,junta)}}
  function pinta(m){modo=m;tm.forEach(clearTimeout);tm=[];ocupado=false;const r=m==='racha'?mia():null,f=r?fase(r):m==='espera'?'nada':m,o=corto(r?.otro?.nombre||de?.nombre);if(!r)junto=false;
    const T={nada:['Racha','compartida'],crear:['Racha','compartida'],fallo:['Sin','conexión'],invita:['¿Racha','a medias?'],espera:['Media','racha'],descanso:['Hoy','se descansa'],hecha:['Un día más','con '+o],toca:['Te toca','a ti'],tocada:['Toque','enviado'],falta:['Tú, hecho','Falta '+o]}[f];
    const da=h.varias()?' Da igual qué oposición prepare cada uno.':'',p={crear:'Con un amigo: una pregunta al día cada uno. '+REGLA+'.'+da,invita:`${de?.nombre||''} quiere una racha contigo. Una pregunta de bombero al día cada uno. ${REGLA}.${da}`,espera:'Falta la otra mitad. '+REGLA+'.',descanso:'Tampoco cuenta: la racha sigue.',toca:!h.abierta()?'La primera pregunta sale a las 9:00':r?.me?`${o} te ha dado un toque`:r?.el?`${o} ya ha respondido`:REGLA,falta:'Tiene hasta las 00:00',tocada:'Tiene hasta las 00:00'}[f]||'';
    const boton={crear:'Empezar una racha',fallo:'Reintentar',invita:h.sesion()?'Me apunto':'Me apunto con Google',espera:'Invitar por WhatsApp',falta:'Darle un toque'}[f],enlace=f==='toca'&&h.abierta()?'Responder la de hoy':'Volver a Hoy';
    const v=f==='nada'?'':boton?`<button type="button" class="eq-v">${boton}</button>`:`<a class="eq-v" href="${h.inicio()}">${enlace}</a>`;
    const w=f==='espera'?'<button type="button" class="eq-w">Copiar enlace</button>':f==='invita'&&!h.sesion()?'<a class="eq-w" href="${h.inicio()}">Probar antes unas preguntas</a>':'';
    const chapas=r?`<ul class="ra-l">${L.length>1?L.map(x=>`<li><button type="button" data-c="${x.codigo}" aria-pressed="${x.codigo===codigo}" aria-label="${x.otro?`Racha con ${esc(x.otro.nombre)}, ${x.n} ${x.n===1?'día':'días'}`:'Invitación sin usar'}">${x.otro?mini(x.otro)+`<b>${x.n}</b>`:'?'}</button></li>`).join(''):''}${L.length<5&&L.every(x=>x.otro)?'<li><button type="button" data-otra aria-label="Empezar otra racha"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></li>':''}</ul>`:'';
    app.innerHTML=`<style>${CSS}</style><section class="eq ra" aria-label="Racha compartida"><div class="eq-r" aria-hidden="true"></div><div class="eq-e"><div class="eq-c"><a href="${h.inicio()}" aria-label="Volver">${FLECHA}</a>${r?`<button type="button" data-salir>${r.otro?'Dejar racha':'Quitar invitación'}</button>`:''}</div>
      <h1><span>${esc(T[0])} </span><span>${esc(T[1])}</span></h1><div class="eq-g"><div>${dibujo()}</div></div>${r?.otro?`<div class="ra-n"><span>${cifras(junto||f!=='hecha'?r.n:r.n-1)}</span><small>${r.n===1?'día juntos':'días juntos'}</small></div>`:''}${chapas}<div class="eq-b">${p?`<p>${esc(p)}</p>`:''}${v}${w}</div></div><div class="eq-f" aria-hidden="true"></div><canvas aria-hidden="true"></canvas></section>`;
    const pon=(s,g)=>{const x=$(s);if(x)x.onclick=g};pon('button.eq-v',principal);pon('button.eq-w',copia);pon('[data-salir]',salir);pon('[data-otra]',()=>manda('/crear',{},null));
    app.querySelectorAll('.ra [data-c]').forEach(b=>b.onclick=()=>{codigo=b.dataset.c;racha();app.querySelector(`.ra [data-c="${codigo}"]`)?.focus({preventScroll:true})});atiende()}
  const cifras=n=>[...String(n)].map(c=>`<span class="ra-d"><i>${c}</i></span>`).join('');
  const mini=x=>{const {f,ini}=h.cara(x.pid,x.nombre);return f?`<img src="${f}" alt="">`:esc(ini)};
  // Cada media cara: la foto o la inicial. Apagada, si hoy aún no ha respondido.
  function dibujo(){const r=modo==='racha'?mia():null,inv=modo==='invita',yo={pid:h.pid(),nombre:h.nombre()},G=inv?[de,h.sesion()?yo:null]:[h.sesion()?yo:null,r?.otro],luz=inv?[1,0]:r?.otro?[r.yo,r.el]:[1,0],va=luz[0]&&luz[1];
    const cara=(x,i)=>{if(!x)return `<rect x="50" y="70" width="230" height="232" fill="#5e1712"/><path d="M${i?221-15:109-15} 186h30M${i?221:109} 171v30" stroke="#ffb38a" stroke-width="8" stroke-linecap="round"/>`;const {f,ini}=h.cara(x.pid,x.nombre);return f?`<image href="${f}" x="49" y="70" width="232" height="232" preserveAspectRatio="xMidYMid slice"/>`:`<rect x="50" y="70" width="230" height="232" fill="${COLOR[i]}"/><text x="${i?217:113}" y="216" font-size="92">${esc(ini)}</text>`};
    return `<svg class="eq-s" viewBox="0 -14 330 324" role="img" aria-label="${r?.otro?`Tú ${r.yo?'has':'no has'} respondido hoy y ${esc(r.otro.nombre)} ${r.el?'ha':'no ha'} respondido`:'Media racha, a la espera de la otra mitad'}"><defs><linearGradient id="ral" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe98a"/><stop offset=".45" stop-color="#ffb02e"/><stop offset="1" stop-color="#ff5a1f"/></linearGradient>${MEDIA.map((d,i)=>`<clipPath id="rac${i}"><path d="${d}"/></clipPath>`).join('')}</defs>
      <g class="z ra-ll" style="opacity:${junto?1:luz[0]||luz[1]?.45:.16};transform-origin:50% 100%"><path d="${LLAMA}" transform="translate(-45 -12) scale(2.1 1.36)" fill="url(#ral)" stroke="#fff" stroke-width="3"/></g>
      ${MEDIA.map((d,i)=>`<g class="ra-m" style="transform:translateX(${(i?1:-1)*(junto?2:15)}px)"><g class="z" data-m="${i}"><g clip-path="url(#rac${i})">${cara(G[i],i)}${luz[i]||!G[i]?'':'<rect x="50" y="70" width="230" height="232" fill="#240708" opacity=".66"/>'}</g><path d="${d}" fill="none" stroke="${luz[i]?'#fff':'#c98a7a'}" stroke-width="8" stroke-linejoin="round"/></g></g>`).join('')}</svg>`}
  function atiende(){app.querySelectorAll('.ra [data-m]').forEach(e=>{e.style.cursor='pointer';e.onpointerdown=ev=>{if(ocupado)return;vibra(12);bota(e);chispas(ev.clientX,ev.clientY,16,ORO,6)}});
    if(modo==='crear'||modo==='invita'||modo==='racha'&&!mia().otro){const e=$('[data-m="1"]');if(e)e.onclick=principal}}
  function caras(){const s=$('.eq-g>div');if(s){s.innerHTML=dibujo();atiende()}app.querySelectorAll('.ra [data-c]').forEach(b=>{const r=L.find(x=>x.codigo===b.dataset.c);if(r?.otro)b.innerHTML=mini(r.otro)+`<b>${r.n}</b>`})}

  // ----- Movimiento
  const bota=(e,x=1.08)=>anima(e,[{transform:'scale(1)'},{transform:'scale(.86)',offset:.22},{transform:`scale(${x})`,offset:.55},{transform:'scale(1)'}],{duration:380,easing:'ease-out'});
  const punto=(x,y)=>{const r=$('.eq-s').getBoundingClientRect(),z=r.width/330;return [r.left+x*z,r.top+(y+14)*z]};
  // Las dos mitades chocan y prende la llama. Sus brasas bajan al número, que se va poniendo al rojo, y entonces sube.
  function junta(){junto=true;$('.eq-g>div').innerHTML=dibujo();atiende();
    app.querySelectorAll('.ra [data-m]').forEach((e,i)=>anima(e,[{transform:`translateX(${i?70:-70}px) rotate(${i?14:-14}deg)`,easing:'cubic-bezier(.6,0,1,.6)'},{transform:'none',offset:.45},{transform:'scale(1.1)',offset:.65},{transform:'none'}],{duration:440}));
    anima($('.ra-ll'),[{transform:'scale(.4,.1)',opacity:0},{transform:'scale(1.1,1.22)',opacity:1,offset:.5},{transform:'scale(.96,.94)',offset:.75},{transform:'none'}],{duration:620,easing:'ease-out'});
    luego(200,()=>golpe(...punto(165,186),1.4,ORO));luego(520,calienta)}
  const alNumero=()=>{const r=$('.ra-n>span').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]};
  const FRIO='0 3px 0 #4a0d0c,0 7px 0 #4a0d0c,0 0 0 rgba(255,140,30,0)',ROJO='0 3px 0 #c2410c,0 7px 0 #7c1c12,0 0 34px rgba(255,150,40,.95)';
  function calienta(){const e=$('.ra-n>span');e.style.display='inline-block';vuela(punto(165,120),alNumero(),22,['#ffe27a','#ffab2e','#ff6a1f','#fff']);
    anima(e,[{color:'#fff',textShadow:FRIO,transform:'none'},{color:'#ffd34d',textShadow:ROJO,transform:'scale(1.04)',offset:.6},{color:'#fff3b8',textShadow:ROJO,transform:'scale(.9,.8) translateY(8%)'}],{duration:880,easing:'ease-in',fill:'forwards'});
    [430,560,680,780].forEach((t,i)=>luego(t,()=>{vibra(6+i*4);anima($('.ra-n small'),[{transform:`translateY(${2+i}px)`},{transform:'none'}],{duration:90})}));luego(880,sube)}
  // Las cifras que cambian: la vieja sale disparada hacia arriba y la nueva entra desde abajo al rojo blanco, y se enfría. Cada diez días, a lo grande.
  function sube(){const e=$('.ra-n>span'),n=mia().n,de=[...String(n-1)],a=[...String(n)],igual=de.length===a.length,gordo=n%10===0;
    e.getAnimations().forEach(x=>x.cancel());e.innerHTML=cifras(n);$('.ra-n small').textContent=n===1?'día juntos':'días juntos';
    [...e.children].forEach((s,i)=>{if(igual&&de[i]===a[i])return;const espera=(a.length-1-i)*80,v=igual?de[i]:de[i-1];
      anima(s.firstChild,[{transform:'translateY(95%) scale(.5,1.5)',opacity:0,easing:'cubic-bezier(.2,.9,.3,1)'},{transform:'translateY(-16%) scale(1.22,.94)',opacity:1,offset:.42},{transform:'translateY(5%) scale(.94,1.06)',offset:.68},{transform:'none',opacity:1}],{duration:460,delay:espera,fill:'backwards'});
      if(v!==undefined&&!quieto()){const x=document.createElement('i');x.className='va';x.setAttribute('aria-hidden','true');x.textContent=v;s.append(x);const f=x.animate([{transform:'none',opacity:1},{transform:`translateY(-150%) rotate(${i%2?24:-24}deg) scale(1.3)`,opacity:0}],{duration:380,delay:espera,fill:'both',easing:'cubic-bezier(.3,0,.6,1)'});f.onfinish=()=>x.remove()}});
    anima(e,[{color:'#fffbe2',textShadow:ROJO},{color:'#ffd34d',textShadow:ROJO,offset:.35},{color:'#fff',textShadow:FRIO}],{duration:gordo?2400:1500,easing:'ease-out'});
    anima(e,[{transform:'scale(1)'},{transform:`scale(${gordo?1.7:1.38}) rotate(-5deg)`,offset:.22},{transform:'scale(.95) rotate(1deg)',offset:.55},{transform:'none'}],{duration:620,easing:'ease-out'});
    golpe(...alNumero(),gordo?2:1.2,ORO);confeti(gordo?170:70);
    if(gordo)anima($('.eq-r'),[{transform:'rotate(0)'},{transform:'rotate(90deg)'}],{duration:2200,easing:'cubic-bezier(.1,.7,.2,1)'});
    luego(700,()=>{ocupado=false})}
  return {abrir};
}
