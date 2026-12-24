// Tarjetas largas (Pedro, 22/12: «hay que idear algo innovador»): las listas abstractas no se recitan, se reconocen, como en el examen.
// Primera vez, una escena que une la lista; después, frases de una en una con Sí o No, una pregunta A/B/C y la nota que se propone sale de los fallos.
// Los datos van en el reverso, en un comentario que ningún otro programa pinta: <!--larga {"p":…,"e":…,"l":[…],"f":[[frase,1|0,porqué]],"x":[pregunta,[a,b,c],buena]}-->
const MARCA=/<!--larga (\{[\s\S]*?\})-->/;
export function datos(c){const m=MARCA.exec(c?.backHtml||'');if(!m)return null;try{const d=JSON.parse(m[1]);return d.f?.length&&d.l?.length&&d.x?.[1]?.length===3?d:null;}catch{return null;}}
// Lo mismo sin leer los datos: se pregunta por todas las de hoy en cada respuesta (sesion.js).
export const tieneLarga=c=>!!c?.backHtml?.includes('<!--larga ');
export const notaDe=fallos=>fallos===0?'good':fallos===1?'hard':'again';
export const mezcla=(a,rnd=Math.random)=>{a=[...a];for(let i=a.length-1;i>0;i--){const k=Math.floor(rnd()*(i+1));[a[i],a[k]]=[a[k],a[i]];}return a;};
// Lo fallado va en la tarjeta (largaMal) y viaja con lo estudiado a los demás dispositivos: 'x' y los números de las frases, por su sitio en «f».
// Por eso, en una tarjeta ya publicada, las frases nuevas se añaden al final.
export const apunta=(d,malas)=>'x'+malas.map(f=>d.f.indexOf(f)).join('.');
export const apuntadas=(d,s)=>/^x[\d.]*$/.test(s||'')?s.slice(1).split('.').filter(Boolean).map(i=>d.f[i]).filter(Boolean):null;
// malas: lo fallado la última vez (null si es la primera). La primera vez, todas; luego lo fallado y dos más, con tres como mínimo.
export function frases(d,malas,rnd){if(!malas)return mezcla(d.f,rnd);const O=mezcla(d.f.filter(f=>!malas.includes(f)),rnd);return mezcla([...malas,...O.slice(0,Math.max(2,3-malas.length))],rnd);}
const el=(t,k,x)=>{const n=document.createElement(t);if(k)n.className=k;if(x!=null)n.textContent=x;return n;};
const rico=(t,k,s)=>{const n=el(t,k);String(s).split(/\[(.*?)\]/).forEach((x,i)=>x&&n.append(i%2?el('b','',x):x));return n;};
const cara=c=>{const d=new DOMParser().parseFromString(c.frontHtml||'','text/html').body,tema=d.querySelector('span[style*="14px"]');tema?.remove();const L=d.innerHTML.split(/(?:<br\s*\/?>\s*)+/i).map(h=>{const e=new DOMParser().parseFromString(h,'text/html').body;return e.textContent.trim();}).filter(Boolean);
  return {tema:(tema?.textContent||'').replace(/\s+/g,' ').trim(),q:L.slice(1).join(' ')||L[0]||''};};
let E=null;   // la ronda en curso; sigue donde estaba si la pantalla se vuelve a pintar
export const olvida=()=>{E=null;};
// pon(nota, largaMal): guarda la respuesta. plazo(nota): cuándo volvería.
export function monta(caja,c,{pon,plazo}){const d=datos(c);if(!caja||!d)return;
  if(E?.id!==c.id||E.antes!==c.largaMal){const malas=apuntadas(d,c.largaMal);E={id:c.id,antes:c.largaMal,fase:malas?'frases':'escena',L:frases(d,malas),i:0,r:[],x:null};}
  const s=E,{tema,q}=cara(c);
  const pinta=()=>{if(E!==s||!caja.isConnected)return;const zq=el('div','lg-zq'),pn=el('div','lg-pn'),pie=el('div','lg-pie');zq.append(el('div','lg-tema',tema),el('div','lg-q'+(q.length>90?' lg-larga':''),q));caja.replaceChildren(zq,pn);
    const boton=(x,f,k='lg-ir')=>{const b=el('button',k);b.type='button';b.append(...[].concat(x));b.onclick=f;pie.append(b);return b;};
    const lista=()=>{const u=el('ul','lg-l');d.l.forEach(x=>u.append(rico('li','',x)));return u;};
    if(s.fase==='escena'){pn.append(rico('p','lg-e',d.e),lista());boton('Ponme a prueba',()=>{s.fase='frases';pinta();});}
    else if(s.fase==='frases'){const f=s.L[s.i],pt=el('div','lg-pt');pt.setAttribute('aria-label',`Frase ${s.i+1} de ${s.L.length}`);s.L.forEach((_,k)=>pt.append(el('i',k<s.i||s.dada&&k===s.i?s.r[k]?'b':'m':k===s.i?'y':'')));
      const fr=el('div','lg-f'),t=el('div','lg-t'+(s.dada?s.r[s.i]?' b':' m':''),f[0]),av=el('div','lg-av');av.setAttribute('role','status');fr.append(el('div','lg-p',d.p),t,av);pn.append(pt,fr);
      const pasa=()=>{s.dada=false;if(++s.i>=s.L.length)s.fase='examen';pinta();};
      if(s.dada){av.append(rico('span','',f[2]||(f[1]?'Sí está.':'No está.')));boton('Seguir',pasa);}
      else{pie.classList.add('lg-dos');['No','Sí'].forEach((x,v)=>boton(x,()=>{if(s.ya)return;const ok=s.r[s.i]=f[1]===v;if(ok&&!f[2]){s.ya=true;t.classList.add('b');setTimeout(()=>{s.ya=false;pasa();},420);}else{s.dada=true;pinta();}},'lg-no'));}}
    else if(s.fase==='examen'){const [xq,o,k]=d.x,ops=el('div','lg-o');pn.append(el('div','lg-xq',xq),ops);o.forEach((x,i)=>{const b=el('button','lg-op'+(s.x==null?'':i===k?' b':i===s.x?' m':''));b.type='button';b.append(el('b','','ABC'[i]),el('span','',x));b.disabled=s.x!=null;b.onclick=()=>{s.x=i;pinta();};ops.append(b);});if(s.x!=null)boton('Seguir',()=>{s.fase='fin';pinta();});}
    else{const malas=s.L.filter((_,k)=>!s.r[k]),n=malas.length+(s.x!==d.x[2]?1:0),nt=notaDe(n);
      pn.append(el('div','lg-res '+nt,n?n===1?'1 fallo':n+' fallos':'Sin fallos'));if(malas.length){const u=el('ul','lg-malas');malas.forEach(f=>{const li=el('li');li.append(el('span','lg-mf',f[0]),rico('span','lg-mp',f[2]||(f[1]?'Sí está.':'No está.')));u.append(li);});pn.append(u);}pn.append(lista());
      // Se elige siempre, también con fallos (Pedro, 23/12). La que sale de los fallos va rellena y es la del espacio.
      pie.classList.add('lg-tres');for(const [g,x] of [['again','Otra vez'],['hard','Difícil'],['good','Bien']])boton([el('b','',x),el('span','',plazo(g))],()=>{pie.querySelectorAll('button').forEach(b=>{b.disabled=true;});E=null;pon(g,apunta(d,malas));},(g===nt?'lg-ir':'lg-no')+' lg-nota '+g);}
    pn.append(pie);};
  s.pinta=pinta;pinta();}
// Teclado: 1 o n = No, 2 o s = Sí; a, b, c o 1, 2, 3 en la pregunta; 1, 2, 3 en la nota; espacio o Intro, seguir. Devuelve true si la tecla era suya.
export function tecla(caja,k){if(!caja)return false;k=k.toLowerCase();const N=[...caja.querySelectorAll('.lg-nota')],D=N.length?[]:[...caja.querySelectorAll('.lg-no')],O=[...caja.querySelectorAll('.lg-op:not(:disabled)')];
  const b=D.length?D[{1:0,n:0,2:1,s:1}[k]]:O.length?O[{1:0,a:0,2:1,b:1,3:2,c:2}[k]]:k===' '?caja.querySelector('.lg-ir'):N[k-1];if(b){b.click();return true;}return [' ','1','2','3'].includes(k);}
