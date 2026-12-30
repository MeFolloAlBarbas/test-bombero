// Las 3 formas de anclar la silla artesanal. Manual ANETVA, cap. III, 3.1: mosquetón propio, cintas en el mosquetón del descensor, y descensor prolongado.
import {ease,mez} from './anim-ascenso.js?v=1';
import {p,linea,dobla,A,Z,C,R} from './anim-nudo.js?v=1';
export const titulo='3 formas de anclar la silla artesanal';
export const pasos=[['1. Mosquetón con mosquetón','El {a:mosquetón de la silla} va al del {c:descensor}. La {z:silla} se quita cuando se quiera.'],['2. Las cintas, en el del descensor','Las cintas de la {z:silla} comparten el mosquetón del {c:descensor}. La silla va siempre con él.'],['3. Descensor prolongado','Un {r:elemento de amarre} une el {c:descensor} a la anilla ventral del arnés.'],['3. El peso, en la silla','Las cintas de la {z:silla} son más cortas: el {r:elemento de amarre} queda flojo y el arnés, sin peso.']];
// t: 0 forma 1 · 1 forma 2 · 2 forma 3, de pie en el arnés · 3 sentado en la silla
export const est=t=>{const q=ease((t-.1)/.6),al=ease((t-1.05)/.7),si=ease((t-2)/.8);return{q,al,si,des:[118,30-14*al],aro:[118,82+10*al-6*si],mos:[118,58-14*al],flojo:si};};
const mosq=(q,c,o=1,g=0)=>`<g transform="translate(${p(q)}) rotate(${g})" opacity="${o.toFixed(2)}"><rect x="-6" y="-11" width="12" height="22" rx="6" fill="none" stroke="${c}" stroke-width="3"/><path d="M6 -4V5" stroke="#0b100f" stroke-width="1.200"/></g>`;
export const dibuja=t=>{const e=est(t),[ax,ay]=e.aro,cad=[ax-26,ay+20],cue=[ax-36,ay-46],rod=[ax+40,ay+13],pie=[ax+36,ay+72],hom=[cue[0]+4,cue[1]+12];
  // La silla cuelga de su enganche: el mosquetón propio (forma 1) o el del descensor (2 y 3)
  const eng=mez([e.mos[0],e.mos[1]+30],[e.mos[0],e.mos[1]+9],e.q),yt=ay+33+7*(1-e.si)*e.al,tab=[[ax-38,yt],[ax+20,yt-3]];
  const cin=(q,w,o)=>`<path d="M${p(eng)}L${p(q)}" stroke="${Z}" stroke-width="${w}" opacity="${o}"/>`;
  const b=[e.mos[0]+1,e.mos[1]+7],an=[ax,ay-7],d=26*e.flojo+2,ama=`M${p(b)}C${p([b[0]+d,b[1]+4+d*.9])} ${p([an[0]+d*.8,an[1]+d*1.1])} ${p([an[0]+e.flojo*5,an[1]+e.flojo*7])}`;
  // El detalle: qué va enganchado en qué. «ani»: la anilla ventral, que se separa del descensor cuando hay elemento de amarre
  const {q,al,si}=e,ani=[-5-5*al,10+30*al-8*si],mo=1-ease(q*2),c0=mez([19,31],[7,3],ease(q*1.4)),fl=9*al*(1-si),rec=(k,q)=>mez(mez([-3,2],[ani[0],ani[1]-8],k),q,si);
  const tira=(x,k)=>`<path d="M${p(c0)}Q${(c0[0]+(x-c0[0])*.5+fl*k).toFixed(1)} ${(36+fl*.8).toFixed(1)} ${x} 74" fill="none" stroke="${Z}" stroke-width="5.500" stroke-linecap="round"/>`;
  const det=`<clipPath id="ls"><circle r="61"/></clipPath><circle r="62" fill="#141d1c" stroke="#6d7c81" stroke-width="1.500"/><g clip-path="url(#ls)"><path d="M0 -70V-50" stroke="#f3f7f6" stroke-width="7"/><path d="M-70 ${(ani[1]+7).toFixed(1)}L${p([ani[0]-7,ani[1]+1])}" stroke="#dfe7e5" stroke-width="9"/>
   <path d="M-22 -70H22V-46a9 9 0 0 1 -9 9H-13a9 9 0 0 1 -9 -9Z" fill="${C}"/><circle cy="-46" r="4" fill="#0b100f"/>
   ${tira(26,1)}${tira(52,1.6)}${mo>0?`<g transform="translate(14 17) rotate(-22)" opacity="${mo.toFixed(2)}"><rect x="-7.500" y="-15" width="15" height="31" rx="7.500" fill="none" stroke="${A}" stroke-width="4.200"/></g>`:''}
   <circle cx="${ani[0].toFixed(1)}" cy="${ani[1].toFixed(1)}" r="9" fill="none" stroke="#fff" stroke-width="4.500"/>
   ${al>0?`<path d="M-3 2C${p(rec(.17,[8,18]))} ${p(rec(.4,[12,57]))} ${p(rec(.5,[1,57]))}S${p(rec(.8,[-11,52]))} ${p(rec(1,[ani[0]+1,ani[1]+8]))}" fill="none" stroke="${R}" stroke-width="5.500" stroke-linecap="round" opacity="${ease(al*3).toFixed(2)}"/>`:''}
   <rect x="-10" y="-50" width="20" height="55" rx="10" fill="none" stroke="${C}" stroke-width="4.800"/><path d="M10 -34V-12" stroke="#ffd2a3" stroke-width="4.800"/></g>`;
  const per=`<path d="M118 -70V${e.des[1].toFixed(1)}" stroke="#f3f7f6" stroke-width="4"/><path d="M121 ${(e.des[1]+8).toFixed(1)}C150 70 158 110 160 220" fill="none" stroke="#7d8b89" stroke-width="3"/>
  ${linea([cad,mez(cad,cue,.86)],'#5f7f8b',36)}${linea([cad,rod,pie],'#4b6470',23)}${linea([pie,[pie[0]+15,pie[1]+3]],'#232d2f',14)}
  <circle cx="${cue[0]+9}" cy="${(cue[1]-22).toFixed(1)}" r="15" fill="#d8a88a"/><path d="M${p([cue[0]-10,cue[1]-24])}a19 19.500 0 0 1 38 -1l5 4h-43z" fill="#e9efee"/>
  ${linea([[cad[0]-17,ay-2],[ax-9,ay]],'#dfe7e5',5)}${linea([[ax-14,ay+22],[ax-3,ay+2]],'#dfe7e5',4)}${linea([[cue[0]+18,cue[1]+8],[ax-14,ay-24],[ax-5,ay-3]],'#dfe7e5',3.5)}
  ${linea([hom,dobla(hom,[144,ay+8],40,40,1),[144,ay+8]],'#6d8f9c',14)}<circle cx="144" cy="${(ay+8).toFixed(1)}" r="7" fill="#d8a88a"/>
  ${linea([[tab[0][0]-4,tab[0][1]+4],[tab[1][0]+4,tab[1][1]+4]],Z,9)}${cin([tab[1][0]+2,tab[1][1]+2],4.5,1)}${cin([tab[0][0],tab[0][1]+2],4.5,1)}
  ${al>0?`<path d="${ama}" fill="none" stroke="${R}" stroke-width="5" stroke-linecap="round" opacity="${ease(al*3).toFixed(2)}"/>`:''}<circle cx="${ax}" cy="${ay.toFixed(1)}" r="6.500" fill="none" stroke="#fff" stroke-width="3.500"/>
  <path d="M${p([e.mos[0],e.mos[1]+8])}V${(ay-5).toFixed(1)}" stroke="${C}" stroke-width="3.400" opacity="${(1-ease(al*3)).toFixed(2)}"/>${mosq(e.mos,C)}${mosq([e.mos[0],e.mos[1]+19],A,1-ease(q*2.5))}
  <g transform="translate(${p(e.des)})"><rect x="-13" y="-17" width="26" height="34" rx="9" fill="${C}"/><circle cy="-7" r="4.200" fill="#5b3517"/><circle cy="7" r="4.200" fill="#5b3517"/><path d="M10 -10l14 15" stroke="${C}" stroke-width="5.500" stroke-linecap="round"/></g>`;
  const LX=190,LY=66,txt=(x,y,c,s,o=1,a='middle')=>`<text x="${x}" y="${y}" text-anchor="${a}" fill="${c}" opacity="${o.toFixed(2)}">${s}</text>`;
  return `<svg viewBox="0 -18 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <g transform="translate(-50 16) scale(.9)">${per}</g><path d="M70 60L140 28M70 92L136 98" stroke="#6d7c81" stroke-width=".9" stroke-dasharray="3 3"/>
  <g transform="translate(${LX} ${LY})">${det}</g>${txt(LX,-4,C,'Descensor')}${txt(232,142,Z,'Silla')}${txt(168,142,'#fff','Anilla ventral')}<path d="M168 130L${p([LX+ani[0]-3,LY+ani[1]+10])}" stroke="#fff" stroke-width=".9"/>
  ${txt(LX,162,A,'Mosquetón de la silla',mo)}${txt(LX,162,R,'Elemento de amarre',ease(al*2-1))}</svg>`;};
