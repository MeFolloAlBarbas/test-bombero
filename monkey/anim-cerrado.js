// Circuito abierto frente a circuito cerrado. Manual de Protección respiratoria (2026): ERA de circuito cerrado, regeneradores.
import {ease,flujo} from './anim-ascenso.js?v=1';
export const titulo='Circuito abierto y cerrado';
export const fluye='11111';
export const pasos=[['Circuito abierto','El aire de la {z:botella} se respira una sola vez. El {r:aire espirado} sale fuera y se pierde.'],['Circuito cerrado','El {r:aire espirado} no sale: vuelve al equipo. Sigue el punto blanco.'],['Se elimina el CO₂','La {a:cal sodada} absorbe el CO₂. La reacción da calor y el aire sale {c:caliente}.'],['Se añade oxígeno y se enfría','La {z:botella de oxígeno} repone el consumido; un intercambiador enfría el aire.'],['Se vuelve a respirar','El aire llega otra vez con un 21 % de oxígeno. Por eso dura hasta 4 horas.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',G='#aebbb9';
// El circuito, desde la boca: baja, pasa por la cal sodada, recibe oxígeno, se enfría arriba y vuelve a la boca
const L=[[-56,4],[-56,56],[84,56],[84,-58],[-56,-58],[-56,-4]],TR=L.slice(1).map((p,i)=>Math.hypot(p[0]-L[i][0],p[1]-L[i][1])),TOT=TR.reduce((a,b)=>a+b);
const punto=u=>{let d=Math.max(0,Math.min(1,u))*TOT;for(let i=0;i<TR.length;i++){if(d<=TR[i]||i===TR.length-1){const k=Math.min(1,d/TR[i]);return[L[i][0]+(L[i+1][0]-L[i][0])*k,L[i][1]+(L[i+1][1]-L[i][1])*k];}d-=TR[i];}};
const U=(...d)=>d.reduce((a,b)=>a+b)/TOT,CAL0=U(52,34),CAL1=U(52,86),OX=U(52,140,56),FRI=U(52,140,114,40),FRI1=U(52,140,114,92),PARA=[0,.09,CAL1+.035,FRI1+.04,1];
export const est=t=>{const i=Math.min(3,Math.floor(t)),k=ease(t-i);return{cie:ease((t-.3)/.45),abre:1-ease(t/.35),u:PARA[i]+(PARA[i+1]-PARA[i])*k,entra:ease((t-.7)/.3)};};
const tono=u=>u<CAL0+.05?R:u<FRI+.05?C:Z;
export const dibuja=t=>{const {cie,abre,u,entra}=est(t),n=Math.round(t),ox=u<OX?17:Math.round(17+4*ease((u-OX)/.06)),co=u<CAL0?4:Math.round(4*(1-ease((u-CAL0)/(CAL1-CAL0))));
  const tubo=(a,b,c,o)=>{let d='';for(let i=0;i<=40;i++)d+=(i?'L':'M')+punto(a+(b-a)*i/40).map(v=>v.toFixed(1)).join(' ');return `<path d="${d}" fill="none" stroke="${c}" stroke-opacity="${.3*o}" stroke-width="10" stroke-linejoin="round"/>`;};
  const gotas=Array.from({length:30},(_,i)=>{const w=((u+i/30+flujo.n*.25)%1),p=punto(w),o=w>OX?1:cie;return o<.02?'':`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.200" fill="${cie<.5&&w>OX?Z:tono(w)}" opacity="${o.toFixed(2)}"/>`;}).join('');
  const sale=abre<.02?'':`<g opacity="${abre}">${[0,1,2,3,4,5,6].map(i=>{const k=((i/7+t+flujo.n)%1);return `<circle cx="${(-58+6*k).toFixed(1)}" cy="${(10+58*k).toFixed(1)}" r="2.200" fill="${R}"/>`;}).join('')}<path d="M-52 74v12m-5 -5l5 5l5 -5" fill="none" stroke="${R}" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/><text x="-40" y="84" fill="${R}">Sale fuera</text></g>`;
  const yo=punto(u),on=i=>n===i?2.800:1.500,cc=cie*entra;
  return `<svg viewBox="-128 -98 256 197" role="img" aria-label="Circuito abierto y circuito cerrado" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <path d="M-124 60Q-122 40 -104 36V20C-122 12 -126 -8 -122 -24C-117 -44 -92 -52 -77 -42C-68 -36 -67 -28 -66 -20L-60 -8L-66 -4L-65 10C-66 22 -76 26 -84 24V38Q-72 42 -70 60Z" fill="#46555a"/><path d="M-68 -30Q-46 -22 -50 0Q-52 18 -70 22Q-74 -4 -68 -30Z" fill="#aebbb9" fill-opacity=".35" stroke="#dfe7e5" stroke-width="1.800"/>
  ${tubo(0,CAL0+.05,R,cie)}${tubo(CAL0+.05,OX,C,cie)}${tubo(OX,FRI+.05,cie>.5?C:Z,1)}${tubo(FRI+.05,1,Z,1)}${gotas}${sale}
  <rect x="93" y="8" width="24" height="60" rx="10" fill="#24384c" stroke="${Z}" stroke-width="${on(3)}"/><path d="M105 8V0H84" fill="none" stroke="${Z}" stroke-width="4"/><rect x="100" y="0" width="10" height="8" fill="${Z}"/>
  <g text-anchor="middle" fill="${Z}"><text x="102" y="84" opacity="${abre}">Aire</text><text x="102" y="84" opacity="${cc}">Oxígeno</text></g>
  <g opacity="${cie}"><rect x="-22" y="42" width="52" height="28" rx="5" fill="#0b100f" stroke="${A}" stroke-width="${on(2)}"/>${Array.from({length:21},(_,i)=>`<circle cx="${-16+(i%7)*6.700}" cy="${49+Math.floor(i/7)*7}" r="2.300" fill="${A}" fill-opacity=".7"/>`).join('')}<text x="4" y="85" text-anchor="middle" fill="${A}">Cal sodada</text>
  <rect x="-8" y="-72" width="52" height="28" rx="5" fill="#0b100f" stroke="#dfe7e5" stroke-width="${on(3)}"/><path d="M-3 -58h5v-8h8v16h8v-16h8v16h8v-8h5" fill="none" stroke="#dfe7e5" stroke-width="1.800"/><text x="18" y="-80" text-anchor="middle" fill="#dfe7e5">Intercambiador de calor</text></g>
  <g text-anchor="middle" font-size="15" opacity="${cc}"><text x="14" y="-9" fill="#fff">Oxígeno: ${ox} %</text><text x="14" y="13" fill="${co?'#fff':G}">CO₂: ${co} %</text></g>
  <g text-anchor="middle" opacity="${abre}"><text x="14" y="0" fill="#dfe7e5" font-size="13">Se usa una sola vez</text></g>
  ${cc>.02?`<circle cx="${yo[0].toFixed(1)}" cy="${yo[1].toFixed(1)}" r="6" fill="#fff" opacity="${cc}"/>`:''}</svg>`;};
