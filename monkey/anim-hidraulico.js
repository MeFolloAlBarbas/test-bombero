// Ascensor hidráulico y su válvula paracaídas. Manual de Ascensores (2026), 3.2.1 y 3.2.2. El interior de la válvula está simplificado.
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Ascensor hidráulico';
export const pasos=[['Un pistón empuja la cabina','Una manguera une la {a:bomba} con el cilindro. El {z:pistón} va unido a la cabina.'],['Sube con la bomba','La {a:bomba} mete {c:aceite} en el cilindro y el {z:pistón} sube la cabina.'],['Baja por su peso','Se abre una válvula y el {c:aceite} vuelve al depósito, sin usar la {a:bomba}.'],['Se rompe la manguera','El {c:aceite} sale demasiado rápido: en B baja la presión y en A se mantiene.'],['La válvula paracaídas se cierra','La presión de A baja el {r:obturador}, que corta la salida: la cabina se para.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',G='#aebbb9',OS='#6b4526';
// u: altura del pistón (0 abajo, 1 arriba) · o: cierre del obturador · rota: manguera rota · bom y baj: bomba en marcha y válvula de bajada abierta
export const est=t=>{const u=t<1?.08+.92*ease(t):t<2?1-.45*ease(t-1):t<3?.55-.27*(t-2)*(t-2):.28-.05*Math.min(1,(t-3)/.6)*(2-Math.min(1,(t-3)/.6));
  return{u,o:ease((t-3)/.65),rota:ease((t-2.02)/.16),bom:ease(t*6)*(1-ease((t-1)*8)),baj:ease((t-1.05)*8)*(1-ease((t-2)*8))};};
const tubo=(d,w,c=OS,x='')=>`<path d="${d}" fill="none" stroke="#6d7c81" stroke-width="${w+3}" ${x}/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${x}/>`;
// Gotas que corren justo con el aceite que entra o sale del cilindro
const gotas=(x0,x1,y,paso,av)=>{let s='';for(let x=x0+(((av%paso)+paso)%paso);x<x1;x+=paso)s+=`<circle cx="${x.toFixed(1)}" cy="${y}" r="2.100" fill="#ffd2a3"/>`;return s;};
export const dibuja=t=>{const e=est(t),y=34-50*e.u,ob=16*e.o,av=-e.u*190,nivel=62+9*e.u,ct=e.o>.6;
  const muelle=(y0,y1)=>{let d=`M44 ${y0}`;for(let i=1;i<=8;i++)d+=`L${i%2?58:44} ${(y0+(y1-y0)*i/8).toFixed(1)}`;return `<path d="${d}" fill="none" stroke="#dfe7e5" stroke-width="1.600"/>`;};
  const chorro=e.rota>.3?Array.from({length:14},(_,i)=>{const k=((t*6+i*.37)%1),v=1-e.o,w=i%5-1;return `<circle cx="${(-6+(9+3*w)*k).toFixed(1)}" cy="${(86-(3+2*w)*k+13*k*k).toFixed(1)}" r="2.100" fill="${C}" opacity="${v*(1-k*.4)}"/>`;}).join(''):'';
  return `<svg viewBox="-128 -98 256 197" role="img" aria-label="Ascensor hidráulico y válvula paracaídas" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  <path d="M-126 -96V96H-24M-42 -96V66" fill="none" stroke="#46555a" stroke-width="3"/>
  <rect x="-66" y="38" width="16" height="54" rx="2" fill="#1d2829" stroke="#6d7c81" stroke-width="2"/><rect x="-64" y="${y+52}" width="12" height="${91-y-52}" fill="${C}" fill-opacity=".85"/>
  <rect x="-62.500" y="${y}" width="9" height="50" fill="#5c7890" stroke="${Z}" stroke-width="1.400"/><rect x="-64.500" y="${y+48}" width="13" height="5" rx="1" fill="${Z}"/><path d="M-78 ${y}H-54" stroke="#dfe7e5" stroke-width="5" stroke-linecap="round"/>
  <rect x="-120" y="${y-2}" width="44" height="52" rx="3" fill="#2b383b" stroke="#dfe7e5" stroke-width="2.200"/><text x="-98" y="${y+28}" text-anchor="middle" fill="#dfe7e5">Cabina</text>
  <rect x="38" y="44" width="86" height="50" rx="3" fill="#151d1d" stroke="#6d7c81" stroke-width="2"/><rect x="39" y="${nivel}" width="84" height="${93-nivel}" fill="${OS}" fill-opacity=".75"/>
  ${tubo('M52 40V72',4)}${tubo('M112 40V66',4)}${tubo('M-50 86H-6',5)}${tubo('M-6 86H10Q18 86 18 78V46Q18 38 26 38H50',5,OS,`opacity="${1-.45*e.rota}"`)}<rect x="46" y="30" width="72" height="12" rx="3" fill="#46555a"/><path d="M52 36H113" stroke="${OS}" stroke-width="4"/>
  ${gotas(-48,e.rota<.3?12:-8,86,11,-av)}
  ${e.rota>.01?`<path d="M-7 79l4 5l-4 4l4 6h9l-3 -6l4 -4l-4 -5z" fill="#0b100f" opacity="${e.rota}"/>${chorro}<text x="0" y="74" text-anchor="middle" fill="#ff8b7a" opacity="${e.rota}">Rotura</text><ellipse cx="0" cy="96" rx="${(17*e.rota*(.5+.5*Math.min(1,t-2))).toFixed(1)}" ry="2.600" fill="${C}"/>`:''}
  <circle cx="54" cy="79" r="10" fill="#0b100f" stroke="${A}" stroke-width="2.200"/><g transform="rotate(${(e.u*900*(t<1?1:0)).toFixed(1)} 54 79)"><path d="M54 72L60 83H48Z" fill="${A}"/></g><text x="68" y="87" fill="${A}">Bomba</text><text x="82" y="57" text-anchor="middle" fill="${G}">Depósito</text>
  <g transform="translate(112 53)"><path d="M-6 -5L6 5V-5L-6 5Z" fill="${e.baj>.5?C:'#0b100f'}" stroke="#dfe7e5" stroke-width="1.300"/></g>
  <rect x="-42" y="78" width="16" height="16" rx="3" fill="#3a2028" stroke="${R}" stroke-width="2"/><path d="M-37 78L4 24" stroke="${R}" stroke-width=".9"/>
  <rect x="2" y="-96" width="124" height="120" rx="9" fill="#101717" stroke="${R}" stroke-width="1.500"/><text x="64" y="-83" text-anchor="middle" fill="#dfe7e5">Válvula paracaídas</text>
  <rect x="8" y="-77" width="112" height="85" rx="4" fill="#33413f"/><rect x="37" y="-73" width="28" height="78" fill="#151d1d"/><rect x="8" y="-38" width="112" height="14" fill="#151d1d"/>
  <rect x="8" y="-38" width="42" height="14" fill="${OS}"/><path d="M20 -38V-69H38" fill="none" stroke="${OS}" stroke-width="5"/><rect x="37" y="-73" width="28" height="${8+ob}" fill="${OS}"/><rect x="50" y="-38" width="70" height="14" fill="${OS}" opacity="${1-.8*e.rota*(.4+.6*e.o)}"/>
  ${ct?'':`<g opacity="${1-e.o}">${gotas(10,118,-31,14,-av)}</g>`}
  <rect x="48" y="${-41+ob}" width="6" height="20" fill="#c9687f"/>${muelle(-16+ob,5)}<rect x="41" y="${-21+ob}" width="20" height="4" rx="1" fill="${R}"/><rect x="37.500" y="${-65+ob}" width="27" height="26" rx="2" fill="${R}"/>
  <text x="68" y="-51" fill="${R}" font-size="11">Obturador</text><text x="68" y="-1" fill="#dfe7e5">Muelle</text><g fill="#fff" font-size="11"><text x="7" y="20">A: cilindro</text><text x="122" y="20" text-anchor="end">B: manguera</text></g></svg>`;};
