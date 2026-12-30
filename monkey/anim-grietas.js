// Qué movimiento abre cada grieta. Manual de Consolidación de estructuras, 4.1.1 y 4.2: la grieta es perpendicular a la tracción que la produce.
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Leer una grieta';
export const pasos=[['La regla','La {r:grieta} sale perpendicular a la {z:tracción}. Por eso su dirección señala la causa.'],['Flexión','La viga se dobla y se estira por abajo: {r:grietas} en el centro, más anchas por fuera.'],['Cortante','La viga se cizalla cerca de los apoyos: {r:grietas} a unos 45º y de ancho constante.'],['Compresión','El peso aplasta el pilar, que se ensancha y revienta: {r:grietas} verticales.'],['Asiento diferencial','Baja un solo pilar y tira de la pared: {r:grieta} en diagonal, con la parte alta hacia él.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',F='#0b100f',G='#8b999c';
// Cuánto se nota cada daño: llega en la segunda mitad del paso y se deshace al empezar el siguiente
export const est=t=>{const w=i=>t<=i?ease((t-i+.62)/.62):1-ease((t-i)/.34);
  return{regla:1-ease(t/.34),fle:w(1),cor:w(2),com:w(3),asi:w(4),muro:ease((t-3.2)/.3),carga:130-80*ease((t-2.1)/.5)+80*ease((t-3)/.4),peso:.35+.65*ease(t/.6)-.65*ease((t-3)/.4)};};
const n=v=>v.toFixed(1),pol=(L,c,x='')=>`<path d="M${L.map(p=>n(p[0])+' '+n(p[1])).join('L')}Z" fill="${c}" ${x}/>`;
const fl=(x,y,a,l,c,o)=>o<.02?'':`<path transform="translate(${n(x)} ${n(y)}) rotate(${n(a)})" d="M0 0H${n(l)}m-5.500 -4.500l5.500 4.500l-5.500 4.500" fill="none" stroke="${c}" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" opacity="${o.toFixed(2)}"/>`;
const tx=(x,y,c,s,o=1,a='middle')=>o<.02?'':`<text x="${n(x)}" y="${n(y)}" fill="${c}" text-anchor="${a}" opacity="${o.toFixed(2)}">${s}</text>`;
export const dibuja=t=>{const e=est(t),d=12*e.asi,k=6*e.com,borde=`stroke="${R}" stroke-width="1.300" stroke-linejoin="round"`;
  // Cuánto baja la viga en cada punto: por flexión, por el pilar aplastado y por el que se hunde
  const y=x=>{const u=(x-130)/67,v=Math.min(1,Math.max(0,(x-63)/134));return 13*e.fle*Math.max(0,1-u*u)+k*(1-v)+d*v;};
  const xs=[];for(let x=30;x<=230;x+=5)xs.push(x);
  const cae=8*e.cor,viga=e.cor>.01?
    pol([[30,50],[97,50],[65,82],[30,82]],G)+pol([[230,50],[163,50],[195,82],[230,82]],G)+pol([[97,50+cae],[163,50+cae],[195,82+cae],[65,82+cae]],G)
    +`<path d="M97 50L65 82M97 ${n(50+cae)}L65 ${n(82+cae)}M163 50L195 82M163 ${n(50+cae)}L195 ${n(82+cae)}" stroke="${R}" stroke-width="1.500" opacity="${e.cor.toFixed(2)}"/>`
    :pol([...xs.map(x=>[x,50+y(x)]),...xs.slice().reverse().map(x=>[x,82+y(x)])],G);
  const cunas=e.fle>.01?[[130,1],[106,.7],[154,.7]].map(([x,q])=>pol([[x-4.5*q*e.fle,82.6+y(x-4)],[x,82+y(x)-25*q*e.fle],[x+4.5*q*e.fle,82.6+y(x+4)]],F,borde)).join(''):'';
  // Pilar izquierdo: se acorta y se abomba
  const b=9*e.com,P=(x,s)=>`M${x} ${n(82+k)}C${n(x+s*b*1.3)} ${n(108+k)} ${n(x+s*b*1.3)} 150 ${x} 176`,pi=`<path d="${P(37,-1)}H63C${n(63+b*1.3)} 150 ${n(63+b*1.3)} ${n(108+k)} 63 ${n(82+k)}Z" fill="${G}"/>`;
  const raja=(x,y0,y1,w)=>`<path d="M${x} ${y0}Q${n(x+w)} ${(y0+y1)/2} ${x} ${y1}Q${n(x-w)} ${(y0+y1)/2} ${x} ${y0}Z" fill="${F}" ${borde} opacity="${Math.min(1,e.com*3).toFixed(2)}"/>`;
  const rajas=e.com>.01?raja(50,98,164,5*e.com)+raja(41.5,112,154,3.6*e.com)+raja(58.500,108,150,3.6*e.com):'';
  // La pared entre pilares, de ladrillo: la grieta va en escalera por las juntas
  let muro='';if(e.muro>.01){const X=i=>63+134*i/8,s=x=>d*(x-63)/134,Y=(j,x)=>176-94*j/8+s(x);let j='';
    for(let r=1;r<8;r++)j+=`M63 ${n(Y(r,63))}L197 ${n(Y(r,197))}`;for(let r=0;r<8;r++)for(let c=r%2?1:.5;c<8;c++){const x=X(c);j+=`M${n(x)} ${n(Y(r,x))}V${n(Y(r+1,x))}`;}
    const E=[];for(let i=0;i<8;i++){const m=X(i+.5);E.push([X(i)+(i?-8.4:0),Y(i,X(i))],[m,Y(i,m)],[m,Y(i+1,m)]);}E.push([197,Y(8,197)]);const g=6*e.asi;
    muro=`<g opacity="${e.muro.toFixed(2)}">${pol([[63,82],[197,82+d],[197,176+d],[63,176]],'#4a3b34')}<path d="${j}" stroke="#2c2320" stroke-width="1.200"/>${e.asi>.01?pol([...E,...E.slice().reverse().map(p=>[p[0]+g,p[1]+g])],F,borde):''}</g>`;}
  const zap=(x,s)=>`<rect x="${x-24}" y="${n(176+s)}" width="48" height="9" rx="1.500" fill="#6d7c81"/>`,cx=e.carga,cy=50+(e.cor>.01?cae:y(cx)),q=22+22*e.peso;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Qué grieta abre cada esfuerzo" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <path d="M0 185H165C178 185 180 ${n(185+d)} 188 ${n(185+d)}H232C240 ${n(185+d)} 242 185 252 185H260V204H0Z" fill="#3a3028"/>
  ${muro}${zap(50,0)}${zap(210,d)}${pi}<rect x="197" y="${n(82+d)}" width="26" height="94" fill="${G}"/>${rajas}${viga}${cunas}
  <g transform="translate(${n(cx)} ${n(cy)})"><rect x="${n(-q/2)}" y="${n(-q*.62)}" width="${n(q)}" height="${n(q*.62)}" rx="2" fill="${A}"/></g>${tx(cx+(cx<90?0:0),cy-q*.62-5,A,'Carga')}
  ${e.regla>.01?`<g opacity="${e.regla.toFixed(2)}"><path d="M100 108h26l-3 9l5 9l-4 9l2 7h-26zM136 108h26v34h-26l-2 -7l4 -9l-5 -9z" fill="#aebbb9"/><path d="M126 108l-3 9l5 9l-4 9l2 7M136 108l-3 9l5 9l-4 9l2 7" fill="none" stroke="${R}" stroke-width="1.500"/>${fl(96,125,180,18,Z,1)}${fl(166,125,0,18,Z,1)}${tx(130,159,Z,'Tracción')}${tx(130,101,R,'Grieta')}</g>`+tx(210,68,F,'Viga',e.regla)+tx(28,132,G,'Pilar',e.regla,'end'):''}
  ${fl(116,104,180,26,Z,e.fle)}${fl(144,104,0,26,Z,e.fle)}${tx(130,122,Z,'Se estira',e.fle)}
  ${fl(83,110,-90,18,C,e.cor)}${fl(177,110,-90,18,C,e.cor)}${fl(130,98,90,20,A,e.cor)}${tx(130,134,A,'Baja',e.cor)}${tx(87,124,C,'Apoyo',e.cor)}${tx(173,124,C,'Apoyo',e.cor)}
  ${fl(30,128,180,17,Z,e.com)}${fl(78,128,0,17,Z,e.com)}${tx(102,132,Z,'Se ensancha',e.com,'start')}
  ${fl(108,108+d*.3,215,24,Z,e.asi)}${fl(160,140+d*.6,35,24,Z,e.asi)}${tx(152,167+d*.6,Z,'Tracción',e.asi)}${fl(240,120,90,28,A,e.asi)}${tx(240,112,A,'Baja',e.asi)}</svg>`;};
