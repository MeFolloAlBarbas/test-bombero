// La mascota: un huevo que rompe el primer día, un animal al azar (no se elige) y crece con los días que entras.
// Faltar no quita nada. De momento se guarda en el dispositivo.
// Cada tira de img/mascota tiene 8 poses: 0 vigila, 1 acecha, 2 salta, 3 zarpazo, 4 ruge, 5 come, 6 amenaza, 7 duerme.
export const ANIMALES={sable:['Dientes de sable',161,153],raptor:['Velocirraptor',182,169],ptero:['Pterodáctilo',180,164],cocodrilo:['Cocodrilo',163,139],cobra:['Cobra',159,152],bisonte:['Bisonte',152,153],lobo:['Lobo',160,152],oso:['Oso polar',159,147],mamut:['Mamut',158,147],tejon:['Tejón melero',159,153],rana:['Rana dardo',165,141],buho:['Búho real',186,155],gorila:['Gorila',156,163],murcielago:['Murciélago',216,165],dragon:['Dragón',172,150],fenix:['Fénix',176,177],hercules:['Escarabajo Hércules',146,140],golem:['Gólem',156,132]};
const ARTICULO={rana:'una',cobra:'una'};
// La rareza se ve en el borde de la ficha, y va escrita: el color solo no basta.
export const RAREZAS=[['Común','#8fa3a1'],['Rara','#3d9bff'],['Épica','#b06cff'],['Legendaria','#ffc233']];
export const RAREZA={dragon:3,fenix:3,golem:2,sable:2,mamut:2,ptero:2,raptor:2,rana:1,tejon:1,oso:1,gorila:1,cobra:1,lobo:0,bisonte:0,cocodrilo:0,buho:0,murcielago:0,hercules:0};
export const etapa=d=>d>=60?2:d>=15?1:0;   // cachorro, joven (15 días), adulto (60)
const ETAPAS=['cachorro','joven','adulto'],TAM=[1,1.15,1.3];   // sin dibujos de joven y adulto todavía: el mismo, más grande
export function entra(m,hoy,azar=Math.random){
  const k=Object.keys(ANIMALES);
  if(!m||!ANIMALES[m.a])m={a:k[Math.floor(azar()*k.length)],d:0,u:''};
  return m.u===hoy?{m,come:false}:{m:{...m,d:m.d+1,u:hoy},come:true};
}
const CSS=`.msc{position:absolute;left:0;bottom:0;border:0;pointer-events:auto;background:none;padding:0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transform-origin:50% 100%;zoom:max(.65,var(--k,1))}
.msc i{display:block;background-repeat:no-repeat;transform-origin:50% 100%}
.msc svg{display:block;transform-origin:50% 100%}
.msc{-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}
.msc-f{width:min(320px,calc(100% - 40px));box-sizing:border-box;padding:20px;border:3px solid var(--r);box-shadow:0 0 28px -6px var(--r);border-radius:24px;background:var(--bg,#0f1514);color:var(--ink,#eef3f1);text-align:center;font-family:var(--bt,system-ui)}
.msc-f::backdrop{background:#000a}.msc-f i{display:block;margin:0 auto;background-repeat:no-repeat}
.msc-f em{display:block;margin-top:8px;font:700 13px var(--bt,system-ui);letter-spacing:.08em;text-transform:uppercase;color:var(--r)}
.msc-f h2{margin:4px 0 14px;font:700 26px/1.15 var(--bc,system-ui);text-wrap:balance}
.msc-f p{margin:10px 0 0;line-height:1.45;text-wrap:balance}.msc-f .v{margin:0;color:var(--mut,#9db0ae);font-size:14.5px}
.msc-f strong{display:block;margin:12px 0 2px;font:700 64px/1 var(--bc,system-ui)}
.msc-f button{width:100%;min-height:48px;margin-top:16px;border:0;border-radius:16px;background:var(--ink,#eef3f1);color:var(--bg,#0f1514);font:600 17px var(--bt,system-ui)}.msc-f button.no{margin-top:6px;background:none;color:var(--mut,#9db0ae)}`;
const CASCARA='<path fill="#eef3f1" d="M5 0h4v1h2v2h1v2h1v3h1v5h-1v2h-2v1H9v1H5v-1H3v-1H1v-2H0V8h1V5h1V3h1V1h2z"/><path fill="#b9ced2" d="M11 5h1v3h1v5h-1v2h-2v1H6v-1h3v-1h2z"/><path fill="#c2571c" d="M4 5h2v2H4zM8 9h3v2H8zM3 11h2v2H3z"/>';
const CORTE='0,8 2,9 4,7 6,10 8,7 10,10 12,8 14,9';   // por donde se parte
const HUEVO=`<svg width="42" height="51" viewBox="0 0 14 17" shape-rendering="crispEdges" overflow="visible" aria-hidden="true"><defs><clipPath id="msc-a"><polygon points="-1,-1 15,-1 15,9 ${CORTE.split(' ').reverse().join(' ')} -1,8"/></clipPath><clipPath id="msc-b"><polygon points="-1,8 ${CORTE} 15,9 15,18 -1,18"/></clipPath></defs><g class="a"><g clip-path="url(#msc-a)">${CASCARA}</g></g><g class="b"><g clip-path="url(#msc-b)">${CASCARA}</g></g><polyline points="${CORTE}" fill="none" stroke="#06222a" stroke-width=".7" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/></svg>`;
export function mascota({m,come,img='img/mascota/',guarda,datos}){
  if(!document.getElementById('msc-css'))document.head.insertAdjacentHTML('beforeend',`<style id="msc-css">${CSS}</style>`);
  const [nombre,w,h]=ANIMALES[m.a],e=etapa(m.d),k=TAM[e]/3,quieto=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const b=document.createElement('button');b.type='button';b.className='msc';
  let s,x=0,dir=1,fin=0,ocupada=false,vivo=true,ultimo=Date.now(),T;
  const pose=n=>{s.style.backgroundPosition=`${-n*w*k}px 0`};
  const mira=()=>{b.style.transform=`translateX(${x}px)`;if(s)s.style.transform=dir<0?'scaleX(-1)':''};
  const anim=(f,ms,o)=>quieto?Promise.resolve():s.animate(f,{duration:ms,...o}).finished.catch(()=>{});
  const espera=ms=>new Promise(r=>setTimeout(r,ms));
  // La ficha, como la del Buddy de Claude: cada animal vigila una cosa tuya y te aconseja sobre ella.
  function ficha(){
    if(!datos||document.querySelector('.msc-f'))return;const d=document.createElement('dialog'),n=.5;d.className='msc-f';const [rareza,tono]=RAREZAS[RAREZA[m.a]];d.style.setProperty('--r',tono);d.setAttribute('aria-labelledby','msc-t');
    const q=datos();
    d.innerHTML=`<i aria-hidden="true" style="width:${w*n}px;height:${h*n}px;background-image:url(${img}${m.a}.webp);background-size:${w*8*n}px ${h*n}px"></i><em>${rareza}</em><h2 id="msc-t">Te ha tocado ${ARTICULO[m.a]||'un'} ${nombre.toLowerCase()}</h2><p class="v">${q.vigila}</p><strong>${q.cifra}</strong><p class="v">${q.que}</p><p>${q.consejo}</p>${q.boton?`<button type="button" class="si">${q.boton}</button><button type="button" class="no">Ahora no</button>`:'<button type="button" class="si">Vale</button>'}`;
    document.body.append(d);d.querySelectorAll('button').forEach(x=>x.onclick=()=>{d.close();if(x.className==='si')q.hacer?.()});d.onclose=()=>d.remove();d.showModal();
  }
  function nace(){
    b.innerHTML='';s=document.createElement('i');Object.assign(s.style,{width:w*k+'px',height:h*k+'px',backgroundImage:`url(${img}${m.a}.webp)`,backgroundSize:`${w*8*k}px ${h*k}px`});b.append(s);
    b.setAttribute('aria-label',`${nombre}, ${ETAPAS[e]}, ${m.d} ${m.d===1?'día':'días'}`);b.title=nombre;pose(0);mira();
  }
  // si Hoy no cabe, se queda en la esquina, sin moverse por encima de lo que hay
  const justo=()=>document.documentElement.scrollHeight>innerHeight+1;
  const sentado=()=>{pose(0);s.getAnimations().forEach(a=>a.cancel());const t=dir<0?'scaleX(-1) ':'';anim([{transform:t+'scaleY(1)'},{transform:t+'scaleY(1.025)'},{transform:t+'scaleY(1)'}],2600,{iterations:Infinity})};
  async function hace(q){
    if(ocupada||!vivo)return;ocupada=true;s.getAnimations().forEach(a=>a.cancel());mira();
    const t=dir<0?'scaleX(-1) ':'',tiembla=()=>anim([0,-2,2,-2,2,0].map(v=>({transform:`translateX(${v}px) ${t}`})),600);
    if(q==='come'){pose(5);await espera(2600)}
    else if(q==='zarpazo'){pose(3);await espera(700)}
    else if(q==='ruge'){pose(4);await tiembla();await espera(500)}
    else if(q==='toca'){
      const tope=justo()?0:Math.max(0,b.parentNode.clientWidth-b.offsetWidth),de=x;dir=-dir;
      if(tope&&(x+dir*44<0||x+dir*44>tope))dir=-dir;x=Math.max(0,Math.min(tope,x+dir*44));mira();pose(2);
      if(!quieto)await b.animate([{transform:`translate(${de}px,0)`},{transform:`translate(${(de+x)/2}px,-26px)`},{transform:`translate(${x}px,0)`}],{duration:460,easing:'ease-in-out'}).finished.catch(()=>{});
      pose(4);await anim([0,-2,2,-2,2,0].map(v=>({transform:`translateX(${v}px) ${dir<0?'scaleX(-1)':''}`})),600)}
    else if(q==='duerme'){pose(7);return void(ocupada=false)}
    ocupada=false;sentado();
  }
  function ciclo(){if(!vivo)return;T=setTimeout(()=>{if(!document.hidden&&b.isConnected&&!ocupada){if(justo()&&x){x=0;mira()}if(Date.now()-ultimo>6e4)hace('duerme');else{const r=Math.random();hace(r<.5?'zarpazo':'ruge')}}ciclo()},7000+Math.random()*8000)}
  let nacido=false;
  const empieza=()=>{nacido=true;nace();if(come&&!guarda)hace('come');else sentado();if(!quieto)ciclo()};
  let larga=false,dedo;const toca=()=>{ultimo=Date.now();if(larga){larga=false;return}if(s&&!ocupada)hace('toca')};b.onclick=toca;
  // Mantener pulsado abre la ficha.
  const suelta=()=>clearTimeout(dedo);b.onpointerdown=()=>{larga=false;if(s)dedo=setTimeout(()=>{larga=true;ficha()},500)};b.onpointerup=b.onpointercancel=b.onpointerleave=suelta;b.oncontextmenu=e=>e.preventDefault();
  // Mientras no lo abras, huevo: se mueve un poco de vez en cuando y se rompe al tocarlo.
  function arranca(){
    if(!guarda||m.abierto===2)return empieza();
    b.innerHTML=HUEVO;b.setAttribute('aria-label','Un huevo: tócalo para abrirlo');const v=b.firstElementChild;
    const gira=g=>g.map(n=>({transform:`rotate(${n}deg)`}));
    if(!quieto)v.animate(gira([0,0,0,0,-7,7,-4,4,0]),{duration:2800,iterations:Infinity});
    b.onclick=async()=>{b.onclick=null;v.getAnimations().forEach(a=>a.cancel());
      const abre=()=>{m={...m,abierto:2};guarda(m);b.onclick=toca;come=true;empieza()};
      if(quieto)return abre();
      const q=n=>v.querySelector(n),ani=(e,f,o)=>e.animate(f,{fill:'forwards',...o}).finished;
      try{
        // tiembla cada vez más, se agrieta, y las dos cáscaras saltan
        ani(q('polyline'),[{strokeDashoffset:1},{strokeDashoffset:0}],{duration:600,delay:700});
        await ani(v,[0,-8,8,-10,10,-13,13,-16,16,-18,18,-20,20,0].map((g,i)=>({transform:`rotate(${g}deg) scale(${1+i*.018})`})),{duration:1500,easing:'ease-in'});
        try{navigator.vibrate?.(40)}catch(e){}
        q('polyline').remove();
        ani(q('.a'),[{transform:'none',opacity:1},{transform:'translate(-6px,-14px) rotate(-70deg)',opacity:0}],{duration:650,easing:'ease-out'});
        await ani(q('.b'),[{transform:'none',opacity:1},{transform:'translate(5px,1px) rotate(25deg)',opacity:0}],{duration:450,easing:'ease-in'});
      }catch(e){}
      if(!vivo)return;abre();
      await s.animate([{transform:'translateY(0) scale(.25)'},{transform:'translateY(-30px) scale(1.25)',offset:.55},{transform:'translateY(0) scale(1.15,.85)',offset:.85},{transform:'none'}],{duration:700,easing:'ease-out'}).finished.catch(()=>{});
      await hace('ruge');if(vivo)ficha()};
  }
  let puesta=false;
  const pon=donde=>{donde.append(b);if(!puesta){puesta=true;arranca();requestAnimationFrame(()=>{x=justo()?0:Math.max(0,(b.parentNode.clientWidth-b.offsetWidth)/2);mira()})}else if(nacido&&!ocupada){mira();sentado()}};
  return {pon,quita(){vivo=false;clearTimeout(T);b.remove()},hace};
}
