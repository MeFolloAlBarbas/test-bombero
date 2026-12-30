// Las 10 fases de la asistencia prehospitalaria. Manual de Urgencias (tema 27), «Decálogo de la asistencia sanitaria prehospitalaria».
import {ease} from './anim-ascenso.js?v=1';
export const titulo='Las 10 fases de la asistencia prehospitalaria';
export const pasos=[['Las 5 primeras','Desde la {a:alerta}, que es la espera, hasta el {a:triaje}, que clasifica a las víctimas.'],['Las 5 últimas','Desde la {z:asistencia} hasta la {z:reactivación}: atender, trasladar y quedar listos otra vez.'],['Las 10 fases','Siempre en este orden. Al acabar, se vuelve al punto de partida: la alerta.']];
const A='#f4d35e',Z='#9fc3e8',YS=[20,60,100,140,180],P=YS.map(y=>[18,y]).concat(YS.map(y=>[142,y]));
const N=['Alerta','Alarma','Aproximación','Aislamiento','Triaje','Asistencia','Estabilización','Transporte|y evacuación','Transferencia','Reactivación'];
// Iconos de 18×18, centrados
const I=['<circle r="7.500"/><path d="M0 -4.500V0L3.500 2"/>',
'<path d="M-6 4.500C-4 2.500 -4.500 -1 -4 -3A4 4 0 0 1 4 -3C4.500 -1 4 2.500 6 4.500ZM-1.500 7H1.500M-8 -4Q-7.500 -6.500 -6 -8M8 -4Q7.500 -6.500 6 -8"/>',
'<path d="M-9 3.500V-4H2V3.500M2 -1.500H6L8.500 1.500V3.500H-9"/><circle cx="-5" cy="4.500" r="2"/><circle cx="5" cy="4.500" r="2"/><path d="M-6.500 -1H-1M-3 -3L-1 -1L-3 1" stroke-width="1.200"/>',
'<path d="M-7.500 7H7.500M-5 7L-1.300 -7H1.300L5 7M-2.600 -2H2.600M-3.900 3H3.900"/>',
'<path d="M-5 -4L0 -8.500L5 -4V8H-5Z"/><circle cy="-4.300" r=".8"/><path d="M-2.500 0H2.500M-2.500 2.700H2.500M-2.500 5.400H2.500"/>',
'<path d="M-2.500 -7.500H2.500V-2.500H7.500V2.500H2.500V7.500H-2.500V2.500H-7.500V-2.500H-2.500Z"/>',
'<path d="M0 7.500C-12 -1 -7 -8 -3 -7Q-1 -6.500 0 -4Q1 -6.500 3 -7C7 -8 12 -1 0 7.500ZM-6.500 0H-2.500L-1 -2.500L1 2.500L2.500 0H6.500"/>',
'<path d="M-9 3.500V-5H3V3.500M3 -2H6L8.500 1V3.500H-9M-3 -4V1M-5.500 -1.500H-.5"/><circle cx="-5" cy="4.500" r="2"/><circle cx="5" cy="4.500" r="2"/>',
'<path d="M-7 7.500V-7.500H7V7.500ZM-2.500 -4.500V1.500M2.500 -4.500V1.500M-2.500 -1.500H2.500M-2 7.500V4H2V7.500"/>',
'<path d="M6.500 -3.500A7.300 7.300 0 1 0 7.300 1.500M7.500 -7.500L6.700 -3L2.200 -3.700"/>'];
// El camino: baja por la izquierda, pasa por debajo y vuelve a bajar por la derecha
const via=[...P.slice(0,5),[18,196],[124,196],[124,20],...P.slice(5)],LI=[0];for(let i=1;i<via.length;i++)LI.push(LI[i-1]+Math.hypot(via[i][0]-via[i-1][0],via[i][1]-via[i-1][1]));
const TOT=LI[LI.length-1],en=P.map((_,i)=>LI[i<5?i:i+3]),punto=s=>{let i=1;while(i<via.length-1&&LI[i]<s)i++;const u=(s-LI[i-1])/(LI[i]-LI[i-1]);return[via[i-1][0]+(via[i][0]-via[i-1][0])*u,via[i-1][1]+(via[i][1]-via[i-1][1])*u];};
const D='M'+via.map(q=>q.join(' ')).join('L');
export const dibuja=t=>{const k=t<=1?ease(t/.95):Math.min(1,(t-1)/.95),s0=t<=1?en[4]:0,s=s0+(TOT-s0)*k,pasa=i=>ease((s-en[i]+14)/14);
  const luz=i=>t<=0?+(i<5):t<=1?i<5?1-ease(t/.3):pasa(i):i<5?pasa(i):Math.max(1-ease((t-1)/.15),pasa(i)),mov=t>0&&t<2&&t!==1,q=punto(s),des=t<=1?s0:0,qq=t<=0?en[4]:s;
  return `<svg viewBox="0 0 260 200" role="img" aria-label="${titulo}" font-family="Barlow,sans-serif" font-size="12" font-weight="600"><path d="${D}" fill="none" stroke="#2f3d42" stroke-width="4" stroke-linejoin="round"/>
  <path d="${D}" fill="none" stroke="#dfe7e5" stroke-width="2" stroke-linejoin="round" stroke-dasharray="${t<=0?en[4]:(qq-des).toFixed(1)} ${TOT*2}" stroke-dashoffset="${t<=0?0:-des}"/>
  ${mov?`<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="9" fill="#fff" fill-opacity=".16"/><circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="4" fill="#fff"/>`:''}
  ${P.map(([x,y],i)=>{const l=luz(i),c=i<5?A:Z,L=N[i].split('|'),o=(.42+.58*l).toFixed(2);return `<circle cx="${x}" cy="${y}" r="13.500" fill="#0b100f"/><g opacity="${o}"><circle cx="${x}" cy="${y}" r="13.500" fill="${l>.5?c:'#1b272b'}" stroke="${c}" stroke-width="1.500"/><g transform="translate(${x} ${y})" fill="none" stroke="${l>.5?'#10191c':c}" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${I[i]}</g><text x="${x+17}" y="${L[1]?y-3:y+4.500}" fill="${l>.5?'#fff':'#dfe7e5'}"><tspan fill="${c}">${i+1}</tspan> ${L[0]}${L[1]?`<tspan x="${x+27}" dy="14">${L[1]}</tspan>`:''}</text></g>`;}).join('')}</svg>`;};
