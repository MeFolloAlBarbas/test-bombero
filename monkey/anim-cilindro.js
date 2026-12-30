// Cómo gira un cilindro europerfil. Manual de Accesos forzados, 7.3: sin llave, los contrapernos traban el rotor; con la suya, todo queda en la línea de corte.
export const titulo='Cilindro europerfil';
export const separa=['Cerrar el cilindro','Ver por dentro'];
export const pasos=[['Sin llave no gira','Los {z:contrapernos}, empujados por los muelles, entran en el {a:rotor} y lo traban.'],['Entra la llave','La rampa de la {c:llave} baja los {r:pernos}, y estos a los {z:contrapernos}.'],['Todo en la línea de corte','Cada {r:perno} cae en su valle: se juntan con los {z:contrapernos} justo en el borde del {a:rotor}.'],['Gira el rotor','Los {r:pernos} giran con la {c:llave}, y los {z:contrapernos} se quedan abajo. Así la llave no puede salir.']];
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
// Medidas del cilindro: y hacia arriba, el eje del rotor en 0, x a lo largo. VAL: hasta dónde baja el corte de la llave en cada perno.
export const RR=22,PX=[-44,-22,0,22,44],VAL=[-7,-3,-10,-5,-8],CON=15,FONDO=-62,PUNTA=62,ARR=11;
const LARGO=VAL.map(v=>v+RR),SIN=3;   // el perno llena justo de su valle a la línea de corte
// El borde de abajo de la llave: rampa en la punta y un valle por perno
const borde=x=>{let y=-13;for(let i=0;i<5;i++)y=Math.max(y,Math.min(VAL[i],VAL[i]-(Math.abs(x-PX[i])-3)*.8));const p=PUNTA-x;return p<16?Math.max(y,-13+(16-p)*1.1):y;};
// t: 0 sin llave · 1 a medio entrar · 2 dentro · 3 rotor girado
export const est=t=>{const k=-150+90*ease(t)*1+60*ease(t-1),giro=90*ease(t-2);
  const pin=PX.map((x,i)=>{const p=x-k,sin=SIN,con=p>-58&&p<PUNTA?Math.min(sin,borde(p)):sin;const cab=k>-149&&p<PUNTA?con:sin,base=cab-LARGO[i];return{x,cab,base,con:base};});
  return{k,giro,pin};};
const C={a:'#f4d35e',z:'#9fc3e8',c:'#d98b4a',r:'#f08fa8',g:'#6d7c81'};
const perfil=()=>{const L=[];for(let x=-58;x<=PUNTA;x+=1)L.push([x,borde(x)]);return[[-58,ARR],[PUNTA-8,ARR],[PUNTA,4],...L.reverse()];};
export const dibuja=t=>{const e=est(t),g=e.giro,giro=Math.cos(g*Math.PI/180);
  const m=(x,y,h,w,c,r=1.5)=>`<rect x="${x-w/2}" y="${y}" width="${w}" height="${Math.max(0,h).toFixed(2)}" rx="${r}" fill="${c}"/>`;
  const muelle=(x,y0,y1)=>{let d=`M${x-4} ${y0}`;for(let i=1;i<=8;i++)d+=`L${x+(i%2?4:-4)} ${(y0+(y1-y0)*i/8).toFixed(1)}`;return `<path d="${d}" fill="none" stroke="#c3cfcd" stroke-width="1.3"/>`};
  const P=perfil().map(p=>`${(p[0]+e.k).toFixed(1)} ${(-p[1]*giro).toFixed(1)}`).join('L'),listo=t>1.96;
  return `<svg viewBox="-125 -52 240 184.600" role="img" aria-label="Corte de un cilindro europerfil" font-family="Barlow,sans-serif" font-size="11" font-weight="500"><g transform="translate(-4 20)">
  <rect x="-66" y="-34" width="132" height="100" rx="7" fill="#46555a"/><rect x="-66" y="${-RR}" width="132" height="${2*RR}" fill="${C.a}" fill-opacity=".9"/>
  ${PX.map(x=>`<rect x="${x-5.5}" y="${RR}" width="11" height="${-FONDO-RR}" fill="#1d2829"/>`).join('')}${g<45?PX.map(x=>`<rect x="${x-5.5}" y="-6" width="11" height="${RR+6}" fill="#5c4a10" opacity="${giro}"/>`).join(''):''}
  <rect x="-66" y="-12" width="132" height="24" fill="#5c4a10" opacity="${.9*Math.max(.25,giro)}"/>
  <path d="M${P}Z" fill="${C.c}" stroke="#ffd2a3" stroke-width=".8"/>${e.k>-150?`<g transform="translate(${e.k-76} 0) scale(1 ${Math.max(.22,giro)})"><circle r="19" fill="${C.c}" stroke="#ffd2a3" stroke-width=".8"/><circle cx="-6" r="5" fill="#0b100f"/></g>`:''}
  ${e.pin.map((p,i)=>muelle(p.x,-p.con+CON,-FONDO)+m(p.x,-p.con,CON,9.5,C.z)+(giro>.12?`<g transform="scale(1 ${giro})">${m(p.x,-p.cab+3,LARGO[i]-3,9.5,C.r)}<path d="M${p.x-4.7} ${-p.cab+3.6}L${p.x} ${-p.cab}L${p.x+4.7} ${-p.cab+3.6}Z" fill="${C.r}"/></g>`:'')).join('')}
  <path d="M-72 ${RR}H74" stroke="${listo?'#fff':'#ff8b7a'}" stroke-width="${listo?1.6:1}" stroke-dasharray="4 3"/>
  <g text-anchor="end" fill="${listo?'#fff':'#ff9f91'}"><text x="-74" y="${RR+13}">Línea</text><text x="-74" y="${RR+25}">de corte</text></g><g><text x="71" y="-12" fill="${C.a}">Rotor</text><text x="71" y="14" fill="${C.r}">Pernos</text><text x="71" y="38" fill="${C.z}">Contra-</text><text x="71" y="50" fill="${C.z}">pernos</text></g></g></svg>`};
// El modelo: el cuerpo se abre por la mitad para ver los pernos y el rotor gira con la llave.
export function modelo(T,s,cam){
  s.add(new T.HemisphereLight('#dff3ff','#2a2018',.6));for(const [c,i,...p] of [['#ffffff',.85,-120,200,260],['#ffcf9a',.35,220,-40,120]]){const l=new T.DirectionalLight(c,i);l.position.set(...p);s.add(l);}
  const G=new T.Group();s.add(G);const M=(c,o)=>new T.MeshStandardMaterial({color:new T.Color(c).convertSRGBToLinear(),metalness:.35,roughness:.42,...o});
  // Contorno del europerfil en el plano (z, y), media pieza: círculo arriba y pata abajo
  const mitad=()=>{const h=new T.Shape();h.moveTo(0,34);h.absarc(0,0,34,Math.PI/2,-Math.PI/2+.5,true);h.lineTo(16.3,-60);h.absarc(0,-60,16.3,0,-Math.PI/2,true);h.lineTo(0,-RR);h.absarc(0,0,RR+.4,-Math.PI/2,Math.PI/2,false);h.closePath();return h;};
  const ext=(h,d,m)=>{const g=new T.ExtrudeGeometry(h,{depth:d,bevelEnabled:false,curveSegments:40});g.translate(0,0,-d/2);const o=new T.Mesh(g,m);o.rotation.y=Math.PI/2;return o;};
  const gris=M(C.g,{side:T.DoubleSide}),caras=[1,-1].map(q=>{const g=new T.Group(),m=ext(mitad(),132,gris);g.add(m);g.scale.z=q;G.add(g);return g;});
  // Rotor: dos medias cañas con la ranura de la llave en medio, para ver lo de dentro
  const rot=new T.Group();G.add(rot);const am=M(C.a,{metalness:.25,side:T.DoubleSide}),cana=()=>{const h=new T.Shape(),k=Math.asin(5.2/RR);h.moveTo(5.2,Math.cos(k)*RR);h.absarc(0,0,RR,Math.PI/2-k,-Math.PI/2+k,true);h.closePath();return h;};
  const roto=[1,-1].map(q=>{const g=new T.Group();g.add(ext(cana(),132,am));g.scale.z=q;rot.add(g);return g;});
  const h=new T.Shape();perfil().forEach((p,i)=>i?h.lineTo(...p):h.moveTo(...p));h.closePath();const co=M('#eda46a',{metalness:.3,roughness:.4}),lla=new T.Group(),hoja=new T.ExtrudeGeometry(h,{depth:3.4,bevelEnabled:true,bevelSize:.3,bevelThickness:.3,bevelSegments:1});hoja.translate(0,0,-1.7);
  const cab=new T.Shape();cab.absarc(-76,0,20,0,Math.PI*2);const ag=new T.Path();ag.absarc(-83,0,5,0,Math.PI*2);cab.holes.push(ag);const cg=new T.ExtrudeGeometry(cab,{depth:4,bevelEnabled:true,bevelSize:.6,bevelThickness:.6,bevelSegments:2,curveSegments:40});cg.translate(0,0,-2);lla.add(new T.Mesh(hoja,co),new T.Mesh(cg,co));rot.add(lla);
  const cil=(r,a,m)=>new T.Mesh(new T.CylinderGeometry(r,r,a,24),m),ro=M(C.r),az=M(C.z),mu=M('#c3cfcd');
  const per=PX.map((x,i)=>{const g=new T.Group(),a=LARGO[i]-4,c=cil(4.6,a,ro),p=new T.Mesh(new T.ConeGeometry(4.6,4,24),ro);c.position.y=-4-a/2;p.position.y=-2;g.add(c,p);g.position.x=x;rot.add(g);return g;});
  const con=PX.map(x=>{const g=cil(4.6,CON,az);g.position.x=x;G.add(g);return g;});
  const mue=PX.map(x=>{const P=[];for(let i=0;i<=90;i++){const q=i/90;P.push(new T.Vector3(Math.cos(q*Math.PI*12)*3.8,-q,Math.sin(q*Math.PI*12)*3.8));}
    // El grosor del alambre no puede estirarse con el muelle: se dibuja como línea
    const g=new T.Line(new T.BufferGeometry().setFromPoints(P),new T.LineBasicMaterial({color:'#dfe7e5'}));g.position.x=x;G.add(g);return g;});
  // El nombre de cada pieza, para enseñarlo al señalarla
  const di=(n,...L)=>L.forEach(o=>o.traverse(m=>{m.userData.di=n;}));di('Cuerpo',...caras);di('Rotor',...roto);di('Llave',lla);di('Perno',...per);di('Contraperno',...con);di('Muelle',...mue);
  return (t,sep,a,b)=>{const e=est(t);lla.position.x=e.k;lla.visible=e.k>-149.5||t>0;rot.rotation.x=-e.giro*Math.PI/180;
    e.pin.forEach((p,i)=>{per[i].position.y=p.cab;con[i].position.y=p.con-CON/2;const y=p.con-CON;mue[i].position.y=y;mue[i].scale.y=y-FONDO;});
    // Abierto se quita la mitad de delante del cuerpo y del rotor; el botón la acerca y lo cierra
    const ab=1-(sep-.35)/.65,abierto=ab>.98;caras[1].visible=roto[1].visible=!abierto;caras[1].position.z=60*ab;roto[1].position.z=30*ab;
    G.rotation.set(b,a,0);G.position.set(14,15,0);cam.position.set(0,0,365);cam.lookAt(0,0,0);};
}
