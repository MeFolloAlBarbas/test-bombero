// Cómo se acuña una cabina. Manual de Ascensores (2026), 2.2.7: limitador de velocidad, cable, polea tensora, timonera y cajas de cuñas.
// Simplificado: palancas en un solo plano y una pareja de cuñas por guía. Aquí, el paracaídas actúa en descenso.
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Paracaídas del ascensor';
export const separa=['Ver las cuñas','Ver entero'];
export const pasos=[['Viaje normal','La cabina arrastra el {z:cable del limitador}, que hace girar la {a:polea del limitador}.'],['Baja demasiado rápido','Un trinquete bloquea la {a:polea del limitador}: para el {z:cable} y corta el motor.'],['La cabina sigue bajando','El {z:cable} ya no se mueve y tira de las {c:palancas}, que levantan las {r:cuñas}.'],['Las cuñas muerden las guías','Las {r:cuñas} se encajan contra las guías y la fricción para la cabina.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',G='#aebbb9';
// Medidas (y hacia abajo): GX guías · CX tramos del cable · RP radio de las poleas · Y1 e Y2 sus centros · PV ejes de las palancas
const GX=[-98,0],CX=[34,68],RP=17,PX=51,Y1=-70,Y2=78,PV=[-68,-30],CIE=8.6;
// baja: lo que ha bajado la cabina · d: lo que ha bajado ya con el cable parado · sube: lo que han subido las cuñas · hueco: lo que les falta para tocar la guía
export const est=t=>{const a=Math.min(1,t),y=14*a+24*a*a,k=Math.max(0,Math.min(1,t-1)),q=Math.max(0,Math.min(1,t-2)),d=12*(.35*k+.65*ease(k))+6.4*(1-(1-q)**2),g=Math.asin(d/64),sube=30*Math.sin(g);
  return{baja:y+d,cable:y,d,g:g*180/Math.PI,sube,hueco:Math.max(0,.4*(CIE-sube)),giro:y/RP*180/Math.PI,tri:ease((t-.82)/.18)};};
const G1=38/RP*180/Math.PI,DI=[0,1,2,3,4,5].map(i=>i*60+240+G1);   // al pararse, un resalte queda justo en el trinquete
export const dibuja=t=>{const e=est(t),y=e.baja,par=t>.97,n=v=>v.toFixed(2);
  const caja=gx=>`<g transform="translate(${gx} ${n(y)})">${[-1,1].map(s=>`<g transform="scale(${s} 1)"><path d="M7.500 -18L20 -18V12H18.500Z" fill="#46555a" stroke="#6d7c81" stroke-width="1"/><path transform="translate(${n(e.hueco)} ${n(-e.sube)})" d="M3 -12H6.500L14.500 8H3Z" fill="${R}"/></g>`).join('')}<path d="M-8 8L0 14L8 8" transform="translate(0 ${n(-e.sube)})" fill="none" stroke="${R}" stroke-width="2.400"/><path d="M-3 -22V2M3 -22V2" stroke="#fff" stroke-width="2" opacity="${ease((t-2.75)/.25)}"/></g>`;
  const pal=(px,s)=>`<g transform="translate(${px} ${n(14+y)}) rotate(${n(-s*e.g)})"><path d="M0 ${s*10}V0H${s*(s>0?64:30)}" fill="none" stroke="${C}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${s*30}" r="2.600" fill="${R}"/><circle r="3.600" fill="#0b100f" stroke="${C}" stroke-width="2"/></g>`;
  const q=e.g*Math.PI/180,sn=10*Math.sin(q),cs=10*Math.cos(q),guia=GX.map(x=>`<path d="M${x-3} -98h6V99h-6z" fill="#8b989b"/>`).join('');
  const rueda=(cy,c,dd)=>`<g transform="translate(${PX} ${cy}) rotate(${n(-e.giro)})">${dd?DI.map(a=>`<path d="M${RP-1} 3.500L${RP+6} -3.500H${RP-1}Z" fill="${c}" transform="rotate(${n(a)})"/>`).join(''):''}<circle r="${RP-1.500}" fill="#1d2829" stroke="${c}" stroke-width="4"/><path d="M-13 0H13M0 -13V13" stroke="${c}" stroke-opacity=".6" stroke-width="2.600"/></g>`;
  return `<svg viewBox="-128 -98 256 197" role="img" aria-label="Limitador de velocidad y paracaídas de un ascensor" font-family="Barlow,sans-serif" font-size="12" font-weight="500">${guia}
  <rect x="-78" y="${n(y-62)}" width="58" height="42" rx="3" fill="#2b383b" stroke="#dfe7e5" stroke-width="2.200"/><text x="-49" y="${n(y-37)}" text-anchor="middle" fill="#dfe7e5">Cabina</text><path d="M-118 ${n(y-20)}H20" stroke="#6d7c81" stroke-width="4"/>
  ${GX.map(caja).join('')}<path d="M${n(PV[1]+sn)} ${n(14+y+cs)}L${n(PV[0]+sn)} ${n(14+y-cs)}" stroke="${C}" stroke-width="2.600"/>${pal(PV[0],-1)}${pal(PV[1],1)}
  <text x="-49" y="${n(y-5)}" text-anchor="middle" fill="${R}">Cuñas</text><text x="-49" y="${n(y+37)}" text-anchor="middle" fill="${C}">Palancas</text>
  ${rueda(Y1,A,1)}${rueda(Y2,'#aebbb9',0)}<path d="M${CX[0]} ${Y1}A${RP} ${RP} 0 0 1 ${CX[1]} ${Y1}V${Y2}A${RP} ${RP} 0 0 1 ${CX[0]} ${Y2}Z" fill="none" stroke="${Z}" stroke-width="3"/><path d="M${CX[0]} ${Y1}V${Y2}" stroke="#28425c" stroke-width="3" stroke-dasharray="3 9" stroke-dashoffset="${n(-e.cable)}"/><path d="M${CX[1]} ${Y2}V${Y1}" stroke="#28425c" stroke-width="3" stroke-dasharray="3 9" stroke-dashoffset="${n(-e.cable)}"/>
  <rect x="${CX[0]-4}" y="${n(14+e.cable-4)}" width="8" height="8" rx="2" fill="${C}"/>
  <g transform="translate(19 -87) rotate(${n(-20*(1-e.tri))})"><path d="M0 0L20 0" stroke="${par?'#fff':G}" stroke-width="4" stroke-linecap="round"/><circle r="3" fill="#0b100f" stroke="${par?'#fff':G}" stroke-width="1.800"/></g>
  <text x="-6" y="-83" text-anchor="end" fill="${par?'#fff':G}" font-size="11">Trinquete</text><text x="77" y="-72" fill="${A}">Polea del</text><text x="77" y="-58" fill="${A}">limitador</text><text x="77" y="4" fill="${Z}">Cable</text><text x="77" y="76" fill="${G}">Polea</text><text x="77" y="90" fill="${G}">tensora</text><text x="77" y="-34" fill="${par?'#fff':G}" font-size="11">${par?'Motor':'Motor en'}</text><text x="77" y="-21" fill="${par?'#fff':G}" font-size="11">${par?'cortado':'marcha'}</text></svg>`;};
export function modelo(T,s,cam){
  s.add(new T.HemisphereLight('#dff3ff','#2a2018',.62));for(const [c,i,...p] of [['#ffffff',.85,-120,200,260],['#ffcf9a',.35,220,-40,120]]){const l=new T.DirectionalLight(c,i);l.position.set(...p);s.add(l);}
  const O=new T.Group();s.add(O);const M=(c,o)=>new T.MeshStandardMaterial({color:new T.Color(c).convertSRGBToLinear(),metalness:.3,roughness:.45,...o});
  const gr=M('#6d7c81'),os=M('#46555a'),am=M(A),az=M(Z),co=M(C),ro=M(R),cl=M(G);
  const pon=(g,n,m,x=0,y=0,z=0,pa=O)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.userData.di=n;pa.add(o);return o;},caja=(w,h,d)=>new T.BoxGeometry(w,h,d),cil=(r,l)=>{const g=new T.CylinderGeometry(r,r,l,32);g.rotateX(Math.PI/2);return g;};
  const ext=(p,d)=>{const h=new T.Shape();p.forEach((v,i)=>i?h.lineTo(...v):h.moveTo(...v));const g=new T.ExtrudeGeometry(h,{depth:d,bevelEnabled:false});g.translate(0,0,-d/2);return g;};
  GX.forEach(x=>{pon(caja(6,196,16),'Guía',cl,x);pon(caja(26,196,4),'Guía',cl,x,0,-10);});
  const cab=new T.Group();O.add(cab);pon(caja(58,42,58),'Cabina',M('#7f9299'),-49,41,0,cab);pon(caja(56,3,.8),'Cabina',os,-49,24,29.4,cab);pon(caja(1,38,.8),'Puerta de cabina',os,-49,41,29.4,cab);pon(caja(140,5,26),'Bastidor',gr,-49,19,-14,cab);
  const cu=[];GX.forEach(x=>{const g=new T.Group();g.position.x=x;cab.add(g);[-1,1].forEach(q=>{const b=pon(ext([[7.5*q,18],[20*q,18],[20*q,-12],[18.5*q,-12]],20),'Caja de cuñas',os,0,0,0,g);b.material=M('#5b6b70',{side:T.DoubleSide});const w=pon(ext([[3*q,12],[6.5*q,12],[14.5*q,-8],[3*q,-8]],17),'Cuña',ro,0,0,0,g);w.material=M(R,{side:T.DoubleSide});cu.push([w,q]);});cu.push([pon(caja(24,3.5,3),'Unión de las cuñas',ro,0,-9,10,g),0]);});
  const pal=PV.map((x,i)=>{const q=i?1:-1,g=new T.Group();g.position.set(x,-14,15);cab.add(g);pon(caja(i?64:32,5,4),'Palanca (timonera)',co,q*(i?32:16),0,0,g);pon(caja(5,12,4),'Palanca (timonera)',co,0,-q*5,0,g);pon(cil(4,10),'Eje de la palanca',gr,0,0,0,g);return g;});
  const barra=pon(caja(1,3.4,3),'Barra transmisora',co,0,0,20,cab);
  const rue=[[Y1,am,'Polea del limitador'],[Y2,cl,'Polea tensora']].map(([y,m,n],i)=>{const g=new T.Group();g.position.set(PX,-y,15);O.add(g);pon(new T.TorusGeometry(RP-2,3.2,12,40),n,m,0,0,0,g);pon(cil(5,12),n,m,0,0,0,g);[0,1,2].forEach(k=>{pon(caja(2*RP-6,3.4,4),n,m,0,0,0,g).rotation.z=k*Math.PI/3;});if(!i)DI.forEach(a=>{const r=pon(ext([[RP-1,-3.5],[RP+6,3.5],[RP-1,3.5]],6),'Resalte',m,0,0,0,g);r.rotation.z=-a*Math.PI/180;});return g;});
  const P=[];for(let i=0;i<=16;i++){const a=Math.PI*(1-i/16);P.push(new T.Vector3(PX+RP*Math.cos(a),-Y1+RP*Math.sin(a),15));}for(let i=0;i<=16;i++){const a=-Math.PI*i/16;P.push(new T.Vector3(PX+RP*Math.cos(a),-Y2+RP*Math.sin(a),15));}P.push(P[0].clone());
  const via=new T.CurvePath();P.slice(1).forEach((p,i)=>via.add(new T.LineCurve3(P[i],p)));pon(new T.TubeGeometry(via,240,1.5,10,false),'Cable del limitador',az);
  const marcas=Array.from({length:12},(_,i)=>pon(caja(4,2.4,4),'Cable del limitador',M('#4d7299'),CX[i%2],0,15)),mor=pon(caja(8,8,9),'Unión del cable con las palancas',co,CX[0],0,15);
  const tri=new T.Group();tri.position.set(19,87,15);O.add(tri);const bl=M('#ffffff');pon(caja(21,4,6),'Trinquete',bl,10,0,0,tri);pon(cil(3.6,10),'Trinquete',bl,0,0,0,tri);
  const rad=Math.PI/180;
  return (t,sep,a,b)=>{const e=est(t),k=ease((sep-.35)/.65),q=e.g*rad;cab.position.y=-e.baja;cu.forEach(([w,z])=>w.position.set(z*e.hueco,e.sube-(z?0:9),z?0:10));pal[0].rotation.z=-q;pal[1].rotation.z=q;
    const x0=PV[1]+10*Math.sin(q),y0=-14-10*Math.cos(q),x1=PV[0]+10*Math.sin(q),y1=-14+10*Math.cos(q);barra.position.set((x0+x1)/2,(y0+y1)/2,20);barra.scale.x=Math.hypot(x1-x0,y1-y0);barra.rotation.z=Math.atan2(y0-y1,x0-x1);
    rue.forEach(g=>{g.rotation.z=e.giro*rad;});tri.rotation.z=20*(1-e.tri)*rad;mor.position.y=-14-e.cable;marcas.forEach((m,i)=>{const v=((Math.floor(i/2)*25+(i%2?-1:1)*e.cable)%150+150)%150;m.position.y=74-v;});
    const f=new T.Vector3(-25*(1-k),(-e.baja-1)*k,8*k);O.rotation.set(b,a,0);O.position.copy(f.applyEuler(O.rotation).negate());cam.position.set(0,0,425-280*k);cam.lookAt(0,0,0);};
}
