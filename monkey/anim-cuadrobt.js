// Cuadro de baja tensión moderno de un centro de transformación. Manual de Infraestructuras eléctricas (tema 20), «Cuadros de BT actuales».
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Cuadro de baja tensión de un centro de transformación';
export const pasos=[['Cada columna, 1 línea','De cada columna vertical sale {a:1 línea de distribución} hacia la calle.'],['3 fases y neutro','Cada columna se conecta a las barras de las {c:3 fases}, con su fusible, y a la del {z:neutro}.'],['Aquí se abre una línea','Solo la {a:línea} de esa columna queda abierta. Las demás siguen dando servicio.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',X=[62,102,142,182],Y=[38,66,94,122],S=3;
const foco=(t,L)=>{const a=Math.min(Math.floor(t),1);return L[a]+(L[a+1]-L[a])*ease(t-a);};
export const dibuja=t=>{const ab=ease((t-1.15)/.55),corte=ease((t-1.7)/.2),col=X.map((_,i)=>i===S?1:foco(t,[.3,.45,1])),det=foco(t,[.3,1,1]);
  // El portafusibles bascula hacia fuera y deja la fase sin contacto
  const fus=(x,y,i,k)=>`<rect x="${x-10}" y="${y-10}" width="20" height="20" rx="2.500" fill="#0f1719" stroke="#6d7c81"/><path d="M${x} ${y-9}V${y-5}M${x} ${y+5}V${y+9}" stroke="${C}" stroke-width="4"/><g transform="translate(${(k*7).toFixed(1)} ${(k*3).toFixed(1)}) rotate(${(k*38).toFixed(1)} ${x} ${y+9})"><rect x="${x-8}" y="${y-8}" width="16" height="16" rx="3" fill="#dfe7e5"/><rect x="${x-3}" y="${y-6}" width="6" height="12" rx="1.500" fill="${C}"/></g>`;
  const columna=(x,i)=>{const k=i===S?ab:0,v=i===S?1-corte:1,cable=`M${x} 131V152Q${x} 160 ${x} 166V172`;
    return `<g opacity="${col[i].toFixed(2)}"><rect x="${x-14}" y="22" width="28" height="112" rx="4" fill="#2b393f" fill-opacity=".9" stroke="${i===S?A:'#6d7c81'}" stroke-width="${i===S?2:1.200}"/>${[0,1,2].map(j=>fus(x,Y[j],i,k)).join('')}<rect x="${x-10}" y="${Y[3]-6}" width="20" height="12" rx="2" fill="#0f1719" stroke="#6d7c81"/><rect x="${x-7}" y="${Y[3]-3}" width="14" height="6" rx="1.500" fill="${Z}"/>
    <g fill="none" stroke-width="2">${[-4.500,-1.500,1.500].map(d=>`<path d="${cable}" transform="translate(${d} 0)" stroke="${v>.5?C:'#46555a'}"/>`).join('')}<path d="${cable}" transform="translate(4.500 0)" stroke="${Z}"/></g>
    <path d="M${x-13} 198V182L${x} 172L${x+13} 182V198Z" fill="#37474d"/>${[-8,2].map(d=>`<rect x="${x+d}" y="185" width="6" height="7" fill="${v>.5?A:'#0f1719'}"/>`).join('')}</g>`;};
  return `<svg viewBox="0 0 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="600"><rect x="30" y="8" width="180" height="136" rx="5" fill="#151e21" stroke="#46555a" stroke-width="2"/><path d="M0 151H260" stroke="#46555a" stroke-width="2"/>
  <g opacity="${det.toFixed(2)}">${Y.map((y,j)=>`<path d="M36 ${y}H204" stroke="${j<3?C:Z}" stroke-width="5"/><text x="24" y="${y+4}" text-anchor="end" fill="${j<3?C:Z}">${['L1','L2','L3','N'][j]}</text>`).join('')}</g>
  ${X.map(columna).join('')}
  <g opacity="${det.toFixed(2)}"><path d="M217 32H221V100H217M221 66H224" fill="none" stroke="${C}" stroke-width="1.200"/><text x="227" y="63" fill="${C}">3</text><text x="227" y="77" fill="${C}">fases</text><path d="M211 122H215" stroke="${Z}" stroke-width="1.200"/><text x="217" y="126" font-size="11.500" fill="${Z}">Neutro</text></g>
  <text x="206" y="167" fill="${A}" opacity="${(1-corte).toFixed(2)}">1 línea</text><text x="206" y="167" fill="${A}" opacity="${corte.toFixed(2)}">Abierta</text><path d="M203 163H${X[S]+8}" stroke="${A}" stroke-width="1"/></svg>`;};
