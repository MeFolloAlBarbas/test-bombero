// Víctima en contacto con la corriente. Manual de Politraumatizado, «Electrocución: actuación», y de Electricidad, «Uso del maletín» y «Gancho de salvamento».
import {ease,mez,flujo} from './anim-ascenso.js?v=1';
import {linea,dobla,linde} from './anim-nudo.js?v=1';
export const titulo='Víctima en contacto con la corriente';
export const fluye='1010';
export const pasos=[['No la toques','La corriente la atraviesa. Con alto voltaje no nos acercamos: puede saltar un arco.'],['Interrumpir la corriente','Desconectar la fuente quita el peligro. Solo entonces es seguro tocar a la víctima.'],['Si no se puede cortar','Solo en bajo voltaje: {z:guantes, botas y banqueta}, y {a:pértiga}, que al subir mira al suelo.'],['Retirar el cable','Con el {r:gancho}, y a distancia, se aparta el {c:cable}. La {a:pértiga} aísla; el {r:gancho}, no.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',G='#aebbb9',B='#dfe7e5',ROJO='#ff6b5e',S=176,n=v=>v.toFixed(1);
// Bombero de pie, con los pies en (0,0) y mirando a la derecha. m1 y m2: las manos. gu y bo: color de guantes y botas.
export const depie=(m1,m2,{gu='#d8a88a',bo='#232d2f',inc=0,ab=9}={})=>{const cad=[0,-37],h=[inc,-61],pier=(x,c)=>linea([[cad[0]+x*.2,cad[1]],dobla([cad[0]+x*.2,cad[1]],[x,-4],17.5,17.5,-1),[x,-4]],c,9)+linea([[x,-3],[x+7,-3]],bo,6.5),br=(m,c)=>{m=linde(h,m,37);return linea([h,dobla(h,m,19,19,1),m],c,7)+`<circle cx="${n(m[0])}" cy="${n(m[1])}" r="4" fill="${gu}"/>`;};
  return[br(m2,'#47606a')+pier(-ab,'#34474f'),linea([cad,[inc*.95,-58]],'#5f7f8b',15)+pier(ab,'#4b6470')+`<circle cx="${inc+3}" cy="-74" r="7" fill="#d8a88a"/><path d="M${inc-6} -75a9 9.500 0 0 1 18 -1l2.500 2h-20.500z" fill="#e9efee"/>`,br(m1,'#6d8f9c')];};
// t: 0 con tensión · 1 cortada · 2 aislado y subido (se funde a negro entre medias: es otra situación) · 3 cable apartado
export const est=t=>{const otra=t>=1.25,en=ease((t-1.3)/.35),lev=ease((t-2.05)/.35),ap=ease((t-2.45)/.4);
  return{otra,ve:1-ease((t-1.05)/.2)+ease((t-1.25)/.2),corte:otra?0:ease((t-.3)/.35),x:otra?-26+88*en:26,sube:ease((t-1.6)/.18),lev,ap,toca:t<2.45||!otra};};
export const dibuja=t=>{const e=est(t),viva=1-e.corte,pasa=viva*(otraVez(e)),f=(t+flujo.n)*60;
  const fin=mez([213,163],[237,140],e.ap),cable=`M241 86C250 118 252 172 ${n(fin[0]+10)} ${n(fin[1]+3)}Q${n(fin[0]+4)} ${n(fin[1]+1)} ${n(fin[0])} ${n(fin[1])}`;
  const y0=S-10*e.sube,L=132,mano=e.otra?mez([20,-44],[26+12*e.ap,-46],e.lev):[9,-34],M=[e.x+mano[0],y0+mano[1]],p2=[fin[0]+3,fin[1]-3],q=Math.hypot(p2[0]-M[0],p2[1]-M[1]);
  // La pértiga no cambia de largo: apunta al suelo, sube por encima de la víctima y luego se alarga hasta el cable
  const k1=ease(e.lev*2),k2=ease(e.lev*2-1),a0=Math.asin(Math.min(1,(S-13-M[1])/52)),a1=Math.atan2(p2[1]-M[1],p2[0]-M[0]),a=a0+(a1-a0)*k1,ade=52+(q-52)*k2,P=[M[0]+Math.cos(a)*ade,M[1]+Math.sin(a)*ade],D=[P[0]-Math.cos(a)*(L+4),P[1]-Math.sin(a)*(L+4)],u=[Math.cos(a),Math.sin(a)];
  const [at,cu,br]=depie(mano,e.otra?[mano[0]-17*u[0],mano[1]-17*u[1]]:[-5,-33],e.otra?{gu:Z,bo:Z,inc:2+5*e.ap}:{});
  const vic=(c,x='')=>linea([[122,168],[138,164],[158,168]],'#46555a',9,x)+linea([[158,167],[182,166]],c,14,x)+linea([[180,163],[197,158],[fin0[0]-2,fin0[1]-1]],c,6.5,x)+`<circle cx="194" cy="167" r="7" fill="#c9a08a"/><circle cx="${fin0[0]-1}" cy="${fin0[1]}" r="3.600" fill="#c9a08a"/>`;
  const ray=pasa<.05?'':`<g opacity="${pasa.toFixed(2)}"><path d="M210 162L198 158L183 163L160 166L140 164L124 168" fill="none" stroke="${ROJO}" stroke-width="2.200" stroke-dasharray="5 5" stroke-dashoffset="${n(-f)}"/>${[[214,150,0],[222,155,40],[205,149,-35]].map(([x,y,r],i)=>`<path d="M${x} ${y}l-2 -5l4 -1l-2 -5" fill="none" stroke="${ROJO}" stroke-width="1.800" transform="rotate(${r} ${x} ${y})" opacity="${(.55+.45*Math.sin(f*.5+i*2)).toFixed(2)}"/>`).join('')}</g>`;
  const tx=(x,y,c,s,o=1,an='middle')=>o<.02?'':`<text x="${n(x)}" y="${n(y)}" fill="${c}" text-anchor="${an}" opacity="${Math.min(1,o).toFixed(2)}">${s}</text>`,pal=-38+76*e.corte;
  const gan=`<g transform="translate(${n(P[0])} ${n(P[1])}) rotate(${n(a*180/Math.PI)})"><path d="M-15 0H-2Q7 0 7 6T0 11" fill="none" stroke="${R}" stroke-width="3.400" stroke-linecap="round"/></g>`;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="500"><path d="M0 ${S}H260V200H0Z" fill="#26302f"/><path d="M0 ${S}H260" stroke="#6d7c81" stroke-width="2"/><g opacity="${e.ve.toFixed(2)}">
  <rect x="222" y="44" width="34" height="42" rx="3" fill="#1b2527" stroke="${G}" stroke-width="2"/><path d="M239 51V57M239 74V82" stroke="${B}" stroke-width="3"/><path d="M239 74L${n(239+17*Math.sin((e.corte*48)*Math.PI/180))} ${n(74-17*Math.cos((e.corte*48)*Math.PI/180))}" stroke="${viva>.5?ROJO:B}" stroke-width="3.400" stroke-linecap="round"/><circle cx="239" cy="74" r="2.600" fill="${B}"/>
  ${tx(216,62,B,'Fuente',1,'end')}${tx(216,77,ROJO,'con tensión',2*viva-1,'end')}${tx(216,77,G,'cortada',1-2*viva,'end')}
  ${vic('#8a979b')}<path d="${cable}" fill="none" stroke="${C}" stroke-width="4.500" stroke-linecap="round" stroke-opacity="${(.45+.55*viva).toFixed(2)}"/><path d="${cable}" fill="none" stroke="#6b3a14" stroke-width="1.500" stroke-dasharray="4 8" stroke-dashoffset="${n(-f)}" opacity="${pasa.toFixed(2)}"/>${ray}
  ${e.otra?`<g opacity="${ease((t-1.25)/.2).toFixed(2)}"><rect x="38" y="${S-10}" width="50" height="5" rx="1.500" fill="${Z}"/><path d="M43 ${S-5}v5M83 ${S-5}v5" stroke="${Z}" stroke-width="5"/></g>`:''}
  <g transform="translate(${n(e.x)} ${n(y0)})">${at}</g>${e.otra?linea([D,[P[0]-u[0]*14,P[1]-u[1]*14]],A,4)+gan:''}<g transform="translate(${n(e.x)} ${n(y0)})">${cu}${br}</g>
  ${e.otra?'':`<path d="M44 150H114M50 145L44 150L50 155M108 145L114 150L108 155" fill="none" stroke="${ROJO}" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" opacity="${viva.toFixed(2)}"/>`+tx(80,140,ROJO,'Distancia',viva)}
  ${tx(158,192,G,'Víctima')}${tx(63,192,Z,'Banqueta',e.otra?en2(t):0)}${tx(e.lev>.5?128:98,e.lev>.5?106:88,A,'Pértiga',e.otra?en2(t)*Math.abs(1-2*k1):0,e.lev>.5?'middle':'start')}${tx(212,112,R,'Gancho',2*k2-1,'end')}</g></svg>`;};
const fin0=[213,163],en2=t=>ease((t-1.7)/.2),otraVez=e=>e.toca?1:0;
