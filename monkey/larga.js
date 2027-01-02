// Tarjetas largas (Pedro, 22/12: «hay que idear algo innovador»): las listas abstractas no se recitan, se reconocen, como en el examen.
// Primera vez, una escena que une la lista; después, frases de una en una con Sí o No, una pregunta A/B/C y la nota que se propone sale de los fallos.
// Los datos van en el reverso, en un comentario que ningún otro programa pinta: <!--larga {"p":…,"e":…,"l":[…],"f":[[frase,1|0,porqué]],"x":[pregunta,[a,b,c],buena],"h":[[mala,mala],…]}-->
// Cuatro niveles (Pedro, 25/12: «me gusta»): reconocer, huecos («h», las falsas de la primera clave de cada línea de «l»; sin «h» se salta), iniciales de las claves y de memoria.
const MARCA=/<!--larga (\{[\s\S]*?\})-->/;
export function datos(c){const m=MARCA.exec(c?.backHtml||'');if(!m)return null;try{const d=JSON.parse(m[1]);return d.f?.length&&d.l?.length&&d.x?.[1]?.length===3?d:null;}catch{return null;}}
// Lo mismo sin leer los datos: se pregunta por todas las de hoy en cada respuesta (sesion.js).
export const tieneLarga=c=>!!c?.backHtml?.includes('<!--larga ');
// Entre las nuevas, como mucho una larga de cada 20 (Pedro, 25/12). Si hay más de las que caben a ese ritmo (legislación), repartidas por igual: si no, las
// que sobran saldrían seguidas al final. Devuelve cuántas normales van delante. van: las que ya han salido desde la última larga.
export const antesDeLarga=(normales,largas,van)=>Math.min(19,Math.floor((normales+van)/Math.max(1,largas)));
export const notaDe=fallos=>fallos===0?'good':fallos===1?'hard':'again';
export const mezcla=(a,rnd=Math.random)=>{a=[...a];for(let i=a.length-1;i>0;i--){const k=Math.floor(rnd()*(i+1));[a[i],a[k]]=[a[k],a[i]];}return a;};
// Lo fallado va en la tarjeta (largaMal) y viaja con lo estudiado a los demás dispositivos: 'x', los números de lo fallado (su sitio en «f»; desde huecos, en «l»)
// y, si hace falta, 'n' nivel.seguidos: 'x0.2', 'x1n2.0'. Por eso, en una tarjeta ya publicada, lo nuevo se añade al final.
// Las de 8 líneas o más, por mitades (nota de Pedro, 28/12, en el decálogo): los huecos de la primera, después los de la segunda y, con dos aciertos seguidos en cada una,
// la lista entera con sus cuatro niveles. Se guarda como 'x5p1.0': 'p' mitad.seguidos. Quien ya la llevaba de antes sigue donde estaba.
export const mitad=d=>d.l.length>7&&d.l.every((x,i)=>d.h?.[i]?.length&&/\[.+?\]/.test(x))?Math.ceil(d.l.length/2):0;
export const NIVELES=['Reconocer','Huecos','Iniciales','De memoria'];
const hay=d=>[0,1,2,3].filter(n=>n!==1||d.h?.some(x=>x?.length));
export const items=(d,n,p)=>p!=null?[...d.l.keys()].filter(i=>i<mitad(d)===!p):n===0?[...d.f.keys()]:n===1?[...d.h.keys()].filter(i=>d.h[i]?.length&&/\[.+?\]/.test(d.l[i]||'')):[...d.l.keys()];
// malas: null si toca todo (la primera vez de un nivel).
export function lee(d,s){const P=mitad(d),q=P&&/^x([\d.]*)p([01])\.([01])$/.exec(s||'');if(q||P&&!/^x[\d.]*(n[0-3]\.[01])?$/.test(s||'')){const p=+(q?.[2]||0),bien=+(q?.[3]||0),malas=(q?.[1]||'').split('.').filter(Boolean).map(Number).filter(i=>items(d,1,p).includes(i));return {n:1,p,bien,malas:!bien&&!malas.length?null:malas,nueva:!bien&&!malas.length};}
  const m=/^x([\d.]*)(?:n([0-3])\.([01]))?$/.exec(s||'');if(!m)return {n:0,bien:0,malas:null,nueva:true};let n=+(m[2]||0),bien=+(m[3]||0);if(!hay(d).includes(n)){n=0;bien=0;}
  const T=items(d,n),malas=m[1].split('.').filter(Boolean).map(Number).filter(i=>T.includes(i));return {n,bien,malas:m[2]&&!bien&&!malas.length?null:malas,nueva:false};}
// Cuándo cambia de nivel (Pedro, 25/12, 12:34: «si»): sin fallos, sube; Reconocer pide dos seguidos, porque la primera vez se acaba de leer la lista. Baja si falla la mitad o más, nunca por uno solo.
export function sigue(d,{n,p,bien},fallos,total){if(p!=null)return fallos||!bien?{n,p,bien:fallos?0:1}:p?{n:0,bien:0}:{n,p:1,bien:0};const H=hay(d),i=H.indexOf(n);if(fallos)return {n:i&&fallos>1&&fallos*2>=total?H[i-1]:n,bien:0};return (n||bien)&&i<H.length-1?{n:H[i+1],bien:0}:{n,bien:1};}
export function apunta(d,antes,malas,fallos,total){const s=sigue(d,antes,fallos,total);return s.p!=null?`x${s.p===antes.p?malas.join('.'):''}p${s.p}.${s.bien}`:s.n!==antes.n?`xn${s.n}.0`:'x'+malas.join('.')+(s.n||s.bien?`n${s.n}.${s.bien}`:'');}
// La primera vez, todas; luego lo fallado y dos más, con tres como mínimo.
export function elige(T,malas,rnd){if(!malas)return mezcla(T,rnd);const O=mezcla(T.filter(f=>!malas.includes(f)),rnd);return mezcla([...malas,...O.slice(0,Math.max(2,3-malas.length))],rnd);}
// Solo las claves quedan en su inicial (Pedro, 25/12: «de las palabras clave, no de todo»). Las cifras no se enseñan y las palabras de enlace, sí.
export const iniciales=l=>l.replace(/\[(.*?)\]/g,(_,k)=>`[${k.replace(/[\p{L}\p{N}][\p{L}\p{N}.,]*(?<![.,])/gu,w=>/^\d/.test(w)?'…':/^(y|e|o|u|a|de|del|la|el|los|las|en|al|por|con|un|una|su|sus)$/.test(w)?w:w[0]+'…')}]`);
const el=(t,k,x)=>{const n=document.createElement(t);if(k)n.className=k;if(x!=null)n.textContent=x;return n;};
const rico=(t,k,s)=>{const n=el(t,k);String(s).split(/\[(.*?)\]/).forEach((x,i)=>x&&n.append(i%2?el('b','',x):x));return n;};
const cara=c=>{const d=new DOMParser().parseFromString(c.frontHtml||'','text/html').body,tema=d.querySelector('span[style*="14px"]');tema?.remove();const L=d.innerHTML.split(/(?:<br\s*\/?>\s*)+/i).map(h=>{const e=new DOMParser().parseFromString(h,'text/html').body;return e.textContent.trim();}).filter(Boolean);
  return {tema:(tema?.textContent||'').replace(/\s+/g,' ').trim(),q:L.slice(1).join(' ')||L[0]||''};};
const FASES=['frases','huecos','iniciales','memoria'];
let E=null;   // la ronda en curso; sigue donde estaba si la pantalla se vuelve a pintar
export const olvida=()=>{E=null;};
// pon(nota, largaMal): guarda la respuesta. plazo(nota): cuándo volvería.
export function monta(caja,c,{pon,plazo,dibujo,mini}){const d=datos(c);if(!caja||!d)return;
  if(E?.id!==c.id||E.antes!==c.largaMal){const v=lee(d,c.largaMal);E={id:c.id,antes:c.largaMal,n:v.n,p:v.p,bien:v.bien,fase:v.nueva?'escena':FASES[v.n],L:v.n===3?items(d,3):elige(items(d,v.n,v.p),v.malas),i:0,r:[],x:null};if(v.n===3)E.r=E.L.map(()=>true);}
  const s=E,{tema,q}=cara(c);
  const pinta=()=>{if(E!==s||!caja.isConnected)return;const zq=el('div','lg-zq'),pn=el('div','lg-pn'),pie=el('div','lg-pie');const cab=el('div','lg-cab'),nv=el('div','lg-nv'),H=hay(d);nv.setAttribute('role','img');const med=s.p!=null&&(s.p?`De la ${mitad(d)+1} a la ${d.l.length}`:`De la 1 a la ${mitad(d)}`);nv.setAttribute('aria-label',med?`Antes de los niveles: ${med.toLowerCase()}`:`Nivel ${H.indexOf(s.n)+1} de ${H.length}: ${NIVELES[s.n]}`);
    nv.append(el('span','',med||NIVELES[s.n]),...med?[0,1].map(k=>el('i',k<=s.p?'y':'')):H.map(n=>el('i',n<=s.n?'y':'')));cab.append(el('div','lg-tema',tema),nv);zq.append(cab,el('div','lg-q'+(q.length>90?' lg-larga':''),q));caja.replaceChildren(zq,pn);
    const boton=(x,f,k='lg-ir')=>{const b=el('button',k);b.type='button';b.append(...[].concat(x));b.onclick=f;pie.append(b);return b;};
    const lista=(M=[])=>{const u=el('ul','lg-l');d.l.forEach((x,i)=>(s.p==null||items(d,1,s.p).includes(i))&&u.append(rico('li',M.includes(i)?'m':'',x)));return u;};
    const conDibujo=()=>{if(!dibujo)return;const b=el('button','lg-dib'),i=new Image();i.alt='';i.src=mini;b.append(i,el('b','','Ver cómo funciona'));/* la misma franja que en las demás: como enlace no se veía (nota de Pedro, 31/12) */b.type='button';b.onclick=()=>dibujo(b,s.p==null?null:s.p);pn.append(b);};
    const puntos=()=>{const pt=el('div','lg-pt');pt.setAttribute('aria-label',`${s.i+1} de ${s.L.length}`);s.L.forEach((_,k)=>pt.append(el('i',k<s.i||s.dada&&k===s.i?s.r[k]?'b':'m':k===s.i?'y':'')));return pt;};
    const pasa=()=>{s.dada=false;s.o=null;s.x=null;if(++s.i>=s.L.length)s.fase=s.n?'fin':'examen';pinta();};
    const grande=t=>'lg-t'+(t.length>70?' lg-tl':'');
    if(s.fase==='escena'){if(!s.p)pn.append(rico('p','lg-e',d.e));pn.append(lista());conDibujo();boton('Ponme a prueba',()=>{s.fase=FASES[s.n];pinta();});}
    else if(s.fase==='frases'){const f=d.f[s.L[s.i]],fr=el('div','lg-f'),t=el('div','lg-t'+(s.dada?s.r[s.i]?' b':' m':''),f[0]),av=el('div','lg-av');av.setAttribute('role','status');fr.append(el('div','lg-p',d.p),t,av);pn.append(puntos(),fr);
      if(s.dada){av.append(rico('span','',f[2]||(f[1]?'Sí está.':'No está.')));boton('Seguir',pasa);}
      else{pie.classList.add('lg-dos');['No','Sí'].forEach((x,v)=>boton(x,()=>{if(s.ya)return;const ok=s.r[s.i]=f[1]===v;if(ok&&!f[2]){s.ya=true;t.classList.add('b');setTimeout(()=>{s.ya=false;pasa();},420);}else{s.dada=true;pinta();}},'lg-no'));}}
    // La línea con su primera clave en blanco. Si se acierta, se ve completa un momento y sigue sola.
    else if(s.fase==='huecos'){const i=s.L[s.i],[,a,k,z]=/^(.*?)\[(.+?)\](.*)$/s.exec(d.l[i]),fr=el('div','lg-f'),t=el('div',grande(d.l[i])),ops=el('div','lg-o');s.o||=mezcla([k,...d.h[i]]);
      const hu=el('span','lg-hu'+(s.dada?' v':''),s.dada?k:'');if(!s.dada)hu.setAttribute('aria-label','hueco');t.append(a,hu,rico('span','',z));fr.append(t);pn.append(puntos(),fr,ops);
      s.o.forEach((x,j)=>{const b=el('button','lg-op'+(!s.dada?'':x===k?' b':j===s.x?' m':''),x);b.type='button';b.disabled=!!s.dada;b.onclick=()=>{s.x=j;s.r[s.i]=x===k;s.dada=true;pinta();if(x===k)setTimeout(()=>{if(E===s)pasa();},900);};ops.append(b);});if(s.dada&&!s.r[s.i])boton('Seguir',pasa);}
    else if(s.fase==='iniciales'){const l=d.l[s.L[s.i]],fr=el('div','lg-f');fr.append(rico('div',grande(l),s.ver?l:iniciales(l)));pn.append(puntos(),fr);
      if(!s.ver)boton('Ver',()=>{s.ver=true;pinta();});else{pie.classList.add('lg-dos');['No la sabía','La sabía'].forEach((x,v)=>boton(x,()=>{s.ver=false;s.r[s.i]=!!v;pasa();},'lg-no'));}}
    else if(s.fase==='memoria')boton('Ver',()=>{s.fase='fin';pinta();});
    else if(s.fase==='examen'){const [xq,o,k]=d.x,ops=el('div','lg-o');pn.append(el('div','lg-xq',xq),ops);o.forEach((x,i)=>{const b=el('button','lg-op'+(s.x==null?'':i===k?' b':i===s.x?' m':''));b.type='button';b.append(el('b','','ABC'[i]),el('span','',x));b.disabled=s.x!=null;b.onclick=()=>{s.x=i;pinta();};ops.append(b);});if(s.x!=null)boton('Seguir',()=>{s.fase='fin';pinta();});}
    else{const malas=s.L.filter((_,k)=>!s.r[k]),n=malas.length+(!s.n&&s.x!==d.x[2]?1:0),nt=notaDe(n),va=sigue(d,s,n,s.L.length);
      pn.append(el('div','lg-res '+nt,n?n===1?'1 fallo':n+' fallos':'Sin fallos'));pn.append(el('p','lg-niv',s.p!=null?va.p==null?`Ahora, las ${d.l.length} juntas`:va.p>s.p?`Ahora, de la ${mitad(d)+1} a la ${d.l.length}`:n?'Sigue en esta mitad':`Otra vez sin fallos y pasas a ${s.p?'las '+d.l.length:'la otra mitad'}`:va.n>s.n?`Sube a ${NIVELES[va.n]}`:va.n<s.n?`Baja a ${NIVELES[va.n]}`:n||s.n===3?`Sigue en ${NIVELES[s.n]}`:'Otra vez sin fallos y sube de nivel'));
      if(!s.n&&malas.length){const u=el('ul','lg-malas');malas.forEach(i=>{const f=d.f[i],li=el('li');li.append(el('span','lg-mf',f[0]),rico('span','lg-mp',f[2]||(f[1]?'Sí está.':'No está.')));u.append(li);});pn.append(u);}
      if(s.n===3){const u=el('div','lg-fa');s.L.forEach((i,k)=>{const b=rico('button',s.r[k]?'':'m',d.l[i]);b.type='button';b.setAttribute('aria-pressed',String(!s.r[k]));b.onclick=e=>{s.r[k]=!s.r[k];const y=pn.scrollTop;pinta();const p=caja.querySelector('.lg-pn');p.scrollTop=y;if(!e.detail)p.querySelectorAll('.lg-fa button')[k].focus({preventScroll:true});/* con el ratón, no: el espacio guarda la nota */};u.append(b);});pn.append(el('p','lg-p','Toca las que no sabías'),u);}
      else pn.append(lista(s.n?malas:[]));
      conDibujo();
      // Se elige siempre, también con fallos (Pedro, 23/12). La que sale de los fallos va rellena y es la del espacio.
      pie.classList.add('lg-tres');for(const [g,x] of [['again','Otra vez'],['hard','Difícil'],['good','Bien']])boton([el('b','',x),el('span','',plazo(g))],()=>{pie.querySelectorAll('button').forEach(b=>{b.disabled=true;});E=null;pon(g,apunta(d,s,malas,n,s.L.length));},(g===nt?'lg-ir':'lg-no')+' lg-nota '+g);}
    pn.append(pie);};
  s.pinta=pinta;pinta();}
// Teclado: 1 o n = No, 2 o s = Sí; a, b, c o 1, 2, 3 en la pregunta; 1, 2, 3 en los huecos y en la nota; espacio o Intro, seguir. Devuelve true si la tecla era suya.
export function tecla(caja,k){if(!caja)return false;k=k.toLowerCase();const foco=document.activeElement;if(k===' '&&foco?.closest?.('.lg-fa')){foco.click();return true;}
  const N=[...caja.querySelectorAll('.lg-nota')],D=N.length?[]:[...caja.querySelectorAll('.lg-no')],O=[...caja.querySelectorAll('.lg-op:not(:disabled)')];
  const b=D.length?D[{1:0,n:0,2:1,s:1}[k]]:O.length?O[{1:0,a:0,2:1,b:1,3:2,c:2}[k]]:k===' '?caja.querySelector('.lg-ir'):N[k-1];if(b){b.click();return true;}return [' ','1','2','3'].includes(k);}
