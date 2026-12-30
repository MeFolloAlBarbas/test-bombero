// Cambio de descenso a ascenso (nota de Pedro). Pasos: manual ANETVA, 3.3, y NTP 1.111, figura 8.
export const titulo='Cambio de descenso a ascenso';
export const pasos=[['Cuelga del descensor','El círculo marca de dónde cuelga: del {c:descensor}. El anticaídas va en la otra cuerda.'],['Pone el puño arriba','El {a:puño}, con su estribo, va por encima del {c:descensor}, lo más alto posible.'],['Se eleva y mete el ventral','Pisa el estribo: el {c:descensor} pierde tensión y el {z:ventral} entra por encima.'],['Quita el descensor','Ya cuelga del {z:ventral}. Ahora, y no antes, saca el {c:descensor}.']];
// Lo que sigue corriendo (agua, gas, humo) aunque el paso haya acabado: lo mueve animacion.js, y quien dibuja un flujo lo suma a t y dice en qué pasos se ve (`fluye`, un 1 o un 0 por paso).
export const flujo={n:0};
export const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
export const mez=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
export const CUERDA=138,DESC=106;
// Dónde está cada cosa. t: 0 en el descensor · 1 puño puesto · 2 ventral puesto · 3 descensor fuera. «aro»: la anilla ventral del arnés.
export const est=t=>{const sube=ease((t-1)/.6),mete=ease((t-1.62)/.38),sienta=ease((t-2)/.3),saca=ease((t-2.35)/.65),pon=ease(t/.7),pie=ease((t-.55)/.45);
  const aro=[125,124-37*sube+4*sienta];
  return{aro,pie:mez([146,160],[131,156],pie),lazo:pon,puno:mez([101,aro[1]+20],[CUERDA,30],pon),desc:mez([CUERDA,DESC],[106,aro[1]+22],saca),ventral:[125+13*mete,aro[1]-3],
    peso:t<1.25?'desc':t<2.12?'puno':'ventral',pon,mete,saca};};
// Codo o rodilla: el tercer vértice de un triángulo de lados l1 y l2
const dobla=(a,b,l1,l2,s)=>{const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.min(Math.hypot(dx,dy),l1+l2-.01)||1,x=(l1*l1-l2*l2+d*d)/2/d,h=Math.sqrt(Math.max(0,l1*l1-x*x))*s;return[a[0]+(dx*x-dy*h)/d,a[1]+(dy*x+dx*h)/d];};
const p=a=>a.map(v=>v.toFixed(1)).join(' '),linea=(L,c,w,x='')=>`<path d="M${L.map(p).join('L')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',GRIS='#aebbb9';
const manos=(t,e)=>{const [ax,ay]=e.aro,cad=[ax-13,ay+7],m1=e.pon<1?[e.puno[0]-2,e.puno[1]+4]:mez([cad[0]+4,cad[1]+6],[e.puno[0]-2,e.puno[1]+4],Math.min(1,e.pon*1.6));
  // La otra mano: frena debajo del descensor, acompaña al ventral y se lleva el descensor
  return{m1,m2:t<1?[136,128]:t<2?mez([136,128],[e.ventral[0]-3,e.ventral[1]+7],ease((t-1)/.6)):mez([e.ventral[0]-3,e.ventral[1]+7],[e.desc[0]-2,e.desc[1]+7],ease((t-2)/.33))};};
export const dibuja=t=>{const e=est(t);return bombero({...e,...manos(t,e),ve:{puno:ease((t-.6)/.4),ventral:ease((t-1.8)/.2),desc:1-ease((t-2.35)/.2)}},titulo);};
// e: dónde está cada cosa. ve: cuánto se ve cada nombre.
export const bombero=(e,que)=>{const [ax,ay]=e.aro,cad=[ax-13,ay+7],cue=[ax-22,ay-44],hom=[cue[0]+3,cue[1]+8],cab=[cue[0]+5,cue[1]-14],{m1,m2}=e;
  const pierna=(c,f,k,col)=>linea([c,dobla(c,f,35,37,-1),f],col,k)+linea([f,[f[0]+9,f[1]+1]],'#232d2f',8),brazo=(h,m,col)=>linea([h,dobla(h,m,31,31,1),m],col,9.5)+`<circle cx="${m[0]}" cy="${m[1]}" r="5" fill="#d8a88a"/>`;
  const yp=e.peso==='desc'?e.desc[1]:e.peso==='puno'?e.puno[1]:e.ventral[1],floja=`M${CUERDA} ${yp}C${CUERDA+3} ${yp+22} ${CUERDA-3} ${yp+44} ${CUERDA} ${yp+66}V200`;
  const halo=([x,y],q)=>e.peso===q?`<circle cx="${x}" cy="${y}" r="17" fill="#fff" fill-opacity=".1" stroke="#fff" stroke-opacity=".75" stroke-width="1.2"/>`:'';
  const nom=(y,x0,y0,c,s,o=1)=>`<g opacity="${o}"><path d="M${x0} ${y0}L186 ${y}H192" fill="none" stroke="${c}" stroke-width=".9"/><text x="196" y="${y+4}" fill="${c}">${s}</text></g>`;
  return `<svg viewBox="22 -20 260 200" role="img" aria-label="${que}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <path d="M164 -20V200" stroke="#5d6b69" stroke-width="2.6"/><path d="M${CUERDA} -20V${yp}" stroke="#f3f7f6" stroke-width="3"/><path d="${floja}" fill="none" stroke="#7d8b89" stroke-width="3"/>
  ${pierna([cad[0]-2,cad[1]],[cad[0]+20,cad[1]+50],11,'#34474f')}${brazo([hom[0]-3,hom[1]+1],m2,'#47606a')}
  ${linea([e.aro,[143,ay-20],[164,56]],GRIS,1.6)}<rect x="158" y="46" width="12" height="17" rx="4" fill="${GRIS}"/>
  ${e.lazo>.05?linea([[e.puno[0]-6,e.puno[1]+8],[e.puno[0]-6-(e.puno[0]-6-131)*e.lazo,e.puno[1]+8+(118*e.lazo)]],A,2)+`<path d="M${123} ${e.puno[1]+126*e.lazo}h17" stroke="${A}" stroke-width="3" stroke-linecap="round" opacity="${ease((e.lazo-.8)*5)}"/>`:''}
  ${linea([cad,mez(cad,cue,.92)],'#5f7f8b',21)}${pierna(cad,e.pie,12.5,'#4b6470')}
  ${linea([[cad[0]-9,cad[1]-6],[ax-1,ay+1]],'#dfe7e5',3)}${linea([[hom[0]+4,hom[1]-1],[ax-1,ay]],'#dfe7e5',2.4)}${linea([[cad[0]+2,cad[1]+8],[ax-1,ay+1]],'#dfe7e5',2.4)}
  <circle cx="${cab[0]}" cy="${cab[1]}" r="9.5" fill="#d8a88a"/><path d="M${cab[0]-12} ${cab[1]-1}a12 12.5 0 0 1 24 -1l3 2.5h-27z" fill="#e9efee"/>
  <path d="M${p(e.aro)}Q${(ax+e.puno[0])/2+9} ${(ay+e.puno[1])/2+14} ${p([e.puno[0]+3,e.puno[1]+9])}" fill="none" stroke="${A}" stroke-opacity=".6" stroke-width="1.4"/>
  ${linea([e.aro,[e.desc[0]-2,e.desc[1]+6]],C,2.4)}${halo(e.desc,'desc')}${halo(e.puno,'puno')}${halo(e.ventral,'ventral')}
  <g transform="translate(${p(e.desc)})"><rect x="-8" y="-10" width="16" height="20" rx="6" fill="${C}"/><circle cy="-4" r="2.6" fill="#5b3517"/><circle cy="4" r="2.6" fill="#5b3517"/><path d="M6 -6l8 9" stroke="${C}" stroke-width="3.4" stroke-linecap="round"/></g>
  <g transform="translate(${p(e.ventral)})"><rect x="-5" y="-8" width="10" height="16" rx="3" fill="${Z}"/><path d="M${1+4*(1-e.mete)} -4L${1+9*(1-e.mete)} 3" stroke="#28425c" stroke-width="2.6" stroke-linecap="round"/></g>
  <g transform="translate(${p(e.puno)})"><path d="M-9 -11h13a3 3 0 0 1 3 3v17a4 4 0 0 1 -4 4h-9a5 5 0 0 1 -5 -5z" fill="${A}"/><rect x="-5.500" y="-3" width="6" height="11" rx="2.500" fill="#5c4a10"/></g>
  ${brazo(hom,m1,'#6d8f9c')}
  ${nom(Math.min(28,e.puno[1]-6),e.puno[0]+9,e.puno[1],A,'Puño',e.ve.puno)}${nom(50,171,54,GRIS,'Anticaídas')}${nom(80,e.ventral[0]+7,e.ventral[1],Z,'Ventral',e.ve.ventral)}${nom(112,e.desc[0]+13,e.desc[1],C,'Descensor',e.ve.desc)}</svg>`;};
