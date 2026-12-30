// Pulmoautomático de presión positiva. Manual de Protección respiratoria (2026): pulmoautomático y presión positiva.
// Por dentro, el esquema habitual (membrana, muelle, palanca y válvula), simplificado: el manual no lo dibuja.
import {ease,flujo} from './anim-ascenso.js?v=1';
export const titulo='Pulmoautomático';
export const fluye='0111';
export const pasos=[['Presión positiva','Dentro de la máscara hay siempre un poco más de presión que fuera.'],['Inhalas: la válvula se abre','La presión baja, la {a:membrana} se hunde y la {c:palanca} abre la {r:válvula}: entra {z:aire}.'],['Exhalas: la válvula se cierra','La presión sube, la {a:membrana} vuelve y corta el {z:aire}. Lo espirado sale fuera.'],['Si hay una fuga','El {z:aire} de dentro sale por el hueco y no deja entrar los contaminantes.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',G='#aebbb9';
// m: lo que se hunde la membrana · p: presión en la máscara por encima de la de fuera · ex: válvula de exhalación · fu: fuga
export const est=t=>{const a=ease(t/.8),b=ease((t-1)/.75),c=ease((t-2.2)/.7);return{m:t<1?a:t<2?1-b:.4*c,p:t<1?.5-.3*a:t<2?.2+.65*b:.85-.4*c,ex:t<1?0:t<2?ease((t-1.35)/.4):1-ease((t-2)*6),fu:c};};
const bola=(x,y,c,o=1,r=2.3)=>`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${c}" opacity="${o.toFixed(2)}"/>`;
const por=(L,u)=>{const n=L.length-1,i=Math.min(n-1,Math.floor(u*n)),k=u*n-i;return[L[i][0]+(L[i+1][0]-L[i][0])*k,L[i][1]+(L[i+1][1]-L[i][1])*k];};
const VA=[[28,92],[28,64],[18.5,57],[18.5,46],[26,45],[25,35],[12,17],[-8,2],[-30,0],[-48,0],[-62,2]],SA=[[-62,4],[-54,16],[-48,30],[-44,44],[-40,56]];
export const dibuja=t=>{const e=est(t),g=17*e.m,mx=62-9*e.m,ab=e.m;
  const entra=ab>.03?Array.from({length:16},(_,i)=>{const p=por(VA,(i/16+(t+flujo.n)*1.5)%1);return bola(...p,Z,Math.min(1,ab*1.6));}).join(''):[0,1,2,3].map(i=>bola(28,62+i*10,Z)).join('');
  const sale=e.ex>.03?[0,1,2,3,4,5].map(i=>bola(...por(SA,(i/6+(t+flujo.n)*1.5)%1),G,e.ex)).join(''):'';
  const fuga=e.fu>.03?[0,1,2,3,4].map(i=>{const k=(i/5+(t+flujo.n)*1.7)%1;return bola(-66+17*k,-51-23*k,Z,e.fu*(1-k*.5));}).join('')+[[-34,-80],[-22,-66],[-40,-92],[-14,-82],[-26,-94],[-8,-70]].map(([x,y],i)=>bola(x+3*Math.sin((t+flujo.n)*9+i),y+2*Math.cos((t+flujo.n)*8+i),'#6d7c81',e.fu,3.4)).join(''):'';
  let mu=`M82 0`;for(let i=1;i<=9;i++)mu+=`L${(82-(82-mx-3)*i/9).toFixed(1)} ${i===9?0:i%2?-7:7}`;
  const px=-104+72*e.p;
  return `<svg viewBox="-128 -98 256 197" role="img" aria-label="Pulmoautomático en corte" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <path d="M-128 50Q-124 38 -106 34V22C-124 12 -128 -8 -124 -26C-118 -48 -92 -56 -78 -44C-69 -37 -69 -30 -68 -22L-62 -10L-68 -6L-64 2L-68 8C-68 22 -78 26 -86 24V34Q-76 38 -74 50Z" fill="#46555a"/>
  <path d="M-72 ${-48+0*e.fu}Q-40 -44 -36 -12V12Q-38 26 -76 28Q-60 0 -72 -48Z" fill="#9fc3e8" fill-opacity="${.08+.25*e.p}"/><path d="M-36 -11H-2V-28Q-2 -38 10 -38H62Q60 -24 ${mx} -16V16Q60 24 62 38H6Q-2 38 -2 28V11H-36Z" fill="${Z}" fill-opacity="${.08+.25*e.p}"/><path d="M${-72+9*e.fu} ${-48-4*e.fu}Q-40 -44 -36 -12M-36 12Q-38 18 -43 22M-55 27Q-64 29 -76 28" fill="none" stroke="#dfe7e5" stroke-width="3" stroke-linecap="round"/>
  <path d="M-42 23L-54 27.500" stroke="#dfe7e5" stroke-width="2.600" stroke-linecap="round" transform="rotate(${(-38*e.ex).toFixed(1)} -54 27.500)"/>
  <path d="M-37 -12H-2V-28Q-2 -40 10 -40H62M-37 12H-2V32Q-2 40 6 40H18M38 40H62" fill="none" stroke="#6d7c81" stroke-width="4"/><path d="M62 -40H75Q89 -40 89 -26V-13M89 -6V6M89 13V26Q89 40 75 40H62" fill="none" stroke="#6d7c81" stroke-width="4"/>
  <path d="M18 98V40M38 98V40" stroke="#6d7c81" stroke-width="4"/>
  ${entra}${sale}${fuga}
  <path d="${mu}" fill="none" stroke="#dfe7e5" stroke-width="1.800"/><path d="M62 -38Q60 -24 ${mx} -16V16Q60 24 62 38" fill="none" stroke="${A}" stroke-width="3.400" stroke-linejoin="round"/>
  <g transform="rotate(${-g} 40 28)"><path d="M28 28H40L59 1" fill="none" stroke="${C}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="40" cy="28" r="3.200" fill="#0b100f" stroke="${C}" stroke-width="1.600"/></g>
  <path d="M20 40H24M32 40H36" stroke="#dfe7e5" stroke-width="4"/><g transform="translate(0 ${(5*e.m).toFixed(2)})"><path d="M28 30V44" stroke="${R}" stroke-width="3"/><rect x="21" y="43" width="14" height="6" rx="1.500" fill="${R}"/></g>
  <text x="96" y="-60" text-anchor="end" fill="${A}">Membrana</text><path d="M66 -57L63 -34" stroke="${A}" stroke-width=".9"/><text x="2" y="-20" fill="${C}">Palanca</text><path d="M30 -16L49 12" stroke="${C}" stroke-width=".9"/><text x="96" y="58" text-anchor="end" fill="${R}">Válvula</text><path d="M53 54L36 47" stroke="${R}" stroke-width=".9"/><text x="127" y="4" text-anchor="end" fill="#dfe7e5">Fuera</text><text x="46" y="78" fill="${Z}">Aire a media</text><text x="46" y="91" fill="${Z}">presión</text><text x="-6" y="-80" fill="${G}" opacity="${e.fu}">Contaminantes</text>
  <text x="-124" y="68" fill="#dfe7e5">Presión en la máscara</text><rect x="-124" y="74" width="122" height="8" rx="4" fill="#2b383b"/><rect x="-124" y="74" width="${px+124}" height="8" rx="4" fill="${Z}"/><path d="M-104 71V86" stroke="#fff" stroke-width="2"/><text x="-104" y="97" text-anchor="middle" fill="#fff">Fuera</text></svg>`;};
