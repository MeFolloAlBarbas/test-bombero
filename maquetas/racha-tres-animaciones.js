// Vista previa (25/12): tres formas de celebrarlo. Mismo final: la llama con las dos fotos fundidas y «20 días juntos».
const F='M180 4C194 62 246 84 280 140C294 128 299 110 297 92C332 130 347 176 343 228C338 324 268 394 180 394C92 394 22 324 17 228C15 180 33 142 58 110C61 132 71 145 86 151C92 98 152 72 180 4Z';
const UNA='M168.9 196.4A20 20 0 0 0 191.1 196.4A74 74 0 1 1 191.1 319.6A20 20 0 0 0 168.9 319.6A74 74 0 1 1 168.9 196.4Z',X=[128,232];
const CSS=`.jt{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding-bottom:7dvh;cursor:pointer;touch-action:manipulation}
.jt canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.jt svg{width:min(76vw,330px,46dvh);overflow:visible;filter:drop-shadow(0 14px 26px rgba(0,0,0,.45))}.jt .fl,.jt .ca{transform-box:fill-box}.jt .fl{transform-origin:50% 100%}.jt .ca{transform-origin:center}
.jt p{position:relative;margin:0;display:flex;align-items:baseline;gap:.2em;font:800 clamp(44px,13.5vw,64px)/1 var(--bc);color:#fff;-webkit-text-stroke:9px #3a0f08;paint-order:stroke fill;filter:drop-shadow(0 5px 0 #3a0f08) drop-shadow(0 10px 14px rgba(0,0,0,.4))}.jt p b{position:relative;display:inline-block;font-size:1.75em;line-height:.85;color:#ffd34d}.jt p b i{display:inline-block;font-style:normal}.jt p b i.va{position:absolute;left:0;top:0}`;

const VS='attribute vec2 a;varying vec2 p;void main(){p=a;gl_Position=vec4(a,0.,1.);}';
// Fuego vivo: una lengua que ondula con ruido, en tres tonos planos. g: cuánto ha crecido; e: avivada.
const FS=`precision highp float;varying vec2 p;uniform float t,g,e;
float h(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float b(vec2 v){return n(v)*.6+n(v*2.1+7.)*.28+n(v*4.3+3.)*.12;}
float capa(vec2 q,float k,float s){float y=q.y/k,H=(1.03+.09*e)*g;float a=smoothstep(.18,.95,y);
 float x=q.x/k+(b(vec2(q.x*.8+s,y*1.7-t*1.25))-.5)*(.5+.12*e)*a;y+=(b(vec2(q.x*3.4+s*2.,y*1.1-t*1.7))-.5)*.26*a;
 float R=.40,w;if(y<R)w=.47*sqrt(max(0.,1.-pow((R-y)/R,2.)));else {float u=clamp((y-R)/max(.01,H-R),0.,1.);w=.47*pow(1.-u,1.35)*(1.+1.35*u);}
 return y<.0?-1.:w*mix(.5,1.,g)-abs(x)-.02;}
void main(){vec2 q=vec2(p.x*.62,(p.y+1.)*.62);float z=.006;
 float o=smoothstep(-z,z,capa(q,1.,0.)),m=smoothstep(-z,z,capa(q-vec2(0.,.012),.79,4.)),c=smoothstep(-z,z,capa(q-vec2(0.,.024),.56,9.));
 vec3 k=mix(vec3(.95,.24,.09),vec3(1.,.56,.14),clamp(q.y*1.1,0.,1.));k=mix(k,mix(vec3(1.,.56,.13),vec3(1.,.83,.28),clamp(q.y*1.4,0.,1.)),m);k=mix(k,vec3(1.,.93,.62),c);
 float A=o*smoothstep(0.,.12,g);gl_FragColor=vec4(k*A,A);}`;
export function junta({n,fotos,modo}){
  const v=document.createElement('div');v.className='jt m'+modo;v.setAttribute('role','status');
  const capa=(k,c)=>`<path d="${F}" fill="${c}" transform="translate(${180*(1-k)} ${394*(1-k)}) scale(${k})"/>`;
  v.innerHTML=`<style>${CSS}.jt .os{fill:#140605}.jt .fuego{position:absolute;pointer-events:none}.jt.m3 svg{filter:none}</style><svg viewBox="0 0 360 400" aria-hidden="true"><defs><linearGradient id="j1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a2e"/><stop offset="1" stop-color="#f0401a"/></linearGradient><linearGradient id="j2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd84a"/><stop offset="1" stop-color="#ff8a1f"/></linearGradient>${X.map((x,i)=>`<clipPath id="jc${i}"><circle cx="${x}" cy="258" r="74"/></clipPath>`).join('')}<clipPath id="ju"><path d="${UNA}"/></clipPath><linearGradient id="jd" x1="152" x2="208" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="jm" maskUnits="userSpaceOnUse" x="0" y="150" width="360" height="220"><rect x="0" y="150" width="360" height="220" fill="url(#jd)"/></mask><linearGradient id="jl" x1="0" y1="0" x2="0" y2="1"><stop offset=".35" stop-color="#ff8a1f" stop-opacity="0"/><stop offset="1" stop-color="#ff5a1f" stop-opacity=".62"/></linearGradient></defs>
  ${modo===3?'':`<g class="fl todo">${capa(1,'url(#j1)')}${capa(.8,'url(#j2)')}${capa(.56,'#fff0a8')}</g>`}
  ${modo===1?X.map((x,i)=>`<g class="ca c${i}"><image href="${fotos[i]}" x="${x-74}" y="184" width="148" height="148" clip-path="url(#jc${i})"/><circle class="os o${i}" cx="${x}" cy="258" r="74" opacity=".68"/><circle cx="${x}" cy="258" r="74" fill="none" stroke="#fff" stroke-width="7"/></g>`).join(''):''}
  <g class="ca una"><g clip-path="url(#ju)">${X.map((x,i)=>`<image href="${fotos[i]}" x="${x-74}" y="184" width="148" height="148"${i?' mask="url(#jm)"':''}/>`).join('')}<path d="${UNA}" fill="url(#jl)" style="mix-blend-mode:soft-light"/></g><path d="${UNA}" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"/></g></svg>
  <p><b><i>${n-1}</i></b> <span>días juntos</span></p>`;
  document.body.append(v);
  const $=s=>v.querySelector(s),anima=(e,f,o)=>e.animate(f,{fill:'both',...o}),luego=(t,f)=>setTimeout(()=>v.isConnected&&f(),t);
  const SUAVE='cubic-bezier(.22,1,.36,1)',MUELLE='cubic-bezier(.34,1.45,.64,1)';
  // El número pasa página: el viejo sube y se va, el nuevo llega desde abajo.
  const pasa=()=>{const b=$('b'),x=b.firstChild,y=document.createElement('i');x.className='va';y.textContent=n;b.append(y);
    anima(x,[{transform:'none',opacity:1},{transform:'translateY(-70%)',opacity:0}],{duration:300,easing:'cubic-bezier(.5,0,.8,.4)'});
    anima(y,[{transform:'translateY(75%)',opacity:0},{transform:'none',opacity:1}],{duration:560,delay:150,easing:MUELLE})};
  if(modo===1){   // Se encienden: cada foto, apagada, recibe la luz; se acercan, se hacen una y crece la llama.
    $('.una').style.opacity=0;
    [0,1].forEach(i=>{const d=i?34:-34;anima($('.c'+i),[{opacity:0,transform:`translateX(${d}px) scale(.86)`},{opacity:1,transform:`translateX(${d}px)`}],{duration:380,easing:SUAVE});
      luego(560+i*380,()=>{anima($('.o'+i),[{opacity:.68},{opacity:0}],{duration:420,easing:'ease-out'});anima($('.c'+i),[{transform:`translateX(${d}px)`},{transform:`translateX(${d}px) scale(1.07)`,offset:.4},{transform:`translateX(${d}px)`}],{duration:420,easing:'ease-in-out'})});
      luego(1400,()=>anima($('.c'+i),[{transform:`translateX(${d}px)`},{transform:'none'}],{duration:420,easing:'cubic-bezier(.65,0,.35,1)'}))});
    anima($('p'),[{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:380,easing:SUAVE});
    anima($('.todo'),[{transform:'scale(.55,0)'},{transform:'none'}],{duration:900,delay:1640,easing:'cubic-bezier(.3,1.25,.5,1)'});
    luego(1700,()=>anima($('.una'),[{opacity:0},{opacity:1}],{duration:200}));luego(1900,()=>[0,1].forEach(i=>$('.c'+i).remove()));
    luego(1950,pasa)}
  if(modo===2){   // La llamita de Hoy salta al centro y crece; al tocar, vuelve a su sitio.
    const s=$('svg'),r=s.getBoundingClientRect(),c=document.getElementById('cdN').getBoundingClientRect(),k=50/r.width,dx=32-(r.left+r.width/2),dy=c.top+c.height/2-(r.top+r.height/2),en=(x,y,a,b=a,g=0)=>`translate(${x}px,${y}px) rotate(${g}deg) scale(${a},${b})`;
    s.style.transformOrigin='50% 50%';const CASA=en(dx,dy,k);
    anima(s,[{transform:en(dx,dy,0)},{transform:CASA}],{duration:320,easing:MUELLE});
    luego(560,()=>anima(s,[{transform:CASA,easing:'ease-out'},{transform:en(dx,dy+7,k*1.22,k*.74),offset:.2,easing:'cubic-bezier(.3,0,.5,1)'},{transform:en(dx*.45,dy*.62,.5,.62,9),offset:.52,easing:'cubic-bezier(.3,0,.4,1)'},{transform:en(0,0,1.06,1.03),offset:.8,easing:'ease-in-out'},{transform:en(0,0,1)}],{duration:900}));
    anima($('p'),[{opacity:0,transform:'translateY(20px) scale(.9)'},{opacity:1,transform:'none'}],{duration:420,delay:1180,easing:SUAVE});luego(1720,()=>{pasa();anima($('.todo'),[{transform:'none'},{transform:'scale(1.05,1.12)',offset:.35},{transform:'none'}],{duration:620,easing:'ease-in-out'})});
    v.cierra=()=>{anima($('p'),[{opacity:1},{opacity:0}],{duration:180});anima(s,[{transform:en(0,0,1)},{transform:CASA}],{duration:460,easing:'cubic-bezier(.6,0,.3,1)'})}}
  if(modo===3){   // Fuego vivo: la llama se mueve de verdad y las fotos salen de dentro.
    const s=$('svg'),r=s.getBoundingClientRect(),c=document.createElement('canvas'),W=r.width*1.24,H=W;c.className='fuego';c.width=W*2;c.height=H*2;c.style.cssText=`width:${W}px;height:${H}px;left:${r.left+r.width/2-W/2}px;top:${r.top+r.height*.985-H}px`;v.insertBefore(c,s);s.style.position='relative';
    const g=c.getContext('webgl',{premultipliedAlpha:true,preserveDrawingBuffer:true}),P=g.createProgram();for(const [t,x] of [[g.VERTEX_SHADER,VS],[g.FRAGMENT_SHADER,FS]]){const q=g.createShader(t);g.shaderSource(q,x);g.compileShader(q);if(!g.getShaderParameter(q,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(q));g.attachShader(P,q)}
    g.bindAttribLocation(P,0,'a');g.linkProgram(P);g.useProgram(P);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);
    const u=k=>g.getUniformLocation(P,k),ut=u('t'),ug=u('g'),ue=u('e');let t0=null;const pinta=t=>{if(!v.isConnected)return;t0??=t;const s=(t-t0)/1000,cre=1-Math.pow(1-Math.min(1,s/.85),3),av=s>1.5?Math.exp(-(s-1.5)*2.6)*Math.min(1,(s-1.5)*9):0;g.uniform1f(ut,s+3);g.uniform1f(ug,Math.max(.001,cre));g.uniform1f(ue,av);g.drawArrays(g.TRIANGLES,0,3);requestAnimationFrame(pinta)};requestAnimationFrame(pinta);
    anima($('.una'),[{opacity:0,transform:'translateY(70px) scale(.6)'},{opacity:1,offset:.35},{opacity:1,transform:'none'}],{duration:760,delay:380,easing:'cubic-bezier(.3,1.3,.5,1)'});
    anima($('p'),[{opacity:0,transform:'translateY(18px)'},{opacity:1,transform:'none'}],{duration:420,delay:640,easing:SUAVE});luego(1500,pasa)}
  const cierra=()=>{if(v.cierra)return v.cierra();anima(v,[{opacity:1},{opacity:0}],{duration:260,easing:'ease-in'})};v.onclick=cierra;return cierra}
