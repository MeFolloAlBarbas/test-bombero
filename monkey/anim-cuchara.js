// Colocar la camilla de cuchara. Manual de politraumatizado, «Camilla cuchara, de palas o telescópica», colocación con 4 personas.
import {ease,mez} from './anim-ascenso.js?v=1';
import {linea,A,Z,C,R,GRIS} from './anim-nudo.js?v=1';
import {escena,rotulo} from './anim-pivotar.js?v=1';
export const titulo='Colocar la camilla de cuchara';
export const separa=['Separar palas','Juntar palas'];
export const pasos=[['Una pala a cada lado','Se ajustan las {a:palas} al largo del {z:paciente} y se separan. Hacen falta {r:4 personas}.'],['Primer volteo','La persona {r:1} sujeta la cabeza y da la orden. Las {r:2 y 3} giran al {z:paciente} hacia su lado.'],['Entra la primera pala','La {r:4} mete la {a:pala} hasta la mitad del cuerpo, sin pillar ropa. El {z:paciente} baja.'],['Lo mismo desde el otro lado','Otro volteo, hacia el lado contrario, y entra la segunda {a:pala}.'],['Se cierran los anclajes','Primero el {c:anclaje} de la cabeza y después el de los pies. Se cierran como una pinza.']];
// g: giro del paciente (+ hacia el primer lado). p1, p2: palas, 0 fuera y 1 dentro. sw: las personas cambian de lado. c1, c2: anclajes. k: manos puestas
export const est=t=>{const f=(a,b)=>ease((t-a)/(b-a));return{g:34*(f(.2,.95)-f(1.6,1.95))-34*(f(2.28,2.5)-f(2.78,2.97)),p1:f(1.05,1.55),p2:f(2.5,2.76),sw:f(2.02,2.22),c1:f(3.1,3.45),c2:f(3.55,3.9),k:f(0,.2)-f(3,3.12)};};
const SA=22,SB=12,sen=g=>Math.sin(g*Math.PI/180),cose=g=>Math.cos(g*Math.PI/180);
// Centro del cuerpo al rodar: altura sobre el suelo y desplazamiento hacia el lado del volteo
export const cuerpo=g=>({h:Math.hypot(SA*sen(g),SB*cose(g)),d:7*sen(g)});
const PERF=[[0,0],[12,.6],[18,3],[22,8]];
export const dibuja=t=>{const e=est(t),b=cuerpo(e.g),alza=2.5*Math.max(e.p1*(e.g<=0||t>1.55?1:0),e.p2),E=.86,Y0=66,X=x=>130+x*E,lado=e.sw<.5?1:-1,vis=Math.abs(1-2*e.sw);
  // Desde arriba: la cabeza, a la izquierda
  const cy=Y0+b.d*E,es=Math.hypot(SA*cose(e.g),SB*sen(e.g))/SA,q=(x,y)=>[X(x),cy+y*es*E],gir=5*sen(e.g)*1.6;
  const gap=(p,c)=>27-24.5*p-2.500*c,pala=(s,p)=>{const y=(c,o)=>(Y0+s*(gap(p,c)+o)*E).toFixed(1),h=e.c1,f=e.c2;return `<path d="M${X(-96)} ${y(h,0)}L${X(-96)} ${y(h,9)}Q${X(-94)} ${y(h,21)} ${X(-78)} ${y(h,22)}L${X(60)} ${y(f,20)}L${X(92)} ${y(f,9)}V${y(f,0)}" fill="none" stroke="${A}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>${[-80,-58,-36,-14,8,30,52].map(x=>`<path d="M${X(x)} ${y(h+(f-h)*(x+96)/188,2)}V${y(h+(f-h)*(x+96)/188,19)}" stroke="${A}" stroke-opacity=".55" stroke-width="11"/>`).join('')}`;};
  const per=`${linea([q(8,-9),q(48,-9),q(80,-8)],'#7ba3cb',13)}${linea([q(8,9),q(48,9),q(80,8)],'#7ba3cb',13)}${linea([q(80,-8),q(86,-9)],'#4f6f8f',9)}${linea([q(80,8),q(86,9)],'#4f6f8f',9)}<rect x="${X(-60)}" y="${(cy-20*es*E).toFixed(1)}" width="${72*E}" height="${(40*es*E).toFixed(1)}" rx="11" fill="${Z}"/>${linea([q(-52,-19),q(-22,-22),q(4,-19)],'#7ba3cb',8)}${linea([q(-52,19),q(-22,22),q(4,19)],'#7ba3cb',8)}<rect x="${X(-68)}" y="${(cy-7).toFixed(1)}" width="9" height="14" rx="3" fill="#f3f7f6"/><circle cx="${X(-77)}" cy="${cy.toFixed(1)}" r="10" fill="#d8a88a"/><circle cx="${X(-77)}" cy="${(cy+gir).toFixed(1)}" r="1.800" fill="#5e3a2a"/>`;
  const quien=(x,y,n,o=1,M=[])=>`<g opacity="${o.toFixed(2)}">${M.map(m=>linea([[x,y],m],R,4.5,`opacity="${e.k.toFixed(2)}"`)+`<circle cx="${m[0].toFixed(1)}" cy="${m[1].toFixed(1)}" r="4" fill="#ffc2d0" opacity="${e.k.toFixed(2)}"/>`).join('')}<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="${R}"/><text x="${x.toFixed(1)}" y="${(y+4.2).toFixed(1)}" text-anchor="middle" fill="#0b100f" font-weight="700">${n}</text></g>`;
  const yl=Y0+lado*54,yo=Y0-lado*(54-4*(lado>0?e.p1:e.p2)),pg=lado>0?e.p1:e.p2,man=Y0-lado*(gap(pg,0)+21)*E,su=lado*13;
  const pers=quien(20,Y0,1,1,[q(-78,-8),q(-78,8)])+quien(X(-26),yl,2,vis,[q(-48,su),q(10,su)])+quien(X(28),yl,3,vis,[q(-2,su),q(46,su*.7)])+quien(X(0),yo,4,vis,[[X(-14),man],[X(14),man]]);
  // El corte, visto desde los pies: el primer lado del volteo queda a la izquierda
  const K=1.3,G=190,CX=140,sec=(s,p,c)=>linea(PERF.map(([x,y])=>[CX-s*(gap(p,c)+x)*K,G-(y+1.5)*K]),A,4),bx=CX-b.d*K,by=G-(b.h+alza)*K,Q=(x,y)=>[bx+(x*cose(-e.g)-y*sen(-e.g))*K,by+(x*sen(-e.g)+y*cose(-e.g))*K];
  const gi=(-e.g).toFixed(1),corte=`<path d="M70 ${G+2}H210" stroke="#46555a" stroke-width="2"/><g transform="translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${gi}) scale(${K})"><ellipse cx="-18.500" cy="1" rx="4.500" ry="5" fill="#7ba3cb"/><ellipse cx="18.500" cy="1" rx="4.500" ry="5" fill="#7ba3cb"/><rect x="-16" y="-12" width="32" height="24" rx="11" fill="${Z}"/><circle cy="-3" r="8.500" fill="#d8a88a" stroke="#0b100f" stroke-width=".6"/><path d="M-1.500 -11L0 -14L1.500 -11Z" fill="#d8a88a"/></g>${sec(1,e.p2,e.c1)}${sec(-1,e.p1,e.c1)}`;
  const an=(x,c)=>`<circle cx="${X(x)}" cy="${Y0}" r="${(5+3*Math.sin(Math.PI*c)).toFixed(1)}" fill="${C}" opacity="${c.toFixed(2)}"/>`;
  return escena(titulo,`${pala(-1,e.p1)}${pala(1,e.p2)}${per}${pers}${an(-96,e.c1)}${an(92,e.c2)}${corte}${rotulo(8,166,GRIS,'Visto desde')}${rotulo(8,180,GRIS,'los pies')}
  ${rotulo(X(-96)-6,Y0+35,C,'1.º',e.c1,'middle')}${rotulo(X(92)+4,Y0+35,C,'2.º',e.c2,'middle')}`);};
// El modelo: el paciente rueda y las palas entran por cada lado. x: de la cabeza a los pies; z: hacia el primer lado
export function modelo(T,s,cam){
  s.add(new T.HemisphereLight('#dff3ff','#2a2018',.65));for(const [c,i,...q] of [['#ffffff',.8,-90,220,200],['#ffcf9a',.3,220,40,120]]){const l=new T.DirectionalLight(c,i);l.position.set(...q);s.add(l);}
  const G=new T.Group();s.add(G);const M=(c,o)=>new T.MeshStandardMaterial({color:new T.Color(c).convertSRGBToLinear(),metalness:.05,roughness:.7,...o});
  const V=(...q)=>new T.Vector3(...q),bola=(r,m,x,y,z)=>{const o=new T.Mesh(new T.SphereGeometry(r,24,18),m);o.position.set(x,y,z);return o;};
  // Un tramo redondeado entre dos puntos
  const tramo=(a,b,r,m,r2=r)=>{const g=new T.Group(),u=V(...a),w=V(...b),d=w.clone().sub(u),c=new T.Mesh(new T.CylinderGeometry(r2,r,d.length(),22),m);c.position.copy(u).addScaledVector(d,.5);c.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());g.add(c,bola(r,m,...a),bola(r2,m,...b));return g;};
  const di=(n,...L)=>L.forEach(o=>o.traverse(m=>{m.userData.di=n;}));
  const az=M(Z),az2=M('#7ba3cb'),piel=M('#d8a88a'),pac=new T.Group(),tor=tramo([-50,0,0],[0,0,0],11.5,az);tor.scale.z=1.55;
  const cab=bola(9.5,piel,-77,1,0),nar=bola(2.2,piel,-77,10.5,0),cue=tramo([-68,0,0],[-64,0,0],6.5,M('#f3f7f6'));
  pac.add(tor,cab,nar,cue);for(const q of [-1,1])pac.add(tramo([4,0,8*q],[78,-2,8*q],8,az2,5.5),tramo([-52,0,19*q],[2,-3,21*q],5,az2,4),tramo([80,-2,8*q],[81,7,8*q],4.5,M('#4f6f8f')));G.add(pac);di('Paciente',pac);di('Collarín',cue);
  const am=M(A,{metalness:.25,roughness:.4,side:T.DoubleSide}),pala=q=>{const g=new T.Group(),h=new T.Shape(),L=[[0,0],[12,.6],[18,3],[22,8],[23,7.4],[19,1.6],[12,-1],[0,-1.4]];L.forEach((p,i)=>i?h.lineTo(...p):h.moveTo(...p));h.closePath();
    for(const x of [-84,-60,-36,-12,12,36]){const e=new T.Mesh(new T.ExtrudeGeometry(h,{depth:20,bevelEnabled:false}),am);e.rotation.y=-Math.PI/2;e.position.x=x+20;g.add(e);}
    g.add(tramo([-86,8,22],[60,8,22],2.2,am),tramo([-86,8,22],[-97,3,12],2.2,am),tramo([-97,3,12],[-97,0,2],2.2,am),tramo([60,8,22],[92,3,10],2.2,am),tramo([92,3,10],[92,0,2],2.2,am));g.scale.z=q;G.add(g);di('Pala',g);return g;};
  const p1=pala(-1),p2=pala(1),co=M(C,{metalness:.3,roughness:.4}),anc=[-97,92].map((x,i)=>{const o=new T.Mesh(new T.BoxGeometry(7,6,11),co);o.position.set(x,2,0);G.add(o);di(i?'Anclaje de los pies: el segundo':'Anclaje de la cabeza: el primero',o);return o;});
  // Las manos de las 4 personas: el nombre dice quién es y qué hace
  const ro=M(R),gu=M('#ffc2d0'),brazo=(pa,a,b,n)=>{const g=new T.Group();g.add(tramo(a,b,3.6,ro),bola(5,gu,...b));pa.add(g);di(n,g);};
  const m1=new T.Group(),m23=new T.Group(),m4=new T.Group();G.add(m1,m23,m4);
  for(const q of [-1,1])brazo(m1,[-112,16,10*q],[-80,0,10.5*q],'1.ª persona: cabeza, y dirige');
  brazo(m23,[-34,24,46],[-46,3,24],'2.ª persona: hombro y cadera');brazo(m23,[-22,24,46],[9,3,20],'2.ª persona: hombro y cadera');brazo(m23,[22,24,46],[-5,3,24],'3.ª persona: cadera y piernas');brazo(m23,[34,24,46],[46,2,16],'3.ª persona: cadera y piernas');
  for(const x of [-14,14])brazo(m4,[x*.8,28,-44],[x,9,-23],'4.ª persona: mete la pala');
  // El número de cada persona, siempre de cara a quien mira
  const num=(pa,n,x,y,z,quien)=>{const k=document.createElement('canvas');k.width=k.height=96;const g=k.getContext('2d');g.fillStyle=R;g.beginPath();g.arc(48,48,46,0,7);g.fill();g.fillStyle='#0b100f';g.font='700 64px Barlow,sans-serif';g.textAlign='center';g.fillText(n,48,71);
    const o=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(k)}));o.material.map.encoding=T.sRGBEncoding;o.scale.set(15,15,1);o.position.set(x,y,z);pa.add(o);di(quien,o);};
  num(m1,'1',-118,20,0,'1.ª persona: cabeza, y dirige');num(m23,'2',-28,30,50,'2.ª persona: hombro y cadera');num(m23,'3',28,30,50,'3.ª persona: cadera y piernas');num(m4,'4',0,36,-48,'4.ª persona: mete la pala');
  return (t,sep,a,b)=>{const e=est(t),c=cuerpo(e.g),lad=e.sw<.5?1:-1,ab=(sep-.35)/.65*34,al=2.5*Math.max(t>1.55?e.p1:0,e.p2);
    pac.position.set(0,c.h+al,c.d);pac.rotation.x=e.g*Math.PI/180;
    [[p1,-1,e.p1],[p2,1,e.p2]].forEach(([o,q,p])=>{const h=2.6*(1-e.c1),f=2.6*(1-e.c2),d=27*(1-p);o.position.set(0,1.6,q*(d+(h+f)/2*p+ab));o.rotation.y=-q*(f-h)*p/189;});
    anc[0].visible=e.c1>.05&&ab<1;anc[1].visible=e.c2>.05&&ab<1;anc.forEach((o,i)=>o.scale.setScalar(.4+.6*(i?e.c2:e.c1)));
    const k=e.k>.5;m1.visible=k;m23.visible=m4.visible=k&&Math.abs(1-2*e.sw)>.4;m1.position.y=m23.position.y=c.h+al;m1.position.z=c.d;m23.scale.z=m4.scale.z=lad;m23.position.z=c.d*.8;m23.position.y+=-Math.abs(e.g)*.12;
    const pg=lad>0?e.p1:e.p2;m4.position.z=-lad*(27*(1-pg)+ab);m4.position.y=1;
    G.rotation.set(b+.42,a+.12,0);const o=V(3,8,0).applyEuler(G.rotation);G.position.copy(o.negate());cam.position.set(0,0,355+55*(sep-.35)/.65);cam.lookAt(0,0,0);};
}
