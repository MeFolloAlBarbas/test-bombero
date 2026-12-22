// Aspecto de las tarjetas de los mazos α (Pedro, 17/12): al pintarlas, su HTML de Anki pasa a una ficha con cabecera, pregunta,
// respuesta y notas. Solo cambia lo que se ve: lo guardado, los mazos y la edición siguen igual.
const TINTAS={'255, 255, 127':'a','170, 255, 255':'z','255, 170, 255':'m'};
const plano=h=>h.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/&[a-z]+;/g,'.').trim();
// Mayúscula al quitar «* Ojo:», salvo en símbolos y unidades («h = 5 − 2d», «km»).
const inicial=h=>h.replace(/^((?:<[^>]*>)*)([aeoy](?= \p{Ll})|(?!(?:km|kg|cm|mm|mg|ml|mca)(?!\p{L}))\p{Ll}{2})(?![\p{Lu}²³])/u,(m,a,b)=>a+b[0].toUpperCase()+b.slice(1));
// Tolera lo que deja el editor: «&nbsp;», la cursiva a medias o un salto al final.
function nota(h){const m=/^\*\s*(?:(Por qué|Ojo|Truco|Dudosa|En la intervención|Por ejemplo):\s*)?([\s\S]*)$/.exec(h.replace(/&nbsp;/g,' ').replace(/<\/?i>/g,'').replace(/(?:\s*<br\s*\/?>)+\s*$/,'').trim());if(!m)return `<div class="n">${h}</div>`;
  return m[1]?`<div class="n con${/^(Ojo|Dudosa)$/.test(m[1])?' ojo':''}${m[1].length>8?' largo':''}"><b>${m[1]}</b><span>${inicial(m[2])}</span></div>`:`<div class="n">${inicial(m[2])}</div>`;}
// Las tablas y los esquemas anchos van a todo el ancho; las fotos, a su tamaño.
const imagenes=h=>h.replace(/(?:<br\s*\/?>\s*)+(?=<img)/g,'').replace(/(<img[^>]*) style="max-width: ?min\(92%(?:, ?(\d+)px)?[^"]*"/g,(m,i,px)=>i+(px?` data-ancha="${px}"`:' data-ancha')).replace(/(<img[^>]*) style="max-height: ?260px;[^"]*"/g,'$1');
// Cabeceras escritas en siglas: se ven con el nombre entero, como el resto (Pedro, 20/12).
const SIGLAS={AFCH:'AGUA FRÍA DE CONSUMO HUMANO'};
// Devuelve null si la tarjeta no lleva la cabecera de los mazos α: se pinta como siempre.
export function ficha(html){
  const [del,...resto]=String(html||'').split(/<hr id="?answer"?\s*\/?>/),c=/^\s*([^<]+)<br\s*\/?>(?:<span style="font-size: ?14px;[^"]*">([\s\S]*?)<\/span>)?(?:<br\s*\/?>)+([\s\S]*)$/.exec(del);
  // Sin subtítulo (p. ej. «AFCH<br><br>…»), solo si la cabecera es corta y en mayúsculas: así no se toma la pregunta por cabecera.
  if(!c||c[2]==null&&(c[1].trim().length>40||/\p{Ll}/u.test(c[1])))return null;
  let s=`<header><b>${SIGLAS[c[1].trim()]||c[1]}</b>${c[2]?`<span>${c[2].replace(/(?:&nbsp;|\s|\u00a0)+/g,' ')}</span>`:''}</header><div class="q">${imagenes(c[3])}</div>`;
  if(resto.length){let det=resto.join('<hr>').trim(),n=/(?:<br\s*\/?>)+<div style="max-width: ?40em;[^"]*">([\s\S]*)<\/div>$/.exec(det)
    // Nota escrita a mano en el editor (sin su bloque): la última línea que empieza por «* ».
    // Puede quedar dentro del bloque de la respuesta o de la foto: se saca y se cierran esos bloques antes.
    if(!n){const m=/((?:<br\s*\/?>\s*|<div>\s*)*)(?:<i>\s*)?(\*(?:\s|&nbsp;)(?:(?!<br|<div|<\/div>|<\/i>)[\s\S])*)(?:<\/i>)?((?:\s*<\/div>|\s*<br\s*\/?>)*)\s*$/.exec(det);
      if(m&&m.index){let cierres=(m[3].match(/<\/div>/g)||[]).length-(m[1].match(/<div>/g)||[]).length;det=det.slice(0,m.index)+'</div>'.repeat(Math.max(0,cierres));n={index:det.length,1:`<i>${m[2].trim()}</i>`};}}let r=n?det.slice(0,n.index):det;
    const t=plano(r),palabra=Math.max(0,...t.split(/\s+/).map(x=>x.length)),clase=/<div/.test(r)?'lista':t.length<=14?'corta':t.length<=26&&palabra<=16?'frase':t.length<=110?'media':'larga';
    r=r.replace(/<div style="margin:[^"]*">((?:<[^>]*>)*)(?:-|(\d+)\.)\s/g,(m,a,d)=>(d?`<div class="li num" data-n="${d}">`:'<div class="li">')+a)
      .replace(/<div style="margin:[^"]*">/g,'<div class="ln">').replace(/<div style="display: ?flex;[^"]*">/g,'<div class="lado">').replace(/<div style="(?:display: ?table|text-align: ?left);[^"]*">/g,'<div>');
    // Respuesta con una foto detrás: al lado, para que quepa sin desplazarse (en el móvil, debajo).
    // Con respuesta corta también van al lado los esquemas y fotos de hasta 480 px (Pedro, 18/12). Debajo quedan los de 640
    // y las tablas (archivos «tab…»), que al lado no se leerían.
    const ancha=/^(corta|frase|media)$/.test(clase)?'data-ancha(?!="(?:[1-3]\\d\\d|4[0-8]\\d)")|src="(?:monkey-media:)?tab[^"]*"[^>]*data-ancha':'data-ancha';
    r=imagenes(r).replace(new RegExp(`^(?!<div class="lado">)((?:(?!<img)[\\s\\S])+)(<img(?![^>]*(?:${ancha}))[^>]*>)$`),(m,t,img)=>`<div class="lado${/data-ancha/.test(img)?' ancho':''}"><div><div>${t}</div></div>${img}</div>`);
    s+=`<div class="r ${clase}">${r}</div>`;if(n)s+=`<div class="notas">${n[1].split(/<br\s*\/?>(?=\s*(?:<i>\s*)?\*)/).map(nota).join('')}</div>`;}
  return '<div class="f">'+s.replace(/style="color: ?rgb\(([\d, ]+)\);?"/g,(m,x)=>TINTAS[x]?`class="${TINTAS[x]}"`:m)+'</div>';}
const NOCHE=':root{--i:#e6eeee;--u:#97a8a8;--l:#2f3e3f;--v:#8fc9cb;--a:#f4e08a;--z:#a5e3f0;--m:#e6bdf2;--k:#f29a94}';
// En el ordenador el marco de la tarjeta mide unos 556 px: por eso el móvil empieza en 440.
export const fichaCss=noche=>`:root{--i:#132223;--u:#566768;--l:#d6e0de;--v:#2f6f73;--a:#7d5c00;--z:#0a6580;--m:#863a9b;--k:#b3362f}${noche?`@media ${noche}{${NOCHE}}`:NOCHE}
html body.ficha{margin:0!important;font:400 20px/1.45 Barlow,system-ui,sans-serif!important;text-align:left!important;color:var(--i)!important;overflow-wrap:break-word}
.f{max-width:640px;margin:auto;padding:22px 20px 26px}.f b{font-weight:600}.a{color:var(--a)}.z{color:var(--z)}.m{color:var(--m)}
.f header{font-size:15px;line-height:1.4;color:var(--u);margin-bottom:24px}.f header b{display:block;font:700 16px/1.3 "Barlow Condensed",Barlow,system-ui,sans-serif;letter-spacing:.03em;color:var(--i)}
.q{font-size:25px;line-height:1.34;font-weight:500;text-wrap:pretty}
.r{margin-top:24px;padding-top:24px;border-top:1px solid var(--l)}
.corta{font-size:52px;line-height:1.1;letter-spacing:-.015em}.frase{font-size:36px;line-height:1.18;letter-spacing:-.01em}.corta b,.frase b{font-weight:400}.media{font-size:27px;line-height:1.32;text-wrap:pretty}.media b{font-weight:500}.lista,.larga{font-size:21px;line-height:1.38}
.li{position:relative;padding:7px 0 7px 26px}.li::before{content:"";position:absolute;left:3px;top:calc(7px + .69em - 3.5px);width:7px;height:7px;border-radius:50%;background:var(--v)}.ln{padding:4px 0}.li+.ln{padding-top:14px}
.num{padding-left:40px}.num::before{content:attr(data-n);width:auto;height:auto;background:none;left:0;top:1px;font-size:29px;line-height:1.35;color:var(--v)}
.f img{display:block;max-width:100%;max-height:340px;border-radius:12px;margin-top:22px}.f img[data-ancha]{width:100%;max-height:none}
.lado{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,42%);gap:28px;align-items:center}.lado>div:first-child{container-type:inline-size}.corta .lado>div:first-child>div{font-size:min(38px,12cqi)}.frase .lado>div:first-child>div{font-size:min(30px,10cqi)}.lado img{margin:0 0 0 auto}
/* Esquema al lado de una respuesta corta: el texto ocupa lo justo y el esquema el resto, para que se lea. */
.lado.ancho{grid-template-columns:fit-content(45%) minmax(0,1fr)}.lado.ancho>div:first-child{container-type:normal}.corta .lado.ancho>div:first-child>div{font-size:38px}.frase .lado.ancho>div:first-child>div{font-size:30px}
/* Esquema muy apaisado (más de 1,5 veces ancho que alto; lo marca el puente): al lado se leería pequeño, así que va debajo. */
.lado.ancho:has(img[data-apaisada]){display:block}.lado.ancho:has(img[data-apaisada])>div:first-child>div{font-size:inherit}.f .lado.ancho:has(img[data-apaisada]) img{margin:22px 0 0}
.notas{margin-top:28px;font-size:17.5px;line-height:1.5}.n{border-top:1px solid var(--l);padding:12px 0}.con{display:grid;grid-template-columns:84px minmax(0,1fr)}.con.largo{display:block}.con.largo>b{display:block}.con>b{color:var(--u)}.ojo>b{color:var(--k)}
/* Los mazos traen «.grande», «.solo-movil» y «.solo-pc» con el corte en 560 px, que aquí también coge al ordenador. */
@media(min-width:441px){.f .grande{max-width:100%!important;max-height:340px!important}.f .grande[data-ancha]{width:auto}.f .solo-movil{display:none}.f .solo-pc{display:block}}@media(max-width:440px){.f .solo-movil{display:block}.f .solo-pc{display:none}}
@media(max-height:560px) and (min-width:441px){.f{padding:12px 20px 14px}.f header{margin-bottom:14px}.q{font-size:22px}.r{margin-top:14px;padding-top:14px}.corta{font-size:42px}.frase{font-size:31px}.media{font-size:24px}.lista,.larga{font-size:19px}.li{padding-block:4px}.li::before{top:calc(4px + .69em - 3.5px)}.num::before{top:0;font-size:25px}.f img{margin-top:14px;max-height:270px}.f img[data-ancha]{width:auto;max-height:300px}.f .grande{max-height:300px!important}.lado img{margin:0 0 0 auto}.notas{margin-top:16px;font-size:16.5px}.n{padding:8px 0}}
@media(min-width:441px){.f .grande[data-alta]{width:min(100%,360px);max-height:none!important}}
@media(max-width:440px){.f{padding:12px 10px 10px}.f header{margin-bottom:14px}.q{font-size:22px;line-height:1.3}.r{margin-top:15px;padding-top:15px}.li{padding-block:5px}.li::before{top:calc(5px + .69em - 3.5px)}.num::before{top:0}.corta{font-size:42px}.frase{font-size:30px}.media{font-size:23px}.lista,.larga{font-size:19px}.num::before{font-size:26px}.f img{max-height:210px;margin-top:14px}.lado{display:block}.lado img{margin:14px 0 0}.notas{font-size:16.5px;margin-top:16px}.n{padding:9px 0}.con{grid-template-columns:70px minmax(0,1fr)}}`;
// La tarjeta va en un marco aislado que no puede pedir archivos: la letra se le da ya puesta. Sin conexión ni caché, letra del sistema.
export let letraFicha='';
export const cargaLetra=()=>Promise.all([['Barlow',300,'barlow-latin-300'],['Barlow',400,'barlow-latin-400'],['Barlow',500,'barlow-latin-500'],['Barlow',600,'barlow-latin-600'],['Barlow Condensed',700,'barlow-condensed-latin-700']].map(async([f,p,a])=>{
  const r=await fetch(new URL(`../fuentes/${a}.woff2`,import.meta.url));if(!r.ok)throw Error('letra '+r.status);const b=new Uint8Array(await r.arrayBuffer());let t='';for(const x of b)t+=String.fromCharCode(x);
  return `@font-face{font-family:"${f}";font-weight:${p};src:url(data:font/woff2;base64,${btoa(t)})}`;})).then(L=>{letraFicha=L.join('');}).catch(()=>{});
