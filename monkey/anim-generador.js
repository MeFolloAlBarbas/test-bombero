// Los 3 generadores de gas del airbag y qué los pone en marcha. Manual DGT-APRAT, fase 1, «Generador de gas».
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Generadores de gas del airbag';
export const pasos=[['Tres maneras de soltar el gas','En los tres, la unidad de control manda una señal eléctrica. Cambia cómo sale el {z:gas}.'],['Químico: un arco voltaico','El {a:arco}, como el de una bujía, enciende las {c:pastillas}. Al arder dan el {z:gas}, casi todo nitrógeno.'],['Presurizado: se rompe el cierre','El {z:gas} ya está a presión. El {a:dispositivo pirotécnico} rompe el {r:encapsulamiento} y lo deja salir.'],['Híbrido: una punta que perfora','El {c:combustible} arde y sube la presión: la punta metálica perfora el {r:cierre} y sale el {z:gas}.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',M='#aebbb9';
// s: qué escena se ve (se deslizan hacia arriba). k: la acción de cada una, de 0 a 1.
export const est=t=>({s:[0,1,2].reduce((a,j)=>a+ease((t-j)/.3),0),k:[0,1,2].map(j=>Math.max(0,Math.min(1,(t-j-.3)/.7)))});
const n=v=>v.toFixed(1),azar=i=>(Math.sin(i*127.1+3)*43758.5453%1+1)%1;
const bola=(x,y,r,c,o=1)=>`<circle cx="${n(x)}" cy="${n(y)}" r="${n(Math.max(0,r))}" fill="${c}" opacity="${n(o*10)/10}"/>`;
const caja=(x,y,w,h,r=12)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#1d2829" stroke="#6d7c81" stroke-width="4"/>`;
const filtro=(x,y,w,h)=>{let d='';for(let i=3;i<h;i+=6)d+=`M${x} ${y+i}h${w}`;return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#0b100f"/><path d="${d}" stroke="${M}" stroke-width="2.4" stroke-dasharray="3 2.500"/>`;};
const rayo=(x,y,r,k)=>k<=0||k>=1?'':`<path transform="translate(${x} ${y}) scale(${n(r*Math.sin(k*Math.PI)*10)/10+.05})" d="M0 -12L3 -4L10 -8L6 0L12 4L4 5L5 12L-1 6L-8 10L-5 2L-12 0L-5 -3L-8 -10L-1 -5Z" fill="${A}"/>`;
// La señal: un punto que llega por el cable
const senal=(L,k)=>{const q=Math.min(1,k/.18),[a,b]=L;return `<path d="M${a.join(' ')}L${b.join(' ')}" stroke="#dfe7e5" stroke-width="2.4"/>${k>0&&k<.2?bola(a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q,4,'#fff'):''}`;};
// Chorro: de (x,y) hacia (dx,dy), abierto en abanico
const chorro=(x,y,dx,dy,k,ab)=>k<=0?'':Array.from({length:26},(_,i)=>{const f=(azar(i)+k*1.7)%1;if(f>k*1.6)return'';const u=(azar(i+40)-.5)*ab*(.35+f);return bola(x+dx*f+(dy?u:0),y+dy*f+(dx?u:0),2.6,Z,1-f*.75);}).join('');
const rot=(x,y,s,c,a='middle')=>`<text x="${x}" y="${y}" text-anchor="${a}" fill="${c}">${s}</text>`,guia=(d,c)=>`<path d="${d}" fill="none" stroke="${c}"/>`;
const pildoras=[];for(let i=0;i<8;i++)for(let j=0;j<4;j++){const x=50+i*14.5,y=69+j*19.500;if(!(x<104&&y>80&&y<116))pildoras.push([x,y]);}
const quimico=(k,r)=>{const arde=(x,y)=>ease((k-.24-Math.hypot(x-104,y-98)/260)/.4),g=Math.max(0,(k-.4)/.6);
  return caja(32,54,160,88)+pildoras.map(([x,y])=>{const q=arde(x,y);return bola(x,y,6.500*(1-q*.75),q>.02&&q<.98?'#ffe08a':C,1-q*.6);}).join('')+filtro(170,60,11,76)+[72,96,120].map(y=>`<rect x="188" y="${y-6}" width="8" height="12" fill="#0b100f"/>`).join('')
    +`<path d="M26 88H84V108H26Z" fill="${A}"/><path d="M84 92h9M84 104h9" stroke="#fff" stroke-width="2.6"/>`+senal([[2,98],[26,98]],k)
    +(k>.16&&k<.62?`<path d="M94 91l5 4l-7 4l6 5" stroke="#fff" stroke-width="2.4" fill="none" stroke-linejoin="round"/>`+rayo(100,98,1.1,(k-.16)/.46):'')
    +(g>0?Array.from({length:30},(_,i)=>bola(60+azar(i)*105,64+azar(i+9)*68,2.4,Z,Math.min(1,g*2))).join(''):'')+chorro(196,96,60,0,g,86)
    +(r?guia('M44 86V46',A)+rot(24,41,'Detonador',A,'start')+guia('M137 64V46',C)+rot(137,41,'Pastillas',C)+rot(176,160,'Filtro',M)+(g>0?rot(230,41,'Gas',Z):''):'');};
const presurizado=(k,r)=>{const g=Math.max(0,(k-.36)/.64),q=ease((k-.3)/.25);
  return `<path d="M36 56H150Q164 56 168 74H196V122H168Q164 140 150 140H36Q20 140 20 124V72Q20 56 36 56Z" fill="#1d2829" stroke="#6d7c81" stroke-width="4" stroke-linejoin="round"/><path d="M196 77V119" stroke="#0b100f" stroke-width="5"/>`
    +Array.from({length:110},(_,i)=>bola(28+azar(i)*130,64+azar(i+200)*68,i>40?2.4*(1-g):2.4,Z)).join('')
    +(q<=0?`<rect x="167" y="76" width="6" height="44" fill="${R}"/>`:[0,1,2,3].map(i=>`<rect x="${n(167+q*(26+i*9))}" y="${n(76+i*11+q*(i-1.500)*9)}" width="6" height="10" fill="${R}" transform="rotate(${n(q*(70+i*40))} ${n(170+q*(26+i*9))} ${n(81+i*11)})" opacity="${n((1-q)*10)/10}"/>`).join(''))
    +chorro(176,98,80,0,g,80)+`<rect x="174" y="48" width="18" height="32" rx="3" fill="${A}"/>`+senal([[183,r?14:34],[183,48]],k)+rayo(180,92,1.7,(k-.18)/.4)
    +(r?rot(170,41,'Pirotécnico',A,'end')+rot(90,160,'Gas a presión',Z)+guia('M170 120V148',R)+rot(258,160,'Encapsulamiento',R,'end'):'');};
const hibrido=(k,r)=>{const p=34*ease((k-.3)/.25),arde=ease((k-.2)/.35),g=Math.max(0,(k-.5)/.5);
  return caja(24,58,226,80)+`<rect x="26" y="60" width="${n(60+p)}" height="76" fill="${C}" fill-opacity="${n(arde*3)/10}"/>`
    +Array.from({length:12},(_,i)=>bola(54+(i%3)*12,69+Math.floor(i/3)*19.500,5.500*(1-arde*.7),arde>.02&&arde<.98?'#ffe08a':C,1-arde*.6)).join('')
    +Array.from({length:90},(_,i)=>bola(162+azar(i)*80,65+azar(i+200)*66,i>34?2.4*(1-g):2.4,Z)).join('')
    +`<rect x="152" y="60" width="5" height="${g>0||p>28?28:76}" fill="${R}"/>${p>28?`<rect x="152" y="108" width="5" height="28" fill="${R}"/>`:''}`
    +[56,130].map(y=>`<rect x="130" y="${y}" width="18" height="10" fill="#0b100f"/><path d="M131 ${y+2.500}h17M131 ${y+7}h17" stroke="${M}" stroke-width="2" stroke-dasharray="3 2.500"/>`).join('')
    +chorro(139,54,0,-46,g,34)+chorro(139,142,0,46,g,34)+(g>0?Array.from({length:14},(_,i)=>{const f=(azar(i)+k*2)%1;return bola(164-f*24,98+(azar(i+7)-.5)*(12+f*50),2.4,Z);}).join(''):'')
    +`<path transform="translate(${n(p)} 0)" d="M86 61H94V92H110L125 98L110 104H94V135H86Z" fill="#dfe7e5"/><path d="M14 90H42V106H14Z" fill="${A}"/>`+senal([[0,98],[14,98]],k)+rayo(48,98,1.4,(k-.16)/.35)
    +(r?rot(4,46,'Combustible',C,'start')+guia('M58 50V62',C)+rot(6,162,'Detonador',A,'start')+guia('M30 108V150',A)+guia('M154 136V150',R)+rot(160,162,'Cierre',R,'start')+rot(248,46,'Gas a presión',Z,'end')+guia('M104 104V174',M)+rot(104,186,'Punta',M):'');};
export const dibuja=t=>{const {s,k}=est(t),F=[quimico,presurizado,hibrido],N=['Químico','Presurizado','Híbrido'];
  const ver=(i,c)=>Math.abs(i-s)<.98?`<g transform="translate(0 ${n((i-s)*204)})">${c}</g>`:'';
  return `<svg viewBox="0 0 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="500">${ver(0,F.map((f,i)=>`<g transform="translate(102 ${i*64-24}) scale(.56)">${f(0)}</g>`+rot(14,i*64+35,N[i],'#dfe7e5','start')).join(''))}${F.map((f,i)=>ver(i+1,f(k[i],1))).join('')}</svg>`;};
