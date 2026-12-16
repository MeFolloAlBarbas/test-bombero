// Tarjetas hechas para fondo oscuro, vistas en modo día (4.4, Pedro 16/12): se oscurecen los colores del texto y se aclaran los
// fondos SOLO al pintarlas. Lo guardado, las imágenes y la edición no cambian. Los tonos se conservan: cian → verde azulado, etc.
const NOMBRES={white:'#ffffff',black:'#000000',yellow:'#ffff00',cyan:'#00ffff',aqua:'#00ffff',lime:'#00ff00',red:'#ff0000',green:'#008000',blue:'#0000ff',orange:'#ffa500',gray:'#808080',grey:'#808080',silver:'#c0c0c0',magenta:'#ff00ff',fuchsia:'#ff00ff',pink:'#ffc0cb'};
function rgb(v){v=String(v).trim().toLowerCase();v=NOMBRES[v]||v;let m=/^#([0-9a-f]{3,8})$/.exec(v);
  if(m){let h=m[1];if(h.length<6)h=[...h].map(x=>x+x).join('');return h.length>=6&&!(h.length===8&&h.endsWith('00'))?[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)):null;}
  m=/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+))?/.exec(v);return m&&m[4]!=='0'?[+m[1],+m[2],+m[3]]:null;}
const lum=c=>{const [r,g,b]=c.map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4;});return .2126*r+.7152*g+.0722*b;};
const hex=c=>'#'+c.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('');
// Texto: el blanco o gris claro pasa a casi negro; los colores se oscurecen con su mismo tono (avivado) hasta leerse bien (contraste 5,5:1).
function texto(c){const mn=Math.min(...c),mx=Math.max(...c);if(mx-mn<24&&lum(c)>.5)return c.map(x=>255-x);
  let o=mx-mn<24||1.05/(lum(c)+.05)>=5.5?c:c.map(x=>(x-mn*.75)*mx/(mx-mn*.75)),k=1;const b=o;while(1.05/(lum(o)+.05)<5.5&&k>.05){k-=.04;o=b.map(x=>x*k);}return o;}
// Fondo oscuro de una celda o recuadro: su versión clara.
const fondo=c=>lum(c)<.18?c.map(x=>255-(255-Math.max(...c))*.12-(Math.max(...c)-x)*.6):c;
const PROP=/(^|[;{\s"'])(color|background(?:-color)?|border(?:-(?:top|right|bottom|left))?(?:-color)?)(\s*:\s*)([^;}"]+)/gi,COLOR=/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black|yellow|cyan|aqua|lime|red|green|blue|orange|gr[ae]y|silver|magenta|fuchsia|pink)\b/gi;
const decl=s=>s.replace(PROP,(t,a,p,dos,v)=>a+p+dos+v.replace(COLOR,x=>{const c=rgb(x);return c?hex(/^background/i.test(p)?fondo(c):texto(c)):x;}));
// ¿El mazo está pensado para fondo oscuro? Lo dice su regla .card: fondo oscuro o, sin fondo, texto claro.
export function mazoOscuro(css){let f=null,t=null;for(const m of String(css||'').matchAll(/([^{}]*)\{([^{}]*)\}/g)){if(!m[1].split(',').some(s=>/^(\.card|body|html|body\.card)$/i.test(s.trim())))continue;
    const b=/background(?:-color)?\s*:\s*([^;]+)/i.exec(m[2]),c=/(?:^|[;\s])color\s*:\s*([^;]+)/i.exec(m[2]);if(b)f=rgb((b[1].match(COLOR)||[''])[0])||f;if(c)t=rgb(c[1])||t;}
  return f?lum(f)<.18:!!t&&lum(t)>.6;}
export function cssDeDia(css){return decl(String(css||''))+'\nhtml,body,body.card{background:transparent!important}';}
export function htmlDeDia(html){return String(html||'').replace(/<[a-z][^>]*>/gi,t=>t.replace(/(\sstyle\s*=\s*)("[^"]*"|'[^']*')/gi,(m,a,v)=>a+decl(v)).replace(/(<font[^>]*\scolor\s*=\s*["']?)(#[0-9a-f]{3,8}|[a-z]+)/i,(m,a,v)=>{const c=rgb(v);return c?a+hex(texto(c)):m;}));}
