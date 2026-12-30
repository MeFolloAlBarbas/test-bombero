// Depuración del agua residual por etapas. Manual de Agua fría, 4.1 «Agua regenerada y usos».
import {ease,mez,flujo} from './anim-ascenso.js?v=1';
export const titulo='Depurar el agua residual';
export const fluye='00101';
export const pasos=[['1. Pretratamiento','Los tamices retienen los sólidos grandes y medianos. Aquí también se quitan las {a:grasas}.'],['2. Tratamiento primario','El agua se decanta: la {c:materia en suspensión} cae al fondo.'],['3. Tratamiento secundario','Las {r:bacterias} de los fangos activados se comen la {a:materia orgánica disuelta}.'],['Segunda decantación','Las {r:bacterias} caen al fondo y se retiran. Ya es {z:agua depurada}: puede ir al río.'],['4. Tratamiento terciario','Solo en las regeneradoras. Da {z:agua regenerada} para riego y baldeo, no para beber.']];
const A='#f4d35e',Z='#9fc3e8',C='#eda46a',R='#f08fa8',B='#dfe7e5',AN=260;
// cam: qué depósito se ve. pri, sec, dec, ter: cuánto ha avanzado cada tratamiento
export const est=t=>({cam:AN*[0,1,2,3].reduce((s,i)=>s+ease((t-i)/.55),0),pre:ease(t/.4),pri:ease((t-.3)/.7),sec:ease((t-1.3)/.7),dec:ease((t-2.3)/.7),ter:ease((t-3.3)/.7)});
const n=v=>v.toFixed(1),az=i=>{const s=Math.sin(i*127.1)*43758.5;return s-Math.floor(s);};
const tx=(x,y,c,s,a='middle')=>`<text x="${x}" y="${y}" fill="${c}" text-anchor="${a}">${s}</text>`,bo=(x,y,r,c,o=1)=>`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${c}" opacity="${o.toFixed(2)}"/>`;
const col=(a,b,k)=>`rgb(${mez(a,b,k).map(v=>Math.round(v))})`,SUC=[92,78,54],GRI=[84,88,74],MED=[62,92,104],LIM=[58,108,150],CLA=[74,136,190];
export const dibuja=t=>{const e=est(t),cuba=(i,c,dec)=>{const x=i*AN;return `<path d="M${x+34} 58V${dec?128:160}${dec?`L${x+100} 160H${x+160}L${x+226} 128`:`H${x+226}`}V58Z" fill="${c}"/><path d="M${x+34} 46V${dec?128:160}${dec?`L${x+100} 160H${x+160}L${x+226} 128`:`H${x+226}`}V46" fill="none" stroke="#aebbb9" stroke-width="3.500" stroke-linejoin="round"/>`;};
  const tubo=(i,c)=>`<rect x="${i*AN-36}" y="72" width="72" height="16" fill="#6d7c81"/><rect x="${i*AN-38}" y="75" width="76" height="10" fill="${c}"/>`,flu=i=>`<path d="M${i*AN+5} 80h16m-5 -4l5 4l-5 4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  const c0=col(SUC,SUC,0),c1=col(SUC,MED,e.pri),c2=col(MED,LIM,e.sec*.7),c3=col(MED,LIM,.7+.3*e.dec),c4=col(LIM,CLA,e.ter);
  // 1. Dos tamices: el grueso para lo grande y el fino para lo mediano; la grasa flota
  let p='';for(let i=0;i<7;i++)p+=`<rect x="${n(78-(i%3)*12-4)}" y="${n(76+i*11.5)}" width="12" height="9" rx="2.500" fill="#aebbb9" transform="rotate(${i*37} ${n(82-(i%3)*12)} ${n(80+i*11.5)})"/>`;
  for(let i=0;i<9;i++)p+=`<rect x="${n(146-(i%3)*9)}" y="${n(74+i*9)}" width="5.500" height="5.500" rx="1.500" fill="#dfe7e5"/>`;
  for(let i=0;i<11;i++)p+=`<ellipse cx="${n(170+(i%8)*6.500+az(i)*3)}" cy="${n(60+(i>7?5:0)+az(i+9)*2)}" rx="4.500" ry="2.800" fill="${A}"/>`;
  for(let i=0;i<34;i++){const x=44+az(i+40)*174,y=(x>170?92:72)+az(i+80)*58;p+=bo(x,y,1.5,C,.9);}
  const reja=(x,s,g)=>{let d='';for(let y=52;y<158;y+=s)d+=`M${x} ${y}v${s-g}`;return `<path d="${d}" stroke="#46555a" stroke-width="5"/><path d="${d}" stroke="#eef5f3" stroke-width="2.600"/>`;};
  // 2. La materia en suspensión cae y el fondo inclinado la junta
  const fon=(x,m)=>158-m*3.200-Math.max(0,Math.abs(x-130)-30)*.48;let q='';
  for(let i=0;i<54;i++){const x0=44+az(i)*172,y0=66+az(i+60)*62,x1=130+(x0-130)*.52,k=ease(e.pri*1.35-az(i+7)*.35);q+=bo(AN+x0+(x1-x0)*k,y0+(fon(x1,i%4)-y0)*k,2.1,C);}
  // 3. Cada bacteria alcanza su bocado, lo absorbe y engorda
  let s='';for(let i=0;i<20;i++){const x=52+(i%7)*24+az(i)*8,y=78+Math.floor(i/7)*27+az(i+5)*10,a=az(i+11)*6.300,k=ease(e.sec*1.4-az(i+3)*.4),D=15*(1-k);s+=bo(2*AN+x+Math.cos(a)*D,y+Math.sin(a)*D,2.4*(1-k*.99),A)+`<ellipse cx="${n(2*AN+x)}" cy="${n(y)}" rx="${n(3.600+2*k)}" ry="${n(2.400+1.300*k)}" fill="${R}" transform="rotate(${n(a*57+40*k)} ${n(2*AN+x)} ${n(y)})"/>`;}
  let bu='';for(let i=0;i<16;i++){const y=152-((az(i)+e.sec*1.6+flujo.n*.6)%1)*88;bu+=`<circle cx="${n(2*AN+48+i*11)}" cy="${n(y)}" r="1.600" fill="none" stroke="#e9f4ff" stroke-opacity=".5"/>`;}
  let u='';for(let i=0;i<34;i++){const x0=46+az(i+20)*168,y0=68+az(i+31)*58,x1=130+(x0-130)*.5,k=ease(e.dec*1.35-az(i+17)*.35);u+=`<ellipse cx="${n(3*AN+x0+(x1-x0)*k)}" cy="${n(y0+(fon(x1,i%4)-y0)*k)}" rx="4.400" ry="2.800" fill="${R}"/>`;}
  const act=Math.round(t),W=4*AN,rie=e.ter,got=Array.from({length:14},(_,i)=>{const k=(az(i)+rie*2+flujo.n)%1;return bo(W+191+k*38,122-46*k+(66*k*k)+az(i+4)*8,1.7,Z,rie*(1-k*.3));}).join('');
  return `<svg viewBox="0 0 260 200" role="img" aria-label="Etapas de una depuradora" font-family="Barlow,sans-serif" font-size="12" font-weight="500"><g transform="translate(${n(-e.cam)} 0)">
  ${tubo(0,c0)}${tubo(1,c0)}${tubo(2,c1)}${tubo(3,c2)}${tubo(4,c3)}
  ${cuba(0,c0)}${p}${reja(100,13,4)}${reja(158,6,2)}${tx(100,40,B,'Tamiz grueso')}${tx(182,40,B,'Tamiz fino')}${tx(206,80,A,'Grasas')}${tx(66,176,B,'Sólidos')}
  ${cuba(1,c1,1)}${q}${tx(AN+130,40,B,'Decantador')}${tx(AN+130,176,C,'Materia en suspensión')}
  ${cuba(2,c2)}${bu}${s}${tx(2*AN+130,40,B,'Depósito con bacterias')}${tx(2*AN+130,176,R,'Fangos activados')}
  ${cuba(3,c3,1)}${u}${tx(3*AN+116,40,B,'Segundo decantador')}${tx(3*AN+110,176,R,'Bacterias')}
  <path d="M${3*AN+226} 108h17v52" fill="none" stroke="#6d7c81" stroke-width="13"/><path d="M${3*AN+224} 108h19v54" fill="none" stroke="${c3}" stroke-width="8"/><path d="M${3*AN+186} 170q8 -7 16 0t16 0t16 0t16 0t10 0v14h-74z" fill="${c3}"/>${tx(3*AN+222,182,B,'Al río')}
  <path d="M${W+34} 58V150H${W+150}V58Z" fill="${c4}"/><path d="M${W+34} 46V150H${W+150}V46" fill="none" stroke="#aebbb9" stroke-width="3.500" stroke-linejoin="round"/>${tx(W+92,40,B,'Tratamiento terciario')}${tx(W+92,106,'#fff','Agua')}${tx(W+92,120,'#fff','regenerada')}
  <path d="M${W+148} 122H${W+188}" stroke="#6d7c81" stroke-width="9"/><path d="M${W+148} 122H${W+184}" stroke="${Z}" stroke-width="5"/>${got}<path d="M${W+190} 164H${W+256}" stroke="#5b6b4f" stroke-width="4"/>${[212,226,240,250].map(x=>`<path d="M${W+x} 163q-4 -8 -5 -11m5 11q0 -8 1 -13m-1 13q4 -7 6 -9" fill="none" stroke="#8fae7c" stroke-width="2" stroke-linecap="round"/>`).join('')}${tx(W+212,180,B,'Riego y baldeo')}
  ${[0,1,2,3,4].map(flu).join('')}</g>
  ${[0,1,2,3,4].map(i=>`<rect x="${70+i*25}" y="190" width="20" height="4" rx="2" fill="${i===act?'#fff':'#46555a'}"/>`).join('')}</svg>`;};
