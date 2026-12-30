// Cerrojo FAC, sistema R. Manual de Accesos forzados, 9.1: la corona corre la barra; por dentro la libera un pulsador, y a medio recorrido la llave no entra.
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Cerrojo FAC con pulsador';
export const separa=['Montar la puerta','Ver por dentro'];
export const pasos=[['Echado','La {z:barra} está metida en el cerradero. Una {a:corona} dentada va unida al rotor.'],['Desde fuera, con llave','La {c:llave} gira el rotor y la {a:corona} corre la {z:barra}. No tiene leva.'],['Desde dentro, sin llave','Se aprieta el {r:pulsador}, que libera la {z:barra}, y se corre a mano. Al llegar al final, sale.'],['Barra a medio recorrido','Si la {z:barra} se queda a medias, el {r:pulsador} no sale: sigue apretado.'],['La llave no entra','Con el {r:pulsador} apretado, la {c:llave} no entra desde fuera y no podemos abrir.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',B='#dfe7e5',REC=36,RC=13,HUN=18,TOPE=.717;
// barra: 0 echada, 1 recogida. giro: grados de la corona. pul: cuánto está apretado. lla: 0 fuera de la puerta, 1 metida hasta el fondo
export const est=t=>{const en=ease(t/.4),ab=ease((t-.42)/.55),sal=ease((t-1.02)/.25),ap=ease((t-1.3)/.15),me=ease((t-1.48)/.36),su=ease((t-1.86)/.12),ap2=ease((t-2.1)/.2),me2=ease((t-2.35)/.5),in2=ease((t-3.2)/.6);
  return{barra:ab-me+.5*me2,giro:ab*REC/RC*180/Math.PI,pul:ap-su+ap2,lla:en-sal+TOPE*in2,ve:ease(t/.12)*(1-ease((t-1.2)/.1))+ease((t-3.05)/.15),no:ease((t-3.75)/.2)};};
const n=v=>v.toFixed(1),tx=(x,y,c,s,o=1,a='middle')=>o<.02?'':`<text x="${x}" y="${y}" fill="${c}" text-anchor="${a}" opacity="${o.toFixed(2)}">${s}</text>`;
const LL=46,rueda=(r,k=12)=>{const L=[];for(let i=0;i<k;i++)for(const [q,d] of [[r-2,-.36],[r+2,-.16],[r+2,.16],[r-2,.36]]){const a=(i+d)*2*Math.PI/k;L.push([Math.cos(a)*q,Math.sin(a)*q]);}return L;};
export const dibuja=t=>{const e=est(t),bx=-REC*e.barra,h=HUN*e.pul,kx=-LL*(1-e.lla)-4,Y=154,cg=e.pul;
  let di='';for(let x=76;x<=170;x+=6.810)di+=`M${n(x)} 47l1 4h2.400l1 -4`;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Cerrojo FAC por dentro y en corte" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <rect width="194" height="97" fill="#26302f"/><rect x="197" width="63" height="97" fill="#3d3329"/><path d="M200 26h26v30h-26" fill="none" stroke="#aebbb9" stroke-width="4.500"/><rect x="36" y="22" width="150" height="66" rx="6" fill="#141c1c" stroke="#6d7c81" stroke-width="2.500"/>
  <g transform="translate(${n(bx)} 0)"><path d="M56 31H216q4 0 4 4v8q0 4 -4 4H56Z${di}" fill="${Z}"/><rect x="104" y="25" width="14" height="9" rx="3" fill="${B}"/></g>
  <g transform="translate(110 65)"><g transform="rotate(${n(-e.giro)})" opacity="${(1-.45*cg).toFixed(2)}"><path d="M${rueda(RC+1).map(p=>p.map(n).join(' ')).join('L')}Z" fill="${A}"/></g><circle r="8.500" fill="#0b100f"/><circle r="${n(7.5-1.500*cg)}" fill="${R}" opacity="${(1-.3*cg).toFixed(2)}"/></g>
  ${tx(8,14,B,'Visto por dentro',1,'start')}${tx(130,74,R,cg>.5?'Apretado':'Pulsador',1,'start')}${tx(228,74,B,'Cerradero')}${tx(72,75,A,'Corona')}
  <rect y="98" width="260" height="102" fill="#0b100f"/><path d="M0 98H260" stroke="#46555a" stroke-width="2"/>${tx(8,114,B,'Fuera',1,'start')}${tx(252,114,B,'Dentro',1,'end')}
  <rect x="96" y="102" width="50" height="98" fill="#3a4643"/><rect x="88" y="${Y-15}" width="70" height="30" rx="2" fill="#6d7c81"/><rect x="88" y="${Y-10}" width="70" height="20" fill="#5c4a10"/><rect x="88" y="${Y-4}" width="70" height="8" fill="#0b100f"/>
  <path d="M146 119H232V174H146" fill="none" stroke="#6d7c81" stroke-width="2.500"/><rect x="180" y="120" width="13" height="13" rx="1.500" fill="${Z}"/><path d="M181 133h11l-1.500 4h-8z" fill="${Z}"/>
  <g transform="translate(${n(-h)} 0)"><rect x="150" y="${Y-3}" width="36" height="6" fill="${R}"/><rect x="182" y="${Y-19}" width="9" height="38" rx="2" fill="${A}"/><rect x="191" y="${Y-8}" width="56" height="16" rx="3" fill="${R}"/></g>
  <g opacity="${e.ve.toFixed(2)}" transform="translate(${n(kx+106)} ${Y})"><path d="M-58 -2.800H40l3 2.800l-3 2.800H-58Z" fill="${C}"/><path d="M-18 -2.800l3 -1l3 1l3 -1l3 1l3 -1l3 1" fill="${C}"/><ellipse cx="-62" rx="13" ry="${n(3+9*Math.abs(Math.cos(e.giro*Math.PI/180)))}" fill="${C}"/><ellipse cx="-66" rx="3" ry="${n(3*Math.abs(Math.cos(e.giro*Math.PI/180)))}" fill="#0b100f"/></g>
  ${tx(256,189,R,'Pulsador',1,'end')}${tx(198,133,Z,'Barra',1,'start')}${tx(186,189,A,'Corona')}${tx(121,192,B,'Puerta')}${tx(44,Y+28,C,'Llave',e.ve)}${e.no>.02?`<g opacity="${e.no.toFixed(2)}">${tx(48,Y-20,'#ff8b7a','No entra')}<path d="M132 ${Y-13}v26" stroke="#ff8b7a" stroke-width="2.500"/></g>`:''}</svg>`;};
// Modelo: la puerta se vuelve transparente para ver la llave, el rotor, la corona, la barra y el pulsador. x a lo largo de la barra, z hacia dentro de la casa.
export function modelo(T,s,cam){
  s.add(new T.HemisphereLight('#dff3ff','#2a2018',.65));for(const [c,i,...p] of [['#ffffff',.85,-90,200,260],['#ffcf9a',.35,220,-40,-120]]){const l=new T.DirectionalLight(c,i);l.position.set(...p);s.add(l);}
  const G=new T.Group();s.add(G);const M=(c,o)=>new T.MeshStandardMaterial({color:new T.Color(c).convertSRGBToLinear(),metalness:.3,roughness:.45,...o});
  const po=(g,m,x,y,z,P=G)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);P.add(o);return o;},caja=(a,b,c)=>new T.BoxGeometry(a,b,c),cil=(r,l)=>{const g=new T.CylinderGeometry(r,r,l,32);g.rotateX(Math.PI/2);return g;};
  const ma=M('#5a6b67',{transparent:true}),puerta=po(caja(150,120,20),ma,-20,0,-22),mc=M('#8b999c',{transparent:true}),tapa=po(caja(124,64,3),mc,-22,8,28);po(caja(50,5,.8),M('#0b100f'),-16,7,1.500,tapa);
  const marco=po(caja(24,120,20),M('#6b5644'),69,0,-22),gr=M('#c3cfcd'),cer=[po(caja(24,3,24),gr,69,32,4),po(caja(24,3,24),gr,69,8,4),po(caja(3,27,24),gr,82,20,4)];
  const cuerpo=po(cil(15,30),M('#6d7c81',{transparent:true,opacity:.35}),-20,-12,-22),rot=new T.Group();rot.position.set(-20,-12,0);G.add(rot);
  const roM=M('#b99a2e'),med=[1,-1].map(q=>po(caja(7,16,40),roM,q*5.5,0,-16,rot)),cor=new T.Group();rot.add(cor);
  const h=new T.Shape();rueda(RC+1).forEach((p,i)=>i?h.lineTo(...p):h.moveTo(...p));h.closePath();const eg=new T.ExtrudeGeometry(h,{depth:9,bevelEnabled:false}),cm=new T.Mesh(eg,M(A));cm.position.z=6;cor.add(cm);
  const pul=new T.Group();pul.position.set(-20,-12,0);G.add(pul);const rm=M(R);po(cil(7.5,22),rm,0,0,26,pul);po(caja(3,6,16),rm,0,0,5,pul);
  const bar=new T.Group();G.add(bar);const bm=M(Z);po(caja(140,16,9),bm,7,14,10.500,bar);for(let i=0;i<13;i++)po(caja(3,4,9),bm,-42+i*6.810,5,10.500,bar);const tir=po(cil(5,24),gr,-20,15,27,bar);
  const lla=new T.Group();lla.position.set(-20,-12,0);G.add(lla);const km=M('#eda46a');po(caja(3,6.500,56),km,0,0,-28,lla);po(cil(12,3.500),km,0,0,0,lla).rotation.y=Math.PI/2;lla.children[1].position.z=-64;
  const di=(q,...L)=>L.forEach(o=>o.traverse(m=>{m.userData.di=q;}));di('Puerta',puerta);di('Tapa del cerrojo',tapa);di('Marco',marco);di('Cerradero',...cer);di('Cilindro',cuerpo);di('Rotor',...med);di('Corona',cor);di('Pulsador',pul);di('Barra',bar);di('Tirador',tir);di('Llave',lla);
  return (t,sep,a,b)=>{const e=est(t),ab=1-(sep-.35)/.65,h=13*e.pul;bar.position.x=-REC*e.barra;rot.rotation.z=e.giro*Math.PI/180;cor.position.z=-h;pul.position.z=-h;
    lla.visible=e.ve>.02;lla.position.z=-4-LL*(1-e.lla);lla.rotation.z=e.giro*Math.PI/180;
    ma.opacity=1-.8*ab;ma.depthWrite=ab<.5;tapa.visible=ab<.98;tapa.position.z=28+50*ab;mc.opacity=1-ab*.9;
    G.rotation.set(b-.5,a+1.2,0);G.position.set(6,0,0);cam.position.set(0,0,370);cam.lookAt(0,0,0);};
}
