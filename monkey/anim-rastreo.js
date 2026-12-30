// Rastreo en grandes volúmenes, visto desde arriba. Manual de Buceo en humos (tema 4), «Búsqueda sistemática» y «hombre ancla».
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Rastreo en grandes volúmenes: abanico, S y Z';
export const pasos=[['En abanico','El {c:ancla} no se mueve. El {a:otro}, unido a él, hace semicírculos y se separa 1 metro cada vez.'],['En «S»','Van y vuelven de lado a lado, con giros curvos, hasta cubrir toda la sala.'],['En «Z»','Cruzan en recto, vuelven en diagonal y cruzan otra vez.'],['Las 3 formas','Son patrones ordenados: aseguran que se rastrea toda la zona llena de humo.']];
const A='#f4d35e',C='#eda46a',FIN=3,W=78,Y0=38,Y1=166,X=[5,91,177];
const foco=(t,i)=>{const v=s=>s>=FIN||s===i?1:.24,a=Math.floor(t);return v(a)+(v(Math.min(a+1,FIN))-v(a))*ease(t-a);};
// Recorridos, en unidades de la sala: x de 0 a 78, y de 38 a 166. La puerta, abajo
const N=[W/2,Y1-3],abanico=(()=>{const P=[];for(let k=1;k<=7;k++){const r=k*16.300,m=r>29?Math.acos(29/r):.12,L=[];for(let j=0;j<=20;j++){const a=Math.PI-m-(Math.PI-2*m)*j/20;L.push([N[0]+r*Math.cos(a),N[1]-r*Math.sin(a)]);}P.push(...(k%2?L:L.reverse()));}return P;})();
const ese=(()=>{const P=[[W/2,Y1-3]],h=20.600,r=h/2;P.push([18,Y1-12]);for(let k=0;k<6;k++){const y=Y1-12-k*h,d=k%2?-1:1,x=d>0?W-18:18;P.push([x,y]);if(k<5)for(let j=1;j<=8;j++){const a=Math.PI*j/8;P.push([x+d*r*Math.sin(a),y-r+r*Math.cos(a)]);}else P.push([d>0?W-10:10,y]);}return P;})();
const zeta=(()=>{const P=[[W/2,Y1-3],[10,Y1-12]],h=34.300;for(let k=0;k<4;k++){P.push([W-10,Y1-12-k*h]);if(k<3)P.push([10,Y1-12-(k+1)*h]);}return P;})();
const mide=P=>{const S=[0];for(let i=1;i<P.length;i++)S.push(S[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));return{P,S,L:S[S.length-1],d:'M'+P.map(q=>q.map(v=>v.toFixed(1)).join(' ')).join('L')};};
const R=[abanico,ese,zeta].map(mide);
const donde=({P,S,L},k)=>{const s=Math.max(0,Math.min(1,k))*L;let i=1;while(i<P.length-1&&S[i]<s)i++;const u=(s-S[i-1])/(S[i]-S[i-1]||1);return[P[i-1][0]+(P[i][0]-P[i-1][0])*u,P[i-1][1]+(P[i][1]-P[i-1][1])*u,Math.atan2(P[i][1]-P[i-1][1],P[i][0]-P[i-1][0])*180/Math.PI];};
// Bombero visto desde arriba: hombros, botella y casco
const bombero=([x,y,g],c)=>`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${g.toFixed(1)})"><rect x="-4" y="-8" width="8" height="16" rx="4" fill="#4b6470" stroke="#0b100f" stroke-width="1"/><path d="M1 -7L7 -5M1 7L7 5" stroke="#4b6470" stroke-width="3.200" stroke-linecap="round"/><rect x="-7.500" y="-2.700" width="6" height="5.400" rx="2" fill="#dfe7e5"/><circle r="4.700" fill="${c}" stroke="#0b100f" stroke-width="1"/><path d="M0 -4.700A4.700 4.700 0 0 1 0 4.700L2 0Z" fill="#0b100f" fill-opacity=".35"/></g>`;
export const dibuja=t=>{const sala=i=>{const f=foco(t,i),u=t>2?Math.min(1,(t-2)/.95):i===0?1:t<=i-1?1:Math.min(1,(t-i+1)/.95),k=t>2||(i&&t>i-1&&t<i)?u*u*(3-2*u)*.35+u*.65:1,r=R[i],q=donde(r,k),s=donde(r,k-15/r.L);
    return `<g transform="translate(${X[i]} 0)" opacity="${f.toFixed(2)}"><rect x="0" y="${Y0}" width="${W}" height="${Y1-Y0}" fill="#1a2428"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${r.d}" stroke="${A}" stroke-opacity=".17" stroke-width="13" pathLength="1" stroke-dasharray="${k.toFixed(3)} 2"/><path d="${r.d}" stroke="#6d7c81" stroke-width="1.100" stroke-dasharray="2 3"/><path d="${r.d}" stroke="${A}" stroke-width="2" pathLength="1" stroke-dasharray="${k.toFixed(3)} 2"/></g>
    <path d="M${W/2-9} ${Y1}H0V${Y0}H${W}V${Y1}H${W/2+9}" fill="none" stroke="#aebbb9" stroke-width="3" stroke-linejoin="round"/>
    ${i?bombero(s,'#dfe7e5'):`<path d="M${N[0]} ${N[1]}L${q[0].toFixed(1)} ${q[1].toFixed(1)}" stroke="${C}" stroke-width="1.600"/>`+bombero([N[0],N[1]-1,-90],C)}${bombero(q,A)}
    <text x="${W/2}" y="187" text-anchor="middle" fill="#fff">${['Abanico','«S»','«Z»'][i]}</text></g>`;};
  return `<svg viewBox="0 0 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="13" font-weight="600"><text x="5" y="24" fill="#aebbb9" font-size="12">Vista desde arriba</text>${sala(0)}${sala(1)}${sala(2)}</svg>`;};
