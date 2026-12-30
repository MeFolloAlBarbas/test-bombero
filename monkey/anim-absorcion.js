// Ciclo de absorción simplificado. Manual de ACS, «Calderas de absorción: principio de funcionamiento».
import {ease,flujo} from './anim-ascenso.js?v=1';
export const titulo='Máquina de absorción';
export const fluye='11111';
export const pasos=[['Evaporador: aquí hace frío','A baja presión, el {z:refrigerante} se evapora. Coge el {a:calor} del agua, que sale fría.'],['Absorbedor','El {z:vapor} se disuelve en el {c:absorbente}. Una bomba sube la mezcla al generador.'],['Generador','El {a:calor} los separa: el {z:refrigerante} sale en vapor y el {c:absorbente} vuelve abajo.'],['Condensador','El {z:refrigerante} suelta {a:calor} y se hace líquido. Vuelve por la válvula de expansión.'],['Sin compresor','Aquí el ciclo lo mueve el {a:calor} que entra en el generador, no un compresor.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',G='#aebbb9',B='#dfe7e5',N=v=>v.toFixed(1),mod=(a,b)=>(a%b+b)%b;
const azar=i=>mod(Math.sin(i*12.9898+1)*43758.5453,1);
const via=L=>{const l=L.slice(1).map((p,i)=>Math.hypot(p[0]-L[i][0],p[1]-L[i][1]));return{T:l.reduce((a,b)=>a+b,0),en:d=>{let i=0;while(i<l.length-1&&d>l[i])d-=l[i++];const k=d/l[i];return[L[i][0]+(L[i+1][0]-L[i][0])*k,L[i][1]+(L[i+1][1]-L[i][1])*k];}};};
// Lo que corre por un recorrido. Lleno: líquido. Hueco: vapor. Dos colores: mezcla.
const corre=(L,f,c,hueco,sep=9,c2)=>{const v=via(L),n=Math.max(2,Math.round(v.T/sep));let s='';for(let i=0;i<n;i++){const d=mod(i/n*v.T+f,v.T),p=v.en(d),k=c2&&i%2?c2:c,o=hueco?Math.min(1,d/6):1;s+=`<circle cx="${N(p[0])}" cy="${N(p[1])}" r="${hueco?2.3:2.4}" ${hueco?`fill="none" stroke="${k}" stroke-width="1.300"`:`fill="${k}"`} opacity="${o.toFixed(2)}"/>`;}return s;};
// Cuánto resalta cada depósito: evaporador, absorbedor, generador, condensador
export const est=t=>({luz:[0,1,2,3].map(i=>Math.max(.38,i===0?1-ease((t-.1)/.5):0,ease((t-i+.9)/.5)*(1-ease((t-i-.1)/.5)),ease((t-3.2)/.5)))});
const X=[40,142],Yy=[24,122],W=66,H=50;
export const dibuja=t=>{const e=est(t),f=(t+flujo.n)*34,[ev,ab,ge,co]=e.luz,o=v=>v.toFixed(2),m=(a,b)=>o(Math.max(a,b));
  const caja=(x,y,k,c)=>`<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="6" fill="#18211f" stroke="${k>.6?B:'#6d7c81'}" stroke-width="2.200"/>${c||''}`;
  const tubo=(d,k,w=9)=>`<path d="${d}" fill="none" stroke="#6d7c81" stroke-width="${w+3}" opacity="${k}"/><path d="${d}" fill="none" stroke="#101817" stroke-width="${w}"/>`;
  const tx=(x,y,c,s,k=1,a='middle',z=12)=>`<text x="${x}" y="${y}" fill="${c}" text-anchor="${a}" font-size="${z}" opacity="${o(k)}">${s}</text>`;
  const calor=(x,y,k,q)=>[0,1,2].map(i=>{const u=mod(f/26+i/3,1),yy=y+(i-1)*9;return `<path d="M${N(x+q*(-12+u*16))} ${yy-4}l${q*5} 4l${q*-5} 4" fill="none" stroke="${A}" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" opacity="${o(k*Math.min(1,u*4,(1-u)*4))}"/>`;}).join('');
  const masa=(x,y,c,k)=>`<path d="M${x+2} ${y+H-19}H${x+W-2}V${y+H-6}q0 4 -4 4h${8-W}q-4 0 -4 -4z" fill="${c}" fill-opacity="${k}"/>`,mezcla=(x,y,n)=>{let s='';for(let i=0;i<n;i++)s+=`<circle cx="${N(x+8+azar(i+x)*(W-18)+Math.sin(f*.09+i*2)*2)}" cy="${N(y+H-15+azar(i*3+x+9)*11)}" r="2.300" fill="${i%2?Z:C}"/>`;return s;};
  const giro=N(mod(f*9,360)),EV=[158,174,190];
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Ciclo de absorción: evaporador, absorbedor, generador y condensador" font-family="Barlow,sans-serif" font-size="12" font-weight="500">
  ${tubo('M106 38H146',m(ge,co))}${tubo('M146 138H106',m(ev,ab))}${tubo('M177 70V126',m(co,ev))}${tubo('M57 126V70',m(ab,ge))}${tubo('M93 70V126',m(ge,ab))}
  ${caja(40,24,ge)}${caja(142,24,co)}${caja(142,122,ev)}${caja(40,122,ab)}
  <g opacity="${o(ge)}">${masa(40,24,C,.2)}${mezcla(40,24,12)}${[50,67,84].map((x,i)=>corre([[x,54],[x+2,42],[108,38]],f+i*5,Z,1,14)).join('')}${calor(26,50,1,1)}</g>${tx(16,33,A,'Calor',ge)}
  <g opacity="${m(ge,co)}">${corre([[106,38],[156,38]],f,Z,1)}</g>
  <g opacity="${o(co)}">${masa(142,24,Z,.22)}${[155,175,195].map((x,i)=>corre([[x,40],[x,58]],f*.7+i*6,Z,0,9)).join('')}${calor(226,50,1,1)}</g>${tx(234,33,A,'Calor',co)}
  <g opacity="${m(co,ev)}">${corre([[177,70],[177,128]],f,Z)}</g><path d="M167 90L187 104V90L167 104Z" fill="${G}" stroke="#0b100f" stroke-width="1.500"/>${tx(192,95,B,'Válvula de',Math.max(co,.38),'start',11)}${tx(192,107,B,'expansión',Math.max(co,.38),'start',11)}
  <g opacity="${o(ev)}">${masa(142,122,Z,.22)}<path d="M260 138H158Q152 138 152 143T158 148H194Q200 148 200 153T206 158H260" fill="none" stroke="#6d7c81" stroke-width="7"/><path d="M260 138H158Q152 138 152 143T158 148H194Q200 148 200 153T206 158H260" fill="none" stroke="#f3f7f6" stroke-width="2.400" stroke-dasharray="5 6" stroke-dashoffset="${N(-f)}"/>${EV.map((x,i)=>corre([[x,164],[x-8,142],[x-14,132],[142,136]],f+i*7,Z,1,15)).join('')}</g>
  ${tx(258,130,B,'agua',ev,'end',11)}${tx(258,172,B,'sale fría',ev,'end',11)}
  <g opacity="${m(ev,ab)}">${corre([[146,138],[106,138]],f,Z,1)}</g>
  <g opacity="${o(ab)}">${masa(40,122,C,.2)}${mezcla(40,122,14)}${[0,1,2].map(i=>corre([[108,138],[92-i*14,142],[86-i*14,156]],f+i*5,Z,1,13)).join('')}</g>
  <g opacity="${m(ab,ge)}">${corre([[57,128],[57,68]],f,C,0,8,Z)}<circle cx="57" cy="97" r="11" fill="#141d1c" stroke="${G}" stroke-width="2"/><path d="M52 102L57 90L62 102L57 99Z" fill="${B}"/></g>${tx(42,101,B,'Bomba',Math.max(ab,.38),'end',11)}
  <g opacity="${m(ge,ab)}">${corre([[93,68],[93,128]],f,C)}</g>
  ${tx(73,16,B,'Generador',ge)}${tx(175,16,B,'Condensador',co)}${tx(175,187,B,'Evaporador',ev)}${tx(73,187,B,'Absorbedor',ab)}${tx(124,27,Z,'vapor',Math.max(ge,co),'middle',11)}${tx(124,127,Z,'vapor',Math.max(ev,ab),'middle',11)}</svg>`;};
