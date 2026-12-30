// Hacia dónde aumenta la reactividad en la tabla periódica. Manual NRBQ, 2.4.4: crece alejándose de la línea que separa metales y no metales.
import {ease,flujo} from './anim-ascenso.js?v=1';
export const titulo='Reactividad en la tabla periódica';
export const fluye='0111';
export const pasos=[['Dos grupos y una línea','La línea en escalera separa los {c:metales}, a la izquierda, de los {z:no metales}, a la derecha.'],['Metales: a la izquierda y abajo','La reactividad de los {c:metales} aumenta de derecha a izquierda y de arriba abajo.'],['No metales: a la derecha y arriba','La de los {z:no metales} aumenta de izquierda a derecha y de abajo arriba.'],['El truco: lejos de la línea','Cuanto más lejos de la línea, más reactivo. Cada grupo crece hacia su esquina.']];
const C='#eda46a',Z='#9fc3e8',G='#6d7c81',W=12,H=14,X=24,Y=38;
// Qué casillas hay en cada fila y dónde empiezan los no metales
const FILA=[[1,18],[1,2,13,14,15,16,17,18],[1,2,13,14,15,16,17,18],...Array(4).fill(Array.from({length:18},(_,i)=>i+1))],NM=[1,13,14,15,16,17,18];
const tipo=(f,c)=>c===18?'g':f===0||c>=NM[f]?'z':'c';
export const est=t=>({me:ease(t/.95),no:ease((t-1)/.95),am:t<1?1:t<2?1-.72*ease((t-1)/.4):.28+.72*ease((t-2)/.6),an:t<1?1-.72*ease(t/.4):t<2?.28+.72*ease((t-1)/.4):1});
// De 0, junto a la línea, a 1, en la esquina más reactiva
const cuanto=(f,c)=>tipo(f,c)==='c'?((17-c)/16*.55+(f-1)/5*.45):f===0?.45:((c-13)/4*.55+(5-f)/4*.45);
const gris=[42,53,57],rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mezcla=(h,k)=>'rgb('+rgb(h).map((v,i)=>Math.round(gris[i]+(v-gris[i])*k)).join(',')+')';
// Flecha que crece y por la que corren rayas hacia la punta
const flecha=(x0,y0,x1,y1,c,k,t)=>{if(k<.03)return'';const x=x0+(x1-x0)*k,y=y0+(y1-y0)*k,a=Math.atan2(y1-y0,x1-x0)*180/Math.PI,l=Math.hypot(x-x0,y-y0);
  return `<g transform="translate(${x0} ${y0}) rotate(${a.toFixed(1)})"><path d="M0 0H${Math.max(0,l-7).toFixed(1)}" stroke="${c}" stroke-width="5" stroke-opacity=".3"/><path d="M0 0H${Math.max(0,l-7).toFixed(1)}" stroke="${c}" stroke-width="5" stroke-dasharray="7 6" stroke-dashoffset="${(-(t+flujo.n)*52).toFixed(1)}"/><path d="M${(l-9).toFixed(1)} -7.500L${l.toFixed(1)} 0L${(l-9).toFixed(1)} 7.500Z" fill="${c}"/></g>`;};
export const dibuja=t=>{const e=est(t);
  const cel=(f,c)=>{const k=tipo(f,c),x=X+(c-1)*W,y=Y+f*H,q=cuanto(f,c),v=k==='c'?e.me:e.no;
    // Sin sombrear, todas iguales; al pasar la flecha, más color cuanto más reactivo
    const s=k==='g'?0:.62+v*(.16+.84*q*q-.62);return `<rect x="${x+.7}" y="${y+.7}" width="${W-1.4}" height="${H-1.4}" rx="2" fill="${k==='g'?'#2a3539':mezcla(k==='c'?C:Z,s)}" opacity="${k==='c'?e.am:k==='z'?e.an:.8}"/>`;};
  // La escalera: por la izquierda y por debajo de cada no metal
  let d=`M${X+12*W} ${Y+H}`;for(let f=1;f<7;f++)d+=`V${Y+(f+1)*H}${f<6?`H${X+NM[f+1]*W-W}`:''}`;
  const esq=(f,c,s,col,k)=>`<g opacity="${k}"><rect x="${X+(c-1)*W-.8}" y="${Y+f*H-.8}" width="${W+1.600}" height="${H+1.600}" rx="2.500" fill="none" stroke="#fff" stroke-width="1.6"/><text x="${X+(c-.5)*W}" y="${Y+(f+.5)*H+3.300}" text-anchor="middle" font-size="9" font-weight="700" fill="#0b100f">${s}</text></g>`;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="600">
  ${FILA.map((L,f)=>L.map(c=>cel(f,c)).join('')).join('')}
  ${[0,1].map(f=>Array.from({length:14},(_,i)=>`<rect x="${X+(i+3)*W+.7}" y="${157+f*H}" width="${W-1.4}" height="${H-1.4}" rx="2" fill="${mezcla(C,.62+e.me*(.16+.84*((13-i)/16*.4+.3)**2-.62))}" opacity="${e.am}"/>`).join('')).join('')}
  <path d="${d}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/>
  ${flecha(X+15*W,146,X+4,146,C,ease(t/.8),t)}${flecha(13,Y+H,13,Y+7*H,C,ease((t-.2)/.8),t)}
  ${flecha(X+12*W+2,Y+6.500,X+17*W-1,Y+6.500,Z,ease((t-1)/.8),t)}${flecha(X+18*W+10,Y+6*H,X+18*W+10,Y+H,Z,ease((t-1.2)/.8),t)}
  ${esq(6,1,'Fr',C,ease((t-.75)/.25)*e.am)}${esq(1,17,'F',Z,ease((t-1.75)/.25))}
  <text x="${X+7*W}" y="${Y+2.200*H}" text-anchor="middle" fill="${C}" opacity="${e.am}">Metales</text><text x="${X+17*W}" y="26" text-anchor="end" fill="${Z}" opacity="${e.an}">No metales</text></svg>`;};
