// Golpe de ariete al cerrar de golpe una válvula. Manual de Hidráulica, 3.7 y 2.6.
export const titulo='Golpe de ariete';
export const pasos=[['El agua corre','La válvula está abierta y toda el {z:agua} de la tubería avanza.'],['Cierre brusco','La primera {z:agua} se para en seco. La que viene detrás sigue y la empuja.'],['Sobrepresión','El empuje comprime el {z:agua} y dilata la tubería. La {r:onda} corre hacia atrás.'],['Depresión','El {z:agua} retrocede, pero la válvula está cerrada: baja la presión y puede salir una burbuja.'],['Cerrar despacio','El {z:agua} se frena poco a poco. La presión casi no cambia y no hay golpe.']];
const Z='#9fc3e8',C='#eda46a',R='#f08fa8',G3='#aebbb9',G4='#dfe7e5',F='#0b100f',ROJO='#ff6b5a';
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
const mz=(a,b,k)=>a+(b-a)*k;
const n1=v=>v.toFixed(1);
const pt=L=>L.map(p=>n1(p[0])+' '+n1(p[1])).join('L');
const lin=(L,c,w=2,o=1,x='')=>`<path d="M${pt(L)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o.toFixed(2)}" ${x}/>`;
const fle=(x,y,g,c,o=1,k=1)=>`<path transform="translate(${n1(x)} ${n1(y)}) rotate(${g}) scale(${k})" d="M-4 -5L3 0L-4 5" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="${o.toFixed(2)}"/>`;
const txt=(x,y,s,c=G3,a='middle',o=1)=>`<text x="${n1(x)}" y="${n1(y)}" text-anchor="${a}" fill="${c}" opacity="${o.toFixed(2)}">${s}</text>`;
const svg=(que,s)=>`<svg viewBox="-130 -100 260 200" role="img" aria-label="${que}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">${s}</svg>`;
const X0=-84,X1=78,YC=6,RT=21,VEL=46,TC=.82,C1=(X1-X0)/1.08,C2=(X1-X0)/.5,T1=TC+1.08,T2=2+.5,XM=18;
// Frente de la onda. TC: cierre · T1: llega al depósito · T2: vuelve a la válvula · XM: dónde está el manómetro
export const est=t=>{const nue=ease((t-3.05)/.12);return{val:t<3?ease((t-.62)/.2):1-ease((t-3.02)/.12)+ease((t-3.25)/.7),
  so:x=>t<TC||t>T2?0:t<T1?+(x>X1-C1*(t-TC)):t<2?1:+(x>X0+C2*(t-2)),de:x=>t<=T2?0:+(x>X1-C2*(t-T2))*(1-nue),
  frente:t<TC||t>3?null:t<T1?X1-C1*(t-TC):t<2?X0:t<T2?X0+C2*(t-2):X1-C2*(t-T2),
  pres:.3+.62*(t<TC?0:ease((XM-X1+C1*(t-TC))/14+.5))*(t<2?1:1-ease((X0+C2*(t-2)-XM)/14+.5))-.25*(t<T2?0:ease((XM-X1+C2*(t-T2))/14+.5))*(1-nue)+.05*Math.sin(Math.PI*ease((t-3.2)/.75)),bur:ease((t-T2-.1)/.35)*(1-nue),nue};};
// Dónde está cada gota: avanza, se para cuando la onda la alcanza, retrocede cuando la onda vuelve y se para otra vez
const gota=(x,t)=>{const p=x+VEL*t;if(x+VEL*TC>X1)return p;const s=(X1+C1*TC-x)/(VEL+C1);if(t<=s)return p;const q=x+VEL*s,a=2+(q-X0)/C2;if(t<=a)return q;const v=VEL*.55,b=(X1+C2*T2-q-v*a)/(C2-v);return t<=b?q-v*(t-a):q-v*(b-a);};
export const dibuja=t=>{const e=est(t),suave=(g,x)=>(g(x-5)+g(x-2.500)+g(x)+g(x+2.500)+g(x+5))/5,ra=x=>RT+5.5*suave(e.so,x)-4*suave(e.de,x),bor=q=>{const L=[];for(let x=X0;x<=X1;x+=3)L.push([x,YC+q*ra(x)]);return L;},arr=bor(-1),aba=bor(1).reverse();
  const fr=t<3.05?0:VEL*(t-3)*1-VEL*.5*ease((t-3.25)/.7)*(t-3.25);let g='';
  for(let i=-22;i<26;i++)for(let j=0;j<4;j++){const x0=i*7.500+(j%2)*3.700,x=t<3.09?gota(x0,t):x0+fr,o=t<3?1:Math.abs(1-2*Math.min(1,(t-3)/.18));if(x<X0-2||x>124||(x>X1+8&&t>=TC&&t<3.1))continue;const k=x>X1?.8:ra(x)/RT,y=YC+(j-1.5)*9.600*k;g+=`<circle cx="${n1(x)}" cy="${n1(x>X1+6?YC+(y-YC)*.9:y)}" r="2.300" opacity="${o.toFixed(2)}"/>`;}
  const area=`M${pt(arr)}L${pt(aba)}Z`,xf=e.frente,cie=e.val,hoja=mz(-RT*2-2,0,cie),ang=-120+240*e.pres,mal=e.pres>.6;
  return svg('Tubería con depósito, válvula y manómetro',`<path d="M-126 -46V${YC+34}H${X0}V${YC+RT}M${X0} ${YC-RT}V-46" fill="none" stroke="${G3}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="M-124.500 -36H${X0-1.500}V${YC+32.500}H-124.500Z" fill="${Z}" fill-opacity=".34"/>
  <path d="${area}" fill="${Z}" fill-opacity=".2"/><clipPath id="tu"><path d="${area}"/></clipPath>
  ${xf===null?'':t<T2?`<rect clip-path="url(#tu)" x="${n1(xf)}" y="-40" width="${n1(Math.max(0,X1-xf))}" height="90" fill="${R}" fill-opacity=".34"/>`:`<rect clip-path="url(#tu)" x="${n1(xf)}" y="-40" width="${n1(Math.max(0,X1-xf))}" height="90" fill="${F}" fill-opacity=".5"/>`}
  ${lin(arr,G3,3)}${lin(aba,G3,3)}<path d="M${X1+14} ${YC-RT}H124M${X1+14} ${YC+RT}H124" stroke="${G3}" stroke-width="3" stroke-linecap="round"/>
  <g fill="${Z}">${g}</g>
  ${e.bur>.02?`<ellipse cx="${n1(X1-3-15*e.bur)}" cy="${YC-3}" rx="${n1(15*e.bur)}" ry="${n1(10*e.bur)}" fill="${F}" stroke="${G4}" stroke-width="1.800"/>`:''}
  <path d="M${X1} ${YC-RT-3}V${YC-RT-46}H${X1+14}V${YC-RT-3}M${X1} ${YC+RT}V${YC+RT+5}H${X1+14}V${YC+RT}" fill="#141c1c" stroke="${G3}" stroke-width="2.600" stroke-linejoin="round"/><rect x="${X1+2.500}" y="${n1(YC-RT+hoja)}" width="9" height="${RT*2+1}" rx="2" fill="${C}"/>
  ${xf===null||t>=T1&&t<2.02?'':lin([[xf,YC-RT-11],[xf,YC+RT+11]],R,3)+fle(xf+(t<T1||t>T2?-11:11),YC-RT-13,t<T1||t>T2?180:0,R,1,1.1)+txt(Math.max(-54,Math.min(36,xf)),YC+RT+27,'Onda',R)}
  ${[-46,4].map(x=>t<TC?fle(x,YC+RT+15,0,Z,1-ease((t-.7)/.12),1.2):t>2.05&&t<3?fle(x,YC+RT+15,180,Z,ease((t-2.1)/.2)*(1-ease((t-2.9)/.1))*(t<T2?1:.9),1.2):t>3.1?fle(x,YC+RT+15,0,Z,ease((t-3.1)/.1)*(1-ease((t-3.5)/.45)),1.2):'').join('')}
  ${lin([[18,-26],[18,YC-RT-2]],G3,4)}<circle cx="18" cy="-54" r="27" fill="#141c1c" stroke="${G4}" stroke-width="2"/>${[-120,-60,0,60,120].map(a=>`<path transform="translate(18 -54) rotate(${a})" d="M0 -23V-19" stroke="${a>=60?ROJO:G3}" stroke-width="2.200"/>`).join('')}<path transform="translate(18 -54) rotate(${n1(ang)})" d="M-2 5L0 -19L2 5Z" fill="${mal?ROJO:G4}"/><circle cx="18" cy="-54" r="3" fill="${G4}"/>
  ${txt(-16,-58,'Presión',G4,'end')}${txt(-16,-44,mal?'muy alta':e.pres<.2?'baja':'normal',mal?ROJO:G3,'end')}${txt(-104,57,'Depósito',G3)}${txt(X1+7,57,'Válvula',C)}${txt(X1+7,70,cie>.9?'cerrada':cie<.1?'abierta':'cerrando',C)}
  ${txt(-20,86,'La tubería se dilata',G4,'middle',ease((t-1.5)/.3)*(1-ease((t-2.05)/.2)))}${txt(-20,86,'La tubería se contrae',G4,'middle',ease((t-2.75)/.2)*(1-ease((t-3.02)/.12)))}`);};
