// Poleas y polipasto 3:1. Comunidad, tema 27, p. 13 a 15. Con las cuerdas paralelas y sin contar el rozamiento; el 3:1 es el simple más corriente.
import {ease,flujo} from './anim-ascenso.js?v=1';
export const titulo='Poleas y polipastos';
export const fluye='1111';
export const pasos=[['Polea fija','Está quieta: solo cambia el sentido del tiro. Para subir 30 kg haces {r:30 kg} de fuerza.'],['Polea móvil','Sube con la carga, que cuelga de {z:2 tramos} de cuerda. Haces la mitad: {r:15 kg}.'],['Polipasto 3:1','Junta una polea fija y una móvil. La carga cuelga de {z:3 tramos}: haces un tercio, {r:10 kg}.'],['A cambio, recoges más cuerda','Con el 3:1, para que la carga suba 1 metro hay que recoger {r:3 metros} de cuerda.']];
const A='#f4d35e',Z='#9fc3e8',R='#f08fa8',B='#dfe7e5',G='#6d7c81',n=v=>v.toFixed(1),X=[38,112,198],TE=22,SUBE=16;
// Cuánto se enciende cada sistema y cuánto ha subido su carga: la mano corre 1, 2 o 3 veces lo que sube
export const est=t=>{const foco=i=>{const a=Math.floor(t),v=s=>Math.min(s,2)===i?1:0;return v(a)+(v(Math.min(a+1,3))-v(a))*ease(t-a);},u=.5-.5*Math.cos(Math.PI*(t+flujo.n)*.96);return{foco:[0,1,2].map(foco),sube:[0,1,2].map(i=>SUBE*u*foco(i)),met:ease((t-2.4)/.5)};};
const tx=(x,y,c,s,o=1,a='middle',e='')=>o<.02?'':`<text x="${n(x)}" y="${n(y)}" fill="${c}" text-anchor="${a}" opacity="${o.toFixed(2)}" ${e}>${s}</text>`;
const cu=(d,on)=>`<path d="${d}" fill="none" stroke="${on>.5?Z:'#6f8ba6'}" stroke-width="2.600"/>`;
const pol=(x,y,r,g)=>`<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="#5c4a10" stroke="${A}" stroke-width="3"/><path d="M${-r+3} 0H${r-3}M0 ${-r+3}V${r-3}" stroke="${A}" stroke-width="1.600" transform="translate(${n(x)} ${n(y)}) rotate(${n(g)})"/>`;
const mano=(x,y,q,o)=>`<g transform="translate(${n(x)} ${n(y)})" opacity="${(.45+.55*o).toFixed(2)}"><circle r="5" fill="#d8a88a"/><path d="M0 ${7*q}V${24*q}M-6 ${17*q}L0 ${24*q}L6 ${17*q}" fill="none" stroke="${R}" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/></g>`;
const carga=(x,y)=>`<path d="M${x-13} ${n(y)}H${x+13}L${x+17} ${n(y+24)}H${x-17}Z" fill="#46555a" stroke="${B}" stroke-width="1.400"/><text x="${x}" y="${n(y+16)}" fill="#fff" text-anchor="middle" font-size="11">30 kg</text>`;
export const dibuja=t=>{const e=est(t),[a,b,c]=e.sube,[xa,xb,xc]=X,s=[];
  // 1:1. La cuerda va de la carga a la polea fija y baja a la mano
  s[0]=`<path d="M${xa} ${TE}V40" stroke="${G}" stroke-width="3"/>${cu(`M${xa-10} ${n(140-a)}V44A10 10 0 0 1 ${xa+10} 44V${n(80+a)}`,e.foco[0])}${pol(xa,44,8.5,a*6)}${carga(xa-10,140-a)}${mano(xa+10,82+a,1,e.foco[0])}`;
  // 2:1. Un extremo fijo arriba; la polea sube con la carga y la mano tira hacia arriba
  s[1]=`${cu(`M${xb-10} ${TE}V${n(116-b)}A10 10 0 0 0 ${xb+10} ${n(116-b)}V${n(92-2*b)}`,e.foco[1])}<path d="M${xb} ${n(116-b)}V${n(140-b)}" stroke="${G}" stroke-width="3"/>${pol(xb,116-b,8.5,-b*6)}${carga(xb,140-b)}${mano(xb+10,90-2*b,-1,e.foco[1])}`;
  // 3:1. La cuerda sale de la carga, pasa por la fija, baja a la móvil y sube a la mano
  s[2]=`<path d="M${xc-10} ${TE}V44" stroke="${G}" stroke-width="3"/>${cu(`M${xc-20} ${n(131-c)}V44A10 10 0 0 1 ${xc} 44V${n(114-c)}A10 10 0 0 0 ${xc+20} ${n(114-c)}V${n(104-3*c)}`,e.foco[2])}<path d="M${xc-20} ${n(131-c)}H${xc+10}M${xc+10} ${n(114-c)}V${n(131-c)}M${xc} ${n(131-c)}V${n(140-c)}" fill="none" stroke="${G}" stroke-width="3"/>${pol(xc-10,44,8.5,c*6)}${pol(xc+10,114-c,8.5,-c*6)}${carga(xc,140-c)}${mano(xc+20,102-3*c,-1,e.foco[2])}`;
  const m=e.met,tramo=(i,L)=>L.map(([x,y,v])=>tx(x,y,Z,v,e.foco[i],'end','font-size="10.500"')).join('');
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Polea fija, polea móvil y polipasto tres a uno" font-family="Barlow,sans-serif" font-size="12" font-weight="600">
  <path d="M8 ${TE}H252" stroke="${G}" stroke-width="5"/>${Array.from({length:20},(_,i)=>`<path d="M${12+i*12.4} ${TE-3}l6 -7" stroke="${G}" stroke-width="1.500"/>`).join('')}
  ${s.map((q,i)=>`<g opacity="${(.3+.7*e.foco[i]).toFixed(2)}">${q}</g>`).join('')}
  ${tramo(0,[[xa-14,96,'30']])}${tramo(1,[[xb-14,80,'15']])}${tramo(2,[[xc-24,84,'10'],[xc-4,84,'10']])}${[[xa+10,86+a,'30',0],[xb+10,94-2*b,'15',1],[xc+20,106-3*c,'10',2]].map(([x,y,v,i])=>tx(x+9,y,R,v+' kg',e.foco[i]*(i<2?1:1-m),'start')).join('')}
  ${m>.02?`<g opacity="${m.toFixed(2)}" fill="none" stroke="${B}" stroke-width="1.600"><path d="M${xc-30} ${140-SUBE}V140M${xc-33} ${140-SUBE}h6M${xc-33} 140h6"/><path d="M${xc+36} ${102-3*SUBE}V102M${xc+33} ${102-3*SUBE}h6M${xc+33} 102h6" stroke="${R}"/></g>${tx(xc-36,136,B,'1 m',m,'end')}${tx(xc+38,122,R,'3 m',m,'middle')}`:''}
  ${['Fija','Móvil','3:1'].map((q,i)=>tx([xa-2,xb,xc][i],190,e.foco[i]>.5?'#fff':'#aebbb9',q,.5+.5*e.foco[i],'middle','font-size="13"')).join('')}</svg>`;};
