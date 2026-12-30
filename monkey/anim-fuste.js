// Partir el fuste con cabestrante: árbol apoyado en una fachada y aún arraigado en parte. Manual de arbolado, «Árbol apoyado en fachada», caso 1.
import {ease,mez} from './anim-ascenso.js?v=1';
export const titulo='Partir el fuste con cabestrante';
export const pasos=[['Apoyado y aún arraigado','El árbol se apoya en la fachada y el cepellón sigue agarrado en parte: hay que separarlos.'],['Eslinga y polea','La {a:eslinga}, en el centro del fuste. La {z:polea} cambia la dirección del tiro del {c:cabestrante}.'],['Tensar y debilitar','Con el {c:cable} en tensión, un corte abajo debilita el tronco sin cortarlo del todo.'],['Retirarse y partir','Quien corta se aleja. El {c:cabestrante} tira hasta partirlo. Ojo: el tocón vuelve de golpe.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',S=172,MA='#7a5b43',n=v=>v.toFixed(1),p=a=>a.map(n).join(' ');
const RA=[62,S-4],CO=[209,58],AN=Math.atan2(CO[1]-RA[1],CO[0]-RA[0]),LA=Math.hypot(CO[0]-RA[0],CO[1]-RA[1]),en=(a,b,k)=>mez(a,b,k),TOC=32;
// po: eslinga y polea puestas. te: cable tenso. co: corte hecho. pa: el fuste ya partido. ba: baja al suelo. vu: el tocón vuelve. pe: dónde está quien corta.
export const est=t=>{const pa=ease((t-2.55)/.02),ba=ease((t-2.55)/.35),q=t<1.3?0:ease((t-1.3)/.3);
  const b0=en(RA,CO,TOC/LA),l=LA-TOC,bx=b0[0]+4*ba,by=b0[1]+(S-7-b0[1])*ba,cx=CO[0],cy=by-Math.sqrt(l*l-(cx-bx)**2);
  return{po:ease((t-.2)/.35),ca:ease((t-.45)/.5),te:q,co:ease((t-1.5)/.45),pa,ba,vu:ease((t-2.55)/.22),b:[bx,by],c:[cx,cy],es:en([bx,by],[cx,cy],.42),pe:t<1.15?-60:t<1.5?-60+122*ease((t-1.15)/.35):t<2.05?62:62-130*ease((t-2.05)/.4)};};
export const dibuja=t=>{const e=est(t),ang=q=>Math.atan2(q[1][1]-q[0][1],q[1][0]-q[0][0])*180/Math.PI,ab=ang([e.b,e.c]),PO=[154,S-8],TA=[27,S-13],l=LA-TOC;
  // Tronco: base ancha y punta fina. El corte va por debajo, a la altura de TOC
  const copa=[[0,0,17],[13,-9,13],[-15,-8,14],[2,-17,14],[17,5,10]].map(([x,y,r])=>`<circle cx="${n(e.c[0]-24+x)}" cy="${n(e.c[1]+y+8)}" r="${r}" fill="#4f7a55" stroke="#3b5f42"/>`).join('');
  const tira=e.te*(1-e.ba*.9),mid=[(e.es[0]+PO[0])/2-14*(1-e.te),(e.es[1]+PO[1])/2],cab=e.ca;
  const cable=`M${p(e.es)}Q${p(mid)} ${p(PO)}`,cab2=`M${PO[0]} ${PO[1]+6}Q${(PO[0]+TA[0])/2} ${n(S-2+3*(1-e.te))} ${TA[0]} ${TA[1]+8}`;
  const vib=t>2.05&&t<2.55?Math.sin(t*90)*.7:0;
  const per=x=>x<-30?'':`<g transform="translate(${n(x)} ${S}) scale(${t>2.05?-1:1} 1)"><path d="M-4 0L-3 -13L4 0" fill="none" stroke="#4b6470" stroke-width="4.500" stroke-linejoin="round" stroke-linecap="round"/><path d="M-3 -14L-1 -26" stroke="#5f7f8b" stroke-width="7.500" stroke-linecap="round"/><path d="M-1 -25L5 -18L11 -19" fill="none" stroke="#6d8f9c" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/><circle cx="0" cy="-34" r="4.500" fill="#d8a88a"/><path d="M-6 -34a6 6.500 0 0 1 12 0z" fill="#e9efee"/></g>`;
  // La motosierra entra por debajo del tronco inclinado
  const sierra=e.pe>-30?`<g transform="translate(${n(e.pe+12)} ${S-19}) rotate(${t>2.05?180:-14})"><rect x="-3" y="-4" width="10" height="8" rx="2" fill="#dfe7e5"/><path d="M7 -1.500H${n(20)}" stroke="#aebbb9" stroke-width="3.500" stroke-linecap="round"/></g>`:'';
  return `<svg viewBox="0 0 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <path d="M0 ${S}H260V200H0Z" fill="#241d18"/><path d="M0 ${S}H260" stroke="#5a4a3c" stroke-width="2"/><rect x="214" y="0" width="46" height="${S}" fill="#46555a"/><path d="M214 0V${S}" stroke="#8b989b" stroke-width="2"/>${[14,62,110].map(y=>`<rect x="228" y="${y}" width="19" height="28" rx="1.500" fill="#1d2829" stroke="#6d7c81"/>`).join('')}
  ${cab>0?`<path d="${cab2}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${n((1-Math.min(1,cab*2))*100)/100}" fill="none" stroke="${C}" stroke-width="2.200"/>`:''}
  <g transform="translate(${p(RA)}) rotate(${n((AN*180/Math.PI+90)*(1-e.vu))})"><path d="M-25 5Q-18 -7 0 -8Q18 -7 25 5Q12 17 0 17Q-12 17 -25 5Z" fill="#5a4333" stroke="#8a6a50"/><path d="M-7.500 0V${-TOC}${e.pa?'l3 -3l3 5l3 -5l3 4l3 -1':'h15'}V0Z" fill="${MA}"/></g>
  <path d="M0 ${S+8}H260V200H0Z" fill="#241d18"/>
  <g transform="translate(${p(e.b)}) rotate(${n(ab+vib)})"><path d="M0 -7.500L${n(l)} -3.500V3.500L0 7.500${e.pa?'L4 4L-3 1L3 -2L-3 -5Z':'Z'}" fill="${MA}"/><path d="M8 -4L${n(l-20)} -1.500M20 3L${n(l*.6)} 2" stroke="#5a4333" stroke-width="1.200"/>${e.co>0&&!e.pa?`<path d="M1 7.700V${n(7.700-9.500*e.co)}" stroke="#0b100f" stroke-width="3"/>`:''}</g>${copa}
  ${e.po>0?`<g opacity="${n(e.po)}"><g transform="translate(${p(e.es)}) rotate(${n(ab)})"><rect x="-4" y="-7.500" width="8" height="15" rx="2" fill="${A}"/></g><circle cx="${PO[0]}" cy="${PO[1]}" r="7" fill="#0b100f" stroke="${Z}" stroke-width="3"/><circle cx="${PO[0]}" cy="${PO[1]}" r="1.800" fill="${Z}"/><path d="M${PO[0]} ${PO[1]+7}V${S+8}" stroke="${Z}" stroke-width="3" stroke-linecap="round"/></g>`:''}
  ${cab>.5?`<path d="${cable}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${n((1-(cab-.5)*2)*-100)/100}" fill="none" stroke="${C}" stroke-width="2.200"/>`:''}
  <g opacity="${n(e.po)}"><rect x="4" y="${S-22}" width="30" height="22" rx="3" fill="#46555a"/><circle cx="${TA[0]-6}" cy="${TA[1]+2}" r="8" fill="${C}"/><path d="M${TA[0]-6} ${TA[1]+2}l${n(6*Math.cos(tira*9))} ${n(6*Math.sin(tira*9))}" stroke="#5b3517" stroke-width="2.600" stroke-linecap="round"/></g>
  ${per(e.pe)}${sierra}
  ${t>2.6?`<path d="M98 137A44 44 0 0 0 74 121m7 -4l-7 4l5 7" fill="none" stroke="#ff8b7a" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" opacity="${n(ease((t-2.65)/.2))}"/>`:''}
  <text x="209" y="16" text-anchor="end" fill="#dfe7e5">Fachada</text><text x="4" y="194" fill="${C}" opacity="${n(ease(e.po*2-1))}">Cabestrante</text><text x="${PO[0]}" y="194" text-anchor="middle" fill="${Z}" opacity="${n(e.po)}">Polea</text><text x="${n(e.es[0]-9)}" y="${n(e.es[1]-10)}" text-anchor="end" fill="${A}" opacity="${n(e.po)}">Eslinga</text><text x="62" y="194" text-anchor="middle" fill="#dfe7e5" opacity="${n(Math.max(0,1-e.po*2.5))}">Cepellón</text></svg>`;};
