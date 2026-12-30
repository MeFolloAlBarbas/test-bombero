// Cómo abre las dos puertas el operador. Manual de Ascensores (2026), «Secuencia de funcionamiento del operador de puerta».
// Visto desde el hueco. Simplificado: una hoja por puerta, un gancho y un rodillo fijo; los fabricantes lo resuelven de formas parecidas.
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Patín del operador de puerta';
export const separa=['Separar las puertas','Juntar las puertas'];
export const pasos=[['La cabina se acerca','La {z:puerta de planta} está cerrada: el gancho de su {r:cerradura} la sujeta.'],['El patín entra cerrado','Con la cabina a nivel, el {a:patín} queda entre los {c:rodillos} de la {r:cerradura}.'],['El patín se expande','Empuja los {c:rodillos} y levanta el gancho: la {r:cerradura} queda libre.'],['Las dos puertas se abren','La puerta de cabina arrastra con el {a:patín} la {z:puerta de planta}.'],['Al cerrar, todo al revés','Se cierran las dos puertas, el {a:patín} se recoge y la {r:cerradura} vuelve a trabar.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',G='#aebbb9';
// sube: lo que le falta a la cabina para estar a nivel · ex: patín abierto · abre: puertas abiertas · g: giro del gancho, el que le da el rodillo
export const est=t=>{const f=ease((t-3)/.6),c=ease((t-3.62)/.38),ex=t<=3?ease((t-1)/.85):1-c,xi=-2-4*Math.min(1,ex*3),xd=14+17*ex,em=Math.max(0,xd-18);return{sube:80*(1-ease(t/.92)),ex,abre:96*(t<=3?ease(t-2):1-f),xi,xd,g:Math.asin(em/38)*180/Math.PI};};
const n=v=>v.toFixed(2);
export const dibuja=t=>{const e=est(t),v=1-ease((t-2)*4)*(1-ease((t-3.7)*4)),r=e.g*Math.PI/180,hoja=x=>`<rect x="${x}" y="-22" width="6" height="58" rx="2" fill="${A}"/>`;
  const fl=e.ex>.05&&e.abre<2&&t<2.1?`<path d="M-26 34h-9m4 -4l-4 4l4 4M46 34h9m-4 -4l4 4l-4 4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="${e.ex}"/>`:'';
  return `<svg viewBox="-128 -98 256 197" role="img" aria-label="Patín del operador y cerradura de la puerta de planta" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <rect x="-28" y="-76" width="120" height="175" fill="#22302f"/><text x="30" y="24" text-anchor="middle" fill="#dfe7e5" opacity="${ease((e.abre-50)/30)}">Paso libre</text>
  <path d="M-128 -96H128V-78H-128Z" fill="#46555a"/><path d="M96 -78H128V99H96Z" fill="#2b383b"/>
  <g transform="translate(${n(-e.abre)} 0)"><rect x="-28" y="-76" width="120" height="175" rx="2" fill="#24384c" stroke="${Z}" stroke-width="2.200"/><text x="33" y="66" text-anchor="middle" fill="${Z}" opacity="${n(ease((t-.75)/.2))}">Puerta de planta</text><text x="33" y="-58" text-anchor="middle" fill="${Z}" opacity="${n(1-ease((t-.1)/.25))}">Puerta de planta</text>
  <circle cx="-14" cy="-6" r="8" fill="${C}"/><circle cx="-14" cy="-6" r="2.600" fill="#5b3517"/>
  <g transform="translate(26 -44) rotate(${n(-e.g)})"><path d="M0 40V0H43V13" fill="none" stroke="${R}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cy="38" r="8" fill="${C}"/><circle cy="38" r="2.600" fill="#5b3517"/><circle r="4" fill="#0b100f" stroke="${R}" stroke-width="2.400"/></g></g>
  <path d="M100 -18H60V-34" fill="none" stroke="#dfe7e5" stroke-width="6" stroke-linejoin="round"/>
  <g transform="translate(${n(-e.abre)} ${n(e.sube)})"><rect x="-23" y="-68" width="110" height="180" rx="2" fill="#fff" fill-opacity=".07" stroke="#dfe7e5" stroke-width="1.600"/><text x="33" y="86" text-anchor="middle" fill="#dfe7e5" opacity="${n(ease((t-.75)/.2))}">Puerta de cabina</text><text x="33" y="-50" text-anchor="middle" fill="#dfe7e5" opacity="${n(1-ease(t/.2))}">Puerta de cabina</text>
  <path d="M8 -12L${n(e.xi+3)} -16M8 -12L${n(e.xd-3)} -8M8 26L${n(e.xi+3)} 22M8 26L${n(e.xd-3)} 30" stroke="#a8903a" stroke-width="3" stroke-linecap="round"/><circle cx="8" cy="-12" r="2.600" fill="#dfe7e5"/><circle cx="8" cy="26" r="2.600" fill="#dfe7e5"/>${hoja(e.xi)}${hoja(e.xd-6)}${fl}</g>
  <g opacity="${n(v)}" text-anchor="end"><text x="-42" y="-52" fill="${R}">Cerradura</text><path d="M-39 -56L24 -46" stroke="${R}" stroke-width=".9"/><text x="-42" y="-2" fill="${C}">Rodillos</text><path d="M-39 -6H-23" stroke="${C}" stroke-width=".9"/><g opacity="${ease((t-.6)/.3)}"><text x="-42" y="26" fill="${A}">Patín</text><path d="M-39 22L-3 20" stroke="${A}" stroke-width=".9"/></g></g></svg>`;};
export function modelo(T,s,cam){
  s.add(new T.HemisphereLight('#dff3ff','#2a2018',.62));for(const [c,i,...p] of [['#ffffff',.85,-120,200,260],['#ffcf9a',.35,220,-40,120]]){const l=new T.DirectionalLight(c,i);l.position.set(...p);s.add(l);}
  const O=new T.Group();s.add(O);const M=(c,o)=>new T.MeshStandardMaterial({color:new T.Color(c).convertSRGBToLinear(),metalness:.3,roughness:.45,...o});
  const pon=(g,n,m,x=0,y=0,z=0,pa=O)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.userData.di=n;pa.add(o);return o;},caja=(w,h,d)=>new T.BoxGeometry(w,h,d),cil=(r,l)=>{const g=new T.CylinderGeometry(r,r,l,32);g.rotateX(Math.PI/2);return g;};
  const gr=M('#46555a'),am=M(A),co=M(C),ro=M(R),cl=M('#dfe7e5'),pared=M('#2b383b');
  pon(caja(236,18,20),'Dintel',gr,-10,87,-8);pon(caja(100,176,6),'Pared del hueco',pared,-78,-10,-22);pon(caja(16,176,6),'Pared del hueco',pared,100,-10,-22);
  pon(caja(6,18,8),'Cerradero (fijo)',cl,60,26,1);pon(caja(46,6,8),'Cerradero (fijo)',cl,80,18,1);pon(caja(6,6,24),'Cerradero (fijo)',cl,100,18,-9);
  const pl=new T.Group();O.add(pl);pon(caja(120,172,5),'Puerta de planta',M('#5f86ad'),32,-10,-10,pl);pon(cil(8,18),'Rodillo fijo',co,-14,6,2,pl);
  const ga=new T.Group();ga.position.set(26,44,1);pl.add(ga);pon(caja(6,42,6),'Gancho de la cerradura',ro,0,-19,0,ga);pon(caja(46,6,6),'Gancho de la cerradura',ro,20,0,0,ga);pon(caja(6,16,6),'Gancho de la cerradura',ro,43,-8,0,ga);pon(cil(8,16),'Rodillo que mueve el gancho',co,0,-38,1,ga);pon(cil(4.500,16),'Eje del gancho',cl,0,0,-2,ga);
  const cb=new T.Group();O.add(cb);const vid=M('#dfe7e5',{transparent:true,opacity:.13,depthWrite:false});pon(caja(110,164,3),'Puerta de cabina',vid,32,-14,27,cb);[[32,68,110,4],[32,-96,110,4],[-23,-14,4,164],[87,-14,4,164]].forEach(([x,y,w,h])=>pon(caja(w,h,4),'Puerta de cabina',cl,x,y,27,cb));
  const ho=[0,1].map(()=>pon(caja(6,58,22),'Patín',am,0,-7,12,cb)),br=[0,1,2,3].map(()=>pon(caja(1,3.500,3),'Brazo del patín',M('#a8903a'),0,0,22,cb));[12,-26].forEach(y=>pon(cil(3,8),'Eje del patín',cl,8,y,23,cb));
  const rad=Math.PI/180;
  return (t,sep,a,b)=>{const e=est(t),k=ease((sep-.35)/.65);pl.position.x=-e.abre;ga.rotation.z=e.g*rad;cb.position.set(-e.abre,-e.sube,75*k);ho[0].position.x=e.xi+3;ho[1].position.x=e.xd-3;
    br.forEach((o,i)=>{const y=i<2?12:-26,x1=(i%2?e.xd-3:e.xi+3),dy=i%2?-4:4,L=Math.hypot(x1-8,dy);o.scale.x=L;o.position.set((8+x1)/2,y+dy/2,22);o.rotation.z=Math.atan2(dy,x1-8);});
    const f=new T.Vector3(-8,-4-32*(1-ease(t)),10+26*k);O.rotation.set(b,a,0);O.position.copy(f.applyEuler(O.rotation).negate());cam.position.set(0,0,445+55*k+75*(1-ease(t)));cam.lookAt(0,0,0);};
}
