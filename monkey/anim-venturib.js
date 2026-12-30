// Ventilación hidráulica. Manual de Técnicas de intervención, ventilación forzada: un cono de agua hacia fuera que no ocupa todo el hueco arrastra los gases.
import {ease,flujo} from './anim-ascenso.js?v=1';
import {depie} from './anim-libera.js?v=1';
export const titulo='Ventilación hidráulica';
export const fluye='1111';
export const pasos=[['Fuego apagado, queda humo','El bombero se pone dentro, en la ruta por la que salen los gases.'],['Cono hacia fuera','Abre la {a:lanza} en cono por la ventana. El {z:agua} no ocupa todo el hueco.'],['El agua arrastra el humo','Dentro queda una depresión: el humo sale por el hueco libre y entra aire por la puerta.'],['Para el final','Rinde muy poco: solo sirve para ventilar una estancia con el incendio ya extinguido.']];
const A='#f4d35e',Z='#9fc3e8',G='#aebbb9',B='#dfe7e5',S=172,T=34,XV=182,V0=62,V1=134,CY=98,XL=134,n=v=>v.toFixed(1),mod=(a,b)=>(a%b+b)%b;
const azar=i=>mod(Math.sin(i*12.9898+1)*43758.5453,1);
export const est=t=>({cono:ease((t-.1)/.6),tira:ease((t-1)/.6),limpio:ease((t-2.05)/.9)});
export const dibuja=t=>{const e=est(t),f=t+flujo.n,semi=x=>(x-XL)*.5*(x<XV?1:1-.18*ease((x-XV)/60)),fx=XL+(266-XL)*e.cono;let agua='',humo='',aire='';
  for(let i=0;i<78;i++){const l=((i*37)%19)/9-1,x=XL+4+mod(i*17.3+f*190,130);if(x<fx)agua+=`<circle cx="${n(x)}" cy="${n(CY+l*semi(x)*.96+ease((x-190)/70)*7)}" r="1.900"/>`;}
  // Humo: flota arriba; al tirar el agua, va hacia la ventana y sale por encima y por debajo del cono
  for(let i=0;i<38;i++){const s=azar(i),d=azar(i+50),q=i%3?-1:1,x0=46+s*112,y0=T+14+d*62,u=mod(s+f*.42,1),x1=26+u*240,cerca=ease((x1-60)/110),bor=q<0?V0+6+d*5:V1-6-d*5,sal=ease((x1-XV)/60),y1=(q<0?T+14+d*50:T+40+d*70)*(1-cerca)+(bor-sal*26*(q<0?1:-.2))*cerca,k=e.tira,x=x0+(x1-x0)*k+4*Math.sin(f*2+i)*(1-k),y=y0+(y1-y0)*k+2*Math.sin(f*2.4+i*2),o=(1-k+k*Math.min(1,u*7,(1-u)*5))*(1-e.limpio*(i%5?.95:.3));
    if(o>.02)humo+=`<circle cx="${n(x)}" cy="${n(y)}" r="${n(24-8*cerca*k)}" opacity="${(o*.62).toFixed(2)}"/>`;}
  for(let i=0;i<8;i++){const u=mod(i/8+f*.5,1),x=-4+u*84,y=116+(i*3%4)*13;aire+=`<path d="M${n(x-3)} ${y-4}l5 4l-5 4" opacity="${Math.min(1,(1-u)*3).toFixed(2)}"/>`;}
  const [at,cu,br]=depie([31,-66],[16,-64],{gu:'#232d2f',ab:12});
  const tx=(x,y,c,s,o=1,a='middle')=>o<.02?'':`<text x="${x}" y="${y}" fill="${c}" text-anchor="${a}" opacity="${Math.min(1,o).toFixed(2)}">${s}</text>`,ve=2*e.cono-1;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Un cono de agua por la ventana saca el humo de la habitación" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <path d="M0 ${S}H260V200H0Z" fill="#26302f"/><rect x="18" y="${T}" width="${XV-18}" height="${S-T}" fill="#141c1d"/><radialGradient id="vb-h"><stop offset=".2" stop-color="#8b9695"/><stop offset="1" stop-color="#8b9695" stop-opacity="0"/></radialGradient><g fill="url(#vb-h)">${humo}</g>
  <path d="M12 ${T-8}H${XV+8}V${V0}H${XV}V${T}H20V102H12Z" fill="#6d7c81"/><path d="M${XV} ${V1}h8V${S}h-8z" fill="#6d7c81"/><path d="M0 ${S}H260" stroke="#6d7c81" stroke-width="2"/>
  <g fill="none" stroke="${B}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="${e.tira.toFixed(2)}">${aire}</g>
  ${e.cono>.02?`<path d="M${XL} ${CY-1}L${n(Math.min(fx,XV+4))} ${n(CY-semi(Math.min(fx,XV+4)))}V${n(CY+semi(Math.min(fx,XV+4)))}L${XL} ${CY+1}Z" fill="${Z}" fill-opacity=".16"/><g fill="${Z}">${agua}</g>`:''}
  <g transform="translate(88 ${S})">${at}${cu}</g><path d="M36 ${S-4}H56C84 ${S-4} 84 108 112 105" fill="none" stroke="#b9933a" stroke-width="5" stroke-linecap="round"/><path d="M106 105L126 99" stroke="${A}" stroke-width="6" stroke-linecap="round"/><path d="M124 95.500L134 92V104L126 103.500Z" fill="${A}"/><g transform="translate(88 ${S})">${br}</g>
  <g opacity="${Math.max(0,ve*(1-e.tira)).toFixed(2)}" fill="none" stroke="${B}" stroke-width="2" stroke-linecap="round"><path d="M198 ${V0+1}V${CY-26}M198 ${CY+27}V${V1-1}M195 ${V0+1}h6M195 ${CY-26}h6M195 ${CY+27}h6M195 ${V1-1}h6"/></g>${tx(196,55,B,'Hueco libre',ve*(1-2*e.tira),'start')}
  ${tx(100,52,B,'Humo',1-1.4*e.limpio)}${tx(26,99,B,'Aire',2*e.tira-1,'start')}${tx(4,191,G,'Puerta',1,'start')}${tx(186,191,G,'Ventana')}${tx(112,122,A,'Lanza',1,'start')}</svg>`;};
