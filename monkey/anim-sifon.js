// Sifón: el agua de la curva en «U» corta el paso a los olores. Manual de Agua fría y saneamiento: cierres hidráulicos y detalle de sifones.
import {flujo} from './anim-ascenso.js?v=1';
export const titulo='Sifón';
export const separa=['Cerrar el tubo','Ver por dentro'];
export const fluye='01001';
export const pasos=[['Siempre queda agua','La curva en «U» guarda un poco de {z:agua}. Es el cierre hidráulico.'],['El agua corta los olores','Los {a:gases} de la red llegan hasta el {z:agua} y no pueden pasar a la casa.'],['Al vaciar el lavabo','El {z:agua} pasa por la curva y sale por la bajante. Al acabar, la «U» queda llena.'],['Si se descarga','Al bajar una descarga fuerte, puede arrastrar el {z:agua} de la «U» y dejarla casi vacía.'],['Entran los olores','Sin {z:agua} que los corte, los {a:gases} suben a la casa hasta que la «U» se llene de nuevo.']];
const A='#f4d35e',Z='#9fc3e8',G3='#aebbb9',G4='#dfe7e5';
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
const mz=(a,b,k)=>a+(b-a)*k;
const n1=v=>v.toFixed(1);
const pt=L=>L.map(p=>n1(p[0])+' '+n1(p[1])).join('L');
const lin=(L,c,w=2,o=1,x='')=>`<path d="M${pt(L)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o.toFixed(2)}" ${x}/>`;
// Un recorrido de puntos: su largo y dónde cae la distancia d
const via=L=>{const l=L.slice(1).map((p,i)=>Math.hypot(p[0]-L[i][0],p[1]-L[i][1]));return{T:l.reduce((a,b)=>a+b,0),en:d=>{let i=0;while(i<l.length-1&&d>l[i])d-=l[i++];const k=l[i]?d/l[i]:0;return[mz(L[i][0],L[i+1][0],k),mz(L[i][1],L[i+1][1],k)];}};};
// Puntos que avanzan por un recorrido; f: cuántos huecos llevan andados
const corre=(L,c,f,o=1,sep=10,r=1.9)=>{if(o<.02)return '';const v=via(L),n=Math.max(1,Math.round(v.T/sep));let s='';for(let i=0;i<n;i++){const p=v.en((((i+f)%n+n)%n)/n*v.T);s+=`<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${r}"/>`;}return `<g fill="${c}" opacity="${o.toFixed(2)}">${s}</g>`;};
const txt=(x,y,s,c=G3,a='middle',o=1)=>`<text x="${n1(x)}" y="${n1(y)}" text-anchor="${a}" fill="${c}" opacity="${o.toFixed(2)}">${s}</text>`;
const svg=(que,s)=>`<svg viewBox="-130 -100 260 200" role="img" aria-label="${que}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">${s}</svg>`;
// El eje del tubo: baja del lavabo, hace la «U», y va a la bajante. y hacia abajo.
const arco=(cx,cy,r,a,b,n)=>Array.from({length:n+1},(_,i)=>{const g=(a+(b-a)*i/n)*Math.PI/180;return[cx+r*Math.cos(g),cy-r*Math.sin(g)];});
export const BX=78,EJE=[[-52,-50],...arco(-29,22,23,180,360,20),...arco(8,2,14,180,90,8),[BX,-12]],NIV=-3;
// izq, der: altura del agua en cada lado · llega: gas hasta el agua · uso: lavabo vaciándose · baj: descarga por la bajante · entra: gas en la casa
export const est=t=>{const uso=ease((t-1.05)/.2)*(1-ease((t-1.7)/.25)),va=ease((t-2.35)/.5);return{izq:NIV-22*uso+51*ease((t-2.35)/.35),der:NIV-4*uso+51*ease((t-2.45)/.4)-6*Math.sin(Math.PI*va),lava:1-ease((t-1.1)/.6),lleno:ease(t/.1)*(t<1.75?1:0),llega:ease((t-.15)/.4)*(1-ease((t-1)/.2))+ease((t-3.05)/.3),uso,baj:ease((t-2.05)/.2)*(1-ease((t-2.75)/.25)),va:va*(1-ease((t-2.85)/.15)),entra:ease((t-3.2)/.5)};};
const TUBO=[[-52,-62],...EJE],GAS=[[BX,100],[BX,-12],[22,-12],...arco(8,2,14,90,180,8)];
export const dibuja=t=>{const e=est(t),f=(t+flujo.n)*16,casa=[...GAS,...arco(-29,22,19,360,180,14),[-52,-58],[-52,-98]],sale=EJE.slice(-9).concat([[BX,-6],[BX,100]]),hNivel=-63-17*e.lava;
  const bajan=[],B=[];for(let i=0;i<7;i++)B.push(`<rect x="${BX-10}" y="${n1(-112+((i*31+f*20)%217))}" width="20" height="24" rx="8"/>`);
  return svg('Sifón de un lavabo cortado por la mitad',`<clipPath id="iz"><rect x="-70" y="${n1(e.izq)}" width="41" height="80"/><rect x="-29" y="${n1(e.der)}" width="45" height="80"/></clipPath><clipPath id="ba"><rect x="${BX-13}" y="-100" width="26" height="200"/></clipPath>
  ${lin([[BX,-110],[BX,110]],G3,31)}${lin(TUBO,G3,25)}${lin([[BX,-110],[BX,110]],'#141c1c',26)}${lin(TUBO,'#141c1c',20)}
  <g clip-path="url(#iz)">${lin(EJE,Z,20,.85)}</g>
  <path d="M-100 -86H-4L-8 -72Q-12 -62 -42 -62H-62Q-92 -62 -96 -72Z" fill="#141c1c"/>${t<2?`<clipPath id="lv"><path d="M-97 -84H-7L-10 -72Q-14 -63 -42 -63H-62Q-90 -63 -94 -72Z"/></clipPath><rect clip-path="url(#lv)" x="-100" y="${n1(hNivel)}" width="100" height="40" fill="${Z}" opacity="${(.85*ease((t-.6)/.35)*(e.lava>.03?1:0)).toFixed(2)}"/>`:''}
  <path d="M-104 -86H-98L-95 -72Q-91 -61 -62 -61V-58M-42 -58V-61Q-13 -61 -9 -72L-6 -86H0" fill="none" stroke="${G4}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
  ${lin([[-52,-62],[-52,e.izq]],Z,15,.8*e.uso)}${lin([[8,-7],[BX-6,-7]],Z,8,.8*e.uso)}${lin([[BX-6,-7],[BX-2,8],[BX-2,110]],Z,8,.8*e.uso)}${corre([...EJE,[BX-2,-6],[BX-2,100]],'#fff',f,e.uso*.8)}
  <g clip-path="url(#ba)" fill="${Z}" opacity="${(.9*e.baj).toFixed(2)}">${B.join('')}</g>${lin([[10,-7],[BX-6,-7],[BX-3,30]],Z,7,.85*Math.sin(Math.PI*e.va))}${corre(sale,'#fff',f*1.3,.9*Math.sin(Math.PI*e.va))}
  ${corre(GAS,A,f*.8,e.llega*(1-e.entra),11,2.6)}${corre(casa,A,f*.8,e.entra,11,2.6)}
  ${txt(-70,-35,'Lavabo',G4,'end')}${txt(-29,71,'Agua',Z,'middle',1-ease((t-2.3)/.3))}${txt(-29,71,'Casi vacía',G3,'middle',ease((t-2.7)/.3))}${txt(BX-20,42,'Bajante',G4,'end')}${txt(BX-20,86,'Gases',A,'end',e.llega)}${txt(-29,88,'Sifón',G4)}`);};
export function modelo(T,s,cam){
  s.add(new T.HemisphereLight('#dff3ff','#2a2018',.75));for(const [c,i,...p] of [['#ffffff',.85,-120,200,260],['#ffcf9a',.35,220,-40,120]]){const l=new T.DirectionalLight(c,i);l.position.set(...p);s.add(l);}
  const G=new T.Group();s.add(G);const M=(c,o)=>new T.MeshStandardMaterial({color:new T.Color(c).convertSRGBToLinear(),metalness:.2,roughness:.4,side:T.DoubleSide,...o}),V=p=>new T.Vector3(p[0],-p[1],0);
  const camino=L=>{const c=new T.CurvePath();for(let i=1;i<L.length;i++)c.add(new T.LineCurve3(V(L[i-1]),V(L[i])));return c;};
  // Caño abierto: solo la mitad de atrás. El trozo de delante se pone encima para cerrarlo.
  const media=(L,r,q)=>{const n=L.length,g=new T.BufferGeometry(),P=[],I=[],K=16;L.forEach((p,i)=>{const a=L[Math.max(0,i-1)],b=L[Math.min(n-1,i+1)],d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=(b[1]-a[1])/d,ny=(b[0]-a[0])/d;for(let k=0;k<=K;k++){const u=k/K*Math.PI,c=Math.cos(u)*r,z=-Math.sin(u)*r*q;P.push(p[0]+nx*c,-p[1]+ny*c,z);if(i&&k){const A=i*(K+1)+k,B=A-K-1;I.push(A,B,A-1,B,B-1,A-1);}}});g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();return g;};
  const cano=M('#aebbb9'),delante=new T.Group(),BAJ=[[BX,-76],[BX,40]];G.add(delante);const di=(n,...L)=>L.forEach(o=>{o.userData.di=n;});
  const tb=[[TUBO,11.5,'Sifón'],[BAJ,15,'Bajante']];tb.forEach(([L,r,n])=>[1,-1].forEach(q=>{const m=new T.Mesh(media(L,r,q),cano);di(n,m);(q>0?G:delante).add(m);}));
  const taza=(a,l)=>{const P=[[10,-60],[30,-63],[42,-70],[46,-84],[50,-86]].map(p=>new T.Vector2(p[0],-p[1])),m=new T.Mesh(new T.LatheGeometry(P,40,a,l),M('#dfe7e5'));m.position.x=-52;di('Lavabo',m);return m;};G.add(taza(Math.PI/2,Math.PI));delante.add(taza(-Math.PI/2,Math.PI));
  // El agua: cada lado de la «U» se llena hasta su nivel
  const az=M(Z,{transparent:true,opacity:.86,roughness:.15}),agua=new T.Mesh(new T.BufferGeometry(),az),sh=new T.Shape();sh.absarc(-29,-22,31,Math.PI*1.5-.62,Math.PI*1.5+.62,false);const pg=new T.ExtrudeGeometry(sh,{depth:7,bevelEnabled:true,bevelSize:2,bevelThickness:3,bevelSegments:3,curveSegments:24});pg.translate(0,0,-3.5);const charco=new T.Mesh(pg,az);di('Agua',agua,charco);G.add(agua,charco);
  const llena=(a,b)=>{const L=[...(a<22?[[-52,a]]:[]),...arco(-29,22,23,180+Math.max(0,a-22)*2.2,360-Math.max(0,b-22)*2.2,20),...(b<22?[[-6,b]]:[])];agua.geometry.dispose();agua.geometry=new T.TubeGeometry(camino(L),60,10.4,18,false);tapa[0].position.set(...V(L[0]).toArray());tapa[1].position.set(...V(L[L.length-1]).toArray());};
  const tapa=[0,1].map(()=>{const m=new T.Mesh(new T.CircleGeometry(10.4,24),az);m.rotation.x=-Math.PI/2;di('Agua',m);G.add(m);return m;});
  const bola=(c,r,n,L)=>{const m=M(c,{emissive:new T.Color(c).multiplyScalar(.25)}),g=new T.SphereGeometry(r,12,10);return{v:via(L),b:Array.from({length:18},()=>{const o=new T.Mesh(g,m);di(n,o);G.add(o);return o;})};};
  const corta=L=>L.map(p=>[p[0],Math.max(-90,Math.min(38,p[1]))]),fin=[...arco(-29,22,19,360,180,14),[-52,-90]],g1=bola(A,2.8,'Gases',corta(GAS)),g2=bola(A,2.8,'Gases',corta([...GAS,...fin])),g3=bola(Z,4.4,'Agua',corta([[-52,-60],...EJE,[BX,38]])),g4=bola(Z,8.5,'Descarga',BAJ),g5=bola(Z,4.4,'Agua',corta([...EJE.slice(-9),[BX,38]]));
  const mueve=(g,f,o,c=1)=>g.b.forEach((b,i)=>{b.visible=o>.03&&i%c<1;b.scale.setScalar(Math.max(.01,o));const p=g.v.en((i+f)%18/18*g.v.T);b.position.set(p[0],-p[1],0);});
  return (t,sep,a,b)=>{const e=est(t),f=(t+flujo.n)*12,vacio=e.izq>30;agua.visible=!vacio;tapa.forEach(m=>{m.visible=!vacio;});charco.visible=vacio;if(!vacio)llena(e.izq,e.der);
    mueve(g1,f*.8,e.llega*(1-e.entra));mueve(g2,f*.8,e.entra);mueve(g3,f,e.uso);mueve(g5,f*2,Math.sin(Math.PI*e.va)*.9,2);mueve(g4,f*3,e.baj,3);
    const ab=1-(sep-.35)/.65;delante.visible=ab<.98;delante.position.z=70*ab;G.rotation.set(b,a,0);G.position.set(-4,0,0);cam.position.set(0,0,405);cam.lookAt(0,0,0);};
}
