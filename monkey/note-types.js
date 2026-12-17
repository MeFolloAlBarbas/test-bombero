// Tipos de nota de Monkey (MASTER §5.2). Cada tipo define sus campos, qué tarjetas genera y cómo se pinta cada una.
// Las tarjetas se guardan ya pintadas (frontHtml/backHtml), igual que las importadas de Anki: el estudio, la
// sincronización y las copias no cambian. Decisiones respecto a Anki:
// - «Escribir la respuesta» y «Teclear la respuesta» son distintos: teclear compara letra a letra una respuesta corta
//   (como «type in the answer» de Anki, con tolerancia configurable); escribir es una respuesta larga que se coteja a
//   la vista con la solución y cuenta los términos clave incluidos.
// - «Básico+» añade a la básica una pista plegable y el porqué (sin fuente: decisión del usuario, 9/12).
// - «Pregunta anidada» (rehecha el 9/12): se escribe como una básica, todo el texto que quieras, y se anida con dos
//   botones, como en Anki: [...] oculta en la MISMA tarjeta (puedes ocultar varias cosas separadas) y [...]+ abre una
//   tarjeta APARTE. Al estudiar la tarjeta N se ven resueltas las anteriores y ocultas las siguientes: es una cadena.
//   Las notas del formato anterior (enunciado + preguntas 1…8) se pasan solas al nuevo al abrirlas.
// - «Oclusión de imagen»: zonas rectangulares por grupos; un grupo = una tarjeta; modo «ocultar todas» o «solo una».
import '../texto.js?v=1797101773';
import {replaceFields} from './anki-import.js?v=1797530246';

// El contenido de las tarjetas se escapa sin tipografía: se guarda tal cual y no debe cambiar de aspecto.
const esc=globalThis.Texto.escapar;
const plain=s=>String(s??'').replace(/<br\s*\/?>/gi,' ').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ').trim();
const lleno=v=>!!plain(v)||/<img\b/i.test(String(v||''));
const N_ANIDADA=8;

const CSS_BASE=`hr#answer{border:0;border-top:1px solid currentColor;opacity:.25;margin:18px 0}
.mk-type{display:block;width:100%;max-width:520px;margin:14px auto 0;font:inherit;font-size:.95em;padding:10px 12px;border-radius:10px;border:1px solid rgba(127,127,127,.45);background:rgba(127,127,127,.08);color:inherit;box-sizing:border-box;text-align:center}
textarea.mk-type{min-height:120px;text-align:left;resize:vertical}
.mk-cmp{display:inline-block;text-align:left;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.95em;line-height:1.6;padding:8px 12px;border-radius:10px;background:rgba(127,127,127,.08)}
.mk-cmp .ok{color:#2f8a4e}.mk-cmp .ko{color:#d0453f;text-decoration:line-through}.mk-cmp .falta{color:#c58a1d;text-decoration:underline}
.mk-cmp-r{display:block;margin-top:4px;opacity:.85}.mk-cmp-v{display:block;font-family:inherit;font-weight:700;margin-bottom:4px}
.mk-write{display:grid;grid-template-columns:1fr 1fr;gap:12px;text-align:left}.mk-write>div{padding:10px 12px;border-radius:10px;background:rgba(127,127,127,.08)}
.mk-write h4{margin:0 0 6px;font-size:.75em;letter-spacing:.06em;text-transform:uppercase;opacity:.7}.mk-write-t{grid-column:1/-1;font-size:.85em;opacity:.85}
.mk-write-t b{color:#2f8a4e}.mk-write-t s{color:#d0453f}
@media(max-width:520px){.mk-write{grid-template-columns:1fr}}
details.monkey-hint{margin-top:12px;font-size:.9em}details.monkey-hint summary{cursor:pointer;opacity:.7}
.mk-plus-exp,.mk-extra{margin-top:14px;text-align:left;font-size:.92em;padding:10px 12px;border-radius:10px;background:rgba(127,127,127,.08)}
.mk-plus-exp b{display:block;font-size:.75em;letter-spacing:.06em;text-transform:uppercase;opacity:.7;margin-bottom:4px}
.mk-io{position:relative;display:inline-block;max-width:100%;line-height:0}.mk-io img{max-width:100%;min-width:min(320px,92vw);height:auto;display:block}
.mk-io-z{position:absolute;box-sizing:border-box;border-radius:4px}
.mk-io-z.h{background:#9aa5a6;border:1px solid #6f7b7c}
.mk-io-z.q{background:#e8913a;border:2px solid #b8641a;display:grid;place-items:center;line-height:1}
.mk-io-z.q::after{content:'?';color:#fff;font:700 18px system-ui,sans-serif}
.mk-io-z.a{background:transparent;border:3px solid #2f8a4e;box-shadow:0 0 0 2px rgba(255,255,255,.7)}
.mk-io-h{margin-bottom:10px}
.mk-nest{text-align:left}.mk-nest-ctx{margin-bottom:12px}
.mk-nest ol{margin:0;padding-left:1.4em;display:grid;gap:8px}
.mk-nest li.hecha{opacity:.6}.mk-nest li .r{display:block;margin-top:2px}
.mk-nest li.actual{font-weight:600}.mk-nest li.actual .r{font-weight:400}
.mk-nest .hueco{display:inline-block;min-width:3em;border-bottom:2px solid currentColor;opacity:.6}
.mk-nest .revela{display:block;margin-top:4px;padding:6px 10px;border-radius:8px;background:rgba(47,138,78,.14)}
.mk-nest .mas{list-style:none;margin-left:-1.4em;font-size:.85em;opacity:.6}
.mk-an .cloze{font-weight:700}
.mk-an .an-ok{border-bottom:2px solid rgba(47,138,78,.55)}
.mk-an .an-mas{opacity:.45;font-weight:600;letter-spacing:.04em}`;

// ---------- Definición de los tipos ----------
const basica=(q,a)=>({q,a});
export const TIPOS=Object.freeze({
  'mk-basic':{nombre:'Básico',resumen:'Una cara de pregunta y otra de respuesta.',campos:['Anverso','Reverso'],
    tarjetas:[{nombre:'Tarjeta',...basica('{{Anverso}}','{{FrontSide}}<hr id=answer>{{Reverso}}')}]},
  'mk-basic-write':{nombre:'Básico (escribir la respuesta)',resumen:'Escribes una respuesta larga y la comparas con la solución.',campos:['Anverso','Reverso'],escribir:'Reverso',
    tarjetas:[{nombre:'Tarjeta',q:'{{Anverso}}<textarea class="mk-type" data-mk-write placeholder="Escribe tu respuesta"></textarea>',a:'{{Anverso}}<hr id=answer><mk-write data-f="Reverso"></mk-write>'}]},
  'mk-basic-optrev':{nombre:'Básico (tarjeta invertida opcional)',resumen:'Básica; si lo marcas, crea también la tarjeta al revés.',campos:['Anverso','Reverso','Invertida'],marcas:['Invertida'],
    tarjetas:[{nombre:'Directa',...basica('{{Anverso}}','{{FrontSide}}<hr id=answer>{{Reverso}}')},{nombre:'Invertida',si:'Invertida',...basica('{{Reverso}}','{{FrontSide}}<hr id=answer>{{Anverso}}')}]},
  'mk-basic-type':{nombre:'Básico (teclear la respuesta)',resumen:'Tecleas una respuesta corta y se corrige letra a letra.',campos:['Anverso','Reverso'],teclear:'Reverso',
    tarjetas:[{nombre:'Tarjeta',q:'{{Anverso}}<input class="mk-type" data-mk-type autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Escribe la respuesta y pulsa Intro">',a:'{{Anverso}}<hr id=answer><mk-cmp data-f="Reverso"></mk-cmp>'}]},
  'mk-basic-rev':{nombre:'Básico (y tarjeta invertida)',resumen:'Genera las dos direcciones: pregunta → respuesta y al revés.',campos:['Anverso','Reverso'],
    tarjetas:[{nombre:'Directa',...basica('{{Anverso}}','{{FrontSide}}<hr id=answer>{{Reverso}}')},{nombre:'Invertida',...basica('{{Reverso}}','{{FrontSide}}<hr id=answer>{{Anverso}}')}]},
  'mk-basic-plus':{nombre:'Básico+',resumen:'Básica con una pista plegable y el porqué de la respuesta.',campos:['Anverso','Reverso','Pista','Explicación'],opcionales:['Pista','Explicación'],
    tarjetas:[{nombre:'Tarjeta',q:'{{Anverso}}{{#Pista}}{{hint:Pista}}{{/Pista}}',a:'{{Anverso}}<hr id=answer>{{Reverso}}{{#Explicación}}<div class="mk-plus-exp"><b>Por qué</b>{{Explicación}}</div>{{/Explicación}}'}]},
  'mk-cloze':{nombre:'Cloze',resumen:'Ocultas fragmentos de un texto; cada número de hueco es una tarjeta.',campos:['Texto','Extra'],opcionales:['Extra'],cloze:true,
    tarjetas:[{nombre:'Hueco',q:'{{cloze:Texto}}',a:'{{cloze:Texto}}{{#Extra}}<div class="mk-extra">{{Extra}}</div>{{/Extra}}'}]},
  'mk-io':{nombre:'Oclusión de imagen',resumen:'Tapas zonas de una imagen; cada grupo de zonas es una tarjeta.',campos:['Imagen','Zonas','Modo','Encabezado','Extra'],opcionales:['Encabezado','Extra'],ocultos:['Zonas','Modo'],io:true,tarjetas:[]},
  'mk-nested':{nombre:'Pregunta anidada',resumen:'Escribes libremente y anidas: [...] en la misma tarjeta, [...]+ en otra.',campos:['Texto','Extra'],opcionales:['Extra'],anidada:true,
    tarjetas:[{nombre:'Tarjeta',q:'{{cloze:Texto}}',a:'{{cloze:Texto}}{{#Extra}}<div class="mk-extra">{{Extra}}</div>{{/Extra}}'}]}
});
export const MAX_ANIDADAS=N_ANIDADA;
export const ORDEN_TIPOS=['mk-basic','mk-basic-rev','mk-basic-optrev','mk-basic-type','mk-basic-write','mk-basic-plus','mk-cloze','mk-io','mk-nested'];
export const esTipoMonkey=id=>Object.hasOwn(TIPOS,String(id||''));
export const camposVacios=tipo=>Object.fromEntries(TIPOS[tipo].campos.map(c=>[c,c==='Modo'?'todas':c==='Zonas'?'[]':'']));

// ---------- Qué tarjetas genera una nota ----------
export function numerosCloze(texto){const s=new Set();for(const m of String(texto||'').matchAll(/\{\{c(\d+)::/g))s.add(Number(m[1]));return [...s].filter(n=>n>0).sort((a,b)=>a-b);}
export function leerZonas(v){try{const z=JSON.parse(String(v||'[]'));return Array.isArray(z)?z.filter(r=>[r.x,r.y,r.w,r.h].every(Number.isFinite)&&r.w>0&&r.h>0).map(r=>({x:r.x,y:r.y,w:r.w,h:r.h,g:Math.max(1,Math.round(Number(r.g)||1))})):[];}catch{return [];}}
export const gruposZonas=zs=>[...new Set(zs.map(z=>z.g))].sort((a,b)=>a-b);
/** Ordinales de tarjeta (0, 1, …) que debe tener la nota. Cada ordinal conserva su propio historial. */
/** Notas anidadas del formato anterior (Enunciado + Pregunta/Respuesta 1…8) → texto con {{cN::…}}. */
export function normalizar(tipo,campos={}){
  if(tipo!=='mk-nested'||lleno(campos.Texto))return campos;let hay=false;const lineas=[];
  for(let i=1;i<=N_ANIDADA;i++){const p=campos[`Pregunta ${i}`];if(!lleno(p))continue;hay=true;lineas.push(`${p} {{c${i}::${campos[`Respuesta ${i}`]||'…'}}}`);}
  if(!hay)return campos;return {Texto:[...(lleno(campos.Enunciado)?[campos.Enunciado]:[]),...lineas].join('<br>'),Extra:campos.Extra||''};
}
export function ordinales(tipo,campos={}){
  const t=TIPOS[tipo];if(!t)return [];campos=normalizar(tipo,campos);
  if(t.cloze)return numerosCloze(campos.Texto).map(n=>n-1);
  if(t.io)return lleno(campos.Imagen)?gruposZonas(leerZonas(campos.Zonas)).map(g=>g-1):[];
  if(t.anidada)return numerosCloze(campos.Texto).map(n=>n-1);
  return t.tarjetas.map((c,i)=>(!c.si||lleno(campos[c.si]))?i:-1).filter(i=>i>=0);
}
/** Nombre visible de la tarjeta de un ordinal (para la lista y los avisos). */
export function nombreTarjeta(tipo,ord){const t=TIPOS[tipo];if(!t)return 'Tarjeta';if(t.cloze)return `Hueco ${ord+1}`;if(t.io)return `Grupo ${ord+1}`;if(t.anidada)return `Tarjeta ${ord+1}`;return t.tarjetas[ord]?.nombre||'Tarjeta';}

// ---------- Pintado ----------
function ioHTML(c,ord,respuesta){
  const zs=leerZonas(c.Zonas),g=ord+1,modo=c.Modo==='una'?'una':'todas';
  const pct=v=>(Math.round(v*10000)/100)+'%';
  const z=zs.map(r=>{const objetivo=r.g===g;const cls=objetivo?(respuesta?'a':'q'):(modo==='todas'?'h':'');
    return cls?`<div class="mk-io-z ${cls}" style="left:${pct(r.x)};top:${pct(r.y)};width:${pct(r.w)};height:${pct(r.h)}"></div>`:'';}).join('');
  return `${lleno(c.Encabezado)?`<div class="mk-io-h">${c.Encabezado}</div>`:''}<div class="mk-io">${c.Imagen||''}${z}</div>${respuesta&&lleno(c.Extra)?`<div class="mk-extra">${c.Extra}</div>`:''}`;
}
function anidadaTexto(c,ord,respuesta){
  const k=ord+1,txt=String(c.Texto||'').replace(/\{\{c(\d+)::(.*?)(?:::(.*?))?\}\}/gs,(m,n,t,h)=>{n=Number(n);
    if(n<k)return `<span class="an-ok">${t}</span>`;
    if(n>k)return '<span class="an-mas">[...]</span>';
    return respuesta?`<span class="cloze">${t}</span>`:`<span class="cloze">[${h?esc(h):'...'}]</span>`;});
  return `<div class="mk-an">${txt}${respuesta&&lleno(c.Extra)?`<div class="mk-extra">${c.Extra}</div>`:''}</div>`;
}
/** Anverso, reverso y CSS de la tarjeta `ord` de una nota de tipo `tipo`. Las marcas especiales
 *  (<mk-cmp>, <mk-write>) se completan al mostrar la respuesta con lo que haya escrito el usuario. */
export function pintar(tipo,campos={},ord=0){
  const t=TIPOS[tipo];if(!t)throw new Error('Tipo de nota desconocido');
  const c={...camposVacios(tipo),...normalizar(tipo,campos)};
  if(t.io){const q=ioHTML(c,ord,false);return {frontHtml:q,backHtml:ioHTML(c,ord,true),css:CSS_BASE};}
  if(t.anidada){return {frontHtml:anidadaTexto(c,ord,false),backHtml:anidadaTexto(c,ord,true),css:CSS_BASE};}
  const tpl=t.cloze?t.tarjetas[0]:t.tarjetas[ord]||t.tarjetas[0];
  const ci=t.cloze?ord+1:0;
  const q=replaceFields(tpl.q,c,'',ci,false);
  const a=replaceFields(tpl.a,c,q,ci,true);
  return {frontHtml:q,backHtml:a,css:CSS_BASE};
}

// ---------- Respuestas escritas ----------
const quitarTildes=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'');
export const TOLERANCIA_DEFECTO=Object.freeze({mayusculas:true,tildes:false,signos:true});
function normCar(ch,t){let c=ch;if(t.mayusculas)c=c.toLowerCase();if(t.tildes)c=quitarTildes(c);return c;}
const esSigno=ch=>/[\s.,;:¡!¿?«»"'()\-–—]/.test(ch);
/** Compara letra a letra (como Anki): verde lo que coincide, rojo lo que sobra, ámbar subrayado lo que falta.
 *  tolerancia: {mayusculas, tildes, signos} = qué se ignora. */
export function compararTecleado(escrito,correcto,tolerancia=TOLERANCIA_DEFECTO){
  const t={...TOLERANCIA_DEFECTO,...tolerancia},A=[...String(escrito||'').trim()],B=[...plain(correcto)];
  const fa=A.map((ch,i)=>({ch,i})).filter(x=>!(t.signos&&esSigno(x.ch))),fb=B.map((ch,i)=>({ch,i})).filter(x=>!(t.signos&&esSigno(x.ch)));
  const n=fa.length,m=fb.length,L=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)L[i][j]=normCar(fa[i].ch,t)===normCar(fb[j].ch,t)?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
  const okA=new Set(),okB=new Set();let i=0,j=0;
  while(i<n&&j<m){if(normCar(fa[i].ch,t)===normCar(fb[j].ch,t)){okA.add(fa[i].i);okB.add(fb[j].i);i++;j++;}else if(L[i+1][j]>=L[i][j+1])i++;else j++;}
  const acierto=n===m&&okA.size===n;
  const escritoHTML=A.length?A.map((ch,k)=>(t.signos&&esSigno(ch))?esc(ch):`<span class="${okA.has(k)?'ok':'ko'}">${esc(ch)}</span>`).join(''):'<span class="falta">(sin respuesta)</span>';
  const correctoHTML=B.map((ch,k)=>(t.signos&&esSigno(ch))||okB.has(k)?esc(ch):`<span class="falta">${esc(ch)}</span>`).join('');
  return {acierto,html:`<span class="mk-cmp">${acierto?`<span class="mk-cmp-v">✓ Correcto</span>`:''}<span>${escritoHTML}</span>${acierto?'':`<span class="mk-cmp-r">↳ ${correctoHTML}</span>`}</span>`};
}
const VACIAS=new Set('para pero porque como cuando donde entre sobre desde hasta segun según contra sinon este esta estos estas aquel aquella tiene tienen puede pueden debe deben será serán sera seran están estan otros otras cada todo todos toda todas mismo misma mediante durante'.split(' '));
/** Términos clave de una respuesta (palabras de 5 letras o más que no son vacías), sin repetir. */
export function terminosClave(respuesta){const vistos=new Set(),out=[];for(const w of plain(respuesta).split(/[^\p{L}\p{N}]+/u)){const n=quitarTildes(w.toLowerCase());if(n.length<5||VACIAS.has(n)||vistos.has(n))continue;vistos.add(n);out.push(w);}return out;}
/** Reverso de «escribir la respuesta»: tu texto junto a la solución y los términos clave que has incluido. */
export function cotejoEscrito(escrito,correcto){
  const tn=quitarTildes(String(escrito||'').toLowerCase()),ts=terminosClave(correcto),dentro=ts.filter(w=>tn.includes(quitarTildes(w.toLowerCase())));
  const lista=ts.map(w=>dentro.includes(w)?`<b>${esc(w)}</b>`:`<s>${esc(w)}</s>`).join(' · ');
  return `<div class="mk-write"><div><h4>Tu respuesta</h4>${escrito?esc(escrito).replace(/\n/g,'<br>'):'<i>(sin respuesta)</i>'}</div><div><h4>Respuesta</h4>${correcto||''}</div>${ts.length?`<div class="mk-write-t">Términos clave incluidos: ${dentro.length} de ${ts.length}. ${lista}</div>`:''}</div>`;
}
/** Completa las marcas del reverso con lo escrito. Sin nada escrito (p. ej. en la vista previa) muestra la solución. */
export function completarReverso(html,campos,escrito,tolerancia){
  return String(html||'').replace(/<mk-cmp data-f="([^"]+)"><\/mk-cmp>/g,(m,f)=>escrito==null?`<span class="mk-cmp"><span class="mk-cmp-v">${campos?.[f]??''}</span></span>`:compararTecleado(escrito,campos?.[f]??'',tolerancia).html)
    .replace(/<mk-write data-f="([^"]+)"><\/mk-write>/g,(m,f)=>escrito==null?(campos?.[f]??''):cotejoEscrito(escrito,campos?.[f]??''));
}

// ---------- Cambio de tipo ----------
const ALIAS={Front:'Anverso',Back:'Reverso',Anverso:'Anverso',Reverso:'Reverso'};
/** Pasa los campos de un tipo a otro. Devuelve los campos nuevos y los que tenían contenido y se perderían. */
export function convertir(desde,hacia,campos={}){
  const dest=camposVacios(hacia),usados=new Set();
  campos=normalizar(desde,campos);const src=Object.fromEntries(Object.entries(campos).map(([k,v])=>[ALIAS[k]||k,v]));
  for(const k of Object.keys(dest))if(k in src&&k!=='Modo'&&k!=='Zonas'){dest[k]=src[k];usados.add(k);}
  if(desde==='mk-nested')campos=normalizar(desde,campos);
  if(hacia==='mk-cloze'||hacia==='mk-nested'){if(!lleno(dest.Texto)&&lleno(src.Anverso)){dest.Texto=src.Anverso;usados.add('Anverso');}if(!lleno(dest.Extra)&&lleno(src.Reverso)){dest.Extra=src.Reverso;usados.add('Reverso');}}
  if((desde==='mk-cloze'||desde==='mk-nested')&&TIPOS[hacia]?.campos.includes('Anverso')){if(lleno(src.Texto)){dest.Anverso=String(src.Texto).replace(/\{\{c\d+::(.*?)(?:::.*?)?\}\}/gs,'$1');usados.add('Texto');}if(lleno(src.Extra)){dest.Reverso=src.Extra;usados.add('Extra');}}
  const perdidos=Object.entries(src).filter(([k,v])=>!usados.has(k)&&lleno(v)&&!['Invertida','Modo','Zonas'].includes(k)).map(([k])=>k);
  if(desde==='mk-io'&&hacia!=='mk-io'&&leerZonas(src.Zonas).length)perdidos.push('Zonas');
  return {campos:dest,perdidos};
}
/** Campos que se editan escribiendo directamente en la tarjeta (el resto tiene control propio). */
export function camposEditables(tipo){const t=TIPOS[tipo];return t?t.campos.filter(c=>!(t.marcas||[]).includes(c)&&!(t.ocultos||[]).includes(c)&&c!=='Imagen'):[];}

// ---------- Editar sobre la tarjeta ----------
export const AYUDA_CAMPO={Anverso:'Escribe la pregunta',Reverso:'Escribe la respuesta',Pista:'Pista (opcional)','Explicación':'Por qué (opcional)',
  Texto:'Escribe el texto y oculta los fragmentos',Extra:'Información extra (opcional)',Enunciado:'Enunciado común a todas las preguntas',Encabezado:'Encabezado (opcional)'};
export const ayudaCampo=k=>AYUDA_CAMPO[k]||(/^Pregunta \d/.test(k)?k:/^Respuesta \d/.test(k)?k:k);
const aSpans=v=>String(v??'').replace(/\{\{c(\d+)::(.*?)(?:::(.*?))?\}\}/gis,(m,n,t,h)=>`<span class="cloze" data-cloze="${n}"${h?` data-hint="${esc(h)}"`:''}>${t}</span>`);
/** Cara `lado` ('q' o 'a') de la tarjeta `ord` con los campos envueltos para escribir sobre ellos.
 *  marcar(nombre, html) devuelve el campo envuelto (en Monkey, <mk-f>). Los campos vacíos se muestran con su ayuda
 *  para que se pueda escribir en ellos aunque la plantilla los oculte cuando no tienen contenido. */
export function pintarEditable(tipo,campos={},ord=0,lado='q',marcar=(k,v)=>v){
  const t=TIPOS[tipo];if(!t)throw new Error('Tipo de nota desconocido');
  const c={...camposVacios(tipo),...normalizar(tipo,campos)},ed=new Set(camposEditables(tipo)),huecos=t.cloze||t.anidada;
  const m=k=>marcar(k,huecos&&k==='Texto'?aSpans(c[k]):(c[k]||''));
  if(t.io)return pintar(tipo,c,ord)[lado==='q'?'frontHtml':'backHtml'];
  const marcados=Object.fromEntries(Object.keys(c).map(k=>[k,ed.has(k)?m(k)+'\u200b':c[k]]));
  const tpl=huecos?t.tarjetas[0]:(t.tarjetas[ord]||t.tarjetas[0]);
  const fix=s=>s.replace(/\{\{cloze:([^}]+)\}\}/g,'{{$1}}').replace(/<mk-cmp data-f="([^"]+)"><\/mk-cmp>/g,'{{$1}}').replace(/<mk-write data-f="([^"]+)"><\/mk-write>/g,'{{$1}}');
  const q=replaceFields(fix(tpl.q),marcados,'',0,false).replace(/<details class="monkey-hint">/g,'<details class="monkey-hint" open>');
  if(lado==='q')return q;
  return replaceFields(fix(tpl.a),marcados,q,0,true).replace(/<details class="monkey-hint">/g,'<details class="monkey-hint" open>');
}
/** Al leer lo escrito en la tarjeta: fuera los marcadores invisibles y el salto final que añaden los navegadores. */
export const limpiarCampo=v=>String(v??'').replace(/\u200b/g,'').replace(/(<br\s*\/?>)+$/i,'').trim();
/** Campos imprescindibles que faltan para poder guardar (mensaje para el usuario) o '' si está todo. */
export function faltaParaGuardar(tipo,campos={}){
  const t=TIPOS[tipo];if(!t)return 'Elige un tipo de tarjeta.';
  if(t.cloze)return !lleno(campos.Texto)?'Escribe el texto.':!numerosCloze(campos.Texto).length?'Oculta al menos un fragmento: selecciónalo y pulsa «Ocultar».':'';
  if(t.io)return !lleno(campos.Imagen)?'Elige una imagen.':!leerZonas(campos.Zonas).length?'Dibuja al menos una zona sobre la imagen.':'';
  if(t.anidada){campos=normalizar(tipo,campos);return !lleno(campos.Texto)?'Escribe el texto.':!numerosCloze(campos.Texto).length?'Anida al menos un fragmento: selecciónalo y pulsa [...].':'';}
  return !lleno(campos.Anverso)?'Escribe la pregunta.':!lleno(campos.Reverso)?'Escribe la respuesta.':'';
}
