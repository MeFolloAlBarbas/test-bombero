// Fases de la respiración. Manual de Protección respiratoria (2026), 2.2: diafragma, intercostales, volumen y presión.
import {ease,flujo} from './anim-ascenso.js?v=1';
export const titulo='Cómo entra y sale el aire';
export const fluye='0111';
export const pasos=[['Antes de inhalar','El {r:diafragma} está relajado y sube, en forma de cúpula, bajo los {c:pulmones}.'],['Inhalación','El {r:diafragma} se contrae y baja; los {a:intercostales} suben las costillas. Entra {z:aire}.'],['Intercambio de gases','En los alvéolos, el {z:oxígeno} pasa a la sangre y el CO₂ sale de ella.'],['Exhalación','El {r:diafragma} se relaja y sube; las costillas bajan. El aire sale con el CO₂.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',G='#aebbb9';
// k: 0 vacío, 1 lleno · f: por dónde va el ciclo de la presión (baja al entrar el aire, sube al salir)
export const est=t=>({k:t<=1?ease(t):t<=2?1:1-ease(t-2),en:t<1?ease(t*5):1-ease((t-1)*5),sa:ease((t-2)*5),barras:1-ease((t-1.05)/.35)*(1-ease((t-2.3)/.3)),zoom:ease((t-1.4)/.4)*(1-ease((t-2)/.3)),pre:t<=1?-ease(t*4):t<=2?ease((t-1)/.3)-1:ease((t-2)*4)});
const X=-61,bez=(a,b,c,d,u)=>a*(1-u)**3+3*b*u*(1-u)**2+3*c*u*u*(1-u)+d*u**3;
export const dibuja=t=>{const {k,en,sa,zoom,barras,pre}=est(t),W=57+6*k,cima=12+34*k,b=70;
  const dia=`M${X-W} ${b}C${X-W+3} ${cima} ${X-30} ${cima} ${X} ${cima}S${X+W-3} ${cima} ${X+W} ${b}`;
  // Cada costilla nace en la columna y baja hacia fuera; al inhalar, la punta sube y se separa
  const rib=(i,s,u)=>{const y=-48+i*18-2*k,w=(33+i*5.6-(i>4?3:0))*W/57,y1=y+13-7*k;return[X+s*bez(6,w*.6,w,w,u),bez(y,y-8,y-4,y1,u)];},lado=f=>[-1,1].map(f).join(''),I=[0,1,2,3,4,5];
  const costillas=I.map(i=>lado(s=>`<path d="M${[0,.15,.3,.45,.6,.75,.88,1].map(u=>rib(i,s,u).map(v=>v.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="#dfe7e5" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`)).join('');
  const inter=I.slice(0,5).map(i=>lado(s=>`<path d="${[.3,.42,.54,.66,.78,.9].map(u=>'M'+rib(i,s,u+.08).map(v=>v.toFixed(1)).join(' ')+'L'+rib(i+1,s,u).map(v=>v.toFixed(1)).join(' ')).join('')}" stroke="${A}" stroke-width="${2+.8*k}" stroke-opacity="${.6+.4*k}"/>`)).join('');
  const pul=s=>`<path d="M${X+s*5} -28C${X+s*9} -54 ${X+s*20} -56 ${X+s*28*W/58} -40C${X+s*42*W/58} -18 ${X+s*(W-7)} 14 ${X+s*(W-6)} 70H${X+s*5}Z" fill="${C}" fill-opacity="${.5+.12*k}"/>`;
  const via=`M${X} -98V-34M${X} -36Q${X-4} -26 ${X-22} -14M${X} -36Q${X+4} -26 ${X+22} -14M${X-22} -14Q${X-32} 0 ${X-32} 14M${X+22} -14Q${X+32} 0 ${X+32} 14`;
  const aire=[0,1,2,3,4,5,6,7,8,9].map(i=>{const u=((i/10+(t<1.5?(t+flujo.n)*1.4:-(t+flujo.n)*1.4))%1+1)%1,s=i%2?1:-1,y=-96+96*u,x=u<.62?X:X+s*(u-.62)*58,o=Math.max(en,sa);return o<.02?'':`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.500" fill="${t<1.5?Z:'#dfe7e5'}" opacity="${o.toFixed(2)}"/>`;}).join('');
  const barra=(y,n,v,txt,c)=>`<text x="22" y="${y}" fill="#dfe7e5">${n}</text><rect x="22" y="${y+7}" width="100" height="9" rx="4.500" fill="#2b383b"/><rect x="22" y="${y+7}" width="${(100*v).toFixed(1)}" height="9" rx="4.500" fill="${c}"/><text x="22" y="${y+30}" fill="${G}">${txt}</text>`;
  // El alvéolo: el oxígeno pasa al capilar y el CO₂ hace el camino contrario
  const gas=[0,1,2,3,4,5,6].map(i=>{const g=(i,u)=>{const a=Math.PI*(1.12-.177*i),r=12+26*u;return `cx="${(72+Math.cos(a)*r).toFixed(1)}" cy="${(-2-Math.sin(a)*r).toFixed(1)}" r="3"`;},u=(i*.37+(t+flujo.n)*1.2)%1;return `<circle ${g(i,u)} fill="${Z}"/>`+(i<6?`<circle ${g(i+.5,1-(u+.4)%1)} fill="#fff"/>`:'');}).join('');
  return `<svg viewBox="-128 -98 256 197" role="img" aria-label="Pulmones y diafragma al respirar" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  ${pul(-1)}${pul(1)}<path d="${dia}V99H${X-W}Z" fill="#0b100f"/><path d="${via}" fill="none" stroke="#6d7c81" stroke-width="9" stroke-linecap="round"/><path d="${via}" fill="none" stroke="#1d2829" stroke-width="5.500" stroke-linecap="round"/>
  ${inter}${costillas}${aire}
  <path d="${dia}" fill="none" stroke="${R}" stroke-width="${6+1.5*k}" stroke-linecap="round"/><text x="${X}" y="89" text-anchor="middle" fill="${R}">Diafragma</text>
  <g opacity="${barras}">${barra(-62,'Volumen del tórax',.45+.5*k,t<.1?'En reposo':t<1.5?'Aumenta':'Disminuye',C)}${barra(0,'Presión dentro',.5+.3*pre,pre<-.3?'Menor que fuera':pre>.3?'Mayor que fuera':'Igual que fuera',Z)}<path d="M72 4V19" stroke="#fff" stroke-width="2"/></g>
  <g opacity="${zoom}"><path d="M-30 8L45 -2" stroke="#dfe7e5" stroke-width="1"/><path d="M41.700 15.500A35 35 0 1 1 102.300 15.500" fill="none" stroke="#7c4152" stroke-width="15" stroke-linecap="round"/><circle cx="72" cy="-2" r="26" fill="#3b2a1d" stroke="${C}" stroke-width="2.400"/>${gas}<text x="72" y="13" text-anchor="middle" fill="#fff">Alvéolo</text><text x="72" y="-52" text-anchor="middle" fill="${R}">Sangre</text><circle cx="28" cy="51" r="3.600" fill="${Z}"/><text x="37" y="55" fill="${Z}">Oxígeno</text><circle cx="28" cy="69" r="3.600" fill="#fff"/><text x="37" y="73" fill="#fff">CO₂</text></g></svg>`;};
