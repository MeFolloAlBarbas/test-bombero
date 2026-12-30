// Válvula de cinco efectos de las cisternas atmosféricas. Manual NRBQ, «Válvula de cinco efectos» (letra f). El interior es un esquema.
import {ease,flujo} from './anim-ascenso.js?v=1';
export const titulo='Válvula de cinco efectos';
export const fluye='01110';
export const pasos=[['Apagallamas','La {r:rejilla} cubre las salidas por fuera: evita que una llama retroceda hacia el depósito.'],['Aireación','Si la presión sube un poco, se abre la {a:aireación} y deja escapar un caudal pequeño.'],['Sobrepresión','Si sube mucho más, se abre la {c:sobrepresión}, con más caudal: así la cisterna no revienta.'],['Depresión o vacío','Al descargar puede hacerse el vacío. Entra {z:aire} de fuera y la cisterna no se arruga.'],['Antivuelco','Si la cisterna vuelca o se inclina más de 27º, la válvula se cierra y el producto no se derrama.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',M='#aebbb9',G='#6d7c81',n=v=>v.toFixed(1),azar=i=>(Math.sin(i*77.3+2)*43758.5453%1+1)%1;
const PR=[0,70,250,-12,0];
// p: presión dentro, en mbar. ai, so, de: cuánto se abre cada paso. g: grados de inclinación. bo: la bola que tapona.
export const est=t=>{const i=Math.min(3,Math.floor(t)),p=PR[i]+(PR[i+1]-PR[i])*ease((t-i)/.6),g=52*ease((t-3.15)/.75);return{p,ai:ease((p-50)/18)*(p>0?1:0),so:ease((p-205)/40),de:ease((-p-8)/4),g,bo:ease((g-27)/10)};};
export const dibuja=t=>{const e=est(t),PX=110,PY=100,niv=166-112*ease(e.g/52);
  const muelle=(x,y0,y1,w)=>{let d=`M${x} ${n(y0)}`;for(let i=0;i<6;i++)d+=`L${x+(i%2?w:-w)} ${n(y0+(y1-y0)*(i+.5)/6)}`;return `<path d="${d}L${x} ${n(y1)}" fill="none" stroke="${M}" stroke-width="2" stroke-linejoin="round"/>`;};
  // Puntos que recorren un camino: lo que sale o lo que entra
  const corre=(L,k,N,c,ab)=>k<.05?'':Array.from({length:N},(_,i)=>{const f=(i/N+(t+flujo.n)*1.3)%1,q=f*(L.length-1),j=Math.min(L.length-2,Math.floor(q)),u=q-j,s=(azar(i)-.5)*ab;return `<circle cx="${n(L[j][0]+(L[j+1][0]-L[j][0])*u+s)}" cy="${n(L[j][1]+(L[j+1][1]-L[j][1])*u+s*.6)}" r="2.200" fill="${c}" opacity="${n(Math.min(1,k*1.5)*(f>.85?(1-f)*6:1))}"/>`;}).join('');
  const gas='#dfe7e5',dens=Math.round(26+e.p*.16),rej=x=>`<rect x="${x-3}" y="42" width="7" height="36" fill="#0b100f"/><path d="M${x} 42V78" stroke="${R}" stroke-width="6" stroke-dasharray="3 2.500"/>`;
  const act=Math.round(t),q=1-Math.min(1,Math.abs(t-act)*3),N=[['Rejilla apagallamas',R],['Aireación',A],['Sobrepresión',C],['Depresión: entra aire',Z],['Cerrada','#fff']][act],v=Math.round(e.p);
  const fijo=1-ease(e.g/12);
  return `<svg viewBox="0 0 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="600">
  <defs><clipPath id="c5"><path d="M-300 124H60V96L65 92H73L78 96V124H88V92H128V124H140V92H164V124H600V500H-300Z"/></clipPath></defs>
  <g transform="rotate(${n(e.g)} ${PX} ${PY})"><g clip-path="url(#c5)"><rect x="-300" y="0" width="900" height="600" fill="#141d1e"/><rect transform="rotate(${n(-e.g)} ${PX} ${PY})" x="-400" y="${n(niv)}" width="1100" height="900" fill="#3d6675"/></g>
  ${Array.from({length:60},(_,i)=>i<dens?`<circle cx="${n(4+azar(i)*252)}" cy="${n(130+azar(i+99)*31)}" r="2" fill="${gas}" opacity="${n(.75*fijo)}"/>`:'').join('')}
  <path d="M-300 124H60M164 124H600" stroke="${G}" stroke-width="7"/><path d="M78 124H88M128 124H140" stroke="${G}" stroke-width="7"/>
  <path d="M46 40V34Q46 28 52 28H172Q178 28 178 34V40" fill="none" stroke="${G}" stroke-width="6" stroke-linecap="round"/><path d="M46 80V120M178 80V120" stroke="${G}" stroke-width="6"/><path d="M46 90H65M73 90H88M128 90H140M164 90H178" stroke="${G}" stroke-width="5"/><path d="M60 90V122M78 90V122M88 90V122M128 90V122M140 90V122M164 90V122" stroke="${G}" stroke-width="3"/>
  ${rej(46)}${rej(178)}
  ${muelle(69,32,83-7*e.ai,5)}<rect x="57" y="${n(83-7*e.ai)}" width="24" height="5" rx="1.500" fill="${A}"/>
  ${muelle(108,32,81-16*e.so,11)}<rect x="84" y="${n(81-16*e.so)}" width="48" height="7" rx="2" fill="${C}"/>
  ${muelle(152,118,98+10*e.de,6)}<rect x="142" y="${n(93+10*e.de)}" width="20" height="5" rx="1.500" fill="${Z}"/><path d="M143 120H161M61 121H66M72 121H77" stroke="${M}" stroke-width="2.500"/>
  <circle cx="${n(71.500-2.500*e.bo)}" cy="${n(114-14*e.bo)}" r="5.600" fill="${M}" stroke="#fff" stroke-width="${n(1.4*e.bo)}"/>
  ${corre([[56,140],[64,122],[63,108],[68,91],[55,78],[46,64],[20,58]],e.ai,16,gas,5)}${corre([[108,146],[108,122],[108,96],[84,76],[62,60],[46,58],[8,50]],e.so,26,gas,14)}${corre([[108,146],[108,122],[108,96],[132,76],[158,60],[178,58],[222,50]],e.so,26,gas,14)}${corre([[232,56],[178,60],[158,72],[152,86],[143,100],[141,122],[140,150]],e.de,22,Z,5)}</g>
  <text x="${act===4?250:110}" y="18" text-anchor="${act===4?'end':'middle'}" fill="${N[1]}" opacity="${n(q)}">${N[0]}</text>
  <g opacity="${n(fijo)}"><text x="8" y="186" fill="#dfe7e5">Presión dentro</text><text x="252" y="187" text-anchor="end" font-size="17" fill="${v>200?'#ffb3a6':'#fff'}">${v>0?'+':v<0?'−':''}${Math.abs(v)} mbar</text></g>
  ${e.g>4?`<text x="250" y="36" text-anchor="end" font-size="17" fill="#fff" opacity="${n(1-fijo)}">${Math.round(e.g)}º</text>`:''}</svg>`;};
