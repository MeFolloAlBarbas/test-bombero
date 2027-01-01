// La mascota: un huevo que rompe el primer día, un animal al azar (no se elige) y crece con los días que entras.
// Faltar no quita nada. De momento se guarda en el dispositivo.
// Cada tira de img/mascota tiene 8 poses: 0 vigila, 1 acecha, 2 salta, 3 zarpazo, 4 ruge, 5 come, 6 amenaza, 7 duerme.
export const ANIMALES={sable:['Dientes de sable',161,153],raptor:['Velocirraptor',182,169],ptero:['Pterodáctilo',180,164],cocodrilo:['Cocodrilo',163,139],cobra:['Cobra',159,152],bisonte:['Bisonte',152,153],lobo:['Lobo',160,152],oso:['Oso polar',159,147],mamut:['Mamut',158,147],tejon:['Tejón melero',159,153],rana:['Rana dardo',165,141],buho:['Búho real',186,155],gorila:['Gorila',156,163],murcielago:['Murciélago',216,165],dragon:['Dragón',172,150],fenix:['Fénix',176,177],hercules:['Escarabajo Hércules',146,140],golem:['Gólem',156,132]};
const ARTICULO={rana:'una',cobra:'una'};
// La rareza se ve en el borde de la ficha, y va escrita: el color solo no basta.
export const RAREZAS=[['Común','#8fa3a1'],['Rara','#3d9bff'],['Épica','#b06cff'],['Legendaria','#ffc233']];
export const RAREZA={dragon:3,fenix:3,golem:2,sable:2,mamut:2,ptero:2,raptor:2,rana:1,tejon:1,oso:1,hercules:1,cobra:1,lobo:0,bisonte:0,cocodrilo:0,buho:0,murcielago:0,gorila:0};
export const etapa=d=>d>=60?2:d>=15?1:0;   // cachorro, joven (15 días), adulto (60)
const ETAPAS=['cachorro','joven','adulto'],TAM=[1,1.15,1.3];   // sin dibujos de joven y adulto todavía: el mismo, más grande
// De cada 100 huevos: comunes, raras, épicas y legendarias. Primero se sortea la rareza y luego el animal.
export const PESOS=[55,28,13,4];
export function entra(m,hoy,azar=Math.random){
  if(!m||!ANIMALES[m.a]){let r=azar()*100,n=0;while(n<3&&r>=PESOS[n])r-=PESOS[n++];const k=Object.keys(ANIMALES).filter(a=>RAREZA[a]===n);m={a:k[Math.floor(azar()*k.length)],d:0,u:''}}
  return m.u===hoy?{m,come:false}:{m:{...m,d:m.d+1,u:hoy},come:true};
}
const CSS=`.msc{position:absolute;left:0;bottom:0;border:0;pointer-events:auto;background:none;padding:0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transform-origin:50% 100%;zoom:max(.65,var(--k,1))}
.msc i{display:block;background-repeat:no-repeat;transform-origin:50% 100%}
.msc>u{position:absolute;width:6px;height:5px;border-radius:50%;background:#77858c;box-shadow:-3px -3px 0 -1px #cfe4f0,3px -3px 0 -1px #cfe4f0;pointer-events:none}.msc .h{position:relative;width:48px;height:58.67px;transform-origin:50% 100%}.msc .h b{position:absolute;inset:0;background-repeat:no-repeat}.msc .h u{position:absolute;left:21px;top:30px;width:6px;height:6px}
.msc{-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}
.msc-d{position:absolute;right:0;pointer-events:none;color:color-mix(in srgb,var(--r) 70%,var(--ink,#eef3f1));font:600 15px/1.35 var(--bt,system-ui);text-align:left;transition:opacity .4s}
.msc-d::before{content:'';position:absolute;left:-20px;bottom:-4px;width:18px;height:2px;border-radius:2px;background:var(--r);transform:rotate(-38deg)}
.msc-d button{pointer-events:auto;border:0;background:none;color:var(--ink,#eef3f1);font:inherit;text-decoration:underline;text-underline-offset:4px;min-height:32px;padding:0 4px;cursor:pointer}
.msc-d .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.msc-f{width:min(320px,calc(100% - 40px));box-sizing:border-box;padding:20px;border:3px solid var(--r);box-shadow:0 0 28px -6px var(--r);border-radius:24px;background:var(--bg,#0f1514);color:var(--ink,#eef3f1);text-align:center;font-family:var(--bt,system-ui)}
.msc-f::backdrop{background:#000a}.msc-f i{display:block;margin:0 auto;background-repeat:no-repeat}
.msc-f em{display:block;margin-top:8px;font:700 13px var(--bt,system-ui);letter-spacing:.08em;text-transform:uppercase;color:var(--r)}
.msc-f h2{margin:4px 0 14px;font:700 26px/1.15 var(--bc,system-ui);text-wrap:balance}
.msc-f p{margin:10px 0 0;line-height:1.45;text-wrap:balance}.msc-f .v{margin:0;color:var(--mut,#9db0ae);font-size:14.5px}
.msc-f strong{display:block;margin:12px 0 2px;font:700 64px/1 var(--bc,system-ui)}
.msc-f label{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:8px;text-align:left}.msc-f input[type=text]{width:90px;min-height:44px;box-sizing:border-box;border:1px solid var(--mut,#9db0ae);border-radius:12px;background:transparent;color:inherit;font:600 16px var(--bt,system-ui);text-align:center}
.msc-f fieldset{display:flex;justify-content:center;gap:24px;border:0;padding:0;margin:0 0 8px}.msc-f fieldset label{margin:0;gap:6px;min-height:44px}
.msc-f button{width:100%;min-height:48px;margin-top:16px;border:0;border-radius:16px;background:var(--ink,#eef3f1);color:var(--bg,#0f1514);font:600 17px var(--bt,system-ui)}.msc-f button.no{margin-top:6px;background:none;color:var(--mut,#9db0ae)}`;
// El huevo (img/mascota/huevo.webp): 4 filas, una por rareza, y 6 poses: entero, grieta, más grietas, a punto, mitad de abajo y tapa.
const HW=48,HH=176/3;
// Gorila: las marcas de cada prueba, en segundos o en minutos:segundos. Lo que se deja vacío no cuenta.
export function marcas(PRUEBAS,antes,guarda){
  const d=document.createElement('dialog');d.className='msc-f';d.setAttribute('aria-labelledby','msc-t');const a=antes||{sexo:'h',t:{}};
  const pinta=s=>!s?'':s<100?String(s).replace('.',','):Math.floor(s/60)+':'+String(Math.round(s%60*10)/10).padStart(2,'0').replace('.',',');
  const lee=x=>{const m=/^(?:(\d+):)?(\d+(?:[.,]\d+)?)$/.exec(x.trim());return m?(+m[1]||0)*60+ +m[2].replace(',','.'):0};
  d.innerHTML=`<form method="dialog"><h2 id="msc-t">Tus marcas</h2><p class="v">En segundos; el 1.500, como 4:50. Deja vacío lo que no hayas medido.</p>
  <fieldset><legend class="sr">Baremo</legend>${[['h','Hombres'],['m','Mujeres']].map(([v,n])=>`<label><input type="radio" name="sexo" value="${v}"${a.sexo===v?' checked':''}> ${n}</label>`).join('')}</fieldset>
  ${PRUEBAS.map(p=>`<label>${p[1]}<input type="text" inputmode="${p[0]===2?'text':'decimal'}" name="p${p[0]}" value="${pinta(a.t[p[0]])}" autocomplete="off"></label>`).join('')}
  <button class="si" value="si">Guardar</button><button class="no" value="no">Cancelar</button></form>`;
  document.body.append(d);d.onclose=()=>{if(d.returnValue==='si'){const f=d.querySelector('form'),t={};for(const p of PRUEBAS){const s=lee(f['p'+p[0]].value);if(s)t[p[0]]=s}guarda({sexo:f.sexo.value,t})}d.remove()};d.showModal();
}
export function mascota({m,come,img='img/mascota/',guarda,datos,toque=4,abierta}){
  if(!document.getElementById('msc-css'))document.head.insertAdjacentHTML('beforeend',`<style id="msc-css">${CSS}</style>`);
  const [nombre,w,h]=ANIMALES[m.a],e=etapa(m.d),k=TAM[e]/3,quieto=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const b=document.createElement('button');b.type='button';b.className='msc';
  let dicho=null,globo=null,hablando=0,s,x=0,dir=1,fin=0,cazada=0,turno=0,ocupada=false,saltando=false,vivo=true,ultimo=Date.now(),T;
  const pose=n=>{s.style.backgroundPosition=`${-n*w*k}px 0`};
  const mira=()=>{b.style.transform=`translateX(${x}px)`;if(s)s.style.transform=dir<0?'scaleX(-1)':''};
  const anim=(f,ms,o)=>quieto?Promise.resolve():s.animate(f,{duration:ms,...o}).finished.catch(()=>{});
  const espera=ms=>new Promise(r=>setTimeout(r,ms));
  // La ficha, como la del Buddy de Claude: cada animal vigila una cosa tuya y te aconseja sobre ella.
  async function ficha(){
    if(!datos||document.querySelector('.msc-f'))return;const d=document.createElement('dialog'),n=.5;d.className='msc-f';const [rareza,tono]=RAREZAS[RAREZA[m.a]];d.style.setProperty('--r',tono);d.setAttribute('aria-labelledby','msc-t');
    const q=await datos(m.a);if(document.querySelector('.msc-f'))return;
    d.innerHTML=`<i aria-hidden="true" style="width:${w*n}px;height:${h*n}px;background-image:url(${img}${m.a}.webp);background-size:${w*8*n}px ${h*n}px"></i><em>${rareza}</em><h2 id="msc-t">${m.n?m.n+', tu '+nombre.toLowerCase():'Te ha tocado '+(ARTICULO[m.a]||'un')+' '+nombre.toLowerCase()}</h2><p class="v">${q.vigila}</p>${q.que?`<strong>${q.cifra}</strong><p class="v">${q.que}</p>`:''}<p>${q.consejo}</p>${q.boton?`<button type="button" class="si">${q.boton}</button><button type="button" class="no">Ahora no</button>`:'<button type="button" class="si">Vale</button>'}<button type="button" class="no mudo">${m.mudo?'Que hable':'Que se calle'}</button>`;
    document.body.append(d);d.querySelectorAll('button').forEach(x=>x.onclick=()=>{d.close();if(x.className==='si')q.hacer?.();else if(x.classList.contains('mudo')){m={...m,mudo:!m.mudo};guarda?.(m);if(m.mudo)calla()}});d.onclose=()=>d.remove();d.showModal();
  }
  function nace(){
    b.innerHTML='';s=document.createElement('i');Object.assign(s.style,{width:w*k+'px',height:h*k+'px',backgroundImage:`url(${img}${m.a}.webp)`,backgroundSize:`${w*8*k}px ${h*k}px`});b.append(s);
    b.setAttribute('aria-label',`${nombre}, ${ETAPAS[e]}, ${m.d} ${m.d===1?'día':'días'}`);b.title=nombre;pose(0);mira();
  }
  const sentado=()=>{pose(0);s.getAnimations().forEach(a=>a.cancel());const t=dir<0?'scaleX(-1) ':'';anim([{transform:t+'scale(1,1)'},{transform:t+'scale(.98,1.06)'},{transform:t+'scale(1,1)'}],1900,{iterations:Infinity,easing:'ease-in-out'})};
  // La rana caza: llega una mosca, la mira agazapada y la atrapa con la lengua (el dibujo 5 ya trae la mosca en la punta).
  async function mosca(sigue){
    const f=document.createElement('u'),px=(dir<0?.09:.91)*w*k-3,py=.43*h*k-2;f.style.left=px+'px';f.style.top=py+'px';b.append(f);pose(1);
    const vuela=(pasos,ms)=>f.animate(pasos.map(([a,c])=>({transform:`translate(${a*dir}px,${c}px)`})),{duration:ms,fill:'forwards'}).finished.catch(()=>{});
    await vuela([[34,-34],[20,-40],[27,-18],[8,-24],[14,-6],[0,-12],[5,2],[0,0]],1700);
    f.remove();if(!sigue())return;pose(5);await espera(650);if(sigue())pose(0);
  }
  const tope=()=>Math.max(0,b.parentNode.clientWidth-b.offsetWidth);
  // Pasea por la píldora a saltitos bajos: dos o tres seguidos, y da la vuelta al llegar a un borde.
  async function paseo(sigue){
    for(let i=2+(Math.random()<.5);i>0&&sigue()&&tope();i--){
      if(x+dir*34<0||x+dir*34>tope())dir=-dir;const de=x;x=Math.max(0,Math.min(tope(),x+dir*34));mira();pose(2);
      if(!quieto)await b.animate([{transform:`translate(${de}px,0)`},{transform:`translate(${(de+x)/2}px,-11px)`},{transform:`translate(${x}px,0)`}],{duration:340,easing:'ease-in-out'}).finished.catch(()=>{});
      if(sigue()){pose(m.a==='hercules'?0:1);/* al hércules, ese dibujo le sale mirando al otro lado */await espera(260)}}
  }
  async function hace(q){
    // un toque corta lo que esté haciendo: si no, con tanto movimiento muchos toques se perderían
    if(!vivo||saltando||(ocupada&&q!=='toca'))return;const yo=++turno,sigue=()=>vivo&&yo===turno;ocupada=true;s.getAnimations().forEach(a=>a.cancel());b.querySelector(':scope>u')?.remove();b.getAnimations().forEach(a=>a.cancel());mira();
    const t=dir<0?'scaleX(-1) ':'',tiembla=()=>anim([0,-2,2,-2,2,0].map(v=>({transform:`translateX(${v}px) ${t}`})),600);
    if(q==='come'){pose(5);await espera(2600)}
    else if(q==='zarpazo'){pose(3);await espera(700)}
    else if(q==='ruge'){pose(4);await tiembla();await espera(500)}
    else if(q==='toca'){saltando=true;
      const max=tope(),de=x;dir=-dir;
      if(max&&(x+dir*44<0||x+dir*44>max))dir=-dir;x=Math.max(0,Math.min(max,x+dir*44));mira();pose(2);
      if(!quieto)await b.animate([{transform:`translate(${de}px,0)`},{transform:`translate(${(de+x)/2}px,-26px)`},{transform:`translate(${x}px,0)`}],{duration:460,easing:'ease-in-out'}).finished.catch(()=>{});
      pose(toque);await anim([0,-2,2,-2,2,0].map(v=>({transform:`translateX(${v}px) ${dir<0?'scaleX(-1)':''}`})),600);saltando=false;if(dicho&&!m.mudo)return void di(...dicho)}
    else if(q==='croa'){pose(4);await anim([{transform:t+'scale(1)'},{transform:t+'scale(1.07,.96)',offset:.35},{transform:t+'scale(1.07,.96)',offset:.75},{transform:t+'scale(1)'}],1500,{easing:'ease-in-out'})}
    else if(q==='gira'){dir=-dir;mira();pose(6);await espera(900)}
    else if(q==='mosca')await mosca(sigue)
    else if(q==='paseo')await paseo(sigue)
    else if(q==='duerme'){pose(7);return void(ocupada=false)}
    if(!sigue())return;ocupada=false;sentado();
  }
  // Lo dice él: la frase sale de su boca y se escribe mientras gesticula. Sin recuadro, y se apaga sola.
  function calla(){hablando++;globo?.remove();globo=null}
  async function di(texto,boton,hacer){
    if(!nacido||m.mudo||!b.parentNode)return;dicho=[texto,boton,hacer];calla();const yo=hablando,sigue=()=>vivo&&yo===hablando;
    turno++;ocupada=true;saltando=false;s.getAnimations().forEach(a=>a.cancel());b.getAnimations().forEach(a=>a.cancel());b.querySelector(':scope>u')?.remove();x=0;dir=1;mira();
    const g=globo=document.createElement('div');g.className='msc-d';g.style.setProperty('--r',RAREZAS[RAREZA[m.a]][1]);g.style.left=b.offsetWidth*1+22+'px';g.style.bottom=Math.round(h*k*.7)+'px';
    g.innerHTML='<span class="sr" role="status"></span><span aria-hidden="true"></span>';const [oido,ve]=g.children;b.parentNode.append(g);oido.textContent=texto;
    if(!quieto)for(let i=2;i<texto.length&&sigue();i+=2){ve.textContent=texto.slice(0,i);pose(i%8<4?toque:0);await espera(70)}
    if(!sigue())return;ve.textContent=texto;pose(0);
    if(hacer&&boton){const v=document.createElement('button');v.type='button';v.textContent='Vamos';v.onclick=()=>{calla();hacer()};g.append(' ',v)}
    ocupada=false;sentado();await espera(boton?12000:8000);if(!sigue())return;g.style.opacity=0;await espera(400);if(sigue())calla();
  }
  function ciclo(){if(!vivo)return;T=setTimeout(()=>{if(!document.hidden&&b.isConnected&&!ocupada&&!apretado&&!globo){if(x>tope()){x=tope();mira()}const r=Math.random();if(Date.now()-ultimo>18e4)hace('duerme');else if(m.a==='rana'){/* entre una mosca y otra, minuto y medio como poco */const q=r<.4?'paseo':r<.65?'croa':r<.8?'mosca':r<.93?'gira':'zarpazo';if(q!=='mosca')hace(q);else if(Date.now()-cazada>9e4){cazada=Date.now();hace(q)}}else hace(r<.4?'paseo':r<.7?'zarpazo':'ruge')}ciclo()},3500+Math.random()*3500)}
  let nacido=false;
  const empieza=()=>{nacido=true;nace();if(come&&!guarda)hace('come');else sentado();if(!quieto)ciclo()};
  let larga=false,dedo,apretado=false;/* con el dedo encima no se mueve: si salta, la pulsación larga se pierde */const toca=()=>{ultimo=Date.now();if(larga){larga=false;return}if(s)hace('toca')};b.onclick=toca;
  // Mantener pulsado abre la ficha.
  const suelta=()=>{apretado=false;clearTimeout(dedo)};b.onpointerdown=()=>{apretado=true;larga=false;if(s)dedo=setTimeout(()=>{larga=true;ficha()},500)};b.onpointerup=b.onpointercancel=b.onpointerleave=suelta;b.oncontextmenu=e=>e.preventDefault();
  // Mientras no lo abras, huevo, del color de su rareza: se mece de vez en cuando y se rompe al tocarlo.
  function arranca(){
    if(!guarda||m.abierto===3)return empieza();
    const fila=RAREZA[m.a],tono=RAREZAS[fila][1],trozo=p=>{const t=document.createElement('b');Object.assign(t.style,{backgroundImage:`url(${img}huevo.webp)`,backgroundSize:`${HW*6}px ${HH*4}px`,backgroundPosition:`${-p*HW}px ${-fila*HH}px`});return t};
    b.innerHTML='';const v=document.createElement('div'),c=trozo(0);v.className='h';v.append(c);b.append(v);b.setAttribute('aria-label','Un huevo: tócalo para abrirlo');
    const gira=g=>g.map(n=>({transform:`rotate(${n}deg)`})),ve=p=>{c.style.backgroundPosition=`${-p*HW}px ${-fila*HH}px`},luz=n=>`drop-shadow(0 0 ${n}px ${tono})`;
    const ani=(e,f,o)=>e.animate(f,{fill:'forwards',...o}).finished;
    if(!quieto)v.animate(gira([0,0,0,0,-7,7,-4,4,0]),{duration:2800,iterations:Infinity});
    b.onclick=async()=>{b.onclick=null;v.getAnimations().forEach(x=>x.cancel());
      const abre=()=>{m={...m,abierto:3};guarda(m);b.onclick=toca;come=true;empieza()};
      if(quieto)return abre();
      const vibra=n=>{try{navigator.vibrate?.(n)}catch(e){}},tiembla=(g,ms)=>ani(v,gira([0,-g,g,-g,g,-g/2,0]),{duration:ms});
      try{
        // tres golpes, cada uno con más grieta y más luz; estalla, y sale de dentro
        await tiembla(8,450);ve(1);vibra(20);await espera(250);
        await tiembla(13,500);ve(2);vibra(30);c.style.filter=luz(5);await espera(250);
        await tiembla(18,550);ve(3);vibra(40);await ani(v,[{filter:luz(0),transform:'scale(1)'},{filter:luz(16),transform:'scale(1.18,1.12)'}],{duration:420,easing:'ease-in'});
        v.getAnimations().forEach(x=>x.cancel());ve(4);c.style.filter='';vibra(80);const tapa=trozo(5);v.append(tapa);
        const salen=[ani(tapa,[{transform:'none',opacity:1},{transform:'translate(-22px,-52px) rotate(-130deg)',opacity:0}],{duration:700,easing:'ease-out'})];
        for(let i=0;i<14;i++){const t=document.createElement('u'),g=i/14*2*Math.PI,l=34+(i%3)*14;t.style.background=i%2?tono:'#fff';v.append(t);
          salen.push(ani(t,[{transform:'none',opacity:1},{transform:`translate(${Math.cos(g)*l}px,${Math.sin(g)*l-14}px) scale(.3)`,opacity:0}],{duration:650,easing:'cubic-bezier(.1,.8,.3,1)'}))}
        const d=document.createElement('i');Object.assign(d.style,{position:'absolute',left:(HW-w*k)/2+'px',bottom:'10px',width:w*k+'px',height:h*k+'px',backgroundImage:`url(${img}${m.a}.webp)`,backgroundSize:`${w*8*k}px ${h*k}px`});v.insertBefore(d,c);
        salen.push(ani(d,[{transform:'translateY(14px) scale(.3)'},{transform:'translateY(-30px) scale(1.15)',offset:.6},{transform:'translateY(10px) scale(1)'}],{duration:750,easing:'ease-out'}));
        await Promise.all(salen);await ani(c,[{opacity:1},{opacity:0}],{duration:250});
      }catch(e){}
      if(!vivo)return;abre();
      await hace('ruge');if(vivo){await ficha();document.querySelector('.msc-f')?.addEventListener('close',()=>abierta?.())}};
  }
  let puesta=false;
  const pon=donde=>{donde.append(b);if(!puesta){puesta=true;arranca();requestAnimationFrame(()=>{x=tope()/2;mira()})}else if(nacido&&!ocupada){mira();sentado()}};
  return {pon,di,estado:()=>m,nacido:()=>nacido,quita(){calla();vivo=false;clearTimeout(T);b.remove()},hace};
}
