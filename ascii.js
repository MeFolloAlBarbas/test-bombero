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
/* Cada letra se elige por su forma (6 zonas), no solo por la luz (Pedro, 23/12) */
const LETRAS=" .,:;'`-_=~+*/\\|()<>^!il?rcvxzsoeanuXYUJCLTQ0OZmwqpdbkh#MW&8%B@$";
const lim=(v,a=0,b=1)=>v<a?a:v>b?b:v,suave=(a,b,v)=>{v=lim((v-a)/(b-a));return v*v*(3-2*v)};
/* Cuánta tinta deja cada letra en cada una de sus 6 zonas (2 x 3) */
let formas;
function mideLetras(){
  const w=20,h=34,c=lienzo(w,h),x=c.getContext('2d',{willReadFrequently:true});x.font=`700 ${h}px ${MONO}`;x.textAlign='center';x.textBaseline='middle';
  formas=[...LETRAS].map(l=>{x.clearRect(0,0,w,h);x.fillStyle='#fff';x.fillText(l,w/2,h/2);const d=x.getImageData(0,0,w,h).data,v=[0,0,0,0,0,0];
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)v[Math.min(2,j*3/h|0)*2+(i<w/2?0:1)]+=d[(j*w+i)*4+3];return v});
  const M=Math.max(...formas.flat());formas=formas.map(v=>v.map(q=>q/M));
}
const cual=new Map();
function letra(v){
  let k=0;for(const q of v)k=k*7+Math.round(q*6);let r=cual.get(k);
  if(r===undefined){let m=1e9;formas.forEach((f,i)=>{let d=0;for(let j=0;j<6;j++)d+=(f[j]-v[j])**2;if(d<m){m=d;r=i}});cual.set(k,r)}
  return LETRAS[r];
}
/* Ruido para el fuego */
const R=new Float32Array(65536);for(let i=0,s=7;i<65536;i++){s=(s*1103515245+12345)&0x7fffffff;R[i]=(s>>8&65535)/65535}
const ruido=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);const q=(m,n)=>R[(m&255)+((n&255)<<8)];
  return (q(i,j)*(1-a)+q(i+1,j)*a)*(1-b)+(q(i,j+1)*(1-a)+q(i+1,j+1)*a)*b};
const PAL=[[0,52,20,14],[.18,112,38,22],[.4,178,76,36],[.62,216,128,62],[.82,236,190,124],[1,250,236,208]];
function tono(v){for(let i=1;i<PAL.length;i++)if(v<=PAL[i][0]){const a=PAL[i-1],b=PAL[i],q=(v-a[0])/(b[0]-a[0]);return [1,2,3].map(j=>a[j]+(b[j]-a[j])*q)}return PAL[5].slice(1)}
const TONOS=Array.from({length:256},(_,i)=>tono(i/255));
/* La silueta de la llama de siempre, por capas; el ruido la deforma hacia arriba y el calor le da el color */
const LL=[[1,.3],[.86,.42],[.7,.56],[.54,.72],[.36,.88],[.2,1]];
function lengua(x,X0,base,H0,W0,t){
  for(const [e,v] of LL){const s=Math.sin(t*2.6)*W0*.08,H=H0*(e*.94+.06),W=W0*e,y=q=>base-H*q,b=(...p)=>x.bezierCurveTo(X0+p[0],y(p[1]),X0+p[2],y(p[3]),X0+p[4],y(p[5]));
    x.fillStyle=`rgb(${v*255|0},0,0)`;x.beginPath();x.moveTo(X0+s*1.5,y(1));b(s+W*.06,.8,W*.3,.66,W*.36,.52);b(W*.4,.58,W*.4,.64,W*.37,.76);b(W*.56,.54,W*.58,.3,W*.44,.14);b(W*.34,.03,W*.16,0,0,0);
    b(-W*.3,0,-W*.52,.14,-W*.5,.34);b(-W*.48,.52,-W*.2,.62,-W*.14,.78);b(-W*.1,.86,s-W*.02,.94,s*1.5,1);x.fill()}
}
/* W = ancho con alto 100 */
function fuego(x,t,W,sola){
  const n=100,m=Math.round(W),c=lienzo(m,n),g=c.getContext('2d',{willReadFrequently:true});g.globalCompositeOperation='lighten';
  if(sola)lengua(g,50,99,99,66,t);
  else for(let i=0;i<13;i++)lengua(g,(i+.2)*W/12.4,112,60+46*Math.abs(Math.sin(i*2.3+.6))+5*Math.sin(t*1.8+i*2),W/(6.4+i%3),t+i*1.7);
  const I=g.getImageData(0,0,m,n),e=I.data,O=g.createImageData(m,n),d=O.data;
  for(let j=0;j<n;j++){const v=1-j/n;for(let i=0;i<m;i++){
    const a=ruido(i*.055+9,j*.034+t*1.9)-.5,b=ruido(i*.13+40,j*.055+t*3.2)-.5,X=Math.round(lim(i+(a*17+b*7)*Math.min(1,v*1.8),0,m-1)),Y=Math.round(lim(j+(b*13)*v,0,n-1)),k=e[(Y*m+X)*4]/255;if(k<.05)continue;
    const hilo=ruido(i*.17+a*3,j*.045+t*2.6),f=lim(k*(.74+.42*hilo)+a*.16),q=(j*m+i)*4,C=TONOS[f*255|0],o=.42+.58*lim(hilo*1.5-.1);
    d[q]=C[0];d[q+1]=C[1];d[q+2]=C[2];d[q+3]=255*suave(.05,.3,k)*o}}
  g.putImageData(O,0,0);x.drawImage(c,0,0,W,100);
  for(let i=0;i<(sola?7:26);i++){const vida=(t*(.22+.2*R[i*7])+R[i*13])%1,X=W*(sola?.25+.5*R[i*31]:R[i*31])+Math.sin(t*2+i)*4,Y=(sola?50:62)-vida*(sola?50:64);
    x.fillStyle=`rgba(255,${200-vida*110|0},80,${1-vida*.8})`;x.beginPath();x.arc(X,Y,1.9,0,7);x.fill()}
}
const lineal=(x,a,b,...p)=>{const g=x.createLinearGradient(...a,...b);p.forEach(([q,c])=>g.addColorStop(q,c));return g};
/* Balanza de oro que gira sobre su eje y oscila */
function balanza(x,t){
  const oro=(a,b)=>lineal(x,a,b,[0,'#4f3d22'],[.28,'#efe2bd'],[.5,'#b99a5c'],[1,'#43341e']),giro=.35+Math.sin(t*.6)*.5,a=Math.sin(t*1.3)*.13,C=Math.cos(giro);
  const brazo=s=>[50+s*39*C*Math.cos(a),22+s*39*Math.sin(a)],plato=s=>{const [X,Y]=brazo(s),z=s*Math.sin(giro),r=15.5*(1+z*.16),y=Y+34+z*3;
    x.strokeStyle='#a8946a';x.lineWidth=1.7;for(const q of [-1,0,1]){x.beginPath();x.moveTo(X,Y);x.lineTo(X+q*r*.94,y);x.stroke()}
    x.fillStyle=oro([X-r,0],[X+r,0]);x.beginPath();x.ellipse(X,y,r,r*.68,0,0,Math.PI);x.fill();x.fillStyle='#675230';x.beginPath();x.ellipse(X,y,r,r*.24,0,0,7);x.fill();x.strokeStyle='#e2d3a8';x.lineWidth=1.6;x.stroke()};
  const lejos=Math.sin(giro)>0?-1:1;plato(lejos);
  x.fillStyle=oro([22,0],[78,0]);x.beginPath();x.ellipse(50,93,28,5.5,0,0,7);x.fill();x.beginPath();x.moveTo(32,90);x.quadraticCurveTo(46,87,46.5,76);x.lineTo(53.5,76);x.quadraticCurveTo(54,87,68,90);x.fill();
  x.fillStyle=oro([45,0],[55,0]);x.fillRect(46.8,20,6.4,60);x.beginPath();x.ellipse(50,57,6.5,4.5,0,0,7);x.fill();x.beginPath();x.ellipse(50,35,5,3,0,0,7);x.fill();
  const p=brazo(-1),q=brazo(1);x.lineCap='round';x.strokeStyle='#6b5633';x.lineWidth=6;x.beginPath();x.moveTo(...p);x.quadraticCurveTo(50,14,...q);x.stroke();x.strokeStyle='#e6d6a8';x.lineWidth=2.6;x.beginPath();x.moveTo(p[0],p[1]-1);x.quadraticCurveTo(50,12.6,q[0],q[1]-1);x.stroke();
  const e=x.createRadialGradient(48,9,.5,50,11,7);e.addColorStop(0,'#f8f1dc');e.addColorStop(.5,'#bfa264');e.addColorStop(1,'#4f3d22');x.fillStyle=e;x.beginPath();x.arc(50,11,6.5,0,7);x.fill();
  plato(-lejos);
}
/* Sala con columnas que se alejan, luz que entra y la balanza delante */
function templo(x,t,W){
  const cx=W*.55,cy=46;
  x.fillStyle=lineal(x,[0,70],[0,100],[0,'rgba(90,76,48,.15)'],[1,'rgba(170,145,92,.75)']);x.fillRect(0,72,W,28);
  for(const z of [4.2,3,2.15,1.55,1.12])for(const s of [-1,1]){
    const e=1/z,X=cx+s*W*.56*e,an=30*e,arr=cy-50*e*1.05,ab=cy+50*e*1.05,l=.35+.65*suave(4.6,1,z),c=(r,g,b)=>`rgb(${r*l|0},${g*l|0},${b*l|0})`;
    x.fillStyle=lineal(x,[X-an/2,0],[X+an/2,0],[0,c(74,62,42)],[s<0?.72:.28,c(255,240,200)],[1,c(84,70,46)]);x.fillRect(X-an/2,arr,an,ab-arr);
    x.fillStyle=`rgba(30,24,14,${.55*l})`;for(let i=1;i<5;i++)x.fillRect(X-an/2+an*i/5-an*.025,arr+9*e,an*.05,ab-arr-18*e);
    x.fillStyle=c(238,216,164);x.fillRect(X-an*.66,arr,an*1.32,6*e);x.fillRect(X-an*.66,ab-6*e,an*1.32,6*e)}
  const l=x.createRadialGradient(cx,40,2,cx,44,46);l.addColorStop(0,`rgba(255,226,150,${.2+.04*Math.sin(t)})`);l.addColorStop(1,'rgba(255,226,150,0)');x.fillStyle=l;x.fillRect(cx-50,0,100,100);
  x.save();x.translate(cx-47,3);x.scale(.94,.94);balanza(x,t);x.restore();
}
/* Edificio de dos caras: la de la izquierda en sombra, la de la derecha con luz */
function torre(x,t,X,base,an,al,pisos,nx,n,l=1,fr=.36){
  const m=X+an*fr,f=an*.13,arr=base-al,c=(r,g,b)=>`rgb(${r*l|0},${g*l|0},${b*l|0})`,cara=(x0,x1,y0,y1,col)=>{x.fillStyle=col;x.beginPath();x.moveTo(x0,y0);x.lineTo(x1,y1);x.lineTo(x1,base);x.lineTo(x0,base);x.fill()};
  cara(X,m,arr+f,arr,lineal(x,[0,arr],[0,base],[0,c(76,90,101)],[1,c(36,45,54)]));cara(m,X+an,arr,arr+f*1.5,lineal(x,[0,arr],[0,base],[0,c(176,189,198)],[1,c(94,108,118)]));
  const vent=(x0,x1,y0,y1,k,q)=>{const a=(x1-x0)/(k*2+1);for(let i=0;i<k;i++)for(let j=0;j<pisos;j++){const u=a*(1+2*i),yy=y0+(y1-y0)*(u/(x1-x0)),h=(base-yy)/(pisos*2+1),s=R[(i*31+j*57+n*101+q)&65535],on=s>.62?(Math.sin(t*.5+s*60)>-.88):Math.sin(t*.4+s*90)>.8;
    x.fillStyle=on?`rgb(${232*(.6+l*.4)|0},${(186+s*22)*(.6+l*.4)|0},${(126+s*30)*(.6+l*.4)|0})`:c(34,40,45);x.fillRect(x0+u,yy+h*(1+2*j),a*1.1,h*1.15)}};
  vent(X,m,arr+f,arr,Math.max(1,nx-1),9);vent(m,X+an,arr,arr+f*1.5,nx,0);
  x.strokeStyle=c(214,217,215);x.lineWidth=1.3;x.beginPath();x.moveTo(m,base);x.lineTo(m,arr);x.lineTo(X+an,arr+f*1.5);x.stroke();
}
function edificio(x,t){torre(x,t,24,97,62,84,8,3,3,1,.38);torre(x,t,4,97,34,40,4,2,8,.8,.4);x.fillStyle='#70777a';x.fillRect(1,95,98,4)}
function ciudad(x,t,W){
  const lx=W*.7;x.fillStyle='#ece8da';x.beginPath();x.arc(lx,17,13,.5,Math.PI*2-1.2);x.arc(lx+7,14,11.5,Math.PI*2-1.75,.95,true);x.fill();
  for(let i=0;i<26;i++){const s=R[i*17+5];x.fillStyle=`rgba(200,224,236,${.35+.6*Math.abs(Math.sin(t*.7+i*2))})`;x.fillRect(W*R[i*41+2],44*s,1.3,1.6)}
  for(let i=0;i<15;i++){const h=24+30*R[i*23+4],X=i*W/15;x.fillStyle=lineal(x,[0,100-h],[0,100],[0,'#444d52'],[1,'#282e32']);x.fillRect(X,100-h,W/15+.5,h);x.fillStyle='#857a5e';for(let j=0;j<5;j++)if(R[i*9+j*71]>.45)x.fillRect(X+3+R[i+j*5]*9,100-h+5+j*8,1.8,2.4)}
  [[.02,.13,56,6,2],[.88,.12,60,6,2],[.27,.12,66,7,2],[.62,.13,50,5,2],[.13,.15,78,8,3],[.75,.14,68,7,3],[.41,.19,88,9,3]].forEach(([a,b,h,p,k],i)=>{torre(x,t,W*a,101,W*b,h,p,k,i+3,i<4?.62:i<6?.85:1.04)});
}
// [suelto (100 x 100), paisaje (W x 100)] de Bomberil, Legislación y Edificaciones; t mueve el dibujo
const PUERTA=[null,[(x,t)=>fuego(x,t,100,1),(x,t,W)=>fuego(x,t,W)],[balanza,templo],[edificio,ciudad]];
function puerta(cv,t=.35){
  if(!formas)mideLetras();
  const lejos=ancha.matches,o=lejos?{px:290,alto:112,w:78}:{px:72,alto:72,w:28},tema=document.documentElement.dataset.theme,claro=tema?tema==='light':dia.matches;
  const cw=o.px/o.w,ch=cw*1.7,h=Math.round(o.alto/ch),SW=o.w*4,SH=h*6,D=Math.min(3,devicePixelRatio||1);
  const s=cv._s?.width===SW&&cv._s.height===SH?cv._s:cv._s=lienzo(SW,SH),x=s.getContext('2d',{willReadFrequently:true});x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,SW,SH);
  // el lienzo de origen no es cuadrado (4 x 6 puntos por letra de 1 x 1,7): se corrige en la escala
  const W=o.px/(h*ch)*100,ex=SW/W,ey=SH/100;x.scale(ex,ey);if(!lejos){const k=Math.min(1,W/100);x.translate((W-100*k)/2,(100-100*k)/2);x.scale(k,k)}
  PUERTA[cv.dataset.puerta][+lejos](x,t,W);
  const pw=Math.round(o.px*D),ph=Math.round(h*ch*D);if(cv.width!==pw||cv.height!==ph){cv.width=pw;cv.height=ph;cv.style.width=o.px+'px';cv.style.height=h*ch+'px'}
  const g=cv.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,pw,ph);g.setTransform(D,0,0,D,0,0);
  g.globalAlpha=claro?.2:.3;g.imageSmoothingEnabled=true;g.drawImage(s,0,0,o.px,h*ch);g.globalAlpha=1;
  g.font=`700 ${ch*1.04}px ${MONO}`;g.textAlign='center';g.textBaseline='middle';
  const d=x.getImageData(0,0,SW,SH).data,v=[0,0,0,0,0,0];
  for(let j=0;j<h;j++)for(let i=0;i<o.w;i++){
    let r=0,G=0,b=0,A=0,mx=0;v.fill(0);
    for(let y=0;y<6;y++)for(let q=0;q<4;q++){const p=((j*6+y)*SW+i*4+q)*4,a=d[p+3]/255;if(!a)continue;r+=d[p]*a;G+=d[p+1]*a;b+=d[p+2]*a;A+=a;v[(y>>1)*2+(q>>1)]+=(.35*d[p]+.5*d[p+1]+.15*d[p+2])/255*a/4}
    if(A<1.5)continue;r/=A;G/=A;b/=A;
    for(let k=0;k<6;k++){v[k]=Math.pow(v[k],.8);if(v[k]>mx)mx=v[k]}
    // realza el borde dentro de la letra: la zona oscura se vacía y la clara se llena
    if(mx>.05)for(let k=0;k<6;k++)v[k]=mx*Math.pow(v[k]/mx,1.7);
    const c=letra(v);if(c===' ')continue;
    if(claro){const l=(.35*r+.5*G+.15*b)/255,q=.92-.5*l;r*=q;G*=q*.86;b*=q*.8}
    else{const m=Math.max(r,G,b,1),q=Math.pow(255/m,.24);r=Math.min(255,r*q);G=Math.min(255,G*q);b=Math.min(255,b*q)}
    g.fillStyle=`rgb(${r|0},${G|0},${b|0})`;g.fillText(c,(i+.5)*cw,(j+.5)*ch);
  }
}
/* Pinta las puertas que haya en «el» y las mueve: con ratón, mientras el cursor está encima; en el móvil, siempre que se vean */
function puertas(el){
  const raton=matchMedia('(hover:hover)').matches;
  for(const cv of el.querySelectorAll('canvas[data-puerta]')){const b=cv.closest('button'),sola=!raton&&!quieto();let r=0,t=.35,u=0;
    // en el móvil el tiempo sale del reloj: si la pantalla se vuelve a pintar, el dibujo sigue donde iba
    puerta(cv,sola?performance.now()/1000:t);
    const anda=n=>{if(!cv.isConnected)return;if(n-u>(sola?110:50)){t=sola?n/1000:t+Math.min(.1,(n-u)/1000);u=n;if(!sola||enPantalla(cv))puerta(cv,t)}r=requestAnimationFrame(anda)};
    if(sola)r=requestAnimationFrame(anda);
    else if(raton){b.onpointerenter=()=>{if(quieto()||r)return;u=performance.now();r=requestAnimationFrame(anda)};b.onpointerleave=()=>{cancelAnimationFrame(r);r=0}}}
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
