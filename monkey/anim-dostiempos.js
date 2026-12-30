// Motor de dos tiempos de la motosierra. Manual de arbolado, 1.2: 1.er tiempo, admisión-compresión (sube); 2.º, combustión-escape (baja).
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Motor de dos tiempos';
export const separa=['Cerrar el cilindro','Ver por dentro'];
export const pasos=[['Pistón abajo: PMI','El {a:pistón} está en el punto muerto inferior. El cilindro ya tiene {z:mezcla} de gasolina y aire.'],['Primer tiempo: admisión-compresión','El {a:pistón} sube: arriba comprime la {z:mezcla} y abajo entra más por la {z:lumbrera de admisión}.'],['Pistón arriba: PMS','En el punto muerto superior salta la chispa de la bujía y la {z:mezcla} explota.'],['Segundo tiempo: combustión-escape','La explosión baja el {a:pistón}, que abre la {c:lumbrera de escape}: salen los gases.'],['Entra mezcla y vuelta a empezar','Después se abre la {r:lumbrera de carga}: el {a:pistón} empuja la {z:mezcla} del cárter al cilindro.']];
// Medidas, y hacia abajo: el pistón tapa y destapa las lumbreras.
const R=22,B=52,CY=72,W=27,ALTO=-32,ESC=[7,19],CAR=[14,23],ADM=[26,40],A='#f4d35e',Z='#9fc3e8',C='#eda46a',P='#f08fa8',M='#aebbb9';
// g: giro del cigüeñal (0 = arriba). bu: bulón. co: cara de arriba del pistón. fa: borde de abajo.
const FI=[180,320,360,468,540];
export const est=t=>{const i=Math.min(3,Math.floor(t)),k=t-i,q=i===1?1-(1-k)**2:i===2?k*k*(2-k):i===0?ease(k)*.5+k*.5:k,g=FI[i]+(FI[i+1]-FI[i])*q,a=g*Math.PI/180,mx=R*Math.sin(a),my=CY-R*Math.cos(a),bu=my-Math.sqrt(B*B-mx*mx),co=bu-16;
  const ab=([y0,y1])=>Math.max(0,Math.min(1,(co-y0)/(y1-y0))),fa=bu+24;
  return{g,mx,my,bu,co,fa,esc:ab(ESC),car:ab(CAR),adm:Math.max(0,Math.min(1,(ADM[1]-fa)/(ADM[1]-ADM[0]))),fue:g<=354?0:g<372?(g-354)/18:Math.max(0,1-(g-372)/70),que:g>360?1:0,sal:Math.max(0,Math.min(1,(g-458)/70)),ent:Math.max(0,Math.min(1,(g-480)/58)),adk:Math.max(0,Math.min(1,(g-255)/100))};};
const n=v=>v.toFixed(1),azar=i=>(Math.sin(i*91.7+5)*43758.5453%1+1)%1,bola=(x,y,c,r=2.1,o=1)=>`<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${c}" opacity="${n(o)}"/>`;
const flecha=(d,x,y,g,c,o,t)=>o<.05?'':`<g opacity="${n(o)}"><path d="${d}" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="5 4" stroke-dashoffset="${n(-t*40)}"/><path transform="translate(${x} ${y}) rotate(${g})" d="M-5 -6L4 0L-5 6Z" fill="${c}"/></g>`;
export const dibuja=t=>{const e=est(t),met='#6d7c81',b=[];
  // Cilindro: mezcla o gases quemados; al abrirse el escape salen unos y entra la otra
  for(let i=0;i<46;i++){const x=-W+4+azar(i)*(2*W-8),y=ALTO+4+azar(i+70)*(e.co-ALTO-8),q=azar(i+30);if(!e.que)b.push(bola(x,y,Z));else{if(q>e.sal*1.1)b.push(bola(x,y,C));if(q<e.ent)b.push(bola(x,y,Z));}}
  // Cárter: se llena al subir el pistón y se vacía por la carga al bajar
  const lle=e.g<360?.35+.65*e.adk:1-.65*e.ent;for(let i=0;i<44;i++){const a=azar(i)*6.283,r=33*Math.sqrt(azar(i+50));if(azar(i+90)<lle)b.push(bola(r*Math.cos(a),CY+r*Math.sin(a),Z));}
  const lum=(x,[a,c],w,col)=>`<rect x="${x}" y="${a}" width="${w}" height="${c-a}" fill="#141d1e" stroke="${col}" stroke-width="1.6"/>`,nom=(x,y,s,c,k='start')=>`<text x="${x}" y="${y}" text-anchor="${k}" fill="${c}">${s}</text>`,on=v=>v>.03?1:.55;
  return `<svg viewBox="-128 -66 246 189" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="11.500" font-weight="500">
  ${[-28,-19,-10,-1].map(y=>`<path d="M-46 ${y}H46" stroke="#46555a" stroke-width="4"/>`).join('')}
  <path d="M-37 -42H37V34Q62 46 52 72A44 44 0 0 1 -44 72Q-46 52 -37 44Z" fill="#46555a"/><circle cy="${CY}" r="37" fill="#141d1e"/><rect x="${-W}" y="${ALTO}" width="${2*W}" height="82" fill="#141d1e"/>
  <path d="M25 14H36Q46 16 46 32V54Q45 63 35 67L30 54Q34 52 34 48V34Q34 23 25 23Z" fill="#141d1e"/><path d="M27 14H36Q46 16 46 32V54Q45 62 36 65M31 52Q34 51 34 47V34Q34 23 27 23" fill="none" stroke="${P}" stroke-width="1.6" stroke-opacity="${on(e.car)}"/>
  ${lum(-60,ESC,60-W+1,C)}${lum(-60,ADM,60-W+1,Z)}<rect x="${-W}" y="4" width="4" height="40" fill="#141d1e"/><rect x="-62" y="5" width="4" height="37" fill="#0b100f"/>
  ${e.fue>0?`<rect x="${-W}" y="${ALTO}" width="${2*W}" height="${n(Math.max(0,e.co-ALTO))}" fill="#ffb347" opacity="${n(e.fue*.8)}"/>`:''}${b.join('')}
  ${e.ent>0&&e.ent<1?[0,1,2,3,4,5].map(i=>{const f=(i/6+t*2)%1,L=[[41,60],[41,24],[32,18],[12,8]],j=Math.min(2,Math.floor(f*3)),q=f*3-j;return bola(L[j][0]+(L[j+1][0]-L[j][0])*q,L[j][1]+(L[j+1][1]-L[j][1])*q,Z,2.4);}).join(''):''}
  <circle cy="${CY}" r="25" fill="#6d7c81" fill-opacity=".55"/><path d="M0 ${CY}L${n(e.mx)} ${n(e.my)}" stroke="${M}" stroke-width="15" stroke-linecap="round"/><path d="M0 ${n(e.bu)}L${n(e.mx)} ${n(e.my)}" stroke="#dfe7e5" stroke-width="8" stroke-linecap="round"/><circle cx="${n(e.mx)}" cy="${n(e.my)}" r="4" fill="#0b100f"/><circle cy="${CY}" r="4" fill="#0b100f"/>
  <path d="M${-W+.8} ${n(e.co)}H${W-.8}V${n(e.fa)}H18V${n(e.bu+8)}H-18V${n(e.fa)}H${-W+.8}Z" fill="${A}"/><path d="M${-W} ${n(e.co+5)}H${W}M${-W} ${n(e.co+9)}H${W}" stroke="#5c4a10" stroke-width="1.6"/><circle cy="${n(e.bu)}" r="4" fill="#5c4a10"/>
  <path d="M-6 -56H6V-42H-6Z" fill="#dfe7e5"/><path d="M-3 -62H3V-56H-3Z" fill="${M}"/><path d="M-5 -42H5V-33H-5Z" fill="${M}"/><path d="M0 -33V-29M6 -33V-25H0" stroke="#dfe7e5" stroke-width="1.6" fill="none"/>
  ${e.fue>.25?`<path transform="translate(0 -24) scale(${n(.6+e.fue)})" d="M0 -8L2 -3L8 -5L4 0L8 5L2 3L0 9L-2 3L-8 5L-4 0L-8 -5L-2 -3Z" fill="#fff"/>`:''}
  ${flecha('M-62 13H-80',-83,13,180,C,ease(e.esc*3)*(1-ease((t-3.700)/.3)*.5),t)}${flecha('M-84 33H-68',-66,33,0,Z,e.g<360?ease(e.adm*3):0,t)}
  ${nom(-63,-3,'Escape',C,'end')}${nom(-63,54,'Admisión',Z,'end')}${nom(56,24,'Carga',P)}${nom(56,CY+4,'Cárter',M)}${nom(12,-49,'Bujía','#dfe7e5')}
  ${t>.12&&Math.abs(t-2)>.12&&t<3.95?`<path d="${t<2?'M78 0V-22m-6 7l6 -7l6 7':'M78 -24V-2m-6 -7l6 7l6 -7'}" stroke="${A}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`:''}</svg>`;};
// El modelo, cortado por la mitad. El botón acerca la otra mitad y lo cierra.
export function modelo(T,s,cam){
  s.add(new T.HemisphereLight('#dff3ff','#2a2018',.65));for(const [c,i,...p] of [['#ffffff',.85,-120,200,260],['#ffcf9a',.35,220,-40,120]]){const l=new T.DirectionalLight(c,i);l.position.set(...p);s.add(l);}
  const G=new T.Group();s.add(G);const mat=(c,o)=>new T.MeshStandardMaterial({color:new T.Color(c).convertSRGBToLinear(),metalness:.3,roughness:.45,...o}),gris=mat('#7d8d92',{side:T.DoubleSide}),osc=mat('#5d6c71',{side:T.DoubleSide}),am=mat(A),cl=mat('#dfe7e5'),ac=mat(M);
  const pon=(g,m,x=0,y=0,z=0,pa=G)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);pa.add(o);return o;},cil=(r,h,k=40)=>new T.CylinderGeometry(r,r,h,k);
  // Media pared del cilindro: anillo extruido entre dos alturas, menos los arcos de las lumbreras. q=1, detrás; q=-1, delante
  const medio=q=>{const g=new T.Group(),D=Math.PI/180,tramo=(y0,y1,a0,a1,r1=36,m=gris)=>{const h=new T.Shape();h.absarc(0,0,r1,a0*D,a1*D,false);h.absarc(0,0,W+.6,a1*D,a0*D,true);h.closePath();const e=new T.ExtrudeGeometry(h,{depth:y1-y0,bevelEnabled:false,curveSegments:28});e.rotateX(-Math.PI/2);return pon(e,m,0,-y1,0,g);};
    // Izquierda (180º): escape y admisión. Derecha (0º): carga
    const L=[[ALTO-9,ESC[0],0,180],[ESC[0],CAR[0],0,165],[CAR[0],ESC[1],15,165],[ESC[1],CAR[1],15,180],[CAR[1],ADM[0],0,180],[ADM[0],ADM[1],0,165],[ADM[1],46,0,180]];L.forEach(x=>tramo(...x));
    [-34,-26,-18,-10,-2].forEach(y=>tramo(y,y+3,0,180,48,osc));
    pon(new T.CylinderGeometry(36,36,8,40,1,false,Math.PI/2,Math.PI),gris,0,-ALTO+5,0,g);
    const ca=new T.Shape();ca.absarc(0,0,44,0,Math.PI*2);const hu=new T.Path();hu.absarc(0,0,37,0,Math.PI*2);ca.holes.push(hu);const c=pon(new T.ExtrudeGeometry(ca,{depth:35,bevelEnabled:false,curveSegments:40}),gris,0,-CY,-35,g);const f=pon(cil(44,3,48),osc,0,-CY,-36,g);f.rotation.x=Math.PI/2;
    g.scale.z=q;G.add(g);return{g,c,f};};
  const de=medio(1),fr=medio(-1);
  // Bocas de las lumbreras, por fuera. Lo de delante va con la mitad que se quita
  const boca=(y,x,c,n)=>{const h=y[1]-y[0],g=new T.Group(),m=mat(c,{side:T.DoubleSide});[[0,h/2+1,26,2],[0,-h/2-1,26,2]].forEach(([,v,l,e])=>pon(new T.BoxGeometry(l,e,18),m,0,v,0,g));pon(new T.BoxGeometry(26,h+4,2),m,0,0,-10,g);g.position.set(x,-(y[0]+y[1])/2,0);G.add(g);pon(new T.BoxGeometry(26,h+4,2),m,x,g.position.y,-10,fr.g).userData.di=n;return g;};
  const be=boca(ESC,-48,C,'Lumbrera de escape'),ba=boca(ADM,-48,Z,'Lumbrera de admisión'),cg=new T.Group();G.add(cg);{const h=new T.Shape();[[36,-14],[52,-16],[56,-24],[56,-54],[44,-54],[44,-27],[36,-23]].forEach((p,i)=>i?h.lineTo(...p):h.moveTo(...p));h.closePath();[cg,fr.g].forEach(q=>{pon(new T.ExtrudeGeometry(h,{depth:3,bevelEnabled:false}),mat(P,{side:T.DoubleSide}),0,0,-11,q).userData.di='Lumbrera de carga';});[[54,-39,3,32],[46,-15,18,3]].forEach(([x,y,a,b])=>pon(new T.BoxGeometry(a,b,16),mat(P),x,y,0,cg));}
  // Pistón, biela y cigüeñal
  const pis=new T.Group();G.add(pis);pon(cil(W,14),am,0,9,0,pis);const fal=pon(new T.CylinderGeometry(W,W,26,40,1,true),mat(A,{side:T.DoubleSide}),0,-11,0,pis);[11,7].forEach(y=>{const o=pon(new T.TorusGeometry(W,.7,8,48),mat('#5c4a10'),0,y,0,pis);o.rotation.x=Math.PI/2;});
  const bie=pon(new T.BoxGeometry(7,B,6),cl),cb=pon(cil(8,7),cl);cb.rotation.x=Math.PI/2;const cig=new T.Group();cig.position.y=-CY;G.add(cig);const dis=pon(cil(29,5),ac,0,0,-10,cig);dis.rotation.x=Math.PI/2;const mu=pon(cil(5,20),ac,0,R,-2,cig);mu.rotation.x=Math.PI/2;const eje=pon(cil(6,34),ac,0,0,-28,cig);eje.rotation.x=Math.PI/2;
  const buj=new T.Group();G.add(buj);pon(cil(5,16),cl,0,56,0,buj);pon(cil(8,6,6),ac,0,46,0,buj);pon(cil(3,8),ac,0,67,0,buj);pon(cil(2,8),ac,0,34,0,buj);
  const gas=new T.Mesh(new T.CylinderGeometry(W-1,W-1,1,40),new T.MeshBasicMaterial({color:Z,transparent:true,opacity:.3,depthWrite:false}));G.add(gas);const chi=pon(new T.SphereGeometry(6,16,12),new T.MeshBasicMaterial({color:'#fff3c4'}),0,26,0);
  const di=(t,...L)=>L.forEach(o=>o.traverse(m=>{m.userData.di=t;}));[de.g,fr.g].forEach(g=>g.traverse(m=>{m.userData.di||='Cilindro';}));di('Cárter',de.c,de.f,fr.c,fr.f);di('Lumbrera de escape',be);di('Lumbrera de admisión',ba);di('Lumbrera de carga',cg);di('Pistón',pis);di('Biela',bie,cb);di('Cigüeñal',cig);di('Bujía',buj);di('Chispa',chi);
  const col=c=>new T.Color(c),k0=col(Z),k1=col(C),k2=col('#ffb347');
  return (t,sep,a,b)=>{const e=est(t);pis.position.y=-e.bu;bie.position.set(e.mx/2,-(e.bu+e.my)/2,0);bie.rotation.z=Math.atan2(e.mx,e.my-e.bu);cb.position.set(e.mx,-e.my,0);cig.rotation.z=-e.g*Math.PI/180;
    const h=Math.max(1,e.co-ALTO);gas.scale.y=h;gas.position.y=-(ALTO+h/2);gas.material.color.copy(e.que?k1:k0).lerp(e.fue>0?k2:k0,e.fue>0?e.fue:e.ent);gas.material.opacity=.28+.45*e.fue+(e.que?0:.3*(1-h/56));chi.visible=e.fue>.2;chi.scale.setScalar(.4+.7*e.fue);
    const ab=1-(sep-.35)/.65;fr.g.visible=ab<.98;fr.g.position.z=70*ab;G.rotation.set(b,a,0);G.position.set(0,17,0);cam.position.set(0,0,415);cam.lookAt(0,0,0);};
}
