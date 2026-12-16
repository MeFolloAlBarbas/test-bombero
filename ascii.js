/* Arte ASCII de la tirada y de los comodines: los iconos de PX se dibujan con signos. */
window.Ascii=(()=>{
const PXC={R:'e8382a',O:'fa821e',Y:'ffd23c',W:'fffaf0',G:'9a9a9a',H:'c8c8c8',D:'6a6a6a',M:'b4781e',B:'666666',F:'f5c4a0',P:'ff828c',S:'b4b4c4',E:'b8261c',A:'c8ebff',N:'ff828c'};
const N=96,RAMP='.:-=+*xoX%#@',FIRE=' ..::-=+*xX%#&@',WORD='BOMBEROS',MONO='ui-monospace,Menlo,Consolas,"DejaVu Sans Mono",monospace';
const quieto=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const hex=(r,g,b)=>'#'+[r,g,b].map(v=>Math.min(15,Math.round(v/17)).toString(16)).join('');
const lienzo=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const self={iconos:{},ficha,vuela,maquina,puertas};

/* Imagen -> signos: una celda por signo, elegido según la luz; el rojo del camión se escribe con BOMBEROS */
function signos(src,w,h,letras){
  let s=src;while(s.width>w*2&&s.height>h*2){const m=lienzo(s.width>>1,s.height>>1);m.getContext('2d').drawImage(s,0,0,m.width,m.height);s=m}
  const x=lienzo(w,h).getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(s,0,0,w,h);
  const d=x.getImageData(0,0,w,h).data,o=[];
  for(let y=0;y<h;y++)for(let i=0;i<w;i++){
    const p=(y*w+i)*4,a=d[p+3]/255;if(a<.22)continue;
    const R=d[p],G=d[p+1],B=d[p+2],l=(.35*R+.5*G+.15*B)/255*a,rojo=letras&&a>.6&&R>120&&G<110&&B<100;
    o.push({x:i,y,c:rojo?WORD[(i+y*3)%8]:RAMP[Math.max(0,Math.min(11,Math.floor(Math.pow(l,.6)*12.5)))],k:hex(R,G,B)});
  }
  return o;
}
/* El contorno oscuro no se pinta: se recortan los márgenes que deja */
function icono(k,w,h,lleno=1){
  let m=self.iconos[k].map(r=>[...r].map(q=>PXC[q]?q:'.').join('')).filter(r=>/[^.]/.test(r));
  const a=Math.min(...m.map(r=>r.search(/[^.]/))),b=Math.max(...m.map(r=>r.search(/\.*$/)));m=m.map(r=>r.slice(a,b));
  const mw=b-a,mh=m.length,u=12,c=lienzo(w*u,Math.round(h*1.7*u)),x=c.getContext('2d'),s=Math.min(c.width/mw,c.height/mh)*lleno,dx=(c.width-mw*s)/2,dy=(c.height-mh*s)/2;
  m.forEach((r,y)=>[...r].forEach((q,i)=>{if(q!=='.'){x.fillStyle='#'+PXC[q];x.fillRect(dx+i*s,dy+y*s,s+.6,s+.6)}}));
  return signos(c,w,h);
}

/* ---- Dibujos sueltos ---- */
function prepara(c,k,px,w){
  const cw=px/w,ch=cw*1.7,h=Math.round(px/ch),D=Math.max(2,Math.min(4,devicePixelRatio||1)),L=icono(k,w,h),g=c.getContext('2d');
  c.width=px*D;c.height=h*ch*D;c.style.width=px+'px';c.style.height=h*ch+'px';g.scale(D,D);g.font=`700 ${ch}px ${MONO}`;g.textAlign='center';g.textBaseline='middle';
  const pon=(p,x=0,y=0)=>{g.fillStyle=p.k;
    if(px<60){g.globalAlpha=.42;g.fillRect(p.x*cw,p.y*ch,cw+.2,ch+.2);g.globalAlpha=1} // en pequeño, algo de cuerpo para que se reconozca la figura
    g.fillText(p.c,(p.x+.5)*cw+x,(p.y+.5)*ch+y)};
  return {g,L,pon,h:h*ch};
}
const memo={};
function ficha(k,px=54,w=20,pad=5){
  const id=[k,px,w].join();
  if(!memo[id]){const c=document.createElement('canvas'),r=prepara(c,k,px-pad*2,w);r.L.forEach(p=>r.pon(p));memo[id]=`<img src="${c.toDataURL()}" width="${px-pad*2}" height="${r.h}" alt="" draggable="false">`}
  return `<span class="asc" style="width:${px}px;height:${px}px" aria-hidden="true">${memo[id]}</span>`;
}
/* Las letras llegan volando y forman el dibujo */
function vuela(el,k,px,w){
  const c=document.createElement('canvas'),{g,L,pon,h}=prepara(c,k,px,w);el.replaceChildren(c);
  if(quieto()){L.forEach(p=>pon(p));return}
  L.forEach(p=>{p.d=Math.random()*.4;p.a=(Math.random()-.5)*px*1.6;p.b=(Math.random()-.5)*px*1.6});
  const t0=performance.now();(function f(n){const T=(n-t0)/1100;g.clearRect(0,0,px,h);
    for(const p of L){const q=1-Math.pow(1-Math.max(0,Math.min(1,(T-p.d)/.6)),3);if(q)pon(p,(1-q)*p.a,(1-q)*p.b)}
    if(T<1&&c.isConnected)requestAnimationFrame(f)})(t0);
}

/* ---- Puertas de Monkey (Pedro, 16/12): paisaje de fondo en pantallas anchas, dibujo suelto en el móvil ---- */
const ancha=matchMedia('(min-width:640px)'),dia=matchMedia('(prefers-color-scheme:light)');
const llama=(x,t,cx,base,H0,W0)=>[[1,'#d8321f'],[.76,'#fa821e'],[.52,'#ffc93c'],[.27,'#fff6dc']].forEach(([e,c])=>{
  const s=Math.sin(t*3)*W0*.1,H=H0*(1+Math.sin(t*5)*.04)*e,W=W0*e,X=cx,y=q=>base-H*q,b=(...p)=>x.bezierCurveTo(X+p[0],y(p[1]),X+p[2],y(p[3]),X+p[4],y(p[5]));
  x.fillStyle=c;x.beginPath();x.moveTo(X+s*1.5,y(1));b(s+W*.06,.8,W*.3,.66,W*.36,.52);b(W*.4,.58,W*.4,.64,W*.37,.72);b(W*.56,.54,W*.58,.3,W*.44,.14);b(W*.34,.03,W*.16,0,0,0);
  b(-W*.3,0,-W*.52,.14,-W*.5,.34);b(-W*.48,.52,-W*.2,.62,-W*.14,.78);b(-W*.1,.86,s-W*.02,.94,s*1.5,1);x.fill()});
function balanza(x,t){
  const r=(c,...q)=>{x.fillStyle=c;x.fillRect(...q)},a=Math.sin(t*1.5)*.13,p=s=>[50+s*39*Math.cos(a),25+s*39*Math.sin(a)];
  r('#d9a93a',46,18,8,68);r('#b4832a',24,86,52,8);r('#b4832a',34,79,32,8);x.fillStyle='#ffe08a';x.beginPath();x.arc(50,13,8,0,7);x.fill();
  x.lineCap='round';x.strokeStyle='#f0c552';x.lineWidth=7;x.beginPath();x.moveTo(...p(-1));x.lineTo(...p(1));x.stroke();
  for(const [X,Y] of [p(-1),p(1)]){x.strokeStyle='#9c8a5a';x.lineWidth=3;x.beginPath();x.moveTo(X-11,Y+32);x.lineTo(X,Y);x.lineTo(X+11,Y+32);x.stroke();x.fillStyle='#ffd766';x.beginPath();x.arc(X,Y+32,15,0,Math.PI);x.fill()}
}
function bloque(x,t,X,Y,w,h,c,nx,ny,n){
  x.fillStyle=c;x.fillRect(X,Y,w,h);const a=w/(nx*2+1),b=h/(ny*2+1);
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){x.fillStyle=(i*7+j*5+n+Math.floor(t*2.2)*(i+j*2+1))%4?'#ffd766':'#2b4a58';x.fillRect(X+a*(1+2*i),Y+b*(1+2*j),a*1.15,b*1.1)}
}
// [suelto (100 x 100), paisaje (W x 100)] de Bomberil, Legislación y Edificaciones; t mueve el dibujo
const PUERTA=[null,
  [(x,t)=>llama(x,t,50,98,97,80),(x,t,W)=>{for(let i=0;i<11;i++)llama(x,t+i*1.7,i*W/10,108,52+38*Math.abs(Math.sin(i*2.3+.6)),W/6.2)}],
  [balanza,(x,t,W)=>{const r=(c,...q)=>{x.fillStyle=c;x.fillRect(...q)};for(const i of [0,1,7,8]){const X=W*(.06+i*.115);r('#8d8468',X,26,W*.06,66);r('#cdbf95',X+W*.012,26,W*.018,66);r('#cdbf95',X-W*.012,20,W*.084,6)}
    r('#b5a77c',0,92,W,9);r('#b5a77c',0,12,W,7);x.translate(W*.52-50,2);x.scale(1,.95);balanza(x,t)}],
  [(x,t)=>{bloque(x,t,9.5,38,33.3,56,'#7d8f9b',2,3,1);bloque(x,t,42.8,8,47.6,86,'#a9bcc6',2,5,2);x.fillStyle='#d3e0e6';x.fillRect(39,5,52,5);x.fillRect(8,35,34,4);x.fillStyle='#5d6f7a';x.fillRect(3,94,94,5)},
    (x,t,W)=>[46,70,38,86,58,76,42,64,90,52].forEach((h,i)=>bloque(x,t,i*W/10,102-h,W/10-2,h,i%2?'#8fa3ae':'#6c7f8a',2,Math.round(h/13),i))]];
function puerta(cv,t=.35){
  const lejos=ancha.matches,[px,alto,w]=lejos?[290,112,58]:[72,72,19],cw=px/w,ch=cw*1.7,h=Math.round(alto/ch),D=Math.min(3,devicePixelRatio||1),u=lejos?8:4;
  const tema=document.documentElement.dataset.theme,claro=tema?tema==='light':dia.matches,s=lienzo(w*u,Math.round(h*1.7*u)),x=s.getContext('2d'),k=lejos?s.height/100:Math.min(s.width,s.height)/100;
  if(!lejos)x.translate((s.width-100*k)/2,(s.height-100*k)/2);x.scale(k,k);PUERTA[cv.dataset.puerta][+lejos](x,t,s.width/k);
  cv.width=px*D;cv.height=h*ch*D;cv.style.width=px+'px';cv.style.height=h*ch+'px';
  const g=cv.getContext('2d');g.scale(D,D);g.font=`700 ${ch}px ${MONO}`;g.textAlign='center';g.textBaseline='middle';
  for(const p of signos(s,w,h)){
    let c=p.k;if(claro){const [R,G,B]=[1,2,3].map(i=>parseInt(c[i],16)*17),q=.98-.42*(.35*R+.5*G+.15*B)/255;c=`rgb(${R*q|0},${G*q*.86|0},${B*q*.8|0})`}
    g.fillStyle=c;if(!lejos){g.globalAlpha=.3;g.fillRect(p.x*cw,p.y*ch,cw+.2,ch+.2)}g.globalAlpha=lejos?.8:1;g.fillText(p.c,(p.x+.5)*cw,(p.y+.5)*ch)}
}
/* Pinta las puertas que haya en «el» y las mueve: con ratón, mientras el cursor está encima; en el móvil, siempre que se vean */
function puertas(el){
  const raton=matchMedia('(hover:hover)').matches;
  for(const cv of el.querySelectorAll('canvas[data-puerta]')){const b=cv.closest('button'),sola=!raton&&!b.disabled&&!quieto();let r=0,t=.35,u=0;
    // en el móvil el tiempo sale del reloj: si la pantalla se vuelve a pintar, el dibujo sigue donde iba
    puerta(cv,sola?performance.now()/1000:t);
    const anda=n=>{if(!cv.isConnected)return;if(n-u>(sola?110:50)){t=sola?n/1000:t+Math.min(.1,(n-u)/1000);u=n;if(!sola||enPantalla(cv))puerta(cv,t)}r=requestAnimationFrame(anda)};
    if(sola)r=requestAnimationFrame(anda);
    else if(!b.disabled&&raton){b.onpointerenter=()=>{if(quieto()||r)return;u=performance.now();r=requestAnimationFrame(anda)};b.onpointerleave=()=>{cancelAnimationFrame(r);r=0}}}
}
const enPantalla=c=>{const q=c.getBoundingClientRect();return q.height>0&&q.bottom>0&&q.top<innerHeight};
const repinta=()=>document.querySelectorAll('canvas[data-puerta]').forEach(c=>puerta(c));
for(const q of [ancha,dia])q.addEventListener('change',repinta);
new MutationObserver(repinta).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});

/* ---- La tirada ---- */
const TR=33,RX=[24,47,70],RW=21,RY=9,RH=13,GW=64,GH=36; // medidas en signos: camión, ventanas de los rodillos y premio
function camion(a,luz){
  const u=8,c=lienzo(N*u,Math.round(TR*1.7*u)),x=c.getContext('2d');x.scale(u,u);
  const b=(f,X,Y,w,h,r=0)=>{x.fillStyle=f;x.beginPath();x.roundRect?x.roundRect(X,Y,w,h,r):x.rect(X,Y,w,h);x.fill()},o=(f,X,Y,r)=>{x.fillStyle=f;x.beginPath();x.arc(X,Y,r,0,7);x.fill()};
  b('#c8c8c8',15,5,80,1.6);b('#c8c8c8',15,9.2,80,1.6);for(let i=17;i<95;i+=5)b('#8c8c8c',i,6,1.2,4);
  b(luz?'#4aa0ff':'#24466e',6,8.5,5,4,[2,0,0,0]);b(luz?'#7a1c14':'#ff4a3d',11,8.5,5,4,[0,2,0,0]);
  b('#e8392c',21,12,74,33,1);b('#e8392c',1,12.5,19.4,32.5,[8,0,0,1]);b('#ff7a66',22,12,72,1.7);b('#a8261c',1,42.5,94,2.6);
  b('#9fd4ee',4,16.5,13,11.5,[5,0,0,0]);o('#6b3d1e',11.5,22,4);o('#f5c4a0',10.6,23.4,3);b('#ffd23c',7.6,18,8,2.4,1);b('#23376e',8,26,7,2.2,1);
  b('#fffaf0',1,39,94,2.2);b('#ffe27a',.6,35,2.6,3);b('#ff9a8f',93,34,2,3);
  for(const X of [11,57,80]){o('#0f1515',X,46,7.4);o('#7d7d7d',X,47,6);o('#0f1515',X,47,4.4);x.strokeStyle='#e2e2e2';x.lineWidth=1.3;
    for(let i=0;i<3;i++){const q=a+i*Math.PI/3,s=4*Math.sin(q),t=4*Math.cos(q);x.beginPath();x.moveTo(X-t,47-s);x.lineTo(X+t,47+s);x.stroke()}}
  return signos(c,N,TR,true).filter(p=>!RX.some(X=>p.x>=X&&p.x<X+RW&&p.y>=RY&&p.y<RY+RH));
}
function rotulo(t){
  const u=8,h=13,c=lienzo(N*u,Math.round(h*1.7*u)),x=c.getContext('2d');let f=c.height*1.28;
  const letra=()=>x.font=`800 ${f}px "Barlow Condensed","Arial Narrow",sans-serif`;letra();
  const w=x.measureText(t).width;if(w>c.width*.92){f*=c.width*.92/w;letra()}
  x.textAlign='center';x.fillStyle='#ffd23c';x.fillText(t,c.width/2,c.height/2+f*.35);
  return signos(c,N,h);
}
const FRIO=['#333','#444','#555','#666','#777'],VIVO=['#411','#611','#821','#a21','#c31','#d41','#e61','#f81','#f92','#fb3','#fc4','#fd6','#fe9'];
/* on: {tic, para} para el sonido y la vibración. tirar(fin, premio) se cumple cuando termina la animación. */
function maquina(cv,on){
  const vista=cv.getContext('2d'),capa=lienzo(1,1),gf=capa.getContext('2d'),quiet=quieto(),K=Object.keys(self.iconos),azar=()=>K[Math.random()*K.length|0],peq={};
  let g=vista,cw,ch,cols,rows,ox,titY,camY,atlas,ag,hueco,fuego,camiones,titulo,st='espera',t0=0,fuerza=.8,meta=.8,vuelo=null,fin=null,ultimo=0,cuadro=0;
  let R=['llama','chulito','maza'].map(k=>({tira:[k],pos:0}));
  function mide(){
    const W=innerWidth,H=innerHeight,D=Math.min(devicePixelRatio||1,2.5);
    cw=Math.max(2,Math.round(Math.min(W/N,H/110,5.4)*D));ch=Math.round(cw*1.7);cv.width=capa.width=W*D;cv.height=capa.height=H*D;
    cols=Math.ceil(cv.width/cw);rows=Math.ceil(cv.height/ch);ox=Math.floor((cols-N)/2);
    const arriba=Math.ceil(20*D/ch),libre=Math.max(0,rows-Math.ceil(190*D/ch)-arriba-46);titY=arriba+Math.round(libre*.4);camY=titY+14+Math.round(libre*.2);
    atlas=lienzo(2048,2048);ag=atlas.getContext('2d');ag.textAlign='center';ag.textBaseline='middle';ag.font=`700 ${ch*.98}px ${MONO}`;hueco=new Map();fuego=new Float32Array(cols*(rows+1));
  }
  /* Cada signo de cada color se dibuja una vez en el atlas y luego se copia */
  function put(x,y,c,col){
    if(c===' '||x<0||y<0||x>=cols||y>=rows)return;
    const k=c+col,n=Math.floor(2048/cw);let i=hueco.get(k);
    if(i===undefined){
      if(hueco.size>=n*Math.floor(2048/ch)){hueco.clear();ag.clearRect(0,0,2048,2048)}
      i=hueco.size;hueco.set(k,i);const X=i%n*cw,Y=Math.floor(i/n)*ch;ag.save();ag.beginPath();ag.rect(X,Y,cw,ch);ag.clip();ag.fillStyle=col;ag.fillText(c,X+cw/2,Y+ch/2);ag.restore();
    }
    g.drawImage(atlas,i%n*cw,Math.floor(i/n)*ch,cw,ch,x*cw,y*ch,cw,ch);
  }
  const borra=(x,y,w,h)=>{g.fillStyle='#0f1515';g.fillRect(x*cw,y*ch,w*cw,h*ch)};
  function arde(pinta){
    const base=rows-1,alto=Math.min(rows*.5,60);fuerza+=(meta-fuerza)*.07;
    for(let x=0;x<cols;x++)fuego[base*cols+x]=fuerza<.03?0:Math.min(1,fuerza*(.75+.5*Math.random()));
    const baja=1.9/(alto*Math.max(.25,fuerza)),top=Math.max(1,Math.floor(rows-alto*1.6));
    for(let y=top;y<=base;y++)for(let x=0;x<cols;x++){const v=fuego[y*cols+x];fuego[(y-1)*cols+Math.min(cols-1,Math.max(0,x+(Math.random()*3|0)-1))]=Math.max(0,v-Math.random()*baja)}
    if(pinta)for(let y=top;y<rows;y++)for(let x=0;x<cols;x++){const v=fuego[y*cols+x];if(v>=.07)put(x,y,FIRE[Math.min(14,v*15|0)],meta?VIVO[Math.min(12,v*13|0)]:FRIO[Math.min(4,v*6|0)])}
  }
  function pintaCamion(now){
    const gira=st==='gira',dy=gira&&cuadro%4<2?-1:0;borra(ox+2,camY+7+dy,N-3,20);
    for(const p of camiones[gira?cuadro%6:0])put(ox+p.x,camY+p.y+dy,p.c,p.k);
    R.forEach((r,i)=>{
      borra(ox+RX[i],camY+RY+dy,RW,RH);
      if(gira&&!r.at){
        const q=Math.min(1,(now-t0)/r.dur),antes=Math.round(r.pos);r.pos=(1-Math.pow(1-q,r.n===40?3.4:2.4))*r.n;
        if(Math.round(r.pos)!==antes)on.tic();if(q===1){r.at=now;on.para()}
      }
      const off=Math.round(r.pos*RH),a=Math.floor(off/RH),m=off%RH;
      for(const [k,d] of [[r.tira[a],-m],[r.tira[a+1],RH-m]])if(k)for(const p of peq[k]){const y=p.y+d;if(y>=0&&y<RH)put(ox+RX[i]+p.x,camY+RY+y+dy,p.c,r.at&&now-r.at<130?'#fff':p.k)}
    });
    if(gira&&R.every(r=>r.at)&&now-R[2].at>450)acaba();
  }
  function acaba(){
    const {k,nombre,ok}=fin;if(!nombre){meta=0;st='fin';ok();return}
    titulo=rotulo(nombre);meta=1;st='vuela';ok();
    const A=camiones[0].concat(RX.flatMap(X=>peq[k].map(p=>({...p,x:p.x+X,y:p.y+RY}))));
    vuelo={t:performance.now(),p:icono(k,GW,GH,.92).map((b,i)=>({a:A[(i*7919)%A.length],b,d:Math.random()*.35,s:(Math.random()-.5)*36}))};
  }
  function dibuja(now){
    if(quiet||cuadro%2){g=gf;borra(0,0,cols,rows);arde(true);g=vista} // el fuego, a la mitad de fotogramas
    g.drawImage(capa,0,0);
    const brillo=(now/16)%260-20;
    for(const p of titulo)put(ox+p.x,titY+p.y,p.c,!quiet&&Math.abs(p.x-p.y-brillo)<4?'#fff':p.k);
    if(!vuelo){pintaCamion(now);return}
    const T=quiet?1:Math.min(1,(now-vuelo.t)/1500);if(T===1){st='fin';for(const {b} of vuelo.p)borra(ox+14+b.x,camY+b.y-1,5,3)}
    for(const {a,b,d,s} of vuelo.p){let q=Math.max(0,Math.min(1,(T-d)/.65));q=q*q*(3-2*q);const w=Math.sin(q*Math.PI)*s,ya=q>=.5;
      put(Math.round(ox+a.x+(b.x+16-a.x)*q+w),Math.round(camY+a.y+(b.y-a.y)*q-Math.abs(w)*.4),ya?b.c:a.c,!ya?a.k:!quiet&&T===1&&Math.abs(b.x-b.y-brillo)<3?'#fff':b.k)}
  }
  function bucle(now){
    if(!cv.isConnected){removeEventListener('resize',cambia);return}
    if(!quiet)requestAnimationFrame(bucle);
    if(!quiet&&(document.hidden||now-ultimo<(st==='vuela'?30:48)))return;
    ultimo=now;cuadro++;dibuja(now);
  }
  const quietoYa=()=>{for(let i=0;i<70;i++)arde(false);bucle(performance.now())}; // sin movimiento: una sola imagen
  const cambia=()=>{mide();if(quiet)quietoYa()};
  const espera=document.fonts?Promise.race([document.fonts.load('800 40px "Barlow Condensed"'),new Promise(r=>setTimeout(r,1500))]).catch(()=>{}):Promise.resolve();
  const lista=espera.then(()=>{
    K.forEach(k=>peq[k]=icono(k,RW,RH,.86));camiones=[0,1,2,3,4,5].map(i=>camion(-i*Math.PI/9,i<3));titulo=rotulo('TIRADA');
    mide();addEventListener('resize',cambia);if(quiet)quietoYa();else requestAnimationFrame(bucle)});
  return {tirar:(f,nombre)=>lista.then(()=>new Promise(ok=>{
    const tensa=f[0]===f[1];
    R=f.map((k,i)=>{const n=[14,22,tensa?40:30][i];return {n,dur:[1300,2000,tensa?4300:2700][i],pos:quiet?n:0,at:quiet?1:0,tira:[R[i].tira[0],...Array.from({length:n-1},azar),k]}});
    fin={k:f[0],nombre,ok};st='gira';meta=.95;t0=performance.now();if(quiet){acaba();quietoYa()}}))};
}
return self})();
