// Cómo se abre una cerradura de gorjas (Pedro, 30/12: «me ha gustado mucho el formato en 3D»). Pasos: manual de Accesos forzados.
// Simplificado: las placas suben rectas; 3 en el dibujo y 5 en el modelo (lo normal son 5 o 6).
export const titulo='Cerradura de gorjas';
export const separa=['Separar placas','Juntar placas'];
// Título y explicación de cada paso. {a:…} amarillo, {z:…} azul, {c:…} cobre: la pieza se nombra en el color con el que se ve.
export const pasos=[['Está cerrada','El {a:pilar de paso} choca con las {z:placas} y el carro no puede moverse.'],['La llave levanta las placas','Cada {c:diente} sube la suya hasta que las gorjas quedan alineadas.'],['El carro se mueve','Con el {a:pilar} libre, el {c:diente de arrastre} empuja el carro y la petaca entra.'],['Vuelve a trabarse','Las {z:placas} bajan y el {a:pilar} queda atrapado al otro lado.']];
// Una sola cuenta para el dibujo y para el modelo. t: 0 cerrada · 1 placas arriba · 2 abierta · 3 placas abajo.
export const LIFT=[8,17,12,20,10],W=56,ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
export const est=t=>{const l=t<=1?ease(t*1.15-.15):t<=2?1:1-ease((t-2)*1.4),c=ease(t-1);return{l,x:-W*c,a:t<=1?110-76*ease(t):t<=2?34-68*c:-34-76*ease(t-2)}};
const R=i=>30+LIFT[i],rad=g=>g*Math.PI/180;
// Contorno de una placa (y hacia arriba) y su ventana con el paso a la altura que le toca
const cont=i=>{const r=R(i),cy=-75-LIFT[i],h=Math.acos((-56-cy)/r);return{r,s:Math.sin(h)*r,h,cy}};
const vent=i=>{const g=-LIFT[i];return[[16,-28],[41,-28],[41,11],[16,11],[16,g+7],[-16,g+7],[-16,11],[-41,11],[-41,-28],[-16,-28],[-16,g-7],[16,g-7]]};
// ---- Dibujo
const COL=['#7fb2c6','#9d9be0','#74c3a4'];
export const dibuja=t=>{const e=est(t),P=(a)=>'M'+a.map(p=>p[0]+' '+-p[1]).join('L')+'Z';
  const placa=i=>{const k=cont(i);return `<g transform="translate(0 ${-LIFT[i]*e.l})"><path fill-rule="evenodd" fill="${COL[i]}" fill-opacity=".34" stroke="${COL[i]}" stroke-width="1.6" stroke-linejoin="round" d="M-78 -34H78V56H${k.s}A${k.r} ${k.r} 0 0 0 ${-k.s} 56H-78Z${P(vent(i))}"/></g>`};
  const di=[0,1,2].map(i=>`<rect x="-5" y="${-R(i)}" width="10" height="${R(i)}" rx="2" fill="#d98b4a" fill-opacity="${.45+.2*i}" stroke="#ffd2a3" stroke-width=".7"/>`).join('');
  const ok=t>.97&&t<2.03;
  return `<svg viewBox="-120 -78 288 200" role="img" aria-label="Cerradura de gorjas por dentro"><defs><linearGradient id="me" x2="0" y2="1"><stop stop-color="#66757a"/><stop offset="1" stop-color="#39464a"/></linearGradient></defs>
  <rect x="122" y="-78" width="46" height="216" fill="#4a372a"/><rect x="122" y="-20" width="46" height="40" fill="#0b100f"/><rect x="108" y="-56" width="7" height="172" rx="2" fill="#8b989b"/><rect x="107" y="-17" width="9" height="34" fill="#0b100f"/>
  <g transform="translate(${e.x} 0)"><path fill="url(#me)" stroke="#a9b7ba" stroke-width="1.2" d="M-46 -26H100V-15H156V15H100V40H38V24H18V40H-46Z"/></g>
  ${[0,1,2].map(placa).join('')}
  <rect x="${23+e.x}" y="-5" width="11" height="10" rx="1.5" fill="#f4d35e" stroke="#fff3c4" stroke-width="1"/>
  <g transform="translate(${e.x} 0)"><text x="128" y="4" text-anchor="middle" font-size="10" font-weight="600" fill="#fff" font-family="Barlow,sans-serif">Petaca</text></g>
  ${ok?`<path d="M-15 -7H15M-15 7H15" stroke="#f4d35e" stroke-width="1.6" stroke-dasharray="3 3"/>`:''}
  <g transform="translate(0 75) rotate(${e.a})">${di}<rect x="-4.5" y="-51" width="9" height="51" rx="2" fill="none" stroke="#ffd2a3" stroke-width="1.4" stroke-dasharray="3 2.4"/><circle r="11" fill="#d98b4a" stroke="#ffd2a3"/><circle r="4" fill="#0b100f"/></g>
  <text x="-112" y="-58" font-size="11" fill="#9fb0ae" font-family="Barlow,sans-serif">Pilar de paso</text><path d="M-46 -58H${28+e.x}V-8" fill="none" stroke="#f4d35e" stroke-width=".8"/>
  <text x="-112" y="80" font-size="11" fill="#9fb0ae" font-family="Barlow,sans-serif">Llave</text></svg>`};
// El modelo. Recibe la escena y la cámara; devuelve cómo se coloca en cada momento (t, separación de 0 a 1, giro).
export function modelo(T,s,cam){
  s.add(new T.HemisphereLight('#dff3ff','#2a2018',.55));const L=new T.DirectionalLight('#ffffff',.9);L.position.set(-120,200,260);s.add(L);const L2=new T.DirectionalLight('#ffcf9a',.35);L2.position.set(220,-40,120);s.add(L2);
  const G=new T.Group();s.add(G);const M=(c,o)=>new T.MeshStandardMaterial({color:new T.Color(c).convertSRGBToLinear(),metalness:.35,roughness:.42,...o});
  const ext=(sh,d,m)=>{const g=new T.ExtrudeGeometry(sh,{depth:d,bevelEnabled:true,bevelSize:.7,bevelThickness:.7,bevelSegments:2,curveSegments:24});g.translate(0,0,-d/2);return new T.Mesh(g,m)};
  const poli=a=>{const h=new T.Shape();a.forEach((p,i)=>i?h.lineTo(...p):h.moveTo(...p));h.closePath();return h};
  const PC=['#7fb2c6','#8f9fd6','#74c3a4','#9d9be0','#86c3cf'],pl=LIFT.map((l,i)=>{const k=cont(i),h=new T.Shape();h.moveTo(-78,34);h.lineTo(78,34);h.lineTo(78,-56);h.lineTo(k.s,-56);h.absarc(0,k.cy,k.r,Math.PI/2-k.h,Math.PI/2+k.h,false);h.lineTo(-78,-56);h.closePath();const w=new T.Path();vent(i).forEach((p,j)=>j?w.lineTo(...p):w.moveTo(...p));w.closePath();h.holes.push(w);const m=ext(h,3.4,M(PC[i]));G.add(m);return m});
  const car=new T.Group();G.add(car);car.add(ext(poli([[-46,26],[100,26],[100,15],[156,15],[156,-15],[100,-15],[100,-40],[38,-40],[38,-24],[18,-24],[18,-40],[-46,-40]]),5,M('#6d7c81')));
  const pil=new T.Mesh(new T.BoxGeometry(11,10,1),M('#f4d35e',{metalness:.1,roughness:.35,emissive:'#3a2a00'}));car.add(pil);
  const lla=new T.Group();lla.position.y=-75;G.add(lla);const co=M('#d98b4a',{metalness:.55,roughness:.35}),vas=new T.Mesh(new T.CylinderGeometry(10,10,1,32),co);vas.rotation.x=Math.PI/2;lla.add(vas);
  const die=[...LIFT.map((l,i)=>R(i)),51].map(h=>{const m=new T.Mesh(new T.BoxGeometry(9,h,3.6),co);m.position.y=h/2;lla.add(m);return m});
  const man=new T.Mesh(new T.TorusGeometry(17,5,14,36),co);lla.add(man);
  
  // El nombre de cada pieza, para enseñarlo al señalarla. La petaca es la punta del carro.
  const di=(n,...L)=>L.forEach(m=>{m.userData.di=n;});di('Gorja',...pl);di(p=>p.x>100?'Petaca':'Carro',car.children[0]);di('Pilar de paso',pil);di('Vástago',vas);di('Maneral',man);di('Diente de combinación',...die.slice(0,5));di('Diente de arrastre',die[5]);
  const pon=(tt,sep)=>{const e=est(tt),d=5+sep*22,z=i=>(5-i)*d;pl.forEach((m,i)=>m.position.set(0,LIFT[i]*e.l,z(i)));car.position.x=e.x;const lar=z(0)+10;pil.scale.z=lar;pil.position.set(28.5,0,lar/2);die.forEach((m,i)=>m.position.z=i<5?z(i):0);const v=z(0)+46;vas.scale.y=v;vas.position.z=v/2-8;man.position.z=v+4;man.rotation.y=Math.PI/2;lla.rotation.z=-rad(e.a);G.userData.c=z(0)/2;G.userData.lejos=455+85*sep};
  const dib=(a,b)=>{G.rotation.set(0,0,0);G.position.set(0,0,0);const o=new T.Vector3(30,-26,G.userData.c),q=new T.Quaternion().setFromEuler(new T.Euler(b,a,0));G.quaternion.copy(q);o.applyQuaternion(q);G.position.copy(o.negate());cam.position.set(0,0,G.userData.lejos);cam.lookAt(0,0,0);};
  return (t,sep,a,b)=>{pon(t,sep);dib(a,b);};
}
