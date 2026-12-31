// Pantalla de estudio de los mazos α (Pedro, 22/12): la pregunta arriba o a la izquierda, la respuesta en un panel, y cada tarjeta colocada para que quepa
// entera con la letra más grande posible. Parte del HTML de ficha.js. Este código se ejecuta dentro del marco aislado de la tarjeta (va como texto en su script), así que no puede importar nada.
// Medido con las tarjetas de los 73 mazos publicados: claude/monkey-estudio-y-menus.md.
export function motor(DIM){   // DIM: dirección de la imagen → [ancho, alto]
  const crea=(c,...h)=>{const e=document.createElement('div');e.className=c;e.append(...h);return e;};
  function partes(f,mv){const h=f.querySelector('header span'),r=f.querySelector('.r').cloneNode(true);r.querySelectorAll(mv?'.solo-pc':'.solo-movil').forEach(e=>e.remove());
    const n=f.querySelector('.notas'),L=r.querySelectorAll('img'),im=L.length===1?L[0]:null;
    if(im){im.remove();const l=r.querySelector('.lado'),t=l?.querySelector(':scope>div');if(l)l.replaceWith(...(t?t.childNodes:[]));}
    const q=f.querySelector('.q');return {tema:h?.innerHTML||'',q,r,n,im,cl:r.classList[1]||'',txt:r.textContent.replace(/\s+/g,' ').trim(),lis:r.querySelectorAll('.li').length,lq:q.textContent.trim().length,qi:!!q.querySelector('img')};}
  // Ancho con el que se veía la imagen en la ficha anterior: aquí nunca sale más pequeña.
  function antes(p,W,H,mv,nw,nh){const a=p.im.dataset.ancha,alto=k=>nw*k/nh;if(mv)return Math.min(W-32,a==null?Math.min(nw,alto(210)):W);const bajo=H<730;
    if(a==null)return Math.min(nw,alto(bajo?270:340),/^(corta|frase|media)$/.test(p.cl)?252:600);return Math.min(600,bajo?Math.min(nw,alto(300)):600,/^(corta|frase|media)$/.test(p.cl)&&+a<=480&&nw<=1.5*nh?400:600);}
  function monta(p,W,H,mv,modo,s,iw,ap){const lado=/^lado/.test(modo),st=crea('st'+(mv?' mv':'')+(lado?' izq':'')+(ap?' ap':'')+(p.qi?' qi':'')),n=p.lq,q=(mv?(n<=45?31:n<=90?27:n<=140?24:21):n<=45?52:n<=90?44:n<=140?37:30)*(lado?.86:1);
    st.style.cssText=`width:${W}px;height:${H}px;--s:${s*(mv?1:Math.min(1,Math.max(.6,H/540)))};--q:${q};--qi:${Math.round(lado?H*.55:mv?240:H*.34)}px`;const tema=crea('tema');tema.innerHTML=p.tema;const tx=crea('tx'),en=crea('in',tx),cu=crea('cu',en),r=p.r.cloneNode(true);
    st.append(crea('zq',...(p.tema?[tema]:[]),p.q.cloneNode(true)),crea('panel',cu));if(p.txt)tx.append(r);if(modo==='cols'){cu.classList.add('cols');r.querySelector('.li').parentElement.classList.add('lis');}
    const im=p.im?.cloneNode();if(im){im.classList.add('im');im.style.cssText=`width:${iw}px`;if(/foto/.test(modo)){cu.classList.add('foto');if(p.n)tx.append(p.n.cloneNode(true));en.append(im);return st;}
      if(!p.txt)st.classList.add('sola');tx.append(im);}
    if(p.n)tx.append(p.n.cloneNode(true));return st;}
  function cabe(st){const t=st.querySelector('.tx'),c=st.querySelector('.cu'),q=st.querySelector('.zq');for(const e of [t,c,...t.querySelectorAll('.r,.r div')])if(e.scrollWidth>e.clientWidth+1)return false;
    return c.scrollHeight<=c.clientHeight+1&&q.scrollHeight<=q.clientHeight+1&&q.offsetHeight<=st.clientHeight;}
  // La primera combinación en la que todo cabe, de letra e imagen más grandes a más pequeñas. Si ninguna cabe, se desplaza solo el panel.
  function elige(f,W,H,mv,donde){const p=partes(f,mv),E=mv?[.92,.84,.76]:[.9,.8,.7],[nw,nh]=p.im?DIM.get(p.im.getAttribute('src'))||[600,400]:[0,0],tope=p.im?Math.min(nw*1.2,mv?W-32:720):0,min=p.im?Math.min(antes(p,W,H,mv,nw,nh),tope):0;
    const anchos=p.im?[...new Set([1,.85,.7,.55,.4,.25,.12,0].map(k=>Math.floor(min+(tope-min)*k)))]:[0],G=mv?[['arriba']]:p.qi?[['lado','arriba']]:[p.im&&p.txt&&!p.qi?['foto','arriba']:p.lis>=4&&!p.im&&!p.qi?['arriba','cols']:['arriba'],p.im&&p.txt&&!p.qi?['lado','ladofoto']:['lado']],M=G.flat();   // la pregunta a la izquierda, solo si lleva foto o si arriba no cabe: así la mirada no cambia de sitio (Pedro, 23/12)
    const pon=(m,s,iw,ap)=>{const st=monta(p,W,H,mv,m,s,iw,ap);donde.replaceChildren(st);return st;};
    for(const g of G)for(const [s,ap] of [[1,0],[1,1],...E.map(s=>[s,1])])for(const iw of anchos)for(const m of g){const st=pon(m,s,iw,ap);if(/foto/.test(m)&&st.querySelector('.tx').offsetWidth<Math.min(280,p.txt.length*13))continue;if(!cabe(st))continue;
      if(p.im&&!ap&&!mv){for(const k of anchos.filter(k=>k>iw*1.15))for(const n of g){const t=pon(n,1,k,1);if(!(/foto/.test(n)&&t.querySelector(".tx").offsetWidth<Math.min(280,p.txt.length*13))&&cabe(t))return {m:n,s:1,iw:k,cabe:true};}pon(m,s,iw,ap);}   // si apretando los márgenes la foto sale bastante más grande, se aprietan
      return {m,s,iw,cabe:true};}
    if(p.im)for(const k of [.9,.8,.7])for(const m of M){const st=pon(m,.8,min*k,1);if(cabe(st))return {m,s:.8,iw:min*k,cabe:true};}   // antes de obligar a desplazarse, la imagen algo más pequeña
    pon(mv?'arriba':'lado',mv?.84:.8,min,1).classList.add('roto');return {m:'',s:0,iw:min,cabe:false};}
  return elige;}
const NOCHE='.st{--i:#e6eeee;--u:#97a8a8;--l:transparent;--v:#8fc9cb;--a:#f2d98a;--z:#a5e3f0;--m:#e6bdf2;--k:#f29a94;--n:#b9c6c6;--p:#152021;--h:#1a292a;--so:none}';
// --pie: lo que ocupan los botones de abajo (--bo) y, si la tarjeta tiene animación, su franja (--an); los pone main.js encima del marco. Con la respuesta tapada, el panel llega hasta el final.
export const estudioCss=noche=>`html body.ficha.est{overflow:hidden;font:400 20px/1.4 Barlow,system-ui,sans-serif!important}
.st{--i:#132223;--u:#566768;--l:#d6e0de;--v:#2f6f73;--a:#7d5c00;--z:#0a6580;--m:#863a9b;--k:#b3362f;--n:#445657;--p:#fff;--h:#f8fbfa;--so:0 1px 3px rgba(19,34,35,.08);--bo:82px;--pie:calc(var(--bo) + var(--an,0px));display:flex;flex-direction:column;box-sizing:border-box;padding-bottom:var(--pie);color:var(--i);text-align:left;overflow-wrap:break-word}
.st.mv{--bo:76px}.anima .st{--an:74px}${noche?`@media ${noche}{${NOCHE}}`:NOCHE}
.st b{font-weight:600}.st .a{color:var(--a)}.st .z{color:var(--z)}.st .m{color:var(--m)}
.zq{flex:none;display:flex;flex-direction:column;justify-content:safe flex-end;box-sizing:border-box;min-height:32%;padding:22px 48px 24px}.tema{font-size:17px;line-height:1.35;color:var(--u);margin-bottom:12px}
.st .q{font-weight:500;letter-spacing:-.012em;line-height:1.2;text-wrap:pretty;font-size:calc(var(--q)*var(--s)*1px)}.st .q img{display:block;max-width:100%;max-height:var(--qi);margin:14px 0 0;border-radius:12px}
.panel{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;border-radius:28px;background:var(--p);box-shadow:var(--so);overflow:hidden}.cu{flex:1;min-height:0;overflow:auto;scrollbar-width:none;display:flex;flex-direction:column;padding:24px 48px}.cu::-webkit-scrollbar{display:none}.cu>.in{width:100%}
.st .r{margin:0;padding:0;border:0;font-size:calc(var(--r)*var(--s)*1px)}.st .corta{--r:76;line-height:1.08;font-weight:300;letter-spacing:-.025em}.st .frase{--r:58;line-height:1.12;font-weight:300;letter-spacing:-.02em}.st :is(.corta,.frase) b{font-weight:400}
.st .media{--r:36;line-height:1.28;text-wrap:pretty}.st .media b{font-weight:500}.st :is(.lista,.larga){--r:27;line-height:1.34}
.st .li{position:relative;padding:.3em 0 .3em 1.25em;break-inside:avoid}.st .li::before{content:"";position:absolute;left:3px;top:calc(.3em + .67em - 3.5px);width:7px;height:7px;border-radius:50%;background:var(--v)}
.st .num{padding-left:1.7em}.st .num::before{content:attr(data-n);width:auto;height:auto;background:none;left:0;top:.3em;font-size:1em;line-height:inherit;color:var(--v);font-weight:600}.st .ln,.st .li+.ln{padding:.2em 0}
.st .notas{margin:calc(16px*var(--s)) 0 0;padding-top:calc(9px*var(--s));border-top:1px solid color-mix(in srgb,var(--u) 38%,transparent);font-size:max(17px,calc(20px*var(--s)));line-height:1.42;color:var(--n)}.st .n{padding:5px 0;border:0}.st .con{display:flex;gap:14px}.st .con>b{flex:none;color:var(--u)}.st .con.largo,.st .con.largo>b{display:block}.st .ojo>b{color:var(--k)}
.st img[src^="monkey-media:"]{visibility:hidden}.st img.im{display:block;max-width:100%;max-height:none;height:auto;margin:calc(20px*var(--s)) 0 0;border-radius:12px;box-shadow:0 0 0 1px var(--l)}
.foto .in{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:44px;align-items:start}.st .foto img.im{margin:0}.st.sola img.im{margin:0 auto}.cols .lis{columns:2;column-gap:56px}.cols .ln{break-after:avoid}.cols .ln:has(+.ln){break-after:auto}
.st.izq{flex-direction:row;gap:48px}.st.izq .zq{width:37%;min-height:0;justify-content:flex-start;padding:24px 0 40px}.st.izq.qi .zq{width:46%}.st.izq .cu{padding-inline:36px}.st.izq .foto .in{gap:28px}
.mv .zq{min-height:27%;padding:14px 10px 16px}.mv .tema{font-size:15px;margin-bottom:8px}.mv .cu{padding:18px 10px}.mv .panel{border-radius:26px}.mv .corta{--r:50}.mv .frase{--r:38}.mv .media{--r:26}.mv :is(.lista,.larga){--r:21}.st.mv .notas{font-size:max(15.5px,calc(17.5px*var(--s)));margin-top:calc(14px*var(--s));padding-top:calc(6px*var(--s))}
.ap .zq{min-height:0;padding:12px 48px 18px}.ap .cu{padding-block:14px}.st.ap.izq .zq{padding:14px 0 20px}.st.ap .li{padding-block:.18em}.st.ap .li::before{top:calc(.18em + .67em - 3.5px)}.st.ap .num::before{top:.18em}.st.ap .n{padding:3px 0}.st.ap img.im{margin-top:14px}.st.ap .foto img.im{margin:0}.st.mv.ap .zq{padding:6px 10px 12px}.mv.ap .tema{margin-bottom:4px}
.st .r,.st .notas{overflow-wrap:normal}.st.roto :is(.r,.notas){overflow-wrap:anywhere}
.ver{position:absolute;inset:0;width:100%;border:0;border-radius:inherit;background:none;color:var(--v);font:500 21px Barlow,system-ui,sans-serif;text-align:left;padding:24px 48px;display:none;align-items:flex-start;cursor:pointer;-webkit-tap-highlight-color:transparent}.ver:focus-visible{outline:2px solid var(--v);outline-offset:-5px}.mv .ver{font-size:19px;padding:18px 10px}
.tapado .panel{margin-bottom:calc(var(--pie)*-1)}.tapado .ver{display:flex}.tapado .cu{visibility:hidden}@media(hover:hover){.tapado .panel:hover{background:var(--h)}}
html.amp body.ficha.est{overflow:visible!important}.fallona .st{--bo:146px}.fallona .st.mv{--bo:172px}body.espera>*{visibility:hidden}.mirar .st.st{--bo:0px}`;
// Editar sobre la tarjeta: el HTML es el de Anki, sin tocar (dos campos separados por <hr id=answer>). Si es largo, se desplaza la página entera.
export const EDITA_CSS=`html body.ficha.st{min-height:100vh;padding:0!important;background:none!important}.st{--e:36px}body.st #answer{display:none}
.st>mk-f{display:block;padding:22px 48px 24px;border-radius:28px;font-weight:500;font-size:40px;line-height:1.2}
.st>mk-f::first-line{font-size:17px;font-weight:400;color:var(--u)}.st mk-f [style*="font-size: 14px"],.st mk-f [style*="font-size:14px"]{font-size:17px!important;font-weight:400;color:var(--u)!important}
.st>#answer~mk-f{flex:1 0 auto;margin-top:auto;background:var(--p);box-shadow:var(--so);font-weight:400;font-size:var(--e);line-height:1.3}.st>#answer~mk-f::first-line{font:inherit;color:inherit}.st>#answer~mk-f:focus{box-shadow:inset 0 0 0 2px var(--v)}
.st.corta{--e:60px}.st.frase{--e:48px}.st:is(.lista,.larga){--e:27px}.st mk-f [style*="max-width: 40em"],.st mk-f [style*="max-width:40em"]{font-size:20px;color:var(--n)}.st mk-f div[style*="auto"]{margin-inline:0!important}.st mk-f img{border-radius:12px;box-shadow:0 0 0 1px var(--l)}
.st [style*="255, 255, 127"]{color:var(--a)!important}.st [style*="170, 255, 255"]{color:var(--z)!important}.st [style*="255, 170, 255"]{color:var(--m)!important}
@media(max-width:640px){.st{--e:24px}.st>mk-f{padding:14px 10px 16px;border-radius:26px;font-size:27px}.st.corta{--e:40px}.st.frase{--e:32px}.st:is(.lista,.larga){--e:21px}.st mk-f [style*="max-width: 40em"],.st mk-f [style*="max-width:40em"]{font-size:17px}}`;
