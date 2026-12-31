// Las figuras de la ficha de la viga: una persona de 1,75 m de perfil, a escala (1 unidad = 1 cm), con los músculos que trabajan encendidos.
export const f1=v=>Math.round(v*10)/10;
const mez=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u),suave=u=>u*u*(3-2*u),lim=v=>Math.min(1,Math.max(0,v));
// Contornos: [sitio a lo largo del hueso, grosor por delante, grosor por detrás].
const PERFIL={
  muslo:[[-.06,7,9],[.12,9.2,10.5],[.35,9.3,8.8],[.65,7.4,6.6],[.9,5.8,5],[1.02,5.6,4.6]],
  pierna:[[-.04,5.6,4.8],[.12,5,6],[.3,4.7,7.4],[.52,4,5.8],[.8,3.2,3.4],[1,3.4,3.6]],
  tronco:[[-.16,5,6],[-.06,8,11],[.08,9,12.4],[.24,8.7,9.4],[.42,8.8,8],[.62,10.6,9.6],[.82,11.6,11],[.98,8.4,10],[1.08,4,6]],
  brazo:[[-.12,5,5.4],[.08,6.6,6.8],[.3,5.6,6.2],[.6,5,4.9],[.92,3.9,4.1],[1.04,3.6,3.8]],
  antebrazo:[[-.05,3.8,4],[.2,4.9,4.4],[.45,4.2,3.8],[.8,2.9,2.8],[1,2.7,2.6]]};
// Curva suave y cerrada que pasa por todos los puntos.
function curva(P){const n=P.length;let d='M'+P[0].map(f1).join(' ');for(let i=0;i<n;i++){const a=P[(i+n-1)%n],b=P[i],c=P[(i+1)%n],e=P[(i+2)%n];d+=`C${f1(b[0]+(c[0]-a[0])/6)} ${f1(b[1]+(c[1]-a[1])/6)} ${f1(c[0]-(e[0]-b[0])/6)} ${f1(c[1]-(e[1]-b[1])/6)} ${f1(c[0])} ${f1(c[1])}`}return d+'Z'}
const grosor=(P,t)=>{let i=0;while(i<P.length-2&&P[i+1][0]<t)i++;const [a,b]=[P[i],P[i+1]],u=lim((t-a[0])/(b[0]-a[0]));return [a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u]};
// s: 1 si el hueso va hacia abajo con la persona de pie (muslo, brazo) y -1 si va hacia arriba (tronco).
const punto=(A,B,s,t,g)=>{const dx=B[0]-A[0],dy=B[1]-A[1],l=Math.hypot(dx,dy)||1;return [A[0]+dx*t+dy/l*g*s,A[1]+dy*t-dx/l*g*s]};
const forma=(A,B,k,s,c)=>`<path fill="var(--${c})" d="${curva([...PERFIL[k].map(([t,f])=>punto(A,B,s,t,f)),...PERFIL[k].slice().reverse().map(([t,,b])=>punto(A,B,s,t,-b))])}"/>`;
// Un músculo: la franja del contorno entre a y b, por delante (1) o por detrás (-1), con «hondo» de su grosor.
function musculo(A,B,k,s,a,b,lado,hondo,v){if(v<.04)return '';const D=[],F=[];for(let i=0;i<=5;i++){const t=a+(b-a)*i/5,g=grosor(PERFIL[k],t)[lado>0?0:1],e=Math.sin(Math.PI*(.08+.84*i/5));D.push(punto(A,B,s,t,lado*(g-.7)));F.unshift(punto(A,B,s,t,lado*(g-.7-g*hondo*e)))}
  return `<path fill="var(--mus)" opacity="${f1(v*.95)}" d="${curva([...D,...F])}"/>`}
// Codo o rodilla entre dos puntos. l: hacia qué lado dobla.
function dobla(A,B,a,b,l){const [x1,y1]=A,[x2,y2]=B,d=Math.max(1,Math.min(Math.hypot(x2-x1,y2-y1),a+b-.1)),t=Math.atan2(y2-y1,x2-x1),c=Math.acos(Math.max(-1,Math.min(1,(a*a+d*d-b*b)/(2*a*d))));return [x1+a*Math.cos(t+l*c),y1+a*Math.sin(t+l*c)]}
// Bota de trabajo de 26 cm: caña, empeine, puntera y suela con tacón. El tobillo, en (x, y); la suela, 9 cm más abajo.
const bota=([x,y],g=0)=>`<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(g)})"><path fill="var(--bot)" d="M-4.800-10.500H4.800C5-6 6-3 9-1.200 13 .6 17.800 1.600 18.400 6.800H-7C-7.600 3-5.300-1.500-4.800-10.500Z"/><path fill="var(--sue)" d="M-7.300 6.300H18.500Q18.800 9 16.800 9H1.500L.5 8H-.5L-1.500 9H-6.500Q-7.500 9-7.300 6.300Z"/><path d="M-5-8.600H4.900M12.300 1C11.300 2.600 11.200 4.400 11.500 6.200" stroke="var(--sue)" stroke-width="1" fill="none"/></g>`;
// La persona. c: cadera, h: hombro, m y m2: manos cercana y lejana, p y p2: tobillos, inc: giro de la cabeza, act: cuánto trabaja cada músculo (0 a 1),
// codo y rod: hacia dónde doblan; pg y pg2: giro de los pies. → [lo de detrás, cuerpo y pierna, brazo de delante]
export function figura({c,h,m,m2=m,p,p2=p,inc=0,act={},codo=1,codo2=codo,rod=-1,rod2=rod,pg=0,pg2=pg,casco=true}){
  const a=k=>act[k]||0,pierna=(q,l,g,f,on)=>{const k=dobla(c,q,43,42,l);return forma(c,k,'muslo',1,f)+forma(k,q,'pierna',1,f)+(on?musculo(c,k,'muslo',1,.1,.95,-1,1,a('femoral'))+musculo(c,k,'muslo',1,.1,.92,1,.95,a('cuadriceps'))+musculo(k,q,'pierna',1,.06,.6,-1,.9,a('gemelo')):'')+bota(q,g)};
  const brazo=(q,l,f,on)=>{const k=dobla(h,q,29,26,l);return forma(k,q,'antebrazo',1,f)+(on?musculo(k,q,'antebrazo',1,.02,.8,1,1,a('antebrazo'))+musculo(k,q,'antebrazo',1,.02,.8,-1,.8,a('antebrazo')):'')+forma(h,k,'brazo',1,f)+(on?musculo(h,k,'brazo',1,.2,.95,-1,1,a('triceps'))+musculo(h,k,'brazo',1,.25,.9,1,.9,a('biceps'))+musculo(h,k,'brazo',1,-.08,.28,1,1,a('hombro'))+musculo(h,k,'brazo',1,-.08,.28,-1,1,a('hombro')):'')+`<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="4.800" fill="var(--bot)"/>`};
  const an=Math.atan2(h[1]-c[1],h[0]-c[0]),q=[h[0]+Math.cos(an+.1)*24,h[1]+Math.sin(an+.1)*24],cu=[h[0]+Math.cos(an)*4,h[1]+Math.sin(an)*4],n=mez(cu,q,.7);
  const cara=`<g transform="translate(${f1(q[0])} ${f1(q[1])}) rotate(${f1(inc)})"><path fill="var(--cu)" d="M-8.500-6C-9 2-7.500 7-5.500 9.500L-5 13H4L4.500 10.500C7.500 11 9.200 9.500 9.200 7.500L9 5.500 9.800 4.500 9.200 3 11.200 1.500 9.200-3 9-7Z"/>${casco?`<path fill="var(--luz)" d="M-11.500-2.500C-12.500-16-3-19 2-18.500 9-18 13-12 13-6L17.500-3.500V-1.800H-11.500Z"/><path fill="var(--bot)" d="M3-1.500h8.500v4.200H5z"/><circle cx="-2.500" cy="2" r="4.300" fill="var(--bot)"/>`:'<path fill="var(--bot)" d="M-9.500 1C-11-10-6-13.500 0-13.500 6-13.500 9.500-10.500 9.500-6L3-6.500-3-3.500-5.500 2Z"/>'}</g>`;
  return [pierna(p2,rod2,pg2,'cu2')+brazo(m2,codo2,'cu2'),
    `<path d="M${cu.map(f1).join(' ')}L${n.map(f1).join(' ')}" stroke="var(--cu)" stroke-width="10.500" stroke-linecap="round"/>`+cara+forma(c,h,'tronco',-1,'cu')+musculo(c,h,'tronco',-1,.2,.56,-1,.75,a('lumbar'))+musculo(c,h,'tronco',-1,.46,.9,-1,1.05,a('dorsal'))+musculo(c,h,'tronco',-1,.74,1.02,-1,.9,a('trapecio'))+musculo(c,h,'tronco',-1,.02,.62,1,.75,a('abdomen'))+musculo(c,h,'tronco',-1,.66,.96,1,.95,a('pecho'))+pierna(p,rod,pg,'cu',1)+musculo(c,h,'tronco',-1,-.12,.2,-1,1.15,a('gluteo')),
    brazo(m,codo,'luz',1)]}

// ----- El golpe, copiado de un vídeo de la prueba fotograma a fotograma (Pedro, 31/12, 15:35: «aún no se parece del todo al real»).
// Sube casi recto y con la maza pegada al cuerpo, se sienta al bajarla y estira las piernas al pegar.
// Cada postura: cuándo (0 y 1, pegando), cadera, hombro, mano del final del mango, ángulo del mango y cuánto ha resbalado la otra mano.
// Pies a los lados de la viga y talones un poco por detrás de su cara (Pedro, 31/12, 15:09): el talón queda en 190 y la cara, 12 cm por delante.
export const CARA=202;
const L=72,POSE=[[0,170,142,212,112,205,146,84,22],[.07,171,142,212,111,203,147,89,22],[.23,182,137,211,97,206,134,38,25],[.35,190,135,208,88,208,125,2,29],[.46,193,136,206,87,216,119,-34,33],
  [.59,187,142,206,96,232,113,-62,34],[.7,181,150,208,107,235,121,-44,31],[.8,179,153,211,114,228,137,-8,29],[.88,177,150,213,115,222,143,22,27],[.95,173,145,213,113,212,144,56,24],[1,170,142,212,112,205,146,84,22]];
// Curva que pasa por todas las posturas sin frenar en cada una ni pasarse; solo se corta al pegar, que es donde la maza choca.
const CURVA=POSE[0].slice(1).map((_,k)=>{const v=POSE.map(q=>q[k+1]),h=[],m=[];for(let i=0;i<v.length-1;i++){h.push(POSE[i+1][0]-POSE[i][0]);m.push((v[i+1]-v[i])/h[i])}
  return v.map((y,i)=>[y,i===0?m[0]:i===m.length?m[i-1]:m[i-1]*m[i]<=0?0:2*m[i-1]*m[i]/(m[i-1]+m[i])])});
const postura=u=>{let i=0;while(i<POSE.length-2&&POSE[i+1][0]<u)i++;const h=POSE[i+1][0]-POSE[i][0],t=(u-POSE[i][0])/h,a=t*t*(3-2*t);return CURVA.map(c=>c[i][0]*(1-a)+c[i+1][0]*a+h*t*(1-t)*((1-t)*c[i][1]-t*c[i+1][1]))};
// Lo que hace cada músculo a lo largo del golpe: cuándo, cuánto dura y con qué fuerza.
const TRABAJO={lumbar:[.02,.2,.85],femoral:[.12,.24,.75],antebrazo:[0,.16,.8],gluteo:[.4,.2,1],trapecio:[.5,.16,.8],hombro:[.56,.12,.5],dorsal:[.82,.17,1],abdomen:[.86,.15,.95],triceps:[.9,.12,.85],cuadriceps:[.82,.2,1],gemelo:[.97,.1,.7]};
// Al pegar, el tronco queda a unos 50° de la vertical, la mano del final junto a la cadera y las piernas casi estiradas (Pedro, 31/12, 15:15).
// U: golpes dados y, en los decimales, por dónde va el siguiente (0 y 1, pegando). d: lo que avanza la viga. → postura, avance, retroceso del cuerpo, pies y músculos.
// Los pies andan hacia atrás (Pedro, 31/12, 15:20): uno en cada golpe, bajito y apoyando antes la punta, con el otro plantado; el cuerpo retrocede suave.
export function estado(U,d=8){const n=Math.floor(U),u=U-n;
  const p=postura(u);
  const paso=suave(lim((u-.1)/.64)),w=lim((u-.13)/.34),aire=Math.sin(Math.PI*w),pie=anda=>anda?[d*(2*suave(w)-.5-paso),3*aire,13*aire]:[d*(.5-paso),0,0];
  const act={};for(const k in TRABAJO){const [c,a,f]=TRABAJO[k],x=Math.abs(((u-c)%1+1.5)%1-.5);act[k]=f*Math.max(0,1-(x/a)**2)}
  return {p,av:d*(1-(1-Math.min(1,u/.2))**2),paso,pies:[pie(n%2===0),pie(n%2!==0)],act,d,u}}
export const PARADA=[.999,.52,.82,.3];   // dónde se queda el dibujo en cada parte: al pegar, subiendo, bajando y con la viga ya pasada
// El error de cada parte: la misma persona, mal puesta. cara: dónde queda la viga.
export const ERRORES=[
  {p:[172,141,216,114,213,146,66,20],cara:230,act:{lumbar:1,antebrazo:.6}},
  {p:[196,134,197,84,216,78,-122,46],cara:CARA,act:{hombro:1,trapecio:1,lumbar:.6}},
  {p:[194,135,204,86,240,116,24,24],cara:CARA,act:{hombro:1,triceps:1,antebrazo:.8}},
  {p:[166,146,205,113,188,150,102,20],cara:162,act:{triceps:.9,lumbar:.8,cuadriceps:.7}}];
export const cabezaMaza=u=>{const [,,,,x,y,a]=estado(u).p,r=a*Math.PI/180;return [x+Math.cos(r)*L,y+Math.sin(r)*L,a]};
const maza=(x,y,a)=>`<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})"><rect x="-10" y="-1.700" width="${L+8}" height="3.400" rx="1.700" fill="var(--mad)"/><rect x="${L-3.700}" y="-8.500" width="7.400" height="17" rx="1.300" fill="var(--ace2)"/><rect x="${L-3.700}" y="-8.500" width="7.400" height="2" rx="1" fill="var(--ace)"/></g>`;
// La viga, con la cara en x. peso: discos encima.
export const VIGA=(x,peso=0)=>`<g transform="translate(${f1(x)} 0)"><rect x="-100" y="227" width="100" height="7" fill="var(--mad)"/><rect x="-97" y="205" width="94" height="22" fill="var(--ace)"/><path d="M-97 205h94v2.600h-94zM-97 224.400h94v2.600h-94z" fill="var(--ace2)"/><path d="M-99.500 205h3v22h-3zM-3.800 205h3v22h-3z" fill="var(--ace2)"/><path d="M-.8 205H.4v22H-.8zM-100.800 205h1.300v22h-1.300z" fill="var(--bot)"/>${peso?`<path d="M-72 ${205-peso*5}h44v${peso*5}h-44z" fill="var(--bot)"/><path d="M-60 ${205-peso*5}v${peso*5}M-40 ${205-peso*5}v${peso*5}" stroke="var(--mus)" stroke-width="2.500"/>`:''}</g>`;
function efecto(u,x){
  if(u<.12){const o=1-u/.12,r=6+u*110;return `<path opacity="${f1(o)}" d="${[-62,-28,28,62].map(g=>{const a=g*Math.PI/180;return `M${f1(x+5+Math.cos(a)*r)} ${f1(214+Math.sin(a)*r*.8)}l${f1(Math.cos(a)*9)} ${f1(Math.sin(a)*7)}`}).join('')}" stroke="var(--mus)" stroke-width="2.600" stroke-linecap="round"/>`}
  if(u<.68)return '';const I=[],D=[],n=9,largo=Math.min(.17,u-.62);
  for(let k=0;k<=n;k++){const v=u-.012-largo*k/n,[x1,y1]=cabezaMaza(v),[x2,y2]=cabezaMaza(v-.004),l=Math.hypot(x1-x2,y1-y2)||1,g=6.5*(1-k/n);I.push([x1+(y1-y2)/l*g,y1-(x1-x2)/l*g]);D.unshift([x1-(y1-y2)/l*g,y1+(x1-x2)/l*g])}
  return `<path fill="var(--mus)" opacity="${f1(.6*lim((u-.68)/.1))}" d="${curva([...I,...D])}"/>`}
// Persona, viga y maza en su sitio. cara: la de la viga, si no es la del golpe.
// mov: en movimiento, con la estela de la maza al bajar y el destello al pegar.
export function golpe({p,av=0,paso=0,pies=[[0,0,0],[0,0,0]],act,d=8,u=0},cara,extra='',mov=false){
  const [cx,cy,hx,hy,mx,my,an,re]=p,r=an*Math.PI/180,o=[mx+Math.cos(r)*re,my+Math.sin(r)*re],[[a1,s1,g1],[a2,s2,g2]]=pies,alto=(s,g)=>219-s-Math.sin(g*Math.PI/180)*18.500,incl=(Math.atan2(hy-cy,hx-cx)*180/Math.PI+90)*.75;
  const [de,cu,br]=figura({c:[cx,cy],h:[hx,hy],m:[mx,my],m2:o,p:[199-a1,alto(s1,g1)],p2:[203-a2,alto(s2,g2)],pg:g1,pg2:g2,inc:incl,act});
  return de+(extra||VIGA(cara??CARA-av+d*paso))+cu+(mov&&u>.5?efecto(u,0):'')+maza(mx,my,an)+br+(mov&&u<.12?efecto(u,CARA-av+d*paso):'')}

// ----- Los ejercicios. Dos posturas, la salida y la llegada, y el material (q: mano cercana; a y b: por dónde va, de 0 a 1). Suelo en y = 190.
const disco=([x,y],r=22)=>`<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="var(--ace2)"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${r-4}" fill="var(--ace)"/><circle cx="${f1(x)}" cy="${f1(y)}" r="3" fill="var(--bot)"/>`;
const mancu=([x,y])=>`<rect x="${f1(x-13)}" y="${f1(y-1.8)}" width="26" height="3.600" fill="var(--ace)"/><rect x="${f1(x-16)}" y="${f1(y-8)}" width="8" height="16" rx="2" fill="var(--ace2)"/><rect x="${f1(x+8)}" y="${f1(y-8)}" width="8" height="16" rx="2" fill="var(--ace2)"/>`;
const caja=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="var(--ace2)"/>`;
const E={
  muerto:[{c:[72,136],h:[108,102],m:[106,157],p:[98,181]},{c:[97,98],h:[100,48],m:[105,103],p:[98,181]},{gluteo:1,femoral:1,lumbar:.8,antebrazo:.5},{delante:q=>disco([q[0]+1,q[1]+11])}],
  dominada:[{c:[90,126],h:[97,77],m:[104,22],p:[70,192],pg:40},{c:[84,92],h:[96,44],m:[104,22],p:[62,158],pg:40},{dorsal:1,biceps:.8,trapecio:.6},{fijo:'<path d="M20 20H180" stroke="var(--ace2)" stroke-width="5"/>',delante:(q,u)=>disco([102,134-34*u],12)}],
  banca:[{c:[112,122],h:[62,122],m:[66,102],p:[150,181],rod:-1,codo:-1},{c:[112,122],h:[62,122],m:[62,67],p:[150,181],rod:-1,codo:-1},{pecho:1,triceps:.9,hombro:.6},{fijo:caja(34,134,96,8)+caja(48,142,6,48)+caja(112,142,6,48),delante:q=>disco(q,20)}],
  granjero:[{c:[98,99],h:[102,49],m:[106,104],p:[76,177],p2:[122,181],pg:18,pg2:0},{c:[98,99],h:[102,49],m:[106,104],p:[122,181],p2:[76,177],pg:0,pg2:18},{antebrazo:1,trapecio:.8,abdomen:.5},{delante:q=>mancu([q[0],q[1]+5])}],
  bulgara:[{c:[84,100],h:[90,50],m:[93,105],p:[112,181],p2:[42,139],pg2:60},{c:[76,140],h:[92,93],m:[95,148],p:[112,181],p2:[42,139],pg2:60},{cuadriceps:1,gluteo:.9},{fijo:caja(14,150,46,8)+caja(20,158,5,32)+caja(50,158,5,32),delante:q=>mancu([q[0],q[1]+5])}],
  remo:[{c:[72,122],h:[112,92],m:[112,147],p:[100,181]},{c:[72,122],h:[112,92],m:[96,116],p:[100,181]},{dorsal:1,trapecio:.9,biceps:.6,lumbar:.5},{delante:q=>disco(q)}],
  pullover:[{c:[86,102],h:[104,55],m:[150,26],p:[98,181]},{c:[86,102],h:[104,55],m:[112,109],p:[98,181]},{dorsal:1,triceps:.7,abdomen:.7},{fijo:caja(186,-20,8,210),delante:q=>`<path d="M186-14L${f1(q[0])} ${f1(q[1])}" stroke="var(--ace)" stroke-width="2"/><rect x="${f1(q[0]-3)}" y="${f1(q[1]-8)}" width="6" height="16" rx="3" fill="var(--ace2)"/>`}],
  rueda:[{c:[56,144],h:[96,114],m:[104,168],p:[34,184],pg:75,rod:-1},{c:[86,152],h:[132,134],m:[172,170],p:[34,184],pg:75,rod:-1},{abdomen:1,dorsal:.7},{delante:q=>`<circle cx="${f1(q[0])}" cy="${f1(q[1]+8)}" r="12" fill="var(--ace2)"/><circle cx="${f1(q[0])}" cy="${f1(q[1]+8)}" r="7" fill="var(--ace)"/>`}],
  swing:[{c:[72,128],h:[110,96],m:[84,141],p:[98,181]},{c:[97,98],h:[96,48],m:[149,62],p:[98,181]},{gluteo:1,femoral:.9,lumbar:.6,abdomen:.5},{detras:(q,u)=>{const a=(200-190*u)*Math.PI/180,x=q[0]+Math.cos(a)*14,y=q[1]+Math.abs(Math.sin(a))*8+(1-u)*8;return `<circle cx="${f1(x)}" cy="${f1(y)}" r="10" fill="var(--ace2)"/><circle cx="${f1(q[0]+(x-q[0])*.3)}" cy="${f1(q[1]+(y-q[1])*.3)}" r="6" fill="none" stroke="var(--ace2)" stroke-width="3"/>`}}],
  balon:[{c:[99,98],h:[98,48],m:[112,-4],p:[98,181]},{c:[72,130],h:[110,98],m:[132,148],p:[98,181]},{abdomen:1,dorsal:1,triceps:.7},{delante:(q,u)=>`<circle cx="${f1(q[0]+8+u*2)}" cy="${f1(q[1]-6+u*26)}" r="13" fill="var(--ace2)"/><path d="M${f1(q[0]-3+u*2)} ${f1(q[1]-10+u*26)}q11 6 22 0" stroke="var(--ace)" stroke-width="2" fill="none"/>`}],
  cajon:[{c:[34,136],h:[68,100],m:[34,120],p:[56,181]},{c:[122,86],h:[146,42],m:[174,82],p:[140,125]},{cuadriceps:1,gluteo:1,gemelo:.9},{fijo:caja(116,134,70,56),arco:40}],
  sacos:[{c:[68,138],h:[104,106],m:[118,156],p:[96,181]},{c:[97,98],h:[100,48],m:[138,70],p:[96,181]},{gluteo:1,femoral:.8,lumbar:.8,biceps:.7},{fijo:caja(150,72,46,6)+caja(188,72,5,118),delante:q=>`<rect x="${f1(q[0]-8)}" y="${f1(q[1]-12)}" width="44" height="24" rx="9" fill="var(--mad)"/><path d="M${f1(q[0]+4)} ${f1(q[1]-11)}v22" stroke="var(--ace2)" stroke-width="1.500"/>`}]};
const rueda=`<circle cx="142" cy="216" r="20" fill="none"/><path d="M92 206q0-8 8-8h80q8 0 8 8v20q0 8-8 8h-80q-8 0-8-8z" fill="var(--bot)"/><path d="M96 208h88M96 216h88M96 224h88" stroke="var(--ace)" stroke-width="1.500" stroke-dasharray="7 4"/>`;
const GOLPES={sueltos:0,viga:0,seguidos:0,pesos:0,lastre:3,neumatico:rueda};
// k: cuál; u: de 0 (salida) a 1 (llegada), y en los de maza, un golpe entero.
export function ejercicio(k,u,mov=false){
  if(k in GOLPES){const g=GOLPES[k],e=estado(u);return `<g transform="translate(-96 -44)"><path d="M0 236H400" stroke="var(--line)" stroke-width="3"/>${golpe(e,0,typeof g==='string'?g:`<g>${VIGA(CARA-e.av+e.d*e.paso,g)}</g>`,mov)}</g>`}
  const [A,B,act,G]=E[k],o={};for(const q of ['c','h','m','p','p2'])if(A[q])o[q]=mez(A[q],B[q],u);for(const q of ['rod','codo'])if(q in A)o[q]=A[q];o.pg=(A.pg||0)+((B.pg||0)-(A.pg||0))*u;o.pg2=(A.pg2??A.pg??0)+((B.pg2??B.pg??0)-(A.pg2??A.pg??0))*u;
  if(G.arco)for(const q of ['c','h','m','p'])o[q][1]-=G.arco*Math.sin(Math.PI*u);
  const ta=Math.atan2(o.h[1]-o.c[1],o.h[0]-o.c[0])*180/Math.PI+90,[de,cu,br]=figura({...o,inc:k==='banca'?-90:ta*.7,act,casco:false});
  return `<path d="M-20 190.500H220" stroke="var(--line)" stroke-width="3"/>${G.fijo||''}${de}${G.detras?.(o.m,u)||''}${cu}${G.delante&&k!=='banca'?G.delante(o.m,u):''}${br}${k==='banca'?G.delante(o.m,u):''}`}
