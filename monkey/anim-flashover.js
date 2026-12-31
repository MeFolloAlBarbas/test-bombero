// Fases de un incendio de interior con ventilación, hasta el flashover. Manual de Ventilación de incendios, 1.1 y 1.5.
import {flujo} from './anim-ascenso.js?v=1';
export const titulo='Del foco al flashover';
export const fluye='11111';
export const pasos=[['Crecimiento: el foco','El fuego calienta por radiación lo que tiene al lado. Los {c:gases calientes} suben.'],['Crecimiento: dos capas','Arriba, los {c:gases de incendio}. Abajo, {z:aire} más frío. Los separa el plano neutro.'],['A punto de flashover','Los {c:gases} radian calor hacia abajo: los muebles sueltan gases que pueden arder.'],['Flashover','Casi a la vez, todo lo expuesto se inflama y el fuego ocupa el recinto entero.'],['Pleno desarrollo','La temperatura se mantiene. Ahora manda el {z:aire} que entra: falta oxígeno.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',G1='#46555a',G2='#6d7c81',G3='#aebbb9',G4='#dfe7e5';
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
const mz=(a,b,k)=>a+(b-a)*k;
const n1=v=>v.toFixed(1);
const pt=L=>L.map(p=>n1(p[0])+' '+n1(p[1])).join('L');
const lin=(L,c,w=2,o=1,x='')=>`<path d="M${pt(L)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o.toFixed(2)}" ${x}/>`;
// Un recorrido de puntos: su largo y dónde cae la distancia d
const via=L=>{const l=L.slice(1).map((p,i)=>Math.hypot(p[0]-L[i][0],p[1]-L[i][1]));return{T:l.reduce((a,b)=>a+b,0),en:d=>{let i=0;while(i<l.length-1&&d>l[i])d-=l[i++];const k=l[i]?d/l[i]:0;return[mz(L[i][0],L[i+1][0],k),mz(L[i][1],L[i+1][1],k)];}};};
// Puntos que avanzan por un recorrido; f: cuántos huecos llevan andados
const corre=(L,c,f,o=1,sep=10,r=1.9)=>{if(o<.02)return '';const v=via(L),n=Math.max(1,Math.round(v.T/sep));let s='';for(let i=0;i<n;i++){const p=v.en((((i+f)%n+n)%n)/n*v.T);s+=`<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${r}"/>`;}return `<g fill="${c}" opacity="${o.toFixed(2)}">${s}</g>`;};
const fle=(x,y,g,c,o=1,k=1)=>`<path transform="translate(${n1(x)} ${n1(y)}) rotate(${g}) scale(${k})" d="M-4 -5L3 0L-4 5" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="${o.toFixed(2)}"/>`;
const txt=(x,y,s,c=G3,a='middle',o=1)=>`<text x="${n1(x)}" y="${n1(y)}" text-anchor="${a}" fill="${c}" opacity="${o.toFixed(2)}">${s}</text>`;
// Llama de base en (x,y), ancho w y alto h, que ondea con f
const llama=(x,y,w,h,f,o=1)=>{const u=(q,k,c)=>{const a=w*k/2,b=h*k,d=Math.sin(f+q)*w*.12;return `<path d="M${n1(x-a)} ${n1(y)}C${n1(x-a*1.25)} ${n1(y-b*.45)} ${n1(x-a*.2+d)} ${n1(y-b*.5)} ${n1(x+d)} ${n1(y-b)}C${n1(x+a*.35+d)} ${n1(y-b*.6)} ${n1(x+a*1.3)} ${n1(y-b*.45)} ${n1(x+a)} ${n1(y)}Z" fill="${c}"/>`;};return h<.6?'':`<g opacity="${o.toFixed(2)}">${u(0,1,C)}${u(1.3,.58,A)}</g>`;};
const svg=(que,s)=>`<svg viewBox="-130 -100 260 200" role="img" aria-label="${que}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">${s}</svg>`;
const TX=-108,TD=84,TY=-90,SU=40;
// capa: grosor de los gases · cal: lo calientes que están · foco: altura de la llama · rad: radiación hacia abajo · todo: fuego generalizado · tem: temperatura
export const est=t=>{const todo=ease((t-2.35)/.5);return{capa:mz(9,56,ease(t))+22*ease(t-1)+10*todo,cal:.15*ease(t)+.45*ease(t-1)+.4*todo,foco:24+20*ease(t)+10*ease(t-1)+8*todo,rad:ease((t-1.1)/.6)*(1-todo),piro:ease((t-1.3)/.6)*(1-todo),lengua:ease((t-1.6)/.4),todo,flujo:.35*ease(t)+.25*ease(t-1)+.4*todo};};
const TEMP=u=>u<.4?86-10*(Math.exp(u*4.500)-1)/5.050:u<.6?76-14*ease((u-.4)/.2):62;
// Con cinco fases (la Comunidad): la curva se encoge para que quepa el decrecimiento, y el rótulo dice solo la fase de ese momento
const TEMP5=u=>TEMP(Math.min(1,u/.75))+17*ease((u-.72)/.26),FASES=[[.6,'Ignición',-98],[2.2,'Crecimiento',-88],[3.35,'Flashover',-30],[4.35,'Totalmente desarrollado',20],[9,'Decrecimiento',84]];
const mezc=(a,b,k)=>'#'+[1,3,5].map(i=>Math.round(mz(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),k)).toString(16).padStart(2,'0')).join('');
export const dibuja=(t,cinco)=>{const e=est(t),dec=cinco?ease(t-4):0,viva=1-.86*dec;e.cal*=1-.45*dec;e.lengua*=1-dec;e.foco*=viva;e.capa-=10*dec;
  const f=(t+flujo.n)*11,yn=TY+e.capa,ond=[];for(let x=TX;x<=TD;x+=8)ond.push([x,yn+Math.sin(x*.07+f*.5)*2.2]);
  const u=cinco?[0,.15,.3,.45,.68,.96]:[0,.2,.4,.6,.86],T=cinco?TEMP5:TEMP,i=Math.min(u.length-2,Math.floor(t)),av=mz(u[i],u[i+1],t-i),cur=k=>Array.from({length:61},(_,j)=>[-122+244*k*j/60,T(k*j/60)]),hum=mezc('#5a6261','#8a5030',e.cal);
  // Lenguas de gases inflamados pegadas al techo
  const techo=(k,c)=>{const h=(e.lengua*15+e.todo*17*(1-dec))*k,L=[];for(let x=TX;x<=TD;x+=4){const b=Math.max(0,Math.min(1,(x-TX-12+60*e.todo)/50));L.push([x,TY+b*h*Math.max(.12,.55+.3*Math.sin(x*.16-f)+.32*Math.sin(x*.29-f*1.6))]);}return h<.5?'':`<path d="M${TX} ${TY}H${TD}V${n1(L[L.length-1][1])}L${pt(L.reverse())}Z" fill="${c}" opacity=".92"/>`;};
  const vapor=(x,y)=>[0,1,2].map(k=>lin([0,1,2,3,4].map(j=>[x+k*9-9+Math.sin(f*.8+j*1.3+k)*2.200,y-3-j*4.500]),C,1.7,e.piro*.75)).join('');
  const mueble=(d,q)=>`<path d="${d}" fill="${mezc('#4d5d62','#2a1d17',q)}" stroke="${mezc(G2,C,Math.max(e.piro*.7,q))}" stroke-width="1.300" stroke-linejoin="round"/>`;
  return svg('Habitación en llamas vista de lado y curva de temperatura',`<clipPath id="hab"><rect x="${TX}" y="${TY}" width="${TD-TX}" height="${SU-TY}"/></clipPath>
  <rect x="${TX}" y="${TY}" width="${TD-TX}" height="${SU-TY}" fill="${mezc('#1c2827','#3a2115',e.todo)}"/>
  <g clip-path="url(#hab)">
  ${mueble('M-98 40V22H-66V40Z',e.todo)}${mueble('M-34 40V10H-26V22H4V16H12V40Z',e.todo)}${mueble('M34 24H68V28H65V40H61V28H41V40H37V28H34Z',e.todo)}
  ${lin([[-82,20],[-82,yn]],C,13,.16+.1*e.cal)}<path d="M${TX} ${TY}H${TD}V${n1(yn)}L${ond.reverse().map(p=>n1(p[0])+' '+n1(p[1])).join('L')}Z" fill="${hum}" fill-opacity="${(.72+.2*e.cal).toFixed(2)}"/>
  ${corre([[-82,8],[-82,TY+9],[-50,TY+7],[TD,TY+10]],C,f,.55*(1-e.todo),9,2.200)}
  ${techo(1,C)}${techo(.55,A)}
  ${vapor(-15,20)}${vapor(51,23)}
  ${[[-14,24,46],[50,26,42],[-60,40,30],[22,40,26],[76,40,26]].map(([x,y,h],k)=>llama(x,y,k<2?32:22,h*e.todo*viva,f*1.2+k*1.7)).join('')}${llama(-82,23,24+4*e.todo,e.foco,f)}${dec?[[-98,-66],[-34,12],[34,68]].map(([a,b])=>corre([[a,37],[b,37]],C,f*.05,dec*(.7+.2*Math.sin(f*.4)),6,1.6)).join(''):''}</g>
  ${[-44,-4,36,66].map((x,k)=>{const y=yn+7+((f*1.5+k*3)%8);return lin([[x,y],[x-2,y+3],[x+2,y+7],[x,y+10]],C,2,e.rad)+fle(x,y+13,90,C,e.rad,.7);}).join('')}
  <path d="M${TD+3} -50V${TY-4}H${TX-4}V${SU+4}H130" fill="none" stroke="${G2}" stroke-width="6" stroke-linejoin="round"/>
  ${corre([[62,-42],[94,-42],[108,-49],[124,-60]],C,f,Math.max(0,e.flujo*1.3-.15),8,2.600)}${corre([[128,30],[94,30],[60,33],[-50,36]],Z,f*1.3,Math.min(1,e.flujo*1.2),9,2)}${fle(112,30,180,Z,ease(t))}
  ${txt(-40,-68,'Gases calientes',G4,'start',ease((t-.7)/.3)*(1-e.lengua))}${txt(107,20,'Aire',Z,'middle',ease(t))}
  ${lin([[TX,yn],[TD,yn]],'#fff',1.4,ease((t-.7)/.3)*(1-ease((t-1.3)/.3))*.9,'stroke-dasharray="4 4"')}${txt(-58,yn+14,'Plano neutro','#fff','start',ease((t-.7)/.3)*(1-ease((t-1.1)/.2)))}
  ${lin(cur(1),G1,2)}${lin(cur(Math.max(.01,av)),C,2.600)}<circle cx="${n1(-122+244*av)}" cy="${n1(T(av))}" r="4" fill="#fff"/>${(cinco?[-48.8,-12.2,53.7]:[-24.4,24.4]).map(x=>lin([[x,88],[x,60]],G1,1)).join('')}
  ${cinco?FASES.filter((q,i)=>t<q[0]&&!(i&&t<FASES[i-1][0])).map(q=>txt(q[2],98,q[1],G4)).join(''):txt(-122,98,'Crecimiento',t<2.2?G4:G2,'start')+txt(0,98,'Flashover',t>=2.2&&t<3.35?G4:G2)+txt(126,98,'Pleno desarrollo',t>=3.35?G4:G2,'end')}`);};
