// Efecto Venturi y su uso en el premezclador. Manual de Hidráulica, 3.6: menos sección, más velocidad y menos presión; otro conducto metido ahí aspira.
import {ease,flujo} from './anim-ascenso.js?v=1';
export const titulo='Efecto Venturi';
export const fluye='1111';
export const pasos=[['El agua se acelera','Por la zona estrecha tiene que pasar la misma {z:agua}: va más deprisa.'],['Y baja la presión','La energía total no cambia: al ganar velocidad, el {z:agua} pierde presión.'],['Aspira otro fluido','Si ahí se mete el extremo de otro conducto, aspira su {a:fluido} y los dos se mezclan.'],['Así va el premezclador','El {z:agua} que manda la bomba aspira el {a:espumógeno} y sale mezclada hacia la lanza.']];
const A='#f4d35e',Z='#9fc3e8',G='#aebbb9',B='#dfe7e5',Y=92,XT=126;
// Media altura del conducto. Con ella se reparte el agua: por cada tramo pasa el mismo volumen, así que donde es estrecho corre más.
const alto=x=>25-15.5*ease((x-68)/34)+15.5*ease((x-152)/42);
const V=[0];for(let i=-10;i<270;i++)V.push(V[V.length-1]+alto(i+.5));
const donde=v=>{let a=0,b=V.length-1;while(b-a>1){const m=a+b>>1;V[m]>v?b=m:a=m;}return a-10+(v-V[a])/(V[b]-V[a]);};
const TOT=V[V.length-1],VT=V[XT+10],mod=(a,b)=>(a%b+b)%b,n=v=>v.toFixed(1);
export const est=t=>({ve:ease((t-.1)/.3),pre:ease((t-.35)/.55),tubo:ease((t-1.05)/.4),col:ease((t-1.45)/.3),mez:ease((t-1.7)/.3),uso:ease((t-2.2)/.5)});
const tx=(x,y,c,s,o=1,a='middle')=>o<.02?'':`<text x="${x}" y="${y}" fill="${c}" text-anchor="${a}" opacity="${o.toFixed(2)}">${s}</text>`;
const fle=(x,l,o)=>o<.02?'':`<path d="M${x} 130H${x+l}m-6 -5l6 5l-6 5" fill="none" stroke="${B}" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" opacity="${o.toFixed(2)}"/>`;
export const dibuja=t=>{const e=est(t),f=(t+flujo.n)*1500;let s='',borde=[];
  for(let x=0;x<=260;x+=4)borde.push(x);
  const lado=q=>borde.map(x=>x+' '+n(Y+q*alto(x))),forma='M'+lado(-1).join('L')+'L'+lado(1).reverse().join('L')+'Z';
  for(let j=0;j<5;j++)for(let i=0;i<20;i++){const x=donde(mod(i*TOT/20+j*TOT/47+f,TOT));s+=`<circle cx="${n(x)}" cy="${n(Y+(j-2)*.4*alto(x))}" r="2.300"/>`;}
  // Lo aspirado: entra por abajo y se reparte entre el agua
  let m='';if(e.mez>.01)for(let i=0;i<16;i++){const v=VT+mod(i*(TOT-VT)/16+f,TOT-VT),x=donde(v),k=ease((x-XT)/50),l=((i*7)%5-2)*.36+.1;if(x<XT+(262-XT)*e.mez)m+=`<circle cx="${n(x)}" cy="${n(Y+alto(x)*(.86+(l-.86)*k))}" r="2.700"/>`;}
  const dy=62*(1-e.tubo),sup=165-65*e.col;let c='';if(e.col>.02)for(let i=0;i<9;i++){const y=172-mod(i*8+f*.022,72);if(y>sup)c+=`<circle cx="${XT}" cy="${n(y)}" r="2.200"/>`;}
  const reloj=(x,y,k,o)=>{const g=-60+k*120;return `<g opacity="${o}"><path d="M${x} 38V${y}" stroke="${G}" stroke-width="4"/><circle cx="${x}" cy="26" r="17" fill="#141d1c" stroke="${B}" stroke-width="2"/>${[-60,0,60].map(d=>`<path d="M${x} 12.500v4" stroke="${G}" stroke-width="1.800" transform="rotate(${d} ${x} 26)"/>`).join('')}<path d="M${x-1.8} 29L${x} 14L${x+1.8} 29Z" fill="${B}" transform="rotate(${n(g)} ${x} 26)"/><circle cx="${x}" cy="26" r="2.400" fill="${B}"/></g>`;};
  const v1=1-e.tubo;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Un conducto que se estrecha: el agua corre más y su presión baja" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  ${reloj(34,69,.74*e.pre,e.ve)}${reloj(XT,84,.3*e.pre,e.ve)}
  <path d="${forma}" fill="#24384c"/><g fill="${Z}">${s}</g><g fill="${A}">${m}</g><path d="M${lado(-1).join('L')}M${lado(1).join('L')}" fill="none" stroke="${G}" stroke-width="3"/>
  ${tx(56,23,B,'Presión',e.ve,'start')}${tx(56,37,G,'normal',e.pre*2-1,'start')}${tx(148,23,B,'Presión',e.ve,'start')}${tx(148,37,Z,'más baja',e.pre*2-1,'start')}
  ${fle(22,20,v1)}${fle(94,66,v1)}${tx(33,150,G,'Despacio',v1)}${tx(127,150,G,'Deprisa',v1)}
  ${e.tubo<.01?'':`<g transform="translate(0 ${n(dy)})" opacity="${e.tubo.toFixed(2)}"><path d="M94 148V190Q94 194 98 194H154Q158 194 158 190V148" fill="none" stroke="${G}" stroke-width="2.600"/><path d="M96 ${n(158+3*e.uso)}H156V189Q156 192 153 192H99Q96 192 96 189Z" fill="${A}" fill-opacity=".45"/><path d="M${XT-5} ${Y+7}V180M${XT+5} ${Y+7}V180" stroke="${G}" stroke-width="2"/><path d="M${XT-4} ${Y+8}H${XT+4}V180H${XT-4}Z" fill="#0b100f"/><path d="M${XT} ${n(sup)}V180" stroke="${A}" stroke-opacity=".45" stroke-width="8"/><g fill="${A}">${c}</g></g>`}
  ${tx(166,177,A,'Otro fluido',e.tubo*(1-2*e.uso),'start')}${tx(166,177,A,'Espumógeno',2*e.uso-1,'start')}
  ${tx(6,137,B,'De la bomba',2*e.uso-1,'start')}${tx(254,137,B,'A la lanza',2*e.uso-1,'end')}${tx(254,137,B,'Mezcla',Math.min(e.mez,1-2*e.uso),'end')}</svg>`;};
