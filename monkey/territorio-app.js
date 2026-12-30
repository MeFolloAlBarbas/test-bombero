// Territorio (CPEIS Toledo): mapa interactivo y repaso con el motor de Monkey.
// Los datos salen del temario de Toledo y viajan cifrados igual que el temario
// (temario/toledo/territorio.json.enc): se descifran en el navegador con la clave del temario.
// Las tarjetas se programan con answerCard() de Monkey (mismos botones e intervalos).
import '../texto.js?v=1';
import {answerCard,previewAnswers,casiMadura,localDayKey,DEFAULT_CONFIG} from './core.js?v=1';
import {encajar as encajarVista,encajarConRotulos,limitar as limitarVista,zoom as zoomVista} from './encuadre.js?v=1';

// 10/12 (usuario): «no debería pedir contraseña a nadie para entrar a Territorio. El temario está cifrado; el mapa, no».
// El mapa y sus datos van sin cifrar; solo las 10 preguntas tipo examen (copiadas del documento 16 del temario) siguen
// cifradas aparte y salen si en el dispositivo está guardada la clave del temario.
export const PAQUETE_URL='temario/toledo/territorio.json';
// Apartado de preguntas tipo examen: apagado en Territorio desde el 11/12 (irá aparte).
export const TERR_EXAMEN=false;
export const EXAMEN_URL='temario/toledo/territorio-examen.json.enc';
const CLAVE_LS='temarioClave'; // la misma que usa temario.html
const C=Math.cos(39.85*Math.PI/180);
export const NIVELES=Object.freeze([
  {n:1,id:'comarcas',nombre:'Comarcas'},
  {n:2,id:'municipios',nombre:'Municipios'},
  {n:3,id:'agua',nombre:'Ríos y embalses'},
  {n:4,id:'relieve',nombre:'Sierras, picos y lagunas'},
  {n:5,id:'relaciones',nombre:'Relaciones'}
]);
export const NUEVAS_POR_DIA=20;

// ---------- Descifrado (formato de «openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt») ----------
export async function descifrar(buf,clave){
  const b=new Uint8Array(buf);
  if(new TextDecoder().decode(b.slice(0,8))!=='Salted__')throw new Error('formato');
  const sal=b.slice(8,16),datos=b.slice(16);
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(clave),'PBKDF2',false,['deriveBits']);
  const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:sal,iterations:200000,hash:'SHA-256'},base,384));
  const k=await crypto.subtle.importKey('raw',bits.slice(0,32),'AES-CBC',false,['decrypt']);
  return crypto.subtle.decrypt({name:'AES-CBC',iv:bits.slice(32,48)},k,datos);
}
export async function abrirPaquete(buf,clave){
  let plano;
  try{plano=await descifrar(buf,clave)}catch(e){throw new Error('clave')}
  let pkg;try{pkg=JSON.parse(new TextDecoder().decode(plano))}catch(e){throw new Error('clave')}
  if(!pkg||pkg.oposicion!=='toledo'||!Array.isArray(pkg.municipios))throw new Error('paquete');
  return pkg;
}
// Las preguntas tipo examen: {oposicion:'toledo', examen:[…]} cifrado con la clave del temario.
export async function abrirExamen(buf,clave){
  let d;try{d=JSON.parse(new TextDecoder().decode(await descifrar(buf,clave)))}catch(e){throw new Error('clave')}
  if(!d||d.oposicion!=='toledo'||!Array.isArray(d.examen))throw new Error('paquete');return d.examen;
}

// ---------- Geometría ----------
export function proyectar([lon,lat]){return [(lon+5.45)*C*1000,(40.45-lat)*1000]}
export function puntoEnAnillo(p,ring){
  let dentro=false;const [x,y]=p;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [xi,yi]=ring[i],[xj,yj]=ring[j];
    if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))dentro=!dentro;
  }
  return dentro;
}
// geom: lista de polígonos; cada polígono = [anillo exterior, ...huecos]
export function puntoEnGeom(p,geom){
  return geom.some(poly=>puntoEnAnillo(p,poly[0])&&!poly.slice(1).some(h=>puntoEnAnillo(p,h)));
}
function areaCentro(ring){
  let a=0,cx=0,cy=0;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [x0,y0]=ring[j],[x1,y1]=ring[i],f=x0*y1-x1*y0;a+=f;cx+=(x0+x1)*f;cy+=(y0+y1)*f}
  a/=2;return a?{a:Math.abs(a),c:[cx/(6*a),cy/(6*a)]}:{a:0,c:ring[0]};
}
// Punto para el rótulo: centro del anillo mayor; si cae fuera (formas en «C»), el vértice interior más cercano al centro.
export function puntoRotulo(geom){
  let best=null;
  for(const poly of geom){const r=areaCentro(poly[0]);if(!best||r.a>best.a)best={...r,ring:poly[0]}}
  if(!best)return [0,0];
  if(puntoEnGeom(best.c,geom))return best.c;
  const xs=best.ring.map(p=>p[0]),ys=best.ring.map(p=>p[1]);
  let mejor=best.c,dm=Infinity;
  for(let i=0;i<12;i++)for(let j=0;j<12;j++){
    const p=[Math.min(...xs)+(Math.max(...xs)-Math.min(...xs))*(i+.5)/12,Math.min(...ys)+(Math.max(...ys)-Math.min(...ys))*(j+.5)/12];
    if(!puntoEnGeom(p,geom))continue;const d=(p[0]-best.c[0])**2+(p[1]-best.c[1])**2;if(d<dm){dm=d;mejor=p}
  }
  return mejor;
}

// ---------- Índice del paquete ----------
export function indexar(pkg){
  const by=new Map(),add=(arr,cat)=>(arr||[]).forEach(e=>by.set(e.id,{...e,cat}));
  add(pkg.comarcas,'comarca');add(pkg.municipios,'municipio');add(pkg.rios,'rio');add(pkg.embalses,'embalse');
  add(pkg.arroyos,'arroyo');add(pkg.lagunas,'laguna');add(pkg.sierras,'sierra');add(pkg.picos,'pico');
  add(pkg.carreteras,'carretera');add(pkg.nudos,'nudo');add(pkg.puertos,'puerto');add(pkg.parques,'parque');
  const munCom=new Map((pkg.municipios||[]).map(m=>[m.id,m.comarca]));
  const nom=id=>by.get(id)?.nombre||id;
  const enMun=new Map();const push=(m,id)=>{if(!enMun.has(m))enMun.set(m,[]);enMun.get(m).push(id)};
  for(const r of pkg.rios||[])r.municipios.forEach(m=>push(m,r.id));
  for(const a of pkg.arroyos||[])a.municipios.forEach(m=>push(m,a.id));
  for(const l of pkg.lagunas||[])push(l.municipio,l.id);
  for(const p of pkg.picos||[])p.municipios.forEach(m=>push(m,p.id));
  for(const n of pkg.nudos||[])n.municipios.forEach(m=>push(m,n.id));
  for(const v of pkg.carreteras||[])[...new Set((v.recorrido||[]).filter(x=>x.mun).map(x=>x.mun))].forEach(m=>push(m,v.id));
  for(const q of pkg.puertos||[])push(q.municipio,q.id);
  for(const e of pkg.embalses||[])for(const m of e.municipios||(e.municipio?[e.municipio]:[]))push(m,e.id);
  for(const p of pkg.parques||[])p.municipios.forEach(m=>push(m,p.id));
  return {by,munCom,nom,enMun};
}
const lista=xs=>xs.length<=1?(xs[0]||''):xs.slice(0,-1).join(', ')+' y '+xs[xs.length-1];


// ---------- Tramos: un recorrido largo se estudia por comarcas, en orden ----------
// recorrido: [{mun,nota?,marca?}|{corte:true}] → [{comarca, items:[{mun,nota,marca,n}]}]
export function tramos(recorrido,munCom){
  const out=[];let n=0;
  for(const r of recorrido){if(r.corte){out.push({corte:true});continue}n++;const c=munCom.get(r.mun);const last=out[out.length-1];
    if(last&&!last.corte&&last.comarca===c)last.items.push({...r,n});else out.push({comarca:c,items:[{...r,n}]})}
  return out;
}
// Parte un recorrido en tarjetas de 7 como máximo, respetando las comarcas.
export function trocear(recorrido,munCom,max=7){
  const ts=tramos(recorrido,munCom).filter(t=>!t.corte),cartas=[];
  for(const t of ts){for(let i=0;i<t.items.length;i+=max)cartas.push({comarca:t.comarca,items:t.items.slice(i,i+max)})}
  // tramos de 1–2 municipios se juntan con el siguiente de su lado para no hacer tarjetas triviales
  const res=[];for(const c of cartas){const p=res[res.length-1];if(p&&(p.items.length+c.items.length<=max)&&(p.items.length<=2||c.items.length<=2)){p.items.push(...c.items);p.comarcas.push(c.comarca)}else res.push({...c,comarcas:[c.comarca]})}
  return res;
}
const enOrden=xs=>[...new Set(xs)];
// En qué tarjeta de tramo va la nota de un río: la que nombra a uno de sus municipios; -1 = con los afluentes.
function dondeNota(r,partes,nom){const n=r.nota||'';const i=partes.findIndex(p=>p.items.some(x=>n.includes(nom(x.mun))));if(i>=0)return i;
  if(/afluente|desemboca/i.test(n)&&((r.afluentes_der||[]).length||(r.afluentes_izq||[]).length||(r.afluentes||[]).length))return -1;return partes.length-1}
const laLaguna=l=>/^La /.test(l.nombre)?l.nombre:/^Navazo/.test(l.nombre)?'el '+l.nombre.replace(/^N/,'n'):'la '+l.nombre.replace(/^L/,'l');
const elEmbalse=e=>/^Presa/.test(e.nombre)?'la '+e.nombre.replace(/^P/,'p'):'el '+e.nombre.replace(/^E/,'e');
const nombreRio=r=>r.nombre.replace(/^Río/,'río');

// ---------- Tarjetas (identificadores estables: «tipo:entidad[:parte]») ----------
// modo «mapa»: se responde pulsando en el mapa (capa = qué capa recibe el toque; ok = ids que cuentan como acierto).
// modo «pregunta»: se revela la respuesta (bloques estructurados) y se autoevalúa.
// modo «test»: pregunta tipo examen con opciones.
export function crearTarjetas(pkg){
  const ix=indexar(pkg),T=[],com=id=>ix.nom(ix.munCom.get(id)),t=o=>T.push(o);
  const comsDe=ids=>enOrden(ids.map(m=>ix.munCom.get(m)).filter(Boolean));
  // Nivel 1 · comarcas
  t({id:'com-cuantas',nivel:1,modo:'pregunta',ent:null,comarcas:[],pregunta:'¿Cuántas comarcas tiene la provincia de Toledo según el temario y cuáles son?',
    r:[{k:'cifra',v:String(pkg.comarcas.length)},{k:'tabla',cols:['Comarca','Municipios'],filas:[...pkg.comarcas].sort((a,b)=>b.municipios.length-a.municipios.length).map(c=>[{id:c.id},String(c.municipios.length)])},
       {k:'nota',v:'Talavera y Toledo son comarcas de un solo municipio. La más grande es Torrijos.'}],resaltar:pkg.comarcas.map(c=>c.id)});
  for(const c of pkg.comarcas){
    t({id:'com-loc:'+c.id,nivel:1,modo:'mapa',capa:'comarca',ent:c.id,comarcas:[c.id],pregunta:`Señala la comarca de ${c.nombre}.`,ok:c.municipios,marca:[c.id],resaltar:[c.id]});
    t({id:'com-nom:'+c.id,nivel:1,modo:'pregunta',ent:c.id,comarcas:[c.id],pregunta:'¿Qué comarca está resaltada?',r:[{k:'txt',v:c.nombre},{k:'nota',v:`${c.municipios.length} municipio${c.municipios.length===1?'':'s'}.`}],mostrar:[c.id],resaltar:[c.id]});
  }
  // Nivel 2 · municipios (y su comarca, en relaciones)
  for(const m of pkg.municipios){
    t({id:'mun-loc:'+m.id,nivel:2,modo:'mapa',capa:'municipio',ent:m.id,comarcas:[m.comarca],pregunta:`Señala ${m.nombre}.`,ok:[m.id],resaltar:[m.id],pista:`Está en la comarca de ${com(m.id)}.`});
    // «¿A qué comarca pertenece…?» se quitó el 25/12 (Pedro): quien lo señala en el mapa ya acierta su comarca. Sigue en el aviso al acertar y en el examen.
  }
  // Nivel 3 · ríos y embalses
  for(const r of pkg.rios){
    const comR=comsDe(r.municipios),rec=r.municipios.map(m=>({mun:m}));
    if(r.geom?.length>1)t({id:'rio-loc:'+r.id,nivel:3,modo:'mapa',capa:'rio',ent:r.id,comarcas:comR,pregunta:`Señala el ${nombreRio(r)}.`,ok:[r.id],resaltar:[r.id]});
    const partes=trocear(rec,ix.munCom);
    partes.forEach((p,i)=>{
      const ant=i>0?partes[i-1].items.at(-1):null,sig=i<partes.length-1?partes[i+1].items[0]:null;
      const nomTramo=partes.length>1?` (${i+1} de ${partes.length})`:'';
      t({id:`rio-mun:${r.id}${partes.length>1?':'+(i+1):''}`,nivel:3,modo:'pregunta',ent:r.id,comarcas:p.comarcas,
        pregunta:`${r.nombre}${nomTramo}: ${p.items.length>1?'¿por dónde pasa, en orden?':'¿por qué municipio pasa?'}`,
        contexto:[ant&&`Viene de ${ix.nom(ant.mun)}`,sig&&`sigue hacia ${ix.nom(sig.mun)}`].filter(Boolean).join(' y ')||'',
        r:[{k:'ruta',items:p.items},...(i===partes.length-1&&r.fuera?.length?[{k:'nota',v:`Fuera de la provincia: ${lista(r.fuera)}.`}]:[]),...(r.nota&&dondeNota(r,partes,ix.nom)===i?[{k:'nota',v:r.nota}]:[])],
        resaltar:[r.id,...p.items.map(x=>x.mun)],multi:p.items.length});
    });
    if(comR.length>1)t({id:'rio-com:'+r.id,nivel:5,modo:'pregunta',ent:r.id,comarcas:comR,pregunta:`¿Por qué comarcas pasa el ${nombreRio(r)}, en orden?`,r:[{k:'lista',orden:true,items:comR}],resaltar:[r.id,...comR]});
    const der=r.afluentes_der||[],izq=r.afluentes_izq||[],otros=r.afluentes||[];
    const notaAfl=r.nota&&dondeNota(r,partes,ix.nom)===-1?[{k:'nota',v:r.nota}]:[];
    if(der.length||izq.length||otros.length)t({id:'rio-afl:'+r.id,nivel:5,modo:'pregunta',ent:r.id,comarcas:comR,pregunta:`¿Qué afluentes del ${nombreRio(r)} recoge el temario?`,
      r:[...(der.length||izq.length?[{k:'tabla',cols:['Margen derecha','Margen izquierda'],filas:Array.from({length:Math.max(der.length,izq.length)},(_,i)=>[der[i]||'',izq[i]||''])}]:[]),...(otros.length?[{k:'lista',items:otros}]:[]),
         {k:'nota',v:der.length?'Regla: por la derecha bajan los ríos del norte (Sistema Central); por la izquierda, los de los Montes de Toledo.':''},...notaAfl].filter(b=>b.k!=='nota'||b.v),resaltar:[r.id]});
    if(r.embalses_txt?.length)t({id:'rio-emb:'+r.id,nivel:3,modo:'pregunta',ent:r.id,comarcas:comR,pregunta:`¿Qué embalses tiene el ${nombreRio(r)}?`,r:[{k:'lista',items:r.embalses_txt}],resaltar:[r.id,...pkg.embalses.filter(e=>e.rio===r.id).map(e=>e.id)]});
  }
  for(const e of pkg.embalses){
    const munE=e.municipio||munDe(pkg,e.centro),comE=munE?[ix.munCom.get(munE)]:[];
    const nomE=elEmbalse(e);
    t({id:'emb-loc:'+e.id,nivel:3,modo:'mapa',capa:'embalse',ent:e.id,comarcas:comE,pregunta:`Señala ${nomE}.`,ok:[e.id],resaltar:[e.id]});
    if(e.rio)t({id:'emb-rio:'+e.id,nivel:3,modo:'pregunta',ent:e.id,comarcas:comE,pregunta:`¿En qué río está ${nomE}?`,r:[{k:'txt',v:ix.nom(e.rio)},...(e.nota?[{k:'nota',v:e.nota}]:[])],resaltar:[e.id,e.rio]});
    if(e.rios_entrantes?.length)t({id:'emb-ent:'+e.id,nivel:3,modo:'pregunta',ent:e.id,comarcas:comE,pregunta:`¿Qué ríos llegan ${('a '+nomE).replace('a el ','al ')} y en qué municipio está?`,r:[{k:'lista',items:e.rios_entrantes},{k:'txt',v:'Municipio: '+ix.nom(e.municipio)},...(e.nota?[{k:'nota',v:e.nota}]:[])],resaltar:[e.id,...e.rios_entrantes,e.municipio]});
    else if(e.municipio)t({id:'emb-mun:'+e.id,nivel:3,modo:'pregunta',ent:e.id,comarcas:comE,pregunta:`¿En qué municipio está ${nomE}?`,r:[{k:'txt',v:ix.nom(e.municipio)},...(e.nota?[{k:'nota',v:e.nota}]:[])],resaltar:[e.id,e.municipio]});
    else if(e.municipios)t({id:'emb-mun:'+e.id,nivel:3,modo:'mapa',capa:'municipio',ent:e.id,comarcas:comsDe(e.municipios),pregunta:`¿En qué municipio está ${nomE}? Púlsalo en el mapa.`,ok:e.municipios,resaltar:e.municipios,nota:`Está entre ${lista(e.municipios.map(ix.nom))}: vale cualquiera.`});
  }
  t({id:'canal-castrejon',nivel:3,modo:'pregunta',ent:'emb-castrejon',comarcas:comsDe([munDe(pkg,pkg.embalses.find(e=>e.id==='emb-castrejon')?.centro||[0,0])].filter(Boolean)),pregunta:'¿Qué une el Canal de Castrejón?',r:[{k:'txt',v:'El embalse de Castrejón con el embalse de Castrejón-Carpio (río Tajo).'},{k:'nota',v:'Al de Castrejón llegan los arroyos de Alpuébrega y de Alcubillete; al del Carpio, el arroyo del Carpio.'}],resaltar:['emb-castrejon','emb-castrejon-carpio']});
  // Nivel 4 · sierras, picos, puertos y lagunas
  const picosDe=sid=>pkg.picos.filter(p=>p.sierra===sid).sort((a,b)=>b.altitud-a.altitud);
  const filaPico=p=>[{id:p.id},`${p.altitud} m`,{ids:p.municipios}];
  for(const s of pkg.sierras){
    const comS=comsDe(s.municipios),ps=picosDe(s.id),nomS=s.nombre.replace(/^Sierra/,'sierra');
    if(s.geom?.length)t({id:'sie-loc:'+s.id,nivel:4,modo:'mapa',capa:'sierra',ent:s.id,comarcas:comS,pregunta:`Señala la ${nomS}.`,ok:[s.id],resaltar:[s.id]});
    for(let i=0;i<ps.length;i+=5){const trozo=ps.slice(i,i+5),n=Math.ceil(ps.length/5);
      t({id:`sie-pic:${s.id}${n>1?':'+(i/5+1):''}`,nivel:4,modo:'pregunta',ent:s.id,comarcas:comS,pregunta:`${s.nombre}${n>1?` (${i/5+1} de ${n})`:''}: sus picos, de más alto a más bajo`,
        r:[{k:'tabla',cols:['Pico','Altitud','Municipio'],filas:trozo.map(filaPico)}],resaltar:[s.id,...new Set(trozo.flatMap(p=>p.municipios))],multi:trozo.length})}
  }
  // nombres repetidos (tres «Cerro Gordo»): se dice de qué municipio
  const vecesPico=new Map();for(const p of pkg.picos)vecesPico.set(p.nombre,(vecesPico.get(p.nombre)||0)+1);
  for(const p of pkg.picos){
    const comP=comsDe(p.municipios);
    t({id:'pic-alt:'+p.id,nivel:4,modo:'pregunta',ent:p.id,comarcas:comP,pregunta:`¿Qué altitud tiene ${p.nombre}${vecesPico.get(p.nombre)>1&&p.municipios.length?`, en ${ix.nom(p.municipios[0])}`:''}?`,r:[{k:'cifra',v:`${p.altitud} m`},...(p.misma_altitud?[{k:'nota',v:`Misma altitud que ${lista(p.misma_altitud.map(ix.nom))}.`}]:[])],resaltar:[...p.municipios,...(p.sierra?[p.sierra]:[])]});
    if(p.municipios.length)t({id:'pic-mun:'+p.id,nivel:4,modo:'mapa',capa:'municipio',ent:p.id,comarcas:comP,pregunta:`¿En qué término municipal está ${p.nombre} (${p.altitud} m)? Púlsalo en el mapa.`,ok:p.municipios,resaltar:p.municipios,
      nota:p.municipios.length>1?`Está entre ${lista(p.municipios.map(ix.nom))}: vale cualquiera.`:''});
    if(p.sierra&&ix.by.get(p.sierra))t({id:'pic-sie:'+p.id,nivel:5,modo:'pregunta',ent:p.id,comarcas:comP,pregunta:`¿A qué sierra pertenece ${p.nombre}?`,r:[{k:'txt',v:ix.nom(p.sierra)}],resaltar:[p.sierra,...p.municipios]});
  }
  const hechos=new Set();
  for(const p of pkg.picos){if(!p.confundir||hechos.has(p.id))continue;const q=ix.by.get(p.confundir.con);hechos.add(p.id);hechos.add(q.id);
    const [a,b]=[p,q].sort((x,y)=>y.altitud-x.altitud);
    t({id:`pic-par:${a.id}`,nivel:4,modo:'pregunta',ent:a.id,comarcas:comsDe([...a.municipios,...b.municipios]),pregunta:`No confundir (${p.confundir.marca}): ${a.nombre} y ${b.nombre}. ¿Dónde está cada uno y cuánto mide?`,
      r:[{k:'tabla',cols:['Pico','Altitud','Municipio','Sierra'],filas:[a,b].map(x=>[{id:x.id},`${x.altitud} m`,{ids:x.municipios},x.sierra?{id:x.sierra}:'—'])},{k:'nota',v:'El temario los marca con el mismo símbolo porque tienen nombres parecidos.'}],resaltar:[...a.municipios,...b.municipios]})}
  for(const q of pkg.puertos||[])t({id:'pue:'+q.id,nivel:4,modo:'pregunta',ent:q.id,comarcas:[ix.munCom.get(q.municipio)].filter(Boolean),pregunta:`¿Dónde está el ${q.nombre.replace(/^Puerto/,'puerto')}${q.altitud?' y cuánto mide':''}?`,r:[...(q.altitud?[{k:'cifra',v:`${q.altitud} m`}]:[]),{k:'txt',v:'Municipio: '+ix.nom(q.municipio)},...(q.nota?[{k:'nota',v:q.nota}]:[])],resaltar:[q.municipio]});
  const lagMun=new Map();for(const l of pkg.lagunas){if(!lagMun.has(l.municipio))lagMun.set(l.municipio,[]);lagMun.get(l.municipio).push(l)}
  // dos con el mismo nombre en municipios distintos: vale cualquiera de los dos
  for(const l of pkg.lagunas){const ig=pkg.lagunas.filter(x=>x.nombre===l.nombre).map(x=>x.municipio);t({id:'lag-mun:'+l.id,nivel:4,modo:'mapa',capa:'municipio',ent:l.id,comarcas:[ix.munCom.get(l.municipio)].filter(Boolean),pregunta:`¿En qué municipio está ${laLaguna(l)}? Púlsalo en el mapa.`,ok:ig,resaltar:ig,nota:ig.length>1?`Hay una en ${lista(ig.map(ix.nom))}: vale cualquiera.`:''})}
  for(const [m,ls] of lagMun)if(ls.length>1)t({id:'mun-lag:'+m,nivel:4,modo:'pregunta',ent:m,comarcas:[ix.munCom.get(m)],pregunta:`¿Qué ${ls.length} lagunas tiene ${ix.nom(m)}?`,r:[{k:'lista',items:ls.map(l=>l.id)}],resaltar:[m],multi:ls.length});
  // Nivel 5 · relaciones: arroyos, carreteras y repaso
  for(const a of pkg.arroyos){
    const comA=comsDe(a.municipios),dest=a.destino||a.destino_txt;
    t({id:'arr-des:'+a.id,nivel:5,modo:'pregunta',ent:a.id,comarcas:comA,pregunta:`¿A qué ${a.tipo_destino==='embalse'?'embalse':'río'} va el ${a.nombre.replace(/^Arroyo/,'arroyo')}${a.repetido?` de ${ix.nom(a.municipios[0])}`:''} y por dónde pasa?`,
      r:[{k:'txt',v:`${ix.nom(dest)}${a.cara?` · cara ${a.cara} del Tajo`:''}`},...(a.municipios.length?[{k:'ruta',items:a.municipios.map((m,i)=>({mun:m,n:i+1}))}]:[]),...(a.linda?.length?[{k:'nota',v:`Linda con ${lista(a.linda.map(ix.nom))}.`}]:[]),...(a.nota?[{k:'nota',v:a.nota}]:[])],
      resaltar:[...(a.destino?[a.destino]:[]),...a.municipios]});
  }
  const viaMun=new Map();
  for(const v of pkg.carreteras){
    const rec=(v.recorrido||[]).filter(x=>x.mun),comV=comsDe(rec.map(x=>x.mun));
    rec.forEach(x=>{if(!viaMun.has(x.mun))viaMun.set(x.mun,new Set());viaMun.get(x.mun).add(v.id)});
    if(v.geom?.length)t({id:'via-loc:'+v.id,nivel:5,modo:'mapa',capa:'via',ent:v.id,comarcas:comV,pregunta:`Señala la ${v.nombre}.`,ok:[v.id],resaltar:[v.id]});
    if(rec.length>1){const partes=trocear(v.recorrido.filter(x=>x.mun),ix.munCom);
      partes.forEach((p,i)=>{const ant=i>0?partes[i-1].items.at(-1):null,sig=i<partes.length-1?partes[i+1].items[0]:null;
        t({id:`via-rec:${v.id}${partes.length>1?':'+(i+1):''}`,nivel:5,modo:'pregunta',ent:v.id,comarcas:p.comarcas,
          pregunta:`${v.nombre}${partes.length>1?` (${i+1} de ${partes.length})`:''}: ${p.items.length>1?'¿por dónde pasa, en orden?':'¿por qué municipio pasa?'}`,
          contexto:[v.sentido&&`Sentido: ${v.sentido.charAt(0).toLowerCase()+v.sentido.slice(1)}`,ant&&`viene de ${ix.nom(ant.mun)}`,sig&&`sigue hacia ${ix.nom(sig.mun)}`].filter(Boolean).join(' · '),
          r:[{k:'ruta',items:p.items},...(i===partes.length-1&&v.fuera?.length?[{k:'nota',v:lista(v.fuera)+'.'}]:[]),...(p.items.some(x=>x.marca)?[{k:'nota',v:'* En rojo y con asterisco en el mapa del temario.'}]:[])],
          resaltar:[v.id,...p.items.map(x=>x.mun)],multi:p.items.length})});
      if(comV.length>1)t({id:'via-com:'+v.id,nivel:5,modo:'pregunta',ent:v.id,comarcas:comV,pregunta:`¿Por qué comarcas pasa la ${v.nombre}, en orden?`,contexto:v.sentido||'',r:[{k:'lista',orden:true,items:comV}],resaltar:[v.id,...comV]});
    }
    const ns=v.nudos.map(id=>ix.by.get(id)).filter(Boolean);
    for(let i=0;i<ns.length;i+=6){const trozo=ns.slice(i,i+6),n=Math.ceil(ns.length/6);
      t({id:`via-nud:${v.id}${n>1?':'+(i/6+1):''}`,nivel:5,modo:'pregunta',ent:v.id,comarcas:comsDe(trozo.flatMap(x=>x.municipios)),pregunta:`${v.nombre}${n>1?` (${i/6+1} de ${n})`:''}: ¿con qué vías enlaza y dónde, en orden?`,
        r:[{k:'tabla',cols:['Nº','Enlace con','Municipio'],filas:trozo.map(x=>[String(x.orden),x.enlace.join(' / '),x.lugar])}],resaltar:[...new Set(trozo.flatMap(x=>x.municipios))],multi:trozo.length})}
  }
  const TIPO={autovia:0,autopista:1,nacional:2,autonomica:3,local:4,variante:5};
  for(const [m,vs] of viaMun)if(vs.size>=2){const ids=[...vs].sort((a,b)=>TIPO[ix.by.get(a).tipo]-TIPO[ix.by.get(b).tipo]);
    const GR=[['Autovías y autopistas',['autovia','autopista']],['Nacionales',['nacional']],['Autonómicas',['autonomica']],['Locales',['local','variante']]];
    t({id:'mun-via:'+m,nivel:5,modo:'pregunta',ent:m,comarcas:[ix.munCom.get(m)],pregunta:`¿Qué carreteras del temario pasan por ${ix.nom(m)}? (${ids.length})`,r:[{k:'grupos',grupos:GR.map(([g,ts])=>({t:g,items:ids.filter(id=>ts.includes(ix.by.get(id).tipo))})).filter(g=>g.items.length)}],resaltar:[m,...ids],multi:ids.length})}
  // Tema 1 (25/12): los ocho parques, qué zona lleva cada uno y sus medios. Casi toda comarca es de un solo parque:
  // se pregunta la regla y, aparte, solo los municipios que se salen de ella.
  for(const p of pkg.parques||[])t({id:'par-loc:'+p.id,nivel:5,modo:'mapa',capa:'municipio',ent:p.id,comarcas:[],pregunta:`¿Dónde está el parque ${p.n} (P${p.n})?`,ok:[p.sede],resaltar:[p.sede],nota:''});
  for(const {com,par,fuera} of reglaParques(pkg)){
    const c=ix.by.get(com),ops=(bien,ms)=>[bien,...parquesCerca(pkg,ms).filter(x=>x!==bien).slice(0,3)].map(ix.nom);
    t({id:'com-par:'+com,nivel:5,modo:'test',ent:com,comarcas:[com],pregunta:`¿Qué parque cubre ${fuera.length?'más municipios':'todos los municipios'} de ${c.nombre}?`,ops:ops(par,c.municipios),r:fuera.length?[{k:'nota',v:`Todos menos ${fuera.length}.`}]:[],mostrar:[com],resaltar:[par]});
    for(const m of fuera)t({id:'mun-par:'+m.mun,nivel:5,modo:'test',ent:m.mun,comarcas:[com],pregunta:`¿Qué parque cubre ${ix.nom(m.mun)}?`,ops:ops(m.par,[m.mun]),r:[{k:'nota',v:`Se sale de la regla: ${c.nombre} es sobre todo de ${ix.nom(par)}.`}],mostrar:[m.mun],resaltar:[m.par],es:m.mun});
  }
  for(const q of pkg.consorcio?.preguntas||[])t({id:'con:'+q.id,nivel:5,modo:'test',ent:null,comarcas:[],pregunta:q.q,ops:q.ops,r:q.nota?[{k:'nota',v:q.nota}]:[],resaltar:q.ver||[]});
  for(const q of pkg.examen||[])t({id:'exa:'+q.id,nivel:5,modo:'test',ent:q.via||null,comarcas:[],examen:true,pregunta:q.pregunta,opciones:q.opciones,correcta:q.correcta,r:[{k:'nota',v:q.explicacion}],resaltar:q.via?[q.via]:[]});
  return T;
}
// Cada comarca, el parque que lleva más municipios suyos y los que se salen. Fuera Toledo capital (no es del Consorcio) y los repartidos entre dos.
export function reglaParques(pkg){
  const de=new Map();for(const p of pkg.parques||[])for(const m of p.municipios)de.set(m,[...(de.get(m)||[]),p.id]);
  return pkg.comarcas.map(c=>{const ms=c.municipios.filter(m=>de.get(m)?.length===1),n=new Map();for(const m of ms)n.set(de.get(m)[0],(n.get(de.get(m)[0])||0)+1);
    const par=[...n].sort((a,b)=>b[1]-a[1])[0]?.[0];return {com:c.id,par,fuera:ms.filter(m=>de.get(m)[0]!==par).map(m=>({mun:m,par:de.get(m)[0]})).sort((a,b)=>a.par.localeCompare(b.par))}}).filter(x=>x.par);
}
// Los parques, del que tiene la sede más cerca al más lejano: son los que se confunden.
function parquesCerca(pkg,ms){
  const c=new Map(pkg.municipios.map(m=>[m.id,puntoRotulo(m.geom)])),x=ms.reduce((a,m)=>a+c.get(m)[0],0)/ms.length,y=ms.reduce((a,m)=>a+c.get(m)[1],0)/ms.length,d=p=>Math.hypot(c.get(p.sede)[0]-x,c.get(p.sede)[1]-y);
  return [...pkg.parques].sort((a,b)=>d(a)-d(b)).map(p=>p.id);
}
// Las de opciones fijas salen cada vez en otro orden: si no, se aprende la letra.
export function barajar(t,azar=Math.random){if(!t?.ops)return t;const o=crearSerie(t.ops,azar).cola;return {...t,opciones:o,correcta:o.indexOf(t.ops[0])}}
function munDe(pkg,lonlat){const m=pkg.municipios.find(m=>puntoEnGeom(lonlat,m.geom));return m?m.id:null}

export function aciertoMapa(tarjeta,idPulsado){return !!idPulsado&&(tarjeta.ok||[]).includes(idPulsado)}

// 25/12: casi todo se contesta tocando el mapa. Una pregunta con una sola respuesta que está en el mapa se vuelve de mapa.
// hay(id) dice si ese río o esa sierra tiene trazado; si no, la pregunta se queda como estaba.
export function enMapa(t,by,hay=()=>true){
  if(!t||t.modo!=='pregunta')return t;
  const tipo=t.id.split(':')[0],R=t.resaltar||[];
  const solo=(tipo==='rio-mun'||tipo==='via-rec')&&t.r[0].items.length===1?t.r[0].items[0].mun:null;
  const id=solo||{'emb-mun':R[1],'emb-rio':R[1],'pic-sie':R[0],'arr-des':R.length===1?R[0]:null,'rio-emb':R.length===2&&t.r[0].items?.length===1?R[1]:null}[tipo],e=id&&by.get(id);
  if(!e||!['comarca','municipio','rio','embalse','sierra'].includes(e.cat)||!hay(id))return t;
  return {...t,modo:'mapa',capa:e.cat,ok:e.cat==='comarca'?e.municipios:[id],marca:[id],nota:(t.r||[]).filter(b=>b.k==='nota').map(b=>b.v).join(' ')};
}
// Lo que se contesta tocando varias cosas. orden: true, un recorrido (río, carretera, arroyo: primero adónde va y luego por dónde pasa);
// false, un conjunto (las carreteras de un municipio, los embalses de un río). null = no es ninguno de los dos.
export function recorridoDe(t,hay=()=>true){
  if(t?.modo!=='pregunta')return null;const tipo=t.id.split(':')[0],b=t.r[0],R=t.resaltar||[];let ids=null,orden=true;
  if(tipo==='rio-mun'||tipo==='via-rec')ids=b.items.map(x=>x.mun);
  else if(tipo==='rio-com'||tipo==='via-com')ids=b.items;
  else if(tipo==='arr-des')ids=R;
  else if(tipo==='mun-via'){ids=R.slice(1);orden=false}
  else if(tipo==='rio-emb'&&R.length-1===b.items.length){ids=R.slice(1);orden=false}
  return ids&&ids.length>1&&ids.every(hay)?{ids,orden}:null;
}
// Un toque: r={ids,orden,i,intento,fallos}. Al segundo fallo en el mismo paso se enseña y se sigue.
export function tocarPaso(r,id){
  let ids=r.ids;const j=ids.indexOf(id,r.i);
  if(r.orden===false&&j>r.i){ids=[...ids];[ids[r.i],ids[j]]=[ids[j],ids[r.i]]}
  if(id===ids[r.i])return {r:{...r,ids,i:r.i+1,intento:0},que:'bien'};
  if(ids.slice(0,r.i).includes(id))return {r,que:'antes'};
  const fallos=r.fallos+(r.intento&&!r.elige?0:1);
  if(r.intento&&!r.elige&&!r.cad)return {r:{...r,i:r.i+1,intento:0,fallos},que:'enseña'};
  return {r:{...r,intento:1,fallos},que:j>r.i?'despues':'mal'};
}
export const notaRecorrido=fallos=>fallos===0?'good':fallos===1?'hard':'again';
// Primero con ayuda y luego de memoria (como los niveles de las tarjetas largas): con ayuda, si es nueva, si se acaba de fallar o si su plazo aún no llega a 3 días.
export const conAyuda=c=>!c||c.phase==='new'||c.lastGrade==='again'||(Number(c.nominalInterval)||0)<3;
// 25/12 (Pedro: «una lista larga de nombres, estudiarlo así es imposible»): un recorrido nunca se enseña ni se pregunta como lista.
// La primera vez se pasea por el mapa; luego sube con el plazo de la tarjeta: 1, en cadena («después de X, ¿cuál?»);
// 2 (desde 3 días), tocarlos en orden con el río o la carretera a la vista; 3 (desde 8 días), sin nada.
export const nivelRecorrido=c=>conAyuda(c)?1:(Number(c.nominalInterval)||0)<8?2:3;
// Etapas de un recorrido largo: de 3 a 5 seguidos, cortando si se puede donde cambia la comarca, y nunca uno suelto al final.
export function etapas(items,munCom){
  const E=[];for(const it of items){const e=E.at(-1);if(!e||e.length===5||(e.length>=3&&munCom.get(e.at(-1).mun)!==munCom.get(it.mun)))E.push([it]);else e.push(it)}
  if(E.length>1&&E.at(-1).length<3){const u=E.pop();const todo=[...E.pop(),...u];if(todo.length<=5)E.push(todo);else{const m=Math.ceil(todo.length/2);E.push(todo.slice(0,m),todo.slice(m))}}
  return E;
}
// Altitud con ayuda: cuatro cifras de picos de verdad, antes las de su sierra, su municipio o el que lleva un nombre parecido.
export function altitudEnOpciones(t,by,picos,azar=Math.random){
  if(!t||!t.id.startsWith('pic-alt:'))return t;const p=by.get(t.ent),vistas=new Set([p.altitud]),cerca=[];
  const pto=q=>(p.confundir?.con===q.id||q.confundir?.con===p.id?0:p.sierra&&q.sierra===p.sierra?1:q.municipios.some(m=>p.municipios.includes(m))?2:3);
  for(const q of picos.filter(q=>q.id!==p.id&&Math.abs(q.altitud-p.altitud)>=10).sort((a,b)=>pto(a)-pto(b)||Math.abs(a.altitud-p.altitud)-Math.abs(b.altitud-p.altitud))){if(cerca.length===3)break;if(!vistas.has(q.altitud)){vistas.add(q.altitud);cerca.push(q)}}
  const de=crearSerie([p.id,...cerca.map(q=>q.id)],azar).cola;
  return {...t,modo:'test',opciones:de.map(id=>`${by.get(id).altitud} m`),de,correcta:de.indexOf(p.id)};
}
// Un municipio nuevo se busca primero dentro de su comarca; cuando el plazo llega a 3 días, en toda la provincia.
export function comarcaAyuda(t,by,ayuda){const c=ayuda&&t?.modo==='mapa'&&t.capa==='municipio'&&t.comarcas.length===1?t.comarcas[0]:null;return c&&by.get(c).municipios.length>1?c:null}
// El apellido del nombre dice la comarca: «de la Jara», «de la Sagra»… De cada uno, la comarca de la mayoría y los que se salen.
export function apellidos(pkg){
  const g=new Map();for(const m of pkg.municipios){const a=/ (de|del) .+$/.exec(m.nombre)?.[0].trim();if(a)g.set(a,[...(g.get(a)||[]),m])}
  return [...g].map(([a,ms])=>{const n=new Map();for(const m of ms)n.set(m.comarca,(n.get(m.comarca)||0)+1);const [com,k]=[...n].sort((x,y)=>y[1]-x[1])[0];
    return {a,com,ids:ms.filter(m=>m.comarca===com).map(m=>m.id),fuera:ms.filter(m=>m.comarca!==com).map(m=>m.id),k}}).filter(x=>x.k>1&&x.k>x.fuera.length).sort((x,y)=>x.fuera.length-y.fuera.length||y.k-x.k);
}
// Nombres que se confunden al leerlos deprisa: se estudian juntos.
export const PARECIDOS=[['Yuncos','Yuncler','Yunclillos'],['Los Navalmorales','Los Navalucillos','Navalmoralejo'],['Camarena','Camarenilla','Carmena'],['Escalona','Escalonilla'],['Torrijos','Torrico'],['Calera y Chozas','Caleruela'],['Villaseca de la Sagra','Villasequilla'],['Villaminaya','Villamuelas'],['Villanueva de Alcardete','Villanueva de Bogas'],['Aldeanueva de Barbarroya','Aldeanueva de San Bartolomé'],['Cabañas de la Sagra','Cabañas de Yepes'],['San Martín de Pusa','San Martín de Montalbán'],['Santa Cruz de la Zarza','Santa Cruz del Retamar'],['San Pablo de los Montes','San Román de los Montes'],['La Puebla de Montalbán','La Puebla de Almoradiel','La Pueblanueva'],['Las Ventas con Peña Aguilera','Las Ventas de Retamosa','Las Ventas de San Julián'],['Cobeja','Cobisa'],['Mascaraque','Manzaneque'],['Burujón','Burguillos de Toledo']];
// «A 34 km al noreste»: dónde queda lo bueno respecto a lo que se ha tocado. Puntos [lon,lat].
export function rumbo([x0,y0],[x1,y1]){
  const dx=(x1-x0)*C*111.32,dy=(y1-y0)*111.32,km=Math.round(Math.hypot(dx,dy));if(km<1)return '';
  return `${km} km al ${['este','noreste','norte','noroeste','oeste','suroeste','sur','sureste'][(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8]}`;
}
// Municipios que se tocan: comparten vértices del contorno. Cada uno, con sus vecinos de más a menos frontera.
export function vecindad(pkg){
  const por=new Map(),V=new Map(pkg.municipios.map(m=>[m.id,new Map()]));
  for(const m of pkg.municipios)for(const poly of m.geom)for(const r of poly)for(const q of r){const k=q.join();if(!por.has(k))por.set(k,new Set());por.get(k).add(m.id)}
  for(const s of por.values())for(const a of s)for(const b of s)if(a!==b)V.get(a).set(b,(V.get(a).get(b)||0)+1);
  return new Map([...V].map(([id,x])=>[id,[...x].sort((a,b)=>b[1]-a[1]).map(y=>y[0])]));
}
// Al acertar en el mapa, el aviso recuerda otro dato de lo mismo (la comarca, el río, la altitud): se repasa sin otra tarjeta.
export function datoDe(t,by){
  const e=by.get(t.ent),n=id=>by.get(id)?.nombre,tipo=t.id.split(':')[0];if(!e)return '';
  if(tipo==='mun-loc')return by.get(e.comarca).municipios.length>1?n(e.comarca):'';
  if(tipo==='emb-loc')return n(e.rio)||'';
  if(tipo==='pic-mun')return [n(e.sierra),`${e.altitud} m`].filter(Boolean).join(' · ');
  if(tipo==='pic-sie')return `${e.altitud} m`;
  if(tipo==='via-loc')return e.sentido||'';
  if(tipo==='rio-loc'){for(const [k,m] of [['afluentes_der',' por la derecha'],['afluentes_izq',' por la izquierda'],['afluentes','']])for(const r of by.values())if(r.cat==='rio'&&r[k]?.includes(e.corto))return `Afluente del ${r.corto}${m}`}
  return '';
}
// Examen: preguntas de texto con cuatro opciones, como las de verdad, hechas con los datos del mapa y solo de lo ya visto.
// Fuera lo que daría dos respuestas buenas: nombres repetidos, altitudes a menos de 10 m, picos en varios municipios.
// Como el primer cuestionario de 2026: 22 preguntas, cada fallo quita un tercio y se aprueba con la mitad.
export const EXAMEN_N=22;
export const notaExamen=(n,fallos)=>Math.max(0,n-fallos-fallos/3);
export function crearExamen(pkg,vistas,n=EXAMEN_N,azar=Math.random){
  const {by,nom,enMun}=indexar(pkg),mez=xs=>crearSerie(xs,azar).cola,V=vecindad(pkg),una=xs=>{const c=new Map();for(const x of xs)c.set(x.nombre,(c.get(x.nombre)||0)+1);return xs.filter(x=>c.get(x.nombre)===1&&vistas.has(x.id))};
  const P=(id,q,bien,mal,ver,capa)=>{const m=[...new Set(mal)].filter(x=>x&&x!==bien).slice(0,3);if(m.length<3)return null;const ops=mez([bien,...m]);return {id,q,ops,ok:ops.indexOf(bien),ver,capa}};
  const coms=pkg.comarcas.map(c=>c.nombre),rios=pkg.rios.map(x=>x.nombre),muns=pkg.municipios.map(m=>m.nombre),min=x=>x.replace(/^(Río|Embalse|Laguna|Arroyo|Navazo)/,w=>w.toLowerCase());
  const cerca=ms=>ms.flatMap(m=>V.get(m)||[]).filter(m=>!ms.includes(m));
  const G=[
    una(pkg.municipios).map(m=>()=>P(m.id,`¿A qué comarca pertenece ${m.nombre}?`,nom(m.comarca),[...mez(V.get(m.id).map(x=>nom(by.get(x).comarca))),...mez(coms)],[m.id],'municipio')),
    una(pkg.embalses).filter(e=>e.rio&&!e.nombre.includes(by.get(e.rio).corto)).map(e=>()=>P(e.id,`¿En qué río está ${elEmbalse(e)}?`,nom(e.rio),mez(rios),[e.id,e.rio],'embalse')),
    una(pkg.picos).map(p=>()=>{const c=pkg.picos.filter(q=>Math.abs(q.altitud-p.altitud)>=10).sort((a,b)=>(b.sierra===p.sierra)-(a.sierra===p.sierra)||Math.abs(a.altitud-p.altitud)-Math.abs(b.altitud-p.altitud)).map(q=>q.altitud+' m');return P(p.id,`¿Qué altitud tiene ${p.nombre}?`,p.altitud+' m',c,p.municipios,'municipio')}),
    una(pkg.picos).filter(p=>p.sierra).map(p=>()=>P(p.id,`¿A qué sierra pertenece ${p.nombre}?`,nom(p.sierra),mez(pkg.sierras.map(x=>x.nombre)),[p.sierra],'sierra')),
    una(pkg.picos).filter(p=>p.municipios.length===1).map(p=>()=>P(p.id,`¿En qué término municipal está ${p.nombre}?`,nom(p.municipios[0]),mez(cerca(p.municipios)).map(nom),p.municipios,'municipio')),
    una(pkg.lagunas).map(l=>()=>P(l.id,`¿En qué municipio está ${laLaguna(l)}?`,nom(l.municipio),[...mez(pkg.lagunas.map(x=>nom(x.municipio))),...mez(muns)],[l.municipio],'municipio')),
    una(pkg.arroyos).filter(a=>a.destino&&by.get(a.destino).cat==='rio').map(a=>()=>P(a.id,`¿A qué río va el ${min(a.nombre)}?`,nom(a.destino),mez(rios),[a.destino,...a.municipios],'rio')),
    ...[[pkg.rios,x=>x.municipios,'el ','rio'],[pkg.carreteras,x=>(x.recorrido||[]).filter(y=>y.mun).map(y=>y.mun),'la ','via']].map(([xs,de,art,capa])=>una(xs).filter(x=>new Set(de(x)).size>2).map(x=>()=>{
      const ms=[...new Set(de(x))],no=mez(cerca(ms).filter(m=>!(enMun.get(m)||[]).includes(x.id)))[0],ops=no&&mez([no,...mez(ms).slice(0,3)]);return ops?{id:x.id,q:`¿Por cuál de estos municipios no pasa ${art}${min(x.nombre)}?`,ops:ops.map(nom),ok:ops.indexOf(no),ver:[x.id,...ops],capa,no}:null})),
  ].map(mez);
  // un poco de cada tema, y de cada cosa una sola pregunta
  // la tarjeta que pregunta lo mismo: si se falla en el examen, vuelve hoy
  const carta=x=>{const c=by.get(x.id).cat;return c==='municipio'?['mun-loc:'+x.id]:c==='embalse'?['emb-rio:'+x.id]:c==='laguna'?['lag-mun:'+x.id]:c==='arroyo'?['arr-des:'+x.id]:c==='pico'?[(/altitud/.test(x.q)?'pic-alt:':/sierra/.test(x.q)?'pic-sie:':'pic-mun:')+x.id]:['','1','2','3','4','5','6'].map(k=>(c==='rio'?'rio-mun:':'via-rec:')+x.id+(k&&':'+k))};
  if(pkg.parques){
    const deMun=new Map();for(const p of pkg.parques)for(const m of p.municipios)deMun.set(m,[...(deMun.get(m)||[]),p.id]);
    const sabe=pkg.parques.every(p=>vistas.has(p.id)),fija=(x,o)=>x&&{...x,...o};
    G.push(mez(una(pkg.municipios).filter(m=>sabe&&deMun.get(m.id)?.length===1).map(m=>()=>{const p=deMun.get(m.id)[0];return fija(P(m.id,`¿A qué parque corresponde ${m.nombre}?`,nom(p),parquesCerca(pkg,[m.id]).map(nom),[m.id,p],'parque'),{cartas:['mun-par:'+m.id,'com-par:'+m.comarca]})})),
      mez(pkg.consorcio.preguntas.filter(q=>vistas.has(q.id)).map(q=>()=>fija(P(q.id,q.q,q.ops[0],q.ops.slice(1),q.ver||[],'municipio'),{cartas:['con:'+q.id]}))),
      mez(una(pkg.embalses).filter(e=>e.municipio).map(e=>()=>fija(P(e.id,`¿En qué municipio está ${elEmbalse(e)}?`,nom(e.municipio),mez(cerca([e.municipio])).map(nom),[e.id,e.municipio],'municipio'),{cartas:['emb-mun:'+e.id,'emb-ent:'+e.id]}))));
  }
  const E=[],ya=new Set();for(let i=0;E.length<n&&G.some(g=>i<g.length);i++)for(const g of G){const x=E.length<n&&g[i]?.();if(x&&!ya.has(x.id)){ya.add(x.id);E.push({...x,cartas:x.cartas||carta(x)})}}
  return mez(E);
}
// Lo que más se falla, para señalarlo seguido: fallado la última vez, o dos fallos o más sin llegar a verde. De más a menos fallos,
// y detrás de cada uno, lo que se toca por error en su lugar (se confunden: hay que verlos juntos).
export function loQueFallas(s,by,max=15){
  const conf=new Map();for(const e of s.log||[])if(e.x)conf.set(e.id+'|'+e.x,(conf.get(e.id+'|'+e.x)||0)+1);
  const L=Object.entries(s.cartas).filter(([id,c])=>/^(com|mun|rio|emb|sie|via)-loc:/.test(id)&&by.has(entidad(id))&&(c.lastGrade==='again'||(c.totalAgain||0)>1&&!casiMadura(c,16))).sort((a,b)=>(b[1].totalAgain||0)-(a[1].totalAgain||0));
  const r=[];for(const [id] of L){const e=entidad(id),x=[...conf].filter(([k])=>k.startsWith(id+'|')).sort((a,b)=>b[1]-a[1])[0]?.[0].split('|')[1];
    for(const y of [e,x])if(y&&by.get(y)?.cat===by.get(e).cat&&!r.includes(y)&&r.length<max)r.push(y)}
  return r;
}
// Lo señalado hoy, para darle una vuelta al acabar.
export function loDeHoy(s,by,ahora=Date.now()){const hoy=localDayKey(ahora);return [...new Set((s.log||[]).filter(e=>/^(com|mun|rio|emb|sie|via)-loc:/.test(e.id)&&localDayKey(e.t)===hoy).map(e=>entidad(e.id)))].filter(id=>by.has(id))}
// Series «Señálalos»: nada más que tocar el mapa. No cuentan para los repasos. Al segundo fallo se enseña y hay que tocarlo.
export function crearSerie(ids,azar=Math.random){const cola=[...ids];for(let i=cola.length-1;i>0;i--){const j=Math.floor(azar()*(i+1));[cola[i],cola[j]]=[cola[j],cola[i]]}
  return {cola,total:cola.length,intento:0,limpias:[],falladas:[]}}
export function tocarSerie(s,ok){
  const id=s.cola[0];if(!id)return s;
  if(!ok)return {...s,intento:s.intento+1};
  return {...s,cola:s.cola.slice(1),intento:0,...(s.intento?{falladas:[...s.falladas,id]}:{limpias:[...s.limpias,id]})};
}
const plano=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// Buscador: sin tildes ni mayúsculas; primero lo que empieza por lo escrito, luego una palabra que empiece, luego lo que lo contiene.
export function buscarEn(entidades,q,max=8){
  const b=plano(q).trim();if(!b)return [];
  const nota=e=>{const n=plano(e.nombre),c=e.corto?plano(e.corto):'';return n===b||c===b?0:n.startsWith(b)||c.startsWith(b)?1:n.split(/[ -]/).some(w=>w.startsWith(b))?2:n.includes(b)?3:9};
  return entidades.filter(e=>e.cat!=='nudo').map(e=>[nota(e),e]).filter(x=>x[0]<9).sort((a,b)=>a[0]-b[0]||a[1].nombre.length-b[1].nombre.length).slice(0,max).map(x=>x[1]);
}
// Cómo llevas un municipio (señalarlo en el mapa): '' sin ver, 'mal' fallado, 'va' en marcha, 'bien' en verde.
export function saberMunicipio(s,id){const c=s.cartas['mun-loc:'+id];return !c?'':c.lastGrade==='again'?'mal':casiMadura(c,16)?'bien':'va'}

// ---------- Estado de repaso (local, aislado por usuario y por oposición) ----------
export function estadoVacio(){return {v:1,cartas:{},log:[],nuevas:{dia:'',n:0}}}
export function cargarEstado(usuario){
  try{const s=JSON.parse(localStorage.getItem(claveEstado(usuario))||'null');if(s&&s.v===1&&s.cartas)return s}catch(e){}
  return estadoVacio();
}
export function guardarEstado(usuario,s){try{localStorage.setItem(claveEstado(usuario),JSON.stringify(s));return true}catch(e){return false}}
export function claveEstado(usuario){return 'bm-toledo-territorio-'+String(usuario||'anon').toLowerCase().replace(/[^a-z0-9ñáéíóúü_-]+/g,'_')}

// Una tarjeta está «disponible» como nueva si su comarca ya se reconoce (ruta de más a menos).
function comarcaSabida(s,comId){const c=s.cartas['com-loc:'+comId];return !!c&&(c.totalGood||0)+(c.totalHard||0)>0&&c.lastGrade!=='again'}
// 10/12 (usuario): las tarjetas de altitud de los picos se mezclan desde el principio (son datos, no dependen del mapa).
export const esAltitud=t=>t.id.startsWith('pic-alt:');
export const ALTITUD_DIA=3; // 25/12 (Pedro): 3 nuevas de altitud al día, repartidas entre las nuevas; eran 2 hasta que hubo 179 picos
export function disponible(t,s){
  if(t.nivel===1||esAltitud(t))return true;
  const l1=['com-loc:','com-nom:'];
  if(t.nivel===2)return t.comarcas.every(c=>comarcaSabida(s,c));
  // niveles 3–5: tras ver todas las comarcas y, si toca una comarca, que no se esté fallando su localización
  const vistas=Object.keys(s.cartas).filter(k=>l1.some(p=>k.startsWith(p))).length;
  if(vistas<20)return false;
  return !t.comarcas.some(c=>s.cartas['com-loc:'+c]?.lastGrade==='again');
}
// Siguiente tarjeta: primero los repasos vencidos; después nuevas por la ruta (nivel más bajo disponible).
// Orden de las nuevas dentro de cada nivel: por comarca (primero las que ya se han aprendido, en el orden en que se aprendieron)
// y, dentro de la comarca, por tipo de ejercicio (primero localizar, después relacionar).
const ORDEN_TIPO=['com-cuantas','com-loc','com-nom','mun-loc','rio-loc','rio-mun','rio-emb','emb-loc','emb-rio','emb-mun','emb-ent','canal-castrejon','sie-loc','sie-pic','pic-alt','pic-mun','pue','pic-par','lag-mun','mun-lag','rio-com','rio-afl','pic-sie','arr-des','via-loc','via-rec','via-com','via-nud','mun-via','par-loc','com-par','mun-par','con','exa'];
export function rangoComarcas(s){
  const vistas=Object.entries(s.cartas).filter(([k])=>k.startsWith('com-loc:')).sort((a,b)=>(a[1].firstAnsweredAt||0)-(b[1].firstAnsweredAt||0)).map(([k])=>k.slice(8));
  return new Map(vistas.map((c,i)=>[c,i]));
}
// (9/12) Tres cambios pedidos por el usuario:
// - «Otra vez» no hace esperar 15 minutos: lo fallado va a una COLA al final (después de los repasos y las nuevas), y se
//   sacan de una en una empezando por las que peor te sabes (más fallos hoy, luego más fallos en total).
// - Las tarjetas hermanas (la misma comarca, río… preguntada de otra forma: «señala Torrijos» y «¿qué comarca es esta?»)
//   no salen seguidas: una nueva espera a otro día si su hermana ya salió hoy, y un repaso no sigue a su hermana.
// - Al acabar las nuevas del día se puede seguir con más (s.nuevas.extra).
export const entidad=id=>String(id).split(':')[1]||String(id);
export function enCola(c,ahora=Date.now()){return !!c&&c.dueKind==='short'&&(c.phase==='learning'||c.phase==='relearning')&&(Number(c.dueAt)||0)-(Number(c.lastAnsweredAt)||0)<=3600e3&&localDayKey(c.dueAt)<=localDayKey(ahora);}
export function colaFallos(tarjetas,s,ahora=Date.now()){
  const hoy=localDayKey(ahora),fallosHoy=new Map();for(const e of s.log||[])if(e.nota==='again'&&localDayKey(e.t)===hoy)fallosHoy.set(e.id,(fallosHoy.get(e.id)||0)+1);
  return tarjetas.filter(t=>enCola(s.cartas[t.id],ahora)).sort((a,b)=>(fallosHoy.get(b.id)||0)-(fallosHoy.get(a.id)||0)||(s.cartas[b.id].totalAgain||0)-(s.cartas[a.id].totalAgain||0)||(s.cartas[a.id].lastAnsweredAt||0)-(s.cartas[b.id].lastAnsweredAt||0));
}
// La que se acaba de responder no se repite… salvo que sea lo único que queda: si no, decía «Al día» con una fallada pendiente (25/12).
export function siguiente(tarjetas,s,o={}){const r=elegirSiguiente(tarjetas,s,o);return o.excluir&&(r.tipo==='fin'||r.tipo==='limite')?elegirSiguiente(tarjetas,s,{...o,excluir:null}):r}
function elegirSiguiente(tarjetas,s,{ahora=Date.now(),nivel=0,comarca=null,limite=NUEVAS_POR_DIA,excluir=null,soloCola=false,lecciones=null}={}){
  const filtro=t=>(!nivel||t.nivel===nivel)&&(!comarca||t.comarcas.includes(comarca))&&t.id!==excluir;
  const ultima=excluir?entidad(excluir):null,hoy=localDayKey(ahora);
  const cola=()=>{const q=colaFallos(tarjetas.filter(filtro),s,ahora);if(!q.length)return null;return q.find(t=>entidad(t.id)!==ultima)||q[0];};
  if(soloCola){const t=cola();return t?{tarjeta:t,tipo:'cola'}:{tarjeta:null,tipo:'fin'};}
  // Los repasos se mezclan: si se puede, no sale dos veces seguidas el mismo tipo de pregunta (lo mezclado se retiene mejor).
  const tipoU=excluir?excluir.split(':')[0]:'';let venc=null,vencT=null,vencH=null;
  for(const t of tarjetas){
    const c=s.cartas[t.id];if(!c||!filtro(t)||c.dueAt>ahora||enCola(c,ahora))continue;
    if(ultima&&entidad(t.id)===ultima){if(!vencH||c.dueAt<s.cartas[vencH.id].dueAt)vencH=t;continue;}
    if(t.id.split(':')[0]===tipoU){if(!vencT||c.dueAt<s.cartas[vencT.id].dueAt)vencT=t;continue}
    if(!venc||c.dueAt<s.cartas[venc.id].dueAt)venc=t;
  }
  if(venc||vencT||vencH)return {tarjeta:venc||vencT||vencH,tipo:'repaso'};
  const usadas=s.nuevas?.dia===hoy?s.nuevas.n:0,extra=s.nuevas?.dia===hoy?(Number(s.nuevas.extra)||0):0;
  if(usadas<limite+extra){
    const vistasHoy=new Set();for(const e of s.log||[])if(localDayKey(e.t)===hoy)vistasHoy.add(entidad(e.id));
    const rc=rangoComarcas(s),clave=t=>[t.nivel,t.comarcas.length?Math.min(...t.comarcas.map(c=>rc.has(c)?rc.get(c):50)):60,(i=>i<0?99:i)(ORDEN_TIPO.indexOf(t.id.split(':')[0]))];
    const mejor=(lista)=>{let nueva=null,kn=null;for(const t of lista){const k=clave(t);if(!nueva||k[0]<kn[0]||(k[0]===kn[0]&&(k[1]<kn[1]||(k[1]===kn[1]&&k[2]<kn[2])))){nueva=t;kn=k}}return nueva;};
    const libres=tarjetas.filter(t=>!s.cartas[t.id]&&filtro(t)&&(nivel||disponible(t,s)));
    if(lecciones&&!nivel&&!comarca){
      const altHoyL=tarjetas.filter(t=>esAltitud(t)&&s.cartas[t.id]?.firstAnsweredAt&&localDayKey(s.cartas[t.id].firstAnsweredAt)===hoy).length;
      const huecoL=Math.max(1,Math.floor((limite+extra)/(ALTITUD_DIA+1)));
      if(altHoyL<ALTITUD_DIA&&usadas>=huecoL*(altHoyL+1)-1){const a=mejor(tarjetas.filter(t=>esAltitud(t)&&!s.cartas[t.id]&&t.id!==excluir));if(a)return {tarjeta:a,tipo:'nueva'};}
      const l=leccionActual(lecciones,s);
      if(l){
        const porId=new Map(tarjetas.map(t=>[t.id,t]));
        const nuevasL=l.tarjetas.filter(id=>!s.cartas[id]&&id!==excluir).map(id=>porId.get(id)).filter(Boolean);
        if(nuevasL.length&&!s.lp?.[l.id]&&!l.tarjetas.some(id=>s.cartas[id]))return {tarjeta:null,tipo:'mira',leccion:l};
        const fresca=nuevasL.find(t=>!vistasHoy.has(entidad(t.id)));if(fresca)return {tarjeta:fresca,tipo:'nueva',leccion:l};
        const t=cola();if(t)return {tarjeta:t,tipo:'cola'};
        if(nuevasL[0])return {tarjeta:nuevasL[0],tipo:'nueva',leccion:l};
        // bloque sin nuevas pero con tarjetas por acertar que aún no están en la cola (p. ej. falladas otro día): se repasan ya
        const pend=l.tarjetas.find(id=>id!==excluir&&!acertada(s.cartas[id]));if(pend&&porId.get(pend))return {tarjeta:porId.get(pend),tipo:'cola',leccion:l};
      }
      const t=cola();if(t)return {tarjeta:t,tipo:'cola'};
      return {tarjeta:null,tipo:'fin'};
    }
    const frescas=libres.filter(t=>!vistasHoy.has(entidad(t.id)));
    const altHoy=nivel?0:tarjetas.filter(t=>esAltitud(t)&&s.cartas[t.id]?.firstAnsweredAt&&localDayKey(s.cartas[t.id].firstAnsweredAt)===hoy).length;
    const hueco=Math.max(1,Math.floor((limite+extra)/(ALTITUD_DIA+1))); // con 20 al día, una de cada cinco nuevas
    const quedanOtras=frescas.some(t=>!esAltitud(t));
    const tocaAltitud=!nivel&&altHoy<ALTITUD_DIA&&(usadas>=hueco*(altHoy+1)-1||!quedanOtras);
    const nueva=(tocaAltitud&&mejor(frescas.filter(esAltitud)))||mejor(frescas.filter(t=>nivel||!esAltitud(t)))||null;
    if(nueva)return {tarjeta:nueva,tipo:'nueva'};
    const t=cola();if(t)return {tarjeta:t,tipo:'cola'};
    const hermana=mejor(libres);if(hermana)return {tarjeta:hermana,tipo:'nueva'};
    return {tarjeta:null,tipo:'fin'};
  }
  const t=cola();if(t)return {tarjeta:t,tipo:'cola'};
  return {tarjeta:null,tipo:'limite'};
}
// Contador como el de Monkey (10/12): azul = nuevas que quedan hoy, rojo = falladas y repasos aún por afianzar, verde = repasos ya casi sabidos
// (más del 70 % del plazo máximo, la misma regla que Monkey; Pedro, 30/12: «cómo pueden ser ya verdes si las empecé hace 2 días»).
// «hechas» = tarjetas distintas respondidas hoy (para la barra de progreso).
export function contador(tarjetas,s,{ahora=Date.now(),limite=NUEVAS_POR_DIA}={}){
  const hoy=localDayKey(ahora);let fallos=0,repasos=0;
  for(const t of tarjetas){const c=s.cartas[t.id];if(!c)continue;if(enCola(c,ahora))fallos++;else if(c.dueAt<=ahora){if(casiMadura(c,16))repasos++;else fallos++}}
  const usadas=s.nuevas?.dia===hoy?s.nuevas.n:0,extra=s.nuevas?.dia===hoy?(Number(s.nuevas.extra)||0):0;
  const libres=tarjetas.filter(t=>!s.cartas[t.id]&&disponible(t,s)).length;
  const hechas=new Set();for(const e of s.log||[])if(localDayKey(e.t)===hoy)hechas.add(e.id);
  return {nuevas:Math.max(0,Math.min(libres,limite+extra-usadas)),fallos,repasos,hechas:hechas.size};
}
// ---------- Ruta por bloques (10/12) ----------
// Usuario: «preguntas sin enseñar + demasiados de golpe de una nueva comarca; tampoco sé cómo estudiar las carreteras o los ríos».
// Las tarjetas nuevas salen por bloques pequeños. Antes de cada bloque, una pantalla «mira» enseña en el mapa lo que se va a
// preguntar; el bloque siguiente no sale hasta que todas las del bloque se han acertado (última respuesta distinta de «Otra vez»).
// Orden: comarcas (2 bloques) → municipios comarca a comarca en bloques de 5 vecinos + repaso de la comarca → ríos uno a uno
// (con sus embalses) → sierras una a una (con sus picos) → lagunas → arroyos → carreteras una a una → tipo examen.
// Las de altitud van aparte (ALTITUD_DIA).
const TAM_BLOQUE=5;
export function crearLecciones(pkg,tarjetas){
  const ix=indexar(pkg),L=[],usadas=new Set(),porId=new Map(tarjetas.map(t=>[t.id,t]));
  const coge=ids=>[...new Set(ids)].filter(id=>porId.has(id)&&!usadas.has(id)&&!esAltitud(porId.get(id))).map(id=>(usadas.add(id),id));
  const lec=(o,ids)=>{const ts=coge(ids);if(ts.length)L.push({...o,tarjetas:ts});};
  const deTipo=(pref,filtro=()=>true)=>tarjetas.filter(t=>t.id.startsWith(pref)&&filtro(t)).map(t=>t.id);
  const pto=new Map(pkg.municipios.map(m=>[m.id,puntoRotulo(m.geom)]));
  const cCom=new Map(pkg.comarcas.map(c=>{const ps=c.municipios.map(id=>pto.get(id));return [c.id,[ps.reduce((a,p)=>a+p[0],0)/ps.length,ps.reduce((a,p)=>a+p[1],0)/ps.length]]}));
  const d2=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2;
  // 1 · comarcas, de oeste a este, en dos bloques
  const coms=[...pkg.comarcas].sort((a,b)=>cCom.get(a.id)[0]-cCom.get(b.id)[0]);
  const mitad=Math.ceil(coms.length/2);
  [coms.slice(0,mitad),coms.slice(mitad)].forEach((cs,i)=>lec({id:'L-com-'+(i+1),grupo:'Comarcas',titulo:`Comarcas ${i?'del este':'del oeste'}`,n:i+1,de:2,mira:{tipo:'com',ids:cs.map(c=>c.id)}},cs.flatMap(c=>['com-loc:'+c.id,'com-nom:'+c.id])));
  lec({id:'L-com-todas',grupo:'Comarcas',titulo:'Las 10 comarcas',mira:{tipo:'com',ids:coms.map(c=>c.id),todas:true}},['com-cuantas']);
  // 2 · municipios por comarca: primero las de un municipio; después de oeste a este. Bloques de 5 vecinos.
  const unicas=coms.filter(c=>c.municipios.length===1),resto=coms.filter(c=>c.municipios.length>1);
  if(unicas.length)lec({id:'L-mun-unicas',grupo:'Municipios',titulo:unicas.map(c=>c.nombre).join(' y '),mira:{tipo:'mun',com:null,ids:unicas.flatMap(c=>c.municipios)}},unicas.flatMap(c=>c.municipios.map(m=>'mun-loc:'+m)));
  for(const c of resto){
    const libres=new Set(c.municipios),nb=Math.ceil(c.municipios.length/TAM_BLOQUE),bloques=[];
    for(let b=0;b<nb;b++){const tam=Math.ceil(libres.size/(nb-b));
      let semilla=[...libres].sort((x,y)=>pto.get(x)[0]-pto.get(y)[0])[0];const blk=[semilla];libres.delete(semilla);
      while(blk.length<tam&&libres.size){const cx=[blk.reduce((a,m)=>a+pto.get(m)[0],0)/blk.length,blk.reduce((a,m)=>a+pto.get(m)[1],0)/blk.length];
        const sig=[...libres].sort((x,y)=>d2(pto.get(x),cx)-d2(pto.get(y),cx))[0];blk.push(sig);libres.delete(sig)}
      bloques.push(blk)}
    bloques.forEach((blk,i)=>lec({id:`L-mun-${c.id}-${i+1}`,grupo:'Municipios',titulo:c.nombre,com:c.id,n:i+1,de:bloques.length,mira:{tipo:'mun',com:c.id,ids:blk}},blk.map(m=>'mun-loc:'+m)));
  }
  // 2 bis · Tema 1: parques, su zona y sus medios
  if(pkg.parques){const g='Parques y medios',ps=pkg.parques.map(p=>p.id),reg=reglaParques(pkg);
    lec({id:'L-par',grupo:g,titulo:'Los 8 parques',mira:{tipo:'par',ids:ps}},ps.map(p=>'par-loc:'+p));
    lec({id:'L-par-com',grupo:g,titulo:'Qué parque lleva cada comarca',mira:{tipo:'tabla',cols:['Comarca','Parque'],filas:reg.map(x=>[{id:x.com},{id:x.par}])}},reg.map(x=>'com-par:'+x.com));
    for(const x of reg){const nb=Math.ceil(x.fuera.length/5),tam=Math.ceil(x.fuera.length/nb);for(let i=0;i<nb;i++){const tr=x.fuera.slice(i*tam,(i+1)*tam);
      lec({id:`L-par-${x.com}-${i+1}`,grupo:g,titulo:`${ix.nom(x.com)}, los que se salen`,n:i+1,de:nb,mira:{tipo:'tabla',cols:['Municipio','Parque'],filas:tr.map(m=>[{id:m.mun},{id:m.par}]),foco:tr.map(m=>m.mun)}},tr.map(m=>'mun-par:'+m.mun))}}
    for(const q of pkg.consorcio?.temas||[])lec({id:'L-con-'+q.id,grupo:g,titulo:q.titulo,mira:{tipo:'tabla',cols:q.cols,filas:q.filas,nota:q.nota}},pkg.consorcio.preguntas.filter(p=>p.g===q.id).map(p=>'con:'+p.id))}
  // 3 · ríos: el Tajo, sus afluentes (derecha, izquierda), el Guadiana y el resto; cada uno con sus embalses
  const orden=[],visto=new Set(),porCorto=n=>pkg.rios.find(r=>r.corto===n);
  const recorre=r=>{if(!r||visto.has(r.id))return;visto.add(r.id);orden.push(r);for(const n of [...(r.afluentes_der||[]),...(r.afluentes_izq||[]),...(r.afluentes||[])])recorre(porCorto(n))};
  recorre(pkg.rios.find(r=>r.id==='rio-tajo'));for(const r of [...pkg.rios].sort((a,b)=>(a.cuenca||'').localeCompare(b.cuenca||'')))recorre(r);
  const embDe=r=>pkg.embalses.filter(e=>e.rio===r.id);
  orden.forEach((r,i)=>{const base={grupo:'Ríos',titulo:r.nombre,n:i+1,de:orden.length},tr=trocear(r.municipios.map(x=>({mun:x})),ix.munCom);
    // un río largo (el Tajo) se aprende por trozos: sus tramos de dos en dos y, al final, los embalses y los afluentes
    if(tr.length>2)for(let k=0,d=0;k<tr.length;k+=2){const h=d+tr.slice(k,k+2).reduce((a,x)=>a+x.items.length,0);lec({...base,id:`L-rio-${r.id}-t${k/2+1}`,mira:{tipo:'rio',rio:r.id,desde:d,hasta:h}},[...(k?[]:['rio-loc:'+r.id]),`rio-mun:${r.id}:${k+1}`,`rio-mun:${r.id}:${k+2}`]);d=h}
    lec({...base,id:'L-rio-'+r.id,mira:tr.length>2?{tipo:'emb',ids:embDe(r).map(e=>e.id)}:{tipo:'rio',rio:r.id}},
    [...tarjetas.filter(t=>t.ent===r.id&&/^rio-(loc|mun)/.test(t.id)).map(t=>t.id),...embDe(r).flatMap(e=>tarjetas.filter(t=>t.ent===e.id).map(t=>t.id)),...(r.id==='rio-tajo'?['canal-castrejon']:[]),...tarjetas.filter(t=>t.ent===r.id).map(t=>t.id)])});
  const embSin=pkg.embalses.filter(e=>!e.rio);
  lec({id:'L-emb-otros',grupo:'Ríos',titulo:'Otros embalses',mira:{tipo:'emb',ids:embSin.map(e=>e.id)}},embSin.flatMap(e=>tarjetas.filter(t=>t.ent===e.id).map(t=>t.id)));
  // 4 · sierras una a una con sus picos (pico por pico: dónde está y de qué sierra es)
  const sies=[...pkg.sierras].sort((a,b)=>{const ca=cCom.get(ix.munCom.get(a.municipios[0]))||[9,9],cb=cCom.get(ix.munCom.get(b.municipios[0]))||[9,9];return ca[0]-cb[0]});
  sies.forEach((x,i)=>{const ps=pkg.picos.filter(p=>p.sierra===x.id).sort((a,b)=>b.altitud-a.altitud);
    // de 5 en 5 picos, como sus tarjetas «sie-pic»
    for(let k=0;k<Math.max(1,ps.length);k+=5){const tr=ps.slice(k,k+5),una=ps.length<=5;
      lec({id:'L-sie-'+x.id+(k?'-'+(k/5+1):''),grupo:'Sierras y picos',titulo:x.nombre+(k?', los más bajos':''),n:i+1,de:sies.length,mira:{tipo:'sie',sie:x.id,picos:tr.map(p=>p.id)}},[...(k?[]:['sie-loc:'+x.id]),...tr.flatMap(p=>['pic-mun:'+p.id,'pic-sie:'+p.id]),'sie-pic:'+x.id+(una?'':':'+(k/5+1))])}});
  // los que no son de ninguna sierra, por comarcas y de 5 en 5 vecinos
  for(const c of coms){const quedan=pkg.picos.filter(p=>!p.sierra&&ix.munCom.get(p.municipios[0])===c.id),sitio=p=>p.punto?proyectar(p.punto):proyectar(pto.get(p.municipios[0])),nb=Math.ceil(quedan.length/TAM_BLOQUE);
    for(let b=0;b<nb;b++){const tam=Math.ceil(quedan.length/(nb-b)),a=quedan.reduce((x,p)=>sitio(p)[0]<sitio(x)[0]?p:x),tr=quedan.sort((x,y)=>d2(sitio(x),sitio(a))-d2(sitio(y),sitio(a))).splice(0,tam);
      lec({id:`L-pic-${c.id}-${b+1}`,grupo:'Cerros y puertos',titulo:`Cerros de ${c.nombre}`,n:b+1,de:nb,mira:{tipo:'picos',ids:tr.map(p=>p.id)}},tr.map(p=>'pic-mun:'+p.id))}}
  lec({id:'L-pic-pares',grupo:'Sierras y picos',titulo:'No confundir',mira:{tipo:'pares'}},deTipo('pic-par:'));
  lec({id:'L-puertos',grupo:'Sierras y picos',titulo:'Puertos',mira:{tipo:'puertos'}},deTipo('pue:'));
  // 5 · lagunas por comarca
  for(const c of coms){const ls=pkg.lagunas.filter(l=>ix.munCom.get(l.municipio)===c.id);if(!ls.length)continue;
    const gs=[];for(const m of new Set(ls.map(l=>l.municipio))){const x=ls.filter(l=>l.municipio===m),u=gs.at(-1);if(u&&u.length+x.length<=6)u.push(...x);else gs.push(x)}
    gs.forEach((x,i)=>lec({id:'L-lag-'+c.id+(i?'-'+(i+1):''),grupo:'Lagunas',titulo:`Lagunas de ${c.nombre}`,n:i+1,de:gs.length,mira:{tipo:'lag',com:c.id,ids:x.map(l=>l.id)}},[...x.map(l=>'lag-mun:'+l.id),...[...new Set(x.map(l=>l.municipio))].map(m=>'mun-lag:'+m)]))}
  // 6 · arroyos por río o embalse de destino, de 6 en 6
  const dests=[...new Set(pkg.arroyos.map(a=>a.destino).filter(Boolean))];
  for(const d of dests){const as=pkg.arroyos.filter(a=>a.destino===d).sort((a,b)=>(a.cara||'').localeCompare(b.cara||''));const n=Math.ceil(as.length/6);
    for(let i=0;i<n;i++){const tr=as.slice(i*6,(i+1)*6);lec({id:`L-arr-${d}-${i+1}`,grupo:'Arroyos',titulo:`Arroyos al ${ix.by.get(d)?.cat==='embalse'?'':'río '}${ix.nom(d).replace(/^Río /,'')}`,n:i+1,de:n,mira:{tipo:'arr',dest:d,ids:tr.map(a=>a.id)}},tr.map(a=>'arr-des:'+a.id))}}
  lec({id:'L-arr-otros',grupo:'Arroyos',titulo:'Otros arroyos',mira:{tipo:'arr',dest:null,ids:pkg.arroyos.filter(a=>!a.destino).map(a=>a.id)}},pkg.arroyos.filter(a=>!a.destino).map(a=>'arr-des:'+a.id));
  // 7 · carreteras una a una (autovías, nacionales, autonómicas, locales); después, los municipios donde se cruzan
  const TIPO={autovia:0,autopista:1,nacional:2,autonomica:3,local:4,variante:5};
  const vias=[...pkg.carreteras].sort((a,b)=>(TIPO[a.tipo]??9)-(TIPO[b.tipo]??9));
  vias.forEach((v,i)=>lec({id:'L-via-'+v.id,grupo:'Carreteras',titulo:v.nombre,n:i+1,de:vias.length,mira:{tipo:'via',via:v.id}},tarjetas.filter(t=>t.ent===v.id&&!t.examen).map(t=>t.id).sort((a,b)=>['via-loc','via-rec','via-com','via-nud'].indexOf(a.split(':')[0])-['via-loc','via-rec','via-com','via-nud'].indexOf(b.split(':')[0]))));
  const cruces=deTipo('mun-via:');for(let i=0;i<cruces.length;i+=6)lec({id:'L-cruces-'+(i/6+1),grupo:'Carreteras',titulo:'Dónde se cruzan',n:i/6+1,de:Math.ceil(cruces.length/6),mira:{tipo:'cruces',ids:cruces.slice(i,i+6).map(id=>id.slice(8))}},cruces.slice(i,i+6));
  // 8 · preguntas tipo examen y lo que quede
  if(TERR_EXAMEN)lec({id:'L-examen',grupo:'Tipo examen',titulo:'Preguntas tipo examen',mira:{tipo:'examen'}},deTipo('exa:'));
  lec({id:'L-resto',grupo:'Repaso',titulo:'Repaso final',mira:{tipo:'resto'}},tarjetas.filter(t=>TERR_EXAMEN||!t.examen).map(t=>t.id));
  return L;
}
const acertada=c=>!!c&&!!c.lastGrade&&c.lastGrade!=='again';
export function leccionHecha(l,s){return l.tarjetas.every(id=>acertada(s.cartas[id]))}
// La lección en curso: la primera sin terminar entre las ya empezadas (vista o con tarjetas respondidas); si no hay, la
// primera sin terminar de la ruta. Así el progreso de antes de los bloques se aprovecha tal cual.
export function leccionActual(lecciones,s){
  const empezada=l=>!!s.lp?.[l.id]||l.tarjetas.some(id=>s.cartas[id]);
  return lecciones.find(l=>empezada(l)&&!leccionHecha(l,s))||lecciones.find(l=>!leccionHecha(l,s))||null;
}
export function marcarVista(s,lid,ahora=Date.now()){return {...s,lp:{...(s.lp||{}),[lid]:ahora}}}
export function masNuevas(s,n,ahora=Date.now()){const hoy=localDayKey(ahora),x=s.nuevas?.dia===hoy?s.nuevas:{dia:hoy,n:0};return {...s,nuevas:{...x,extra:(Number(x.extra)||0)+n}};}
// tocado: lo que se ha señalado por error (se guarda en el historial para saber qué se confunde con qué)
export function responder(s,idTarjeta,nota,ahora=Date.now(),config={},tocado=null){
  const previa=s.cartas[idTarjeta]||{id:idTarjeta,phase:'new'};
  const {card}=answerCard(previa,nota,ahora,{...config,timezone:DEFAULT_CONFIG.timezone});
  const hoy=localDayKey(ahora);
  const nuevas=previa.phase==='new'?{...(s.nuevas?.dia===hoy?s.nuevas:{}),dia:hoy,n:(s.nuevas?.dia===hoy?s.nuevas.n:0)+1}:s.nuevas;
  return {...s,cartas:{...s.cartas,[idTarjeta]:card},nuevas,log:[...s.log,{id:idTarjeta,nota,t:ahora,...(tocado?{x:tocado}:{})}].slice(-3000)};
}
// ---------- Sincronización entre dispositivos (9/12) ----------
// Un solo documento por persona (monkey/{pid}/opos/toledo/territorio/estado) con el estado compacto de cada tarjeta.
// Al juntar dos estados, de cada tarjeta gana la respuesta más reciente; el historial se une sin repetir.
const CAMPOS_CARTA=['id','phase','stepIndex','nominalInterval','frozenInterval','lapses','reviewFailures','dueAt','dueDay','dueKind','dueGap','lastAnsweredAt','firstAnsweredAt','lastGrade','totalResponses','totalAgain','totalHard','totalGood','scoreSum','reviewCount','revision','calendarConfigVersion','schedulerAlgorithmVersion','updatedAt','recentHistory','fsrsS','fsrsD'];
export function compactar(s){
  const c={};for(const [id,x] of Object.entries(s.cartas||{})){const o={};for(const k of CAMPOS_CARTA){const v=x[k];if(v===undefined||v===null)continue;o[k]=k==='recentHistory'?v.slice(-5):v;}c[id]=o;}
  return JSON.stringify({v:1,c,l:(s.log||[]).slice(-600),n:s.nuevas||null,cf:s.config||null,lp:s.lp||null,ri:s.reinicio||null});
}
// El almacén (crearAlmacen) vive fuera de iniciar(), así que usa esta «expandir» y no la del mapa (comarca → municipios).
export function expandir(texto){try{const d=JSON.parse(texto);if(!d||d.v!==1||typeof d.c!=='object')return null;return {v:1,cartas:d.c,log:Array.isArray(d.l)?d.l:[],nuevas:d.n||{dia:'',n:0},config:d.cf||undefined,...(d.lp?{lp:d.lp}:{}),...(d.ri?{reinicio:d.ri}:{})};}catch{return null;}}
const momento=x=>Math.max(Number(x?.lastAnsweredAt)||0,Number(x?.updatedAt)||0);
// 10/12: «Reiniciar mi progreso» guarda la hora del reinicio; al juntar estados se descarta todo lo anterior a esa hora,
// venga del dispositivo que venga, para que el progreso viejo no vuelva desde otro dispositivo o desde la nube.
export function reiniciarEstado(s,ahora=Date.now()){return {...estadoVacio(),reinicio:ahora,...(s?.config?{config:s.config}:{})}}
function limpiarAntes(s,r){if(!s||!r)return s;const cartas={};for(const [id,x] of Object.entries(s.cartas||{}))if(momento(x)>=r)cartas[id]=x;
  const lp={};for(const [k,t] of Object.entries(s.lp||{}))if(t>=r)lp[k]=t;
  return {...s,cartas,log:(s.log||[]).filter(e=>e.t>=r),lp,nuevas:(Number(s.reinicio)||0)<r?{dia:'',n:0}:s.nuevas}}
export function fusionarEstados(a,b){
  if(!b)return a;if(!a)return b;
  const ri=Math.max(Number(a.reinicio)||0,Number(b.reinicio)||0);if(ri){a=limpiarAntes(a,ri);b=limpiarAntes(b,ri);}
  const cartas={...a.cartas};for(const [id,x] of Object.entries(b.cartas||{}))if(!cartas[id]||momento(x)>momento(cartas[id]))cartas[id]=x;
  const vistos=new Set(),log=[];for(const e of [...(a.log||[]),...(b.log||[])].sort((p,q)=>p.t-q.t)){const k=e.id+'|'+e.t;if(vistos.has(k))continue;vistos.add(k);log.push(e);}
  const na=a.nuevas||{dia:'',n:0},nb=b.nuevas||{dia:'',n:0},nuevas=na.dia===nb.dia?{dia:na.dia,n:Math.max(na.n,nb.n),...((na.extra||nb.extra)?{extra:Math.max(Number(na.extra)||0,Number(nb.extra)||0)}:{})}:(na.dia>nb.dia?na:nb);
  const config=(Number(b.config?.t)||0)>(Number(a.config?.t)||0)?b.config:(a.config||b.config);
  const lp={...(a.lp||{}),...(b.lp||{})};
  return {v:1,cartas,log:log.slice(-3000),nuevas,...(config?{config}:{}),...(Object.keys(lp).length?{lp}:{}),...(ri?{reinicio:ri}:{})};
}
export function resumen(tarjetas,s,ahora=Date.now()){
  let venc=0,aprendidas=0,vistas=0;
  for(const t of tarjetas){const c=s.cartas[t.id];if(!c)continue;vistas++;if(c.dueAt<=ahora)venc++;if(casiMadura(c,16))aprendidas++}
  return {total:tarjetas.length,vistas,aprendidas,venc};
}
export function progresoComarcas(pkg,tarjetas,s){
  return pkg.comarcas.map(c=>{const ts=tarjetas.filter(t=>t.comarcas.includes(c.id));
    const ok=ts.filter(t=>casiMadura(s.cartas[t.id],16)).length,vis=ts.filter(t=>s.cartas[t.id]).length;
    return {id:c.id,nombre:c.nombre,total:ts.length,aprendidas:ok,vistas:vis}});
}
// Cuánto llevas de cada tema (en verde) y qué día se acaban las nuevas a este ritmo: las altitudes van aparte (ALTITUD_DIA).
export function progresoTemas(lecciones,tarjetas,s){
  const g=new Map();for(const l of lecciones)g.set(l.grupo,[...(g.get(l.grupo)||[]),...l.tarjetas]);
  g.set('Altitudes',tarjetas.filter(esAltitud).map(t=>t.id));
  return [...g].map(([nombre,ids])=>({nombre,total:ids.length,aprendidas:ids.filter(id=>casiMadura(s.cartas[id],16)).length}));
}
export function diasDeNuevas(tarjetas,s,limite=NUEVAS_POR_DIA){const sin=tarjetas.filter(t=>!s.cartas[t.id]),alt=sin.filter(esAltitud).length;return Math.max(Math.ceil(sin.length/limite),Math.ceil(alt/ALTITUD_DIA))}
export function nivelActual(tarjetas,s){
  for(const L of NIVELES){const ts=tarjetas.filter(t=>t.nivel===L.n);const ok=ts.filter(t=>casiMadura(s.cartas[t.id],16)).length;if(ok<ts.length*.8)return L}
  return NIVELES[NIVELES.length-1];
}

// ======================================================================
// Interfaz
// ======================================================================
const esc=globalThis.Texto.esc;
const SVGNS='http://www.w3.org/2000/svg';
const ICO={
  mas:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  menos:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
  pantalla:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5"/></svg>',
  salirPantalla:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10h-6V4M4 14h6v6M14 10l6.5-6.5M10 14l-6.5 6.5"/></svg>',
  encajar:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  capas:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/></svg>',
  deshacer:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 0 12" transform="translate(0 -3)"/></svg>',
  bien:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  sigue:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  buscar:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'
};
const CAPAS=[['comarcas','Comarcas'],['municipios','Municipios'],['rios','Ríos'],['embalses','Embalses'],['sierras','Sierras'],['carreteras','Carreteras'],['nombres','Nombres']];

function ringPath(ring){let d='';for(let i=0;i<ring.length;i++){const [x,y]=proyectar(ring[i]);d+=(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)}return d+'Z'}
function geomPath(geom){return geom.map(poly=>poly.map(ringPath).join('')).join('')}
function linePath(coords){let d='';coords.forEach((p,i)=>{const [x,y]=proyectar(p);d+=(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)});return d}

// Descarga del paquete (index.html la empieza antes, en cuanto sabe que se abre Toledo).
export function descargarPaquete(){return fetch(PAQUETE_URL,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()})}
const CLAVE_EXAMEN=()=>{try{return localStorage.getItem(CLAVE_LS)}catch(e){return null}};
export async function mount(el,{usuario='',volver=null,nube=null,paquete=null,esperarNube=null}={}){
  if(!document.getElementById('terr-css')){const l=document.createElement('link');l.id='terr-css';l.rel='stylesheet';l.href=new URL('./territorio-app.css'+new URL(import.meta.url).search,import.meta.url).href;document.head.appendChild(l)}
  el.classList.add('terr');
  el.innerHTML='<div class="esq" aria-busy="true"><p class="sr" role="status">Abriendo Territorio…</p><div class="esq-c" aria-hidden="true"><i style="--h:44px;--r:14px"></i><i style="--h:340px;--r:14px"></i></div><p class="esq-l" aria-hidden="true">Está tardando más de lo normal</p></div>';
  // 11/12: las preguntas tipo examen salen de Territorio; tendrán su propio apartado (listo con TERR_EXAMEN=true y su pestaña).
  const clave=TERR_EXAMEN?CLAVE_EXAMEN():'',exP=clave?fetch(EXAMEN_URL,{cache:'no-cache'}).then(r=>r.ok?r.arrayBuffer():null).then(b=>b?abrirExamen(b,clave):[]).catch(()=>[]):Promise.resolve([]);
  let pkg;
  try{pkg=await (paquete||descargarPaquete());if(!pkg||pkg.oposicion!=='toledo'||!Array.isArray(pkg.municipios))throw new Error('paquete')}
  catch(e){el.innerHTML='<p class="terr-msg" role="alert">No se ha podido descargar el mapa de Territorio. Comprueba la conexión y vuelve a intentarlo.</p>';return}
  pkg={...pkg,examen:await exP};
  iniciar(el,pkg,{usuario,volver,nube,esperarNube});
}

// ===== Almacén del progreso de Territorio (11/12/2026) =====
// Guarda el estado, lo persiste en este dispositivo y lo sincroniza con la nube (uno o varios destinos).
// Todo lo de fuera entra por parámetros, así se prueba con destinos falsos (tests/territorio-app.test.js).
//   estado     estado inicial (cargarEstado)
//   guardar    s => persistir en este dispositivo
//   nube       destino o lista de destinos {leer(), escribir(datos), escuchar?(fn) → dejar}, o función que los devuelve
//   alCambiar  (s) => la pantalla se repinta cuando llega algo distinto de otro dispositivo
//   alNube     () => la pantalla repinta el texto de sincronización
//   reloj      {ahora, esperar(fn,ms), cancelar(id)} (por defecto, el real)
// Interfaz: estado() · cambiar(f, {subir:'luego'|'pronto'|'ya'}) · leerNube() · escucharNube() · dejarDeEscuchar()
//           · alSalir() · subir() · infoNube() → {hay, estado, error, hora}
export const ESPERA_SUBIDA=8000, ESPERA_SUBIDA_PRONTO=1500;
export function firmaEstado(x){return JSON.stringify([Object.keys(x.cartas||{}).sort().map(k=>k+':'+(x.cartas[k].lastAnsweredAt||0)),x.lp||{},x.reinicio||0])}
export function crearAlmacen({estado,guardar=()=>{},nube=null,alCambiar=()=>{},alNube=()=>{},reloj={}}={}){
  const ahora=reloj.ahora||(()=>Date.now()),esperar=reloj.esperar||((f,ms)=>setTimeout(f,ms)),cancelar=reloj.cancelar||(t=>clearTimeout(t));
  let S=estado||estadoVacio(),subirT=null,subiendo=false,pendiente=false,nubeEstado='',nubeError='',nubeHora=0,escuchas=[];
  const apis=()=>{try{const n=typeof nube==='function'?nube():nube;return (Array.isArray(n)?n:[n]).filter(x=>x&&x.leer&&x.escribir)}catch(e){return []}};
  async function subir(){const ns=apis();if(!ns.length||subiendo){pendiente=pendiente||!!ns.length;return}subiendo=true;pendiente=false;
    try{const data={e:compactar(S),t:ahora()};const rs=await Promise.allSettled(ns.map(n=>n.escribir(data)));const ok=rs.some(r=>r.status==='fulfilled');nubeEstado=ok?'ok':'error';if(ok){nubeHora=ahora();nubeError=''}else nubeError=rs.find(r=>r.status==='rejected')?.reason?.message||'error'}
    catch(e){nubeEstado='error';nubeError=e?.message||'error'}
    finally{subiendo=false;alNube();if(pendiente)programar()}}
  function programar(pronto=false){cancelar(subirT);pendiente=true;subirT=esperar(()=>{subir().catch(()=>{})},pronto?ESPERA_SUBIDA_PRONTO:ESPERA_SUBIDA)}
  function cambiar(f,{subir:cuando='luego'}={}){S=f(S);guardar(S);if(cuando==='ya'){cancelar(subirT);return subir().catch(()=>{})}programar(cuando==='pronto')}
  function aplicarRemoto(remoto){if(!remoto)return false;const antes=firmaEstado(S);S=fusionarEstados(S,remoto);guardar(S);
    const cambio=firmaEstado(S)!==antes;if(cambio)alCambiar(S);
    if(firmaEstado(S)!==firmaEstado(remoto))programar(true);return cambio}
  async function leerNube(){const ns=apis();if(!ns.length)return;
    try{const ds=await Promise.allSettled(ns.map(n=>n.leer()));let remoto=null;
      for(const r of ds){const x=r.status==='fulfilled'&&r.value&&expandir(r.value.e);if(x)remoto=remoto?fusionarEstados(remoto,x):x}
      const fallo=ds.find(r=>r.status==='rejected');if(fallo&&!ds.some(r=>r.status==='fulfilled')){nubeEstado='error';nubeError=fallo.reason?.message||'error';alNube();return}
      if(remoto)aplicarRemoto(remoto);else programar(true);
      nubeEstado='ok';nubeHora=ahora();nubeError=''}
    catch(e){nubeEstado='error';nubeError=e?.message||'error'}
    alNube()}
  function dejarDeEscuchar(){escuchas.forEach(f=>{try{f()}catch(e){}});escuchas=[]}
  function escucharNube(){dejarDeEscuchar();
    for(const n of apis())if(n.escuchar){try{escuchas.push(n.escuchar(v=>{const x=v&&expandir(v.e);if(x){aplicarRemoto(x);nubeHora=ahora();nubeEstado='ok';alNube()}}))}catch(e){}}}
  const alSalir=()=>{if(pendiente){cancelar(subirT);return subir().catch(()=>{})}};
  return {estado:()=>S,cambiar,leerNube,escucharNube,dejarDeEscuchar,alSalir,subir:()=>{cancelar(subirT);return subir()},
    infoNube:()=>({hay:apis().length>0,estado:nubeEstado,error:nubeError,hora:nubeHora})};
}

function iniciar(el,pkg,{usuario='',volver=null,nube=null,esperarNube=null,drive=null}={}){
  const ix=indexar(pkg),tarjetas=crearTarjetas(pkg),porId=new Map(tarjetas.map(t=>[t.id,t])),lecciones=crearLecciones(pkg,tarjetas);
  const A=crearAlmacen({estado:cargarEstado(usuario),guardar:x=>guardarEstado(usuario,x),nube,
    alCambiar:()=>{S=A.estado();if(ui.modo==='practicar'&&ui.fase!=='respuesta'){cargar();pintarTarjeta()}else{pintarSub();if(ui.modo==='explorar'&&!ui.sel)pintarExplorar()}},
    alNube:()=>{S=A.estado();pintarNube()}});
  let S=A.estado();const cambiar=(f,o)=>{const r=A.cambiar(f,o);S=A.estado();return r};
  const coms=pkg.comarcas.map(c=>c.id),comIdx=new Map(coms.map((c,i)=>[c,i]));
  const ui={modo:'practicar',nivel:0,comarca:null,capas:new Set(['comarcas','municipios','rios','embalses','sierras','nombres']),sel:null,hist:[],aislar:null,esq:null,actual:null,fase:'pregunta',pulsado:null,resultado:null,menuCapas:false};

  el.innerHTML=`
  <div class="terr-top">
    <div class="terr-tit"><div class="terr-cnt" id="terrSub" role="button" tabindex="0" aria-label="Tarjetas de hoy"></div><div class="terr-cnt-tip" id="terrSubTip" role="status" hidden></div><div class="terr-pbar" id="terrProg" aria-hidden="true"><i></i></div></div>
    <div class="terr-seg" role="tablist" aria-label="Modo">
      <button role="tab" data-modo="practicar">Practicar</button><button role="tab" data-modo="explorar">Explorar</button><button role="tab" data-modo="esquemas">Esquemas</button>
    </div>
  </div>
  <div class="terr-main">
    <section class="terr-pre" id="terrPre" aria-live="polite"></section>
    <div class="terr-mapwrap">
      <svg class="terr-map" id="terrMap" role="img" aria-label="Mapa de la provincia de Toledo" xmlns="${SVGNS}"></svg>
      <div class="terr-ctl">
        <button type="button" data-z="atras" id="terrDes" aria-label="Deshacer la última respuesta" title="Deshacer (Ctrl+Z)" hidden>${ICO.deshacer}</button>
        <button type="button" data-z="in" aria-label="Acercar">${ICO.mas}</button>
        <button type="button" data-z="out" aria-label="Alejar">${ICO.menos}</button>
        <button type="button" data-z="fit" id="terrFit" aria-label="Ver toda la provincia" title="Ver toda la provincia" hidden>${ICO.encajar}</button>
        <button type="button" id="terrFull" aria-label="Pantalla completa (F)" title="Pantalla completa (F)" aria-pressed="false">${ICO.pantalla}</button>
        <button type="button" data-z="capas" aria-label="Capas" aria-expanded="false">${ICO.capas}</button>
      </div>
      <div class="terr-capas" id="terrCapas" hidden>${CAPAS.map(([k,n])=>`<label><input type="checkbox" data-capa="${k}"${ui.capas.has(k)?' checked':''}> ${n}</label>`).join('')}</div>
      <div class="terr-nom" id="terrNom" aria-hidden="true" hidden></div>
      <div class="terr-chip2" id="terrChip" role="status" hidden></div>
      <p class="terr-attr">© Instituto Geográfico Nacional · Diputación de Toledo · Temario CPEIS Toledo</p>
    </div>
    <aside class="terr-side" id="terrSide" aria-live="polite"></aside>
  </div>`;
  /* (12/12) Los contadores no llevan texto: al tocarlos se explica qué es cada número (en el móvil no hay «title» al pasar el ratón). */
  {const sub=el.querySelector('#terrSub'),tip=el.querySelector('#terrSubTip');let t=0;
   const ver=()=>{if(!sub.dataset.tip)return;tip.textContent=sub.dataset.tip;tip.hidden=false;clearTimeout(t);t=setTimeout(()=>{tip.hidden=true},2600)};
   sub.addEventListener('click',ver);sub.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();ver()}});}
  const svg=el.querySelector('#terrMap'),side=el.querySelector('#terrSide'),pre=el.querySelector('#terrPre'),wrap=el.querySelector('.terr-mapwrap'),chip=el.querySelector('#terrChip');
  const quieto=matchMedia('(prefers-reduced-motion:reduce)');
  // Arriba, lo que se pregunta (nunca se mueve); en el panel, la respuesta y los botones.
  const pon=(arriba,panel)=>{pre.innerHTML=arriba;pre.hidden=!arriba;side.innerHTML=panel;side.hidden=!panel;side.scrollTop=0};

  // ---------- dibujo del mapa ----------
  const g=n=>{const e=document.createElementNS(SVGNS,'g');e.setAttribute('class',n);svg.appendChild(e);return e};
  const gMun=g('l-mun'),gSie=g('l-sie'),gCom=g('l-com'),gVia=g('l-via'),gRio=g('l-rio'),gHitV=g('l-hitv'),gHit=g('l-hit'),gEmb=g('l-emb'),gPic=g('l-pic'),gLab=g('l-lab');
  const P=(parent,d,cls,id)=>{const p=document.createElementNS(SVGNS,'path');p.setAttribute('d',d);if(cls)p.setAttribute('class',cls);if(id)p.dataset.id=id;parent.appendChild(p);return p};
  const elMun=new Map(),elRio=new Map(),elEmb=new Map(),elSie=new Map(),elVia=new Map();
  for(const m of pkg.municipios){const p=P(gMun,geomPath(m.geom),'mun c'+comIdx.get(m.comarca),m.id);p.setAttribute('fill-rule','evenodd');elMun.set(m.id,p)}
  for(const s of pkg.sierras)if(s.geom?.length){elSie.set(s.id,P(gSie,geomPath(s.geom),'sie',s.id))}
  for(const s of pkg.sierras_sin_nombre||[])P(gSie,geomPath([s]),'sie anon');
  P(gCom,pkg.borde_comarcas.map(linePath).join(''),'com-b');
  P(gCom,pkg.borde_provincia.map(linePath).join(''),'prov-b');
  for(const r of pkg.rios)if(r.geom?.length>1){const d=linePath(r.geom);elRio.set(r.id,P(gRio,d,'rio '+(r.margen==='principal'||r.id==='rio-guadiana'?'mayor':''),r.id));P(gHit,d,'hit',r.id)}
  // Los embalses llegaron sin contorno (solo su centro, aproximado): marcador del mismo tamaño a cualquier zoom, sobre su río.
  const rioDe=new Map(pkg.rios.map(r=>[r.id,(r.geom||[]).map(proyectar)]));
  const sobreRio=(p,l,max)=>{let m=null,dm=max;for(let i=1;i<(l?.length||0);i++){const [ax,ay]=l[i-1],[bx,by]=l[i],L=(bx-ax)**2+(by-ay)**2,t=L?Math.max(0,Math.min(1,((p[0]-ax)*(bx-ax)+(p[1]-ay)*(by-ay))/L)):0,q=[ax+t*(bx-ax),ay+t*(by-ay)],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d<dm){dm=d;m=q}}return m||p};
  const sitioEmb=new Map(pkg.embalses.map(e=>[e.id,sobreRio(proyectar(e.centro),rioDe.get(e.rio),70)]));
  for(const e of pkg.embalses){const p=P(gEmb,'M0-7.5C3.2-3.4 5.6-.8 5.6 2.2A5.6 5.6 0 0 1-5.6 2.2C-5.6-.8-3.2-3.4 0-7.5Z','emb',e.id),[x,y]=sitioEmb.get(e.id);p.style.setProperty('--x',x+'px');p.style.setProperty('--y',y+'px');elEmb.set(e.id,p)}
  // Los picos, en su punto exacto (mapa provincial del IGN): solo se ven cuando se habla de ellos.
  const elPic=new Map(),sitioPic=new Map();
  for(const p of pkg.picos)if(p.punto){const e=P(gPic,'M0-7 6.5 5h-13Z','pic',p.id),q=proyectar(p.punto);e.style.setProperty('--x',q[0]+'px');e.style.setProperty('--y',q[1]+'px');elPic.set(p.id,e);sitioPic.set(p.id,q)}
  for(const v of pkg.carreteras)if(v.geom?.length){const d=v.geom.map(linePath).join('');elVia.set(v.id,P(gVia,d,'via t-'+v.tipo,v.id));P(gHitV,d,'hit',v.id)}
  // Rótulos (25/12): se colocan por importancia y el que pisaría a otro no sale; al acercarse van apareciendo más.
  const ROT=[],centroMun=new Map(pkg.municipios.map(m=>[m.id,proyectar(puntoRotulo(m.geom))]));
  const rot=(txt,sitios,cat,id,peso=0,dy=0)=>{const t=document.createElementNS(SVGNS,'text');t.setAttribute('class','lab-'+cat);t.dataset.id=id;
    const p=txt.split(' '),lineas=cat==='com'&&txt.length>12?[p.slice(0,Math.floor(p.length/2)).join(' '),p.slice(Math.floor(p.length/2)).join(' ')]:[txt];
    lineas.forEach((l,i)=>{const s=document.createElementNS(SVGNS,'tspan');s.setAttribute('x',0);s.setAttribute('y',((i-(lineas.length-1)/2)*13).toFixed(1));s.textContent=l;t.appendChild(s)});
    gLab.appendChild(t);ROT.push({t,cat,id,sitios,peso,dy,lineas})};
  const areaMun=m=>m.geom.reduce((a,x)=>a+areaCentro(x[0]).a,0);
  for(const c of pkg.comarcas){const ps=c.municipios.map(id=>centroMun.get(id)),x=ps.reduce((a,p)=>a+p[0],0)/ps.length,y=ps.reduce((a,p)=>a+p[1],0)/ps.length;
    const near=ps.reduce((b,p)=>((p[0]-x)**2+(p[1]-y)**2)<((b[0]-x)**2+(b[1]-y)**2)?p:b,ps[0]);rot(c.nombre,[ps.length>2?[x,y]:near],'com',c.id,ps.length)}
  for(const m of pkg.municipios)rot(m.nombre,[centroMun.get(m.id)],'mun',m.id,areaMun(m));
  for(const p of pkg.parques||[])rot(p.nombre,[centroMun.get(p.sede)],'par',p.id,1);
  const aLoLargo=(l,fs=[.5,.35,.65,.2,.8])=>fs.map(f=>l[Math.round((l.length-1)*f)]);
  for(const r of pkg.rios)if(r.geom?.length>1)rot(r.corto||r.nombre,aLoLargo(rioDe.get(r.id)),'rio',r.id,r.geom.length);
  for(const e of pkg.embalses)rot(e.corto||e.nombre,[sitioEmb.get(e.id)],'emb',e.id,1,15);
  for(const p of pkg.picos)if(p.punto)rot(p.nombre,[sitioPic.get(p.id)],'pic',p.id,0,15);
  for(const s of pkg.sierras)if(s.geom?.length)rot(s.nombre,[proyectar(puntoRotulo(s.geom))],'sie',s.id,s.municipios.length);
  for(const v of pkg.carreteras)if(v.geom?.length)rot(v.nombre,aLoLargo(v.geom.reduce((a,b)=>b.length>a.length?b:a).map(proyectar)),'via',v.id,v.geom[0].length);
  // Ancho en pantalla de cada rótulo (no cambia con el zoom): se mide una vez, y otra cuando llegan las fuentes.
  const medir=()=>{const c=document.createElement('canvas').getContext('2d'),cs=getComputedStyle(el),bc=cs.getPropertyValue('--bc')||'sans-serif',bt=cs.getPropertyValue('--bt')||'sans-serif';
    for(const r of ROT){const com=r.cat==='com';c.font=com?`700 13px ${bc}`:`600 11.5px ${bt}`;r.w=Math.max(...r.lineas.map(l=>c.measureText(com?l.toUpperCase():l).width+(com?l.length*.55:0)))+6;r.h=r.lineas.length*13+2}};
  medir();document.fonts?.ready?.then(()=>{medir();rotular()});

  // ---------- vista: zoom y desplazamiento ----------
  const bb=gMun.getBBox(),FULL={x:bb.x-20,y:bb.y-20,w:bb.width+40,h:bb.height+40};
  let vb={...FULL};
  const aplicar=()=>{ponPx();svg.setAttribute('viewBox',`${vb.x} ${vb.y} ${vb.w} ${vb.h}`);rotularLuego()};
  // El tamaño fijo en pantalla, solo a lo que se ve: puesto en el grupo, cada fotograma recalculaba cientos de rótulos escondidos (26/12).
  function ponPx(){const px=vb.w/Math.max(1,svg.clientWidth),pon=e=>e.style.setProperty('--px',px);for(const r of ROT)if(r.v)pon(r.t);gEmb.childNodes.forEach(pon);gPic.querySelectorAll('.on,.ok,.ko,.casi').forEach(pon)}
  // Qué parte del mapa se ve: cálculo puro en encuadre.js (probado en tests/encuadre.test.js); aquí solo se mide y se aplica.
  const opVista=()=>({pantalla:{ancho:svg.clientWidth,alto:svg.clientHeight},completo:FULL});
  const limitar=()=>{vb=conAlto(vb)};
  // si el mapa cambia de alto, se queda mirando al mismo centro
  const conAlto=v=>{const h=v.w*(svg.clientHeight/Math.max(1,svg.clientWidth)||.6);return limitarVista({...v,y:v.y+(v.h-h)/2,h},opVista())};
  // La cámara viaja (25/12): así no se pierde de vista dónde se estaba. Un dedo en el mapa la para.
  let anim=null,listo=false;
  const parar=()=>{if(anim){cancelAnimationFrame(anim.id);anim=null}};
  function volar(a,ms=420){parar();const de={...vb};
    if(!listo||quieto.matches||!ms||Math.abs(a.w-de.w)+Math.abs(a.x-de.x)+Math.abs(a.y-de.y)<de.w*.002){vb=a;aplicar();return}
    let t0=0,antes=0;const c0=[de.x+de.w/2,de.y+de.h/2],c1=[a.x+a.w/2,a.y+a.h/2],r=a.h/a.w;anim={a};
    // Cuenta desde el primer fotograma, y uno que se retrasa no salta: pintar la pregunta nueva se comía el arranque y el mapa daba un tirón (26/12).
    const paso=t=>{t0=t0?t0+Math.max(0,t-antes-34):t;antes=t;const k=Math.min(1,(t-t0)/ms),e=1-(1-k)**3,w=de.w*(a.w/de.w)**e,f=Math.abs(a.w-de.w)<de.w*.01?e:(w-de.w)/(a.w-de.w),h=w*r;
      vb={x:c0[0]+(c1[0]-c0[0])*f-w/2,y:c0[1]+(c1[1]-c0[1])*f-h/2,w,h};if(k===1){vb=a;anim=null}aplicar();if(anim)anim.id=requestAnimationFrame(paso)};
    anim.id=requestAnimationFrame(paso)}
  const destino=()=>anim?anim.a:vb;
  const encajar=(box,margen=.25)=>volar(encajarVista(box,{...opVista(),margen}));
  const zoom=(f,cx,cy,ms=0)=>{const v=destino();volar(zoomVista(v,f,cx??v.x+v.w/2,cy??v.y+v.h/2,opVista()),ms)};
  const aUsuario=(ex,ey)=>{const r=svg.getBoundingClientRect();return [vb.x+(ex-r.left)/r.width*vb.w,vb.y+(ey-r.top)/r.height*vb.h]};
  const enElMapa=id=>elMun.get(id)||elRio.get(id)||elEmb.get(id)||elSie.get(id)||elVia.get(id)||elPic.get(id),cajas=new Map();
  const cajaDe1=id=>{if(!cajas.has(id)){const s=sitioEmb.get(id)||sitioPic.get(id),e=enElMapa(id);cajas.set(id,s?{x:s[0]-1,y:s[1]-1,width:2,height:2}:e?e.getBBox():null)}return cajas.get(id)};
  const cajaDe=ids=>{let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const id of ids){const b=cajaDe1(id);if(!b)continue;x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);x1=Math.max(x1,b.x+b.width);y1=Math.max(y1,b.y+b.height)}
    return x0<Infinity?{x:x0,y:y0,w:x1-x0,h:y1-y0}:null};
  // Encajar contando también los rótulos: miden lo mismo en pantalla a cualquier zoom, así que en el mapa cambian con el encuadre.
  const encajarCon=(caja,ids,margen,todos=false)=>{const set=new Set(ids),rs=ROT.filter(r=>set.has(r.id)&&(todos||r.cat!=='mun'||r.t.classList.contains('on')));
    volar(encajarConRotulos(caja,v=>{const px=v.w/Math.max(1,svg.clientWidth);return rs.map(r=>({x:r.sitios[0][0]-r.w*px/2,y:r.sitios[0][1]+(r.dy-r.h/2)*px,w:r.w*px,h:r.h*px}))},{...opVista(),margen}))};
  const COMS=pkg.comarcas.map(c=>c.id),encajarTodo=()=>encajarCon(FULL,COMS,.02);

  // ---------- qué rótulos salen ----------
  let rotT=0,rotUlt=0;
  function rotularLuego(){if(rotT)return;rotT=requestAnimationFrame(t=>{rotT=0;if(anim&&t-rotUlt<110){rotularLuego();return}rotUlt=t;rotular()})}
  function rotular(){
    const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;const px=vb.w/W,k=FULL.w/vb.w,explora=ui.modo==='explorar',nombres=ui.capas.has('nombres'),ais=el.dataset.aislar||'';
    el.querySelector('#terrFit').hidden=k<1.12&&Math.abs(vb.x+vb.w/2-FULL.x-FULL.w/2)<FULL.w*.08;
    const capaDe={rio:'rios',emb:'embalses',sie:'sierras',via:'carreteras'};
    const orden=r=>{const c=r.t.classList;if(c.contains('rev')||c.contains('ok')||c.contains('ko'))return 0;if(c.contains('on')&&!['practicar','serie','examen'].includes(ui.modo))return 1; // en «Nombrar», lo señalado no enseña su nombre
      
      if(ais)return r.cat==='mun'&&c.contains('ais')&&(explora||ui.modo==='esquemas')?2:9;
      if(!nombres)return 9;if(ui.modo==='esquemas'&&r.cat==='com')return el.dataset.capa&&el.dataset.capa!=='comarca'?9:3;if(!explora)return 9;
      if(r.cat==='com')return k<2.6?2:9;if(r.cat==='mun')return k>1.5?4:9;
      return ui.capas.has(capaDe[r.cat])&&k>1.25?(r.cat==='rio'?3:5):9};
    const puestos=[],lista=[];for(const r of ROT){const o=orden(r);if(o<9)lista.push([o,r]);else if(r.v){r.v=false;r.t.classList.remove('v')}}
    lista.sort((a,b)=>a[0]-b[0]||b[1].peso-a[1].peso);
    for(const [o,r] of lista){let sitio=null;
      const prueba=o<2?[0,16,-16,30,-30]:[0];
      busca:for(const s of r.sitios)for(const d of prueba){const x0=(s[0]-vb.x)/px,x=o<2&&x0>0&&x0<W?Math.max(r.w/2+3,Math.min(W-r.w/2-3,x0)):x0,y=(s[1]-vb.y)/px+r.dy+d,c=[x-r.w/2,y-r.h/2,x+r.w/2,y+r.h/2];
        if(c[2]<8||c[0]>W-8||c[3]<4||c[1]>H-4)continue;if(o>=2&&(c[0]<0||c[2]>W))continue;
        if(puestos.some(p=>c[0]<p[2]&&c[2]>p[0]&&c[1]<p[3]&&c[3]>p[1]))continue;sitio=[s,r.dy+d,c,x-x0];break busca}
      if(!sitio){if(r.v){r.v=false;r.t.classList.remove('v')}continue}
      puestos.push(sitio[2]);r.t.style.setProperty('--x',sitio[0][0]+'px');r.t.style.setProperty('--y',sitio[0][1]+'px');r.t.style.setProperty('--d',sitio[1]+'px');r.t.style.setProperty('--dx',sitio[3]+'px');if(!r.v){r.v=true;r.t.classList.add('v')}}
    ponPx();
  }
  const conMun=id=>['comarca','parque'].includes(ix.by.get(id)?.cat);
  const expandir=ids=>ids.flatMap(id=>conMun(id)?ix.by.get(id).municipios:[id]);
  let anchoAntes=0;
  new ResizeObserver(()=>{if(anim)volar(conAlto(anim.a),260);limitar();aplicar();if(!anchoAntes&&svg.clientWidth){anchoAntes=1;alMedir()}}).observe(svg);
  let trasMedir=()=>encajarTodo();const alMedir=()=>{trasMedir();listo=true}; // lo primero que se enseña, sin viaje

  // gestos: arrastrar, pellizcar, rueda; un toque sin moverse = selección
  const punteros=new Map();let gesto=null,objetivo=null,rastro=[];
  const agarrar=()=>{const p=[...punteros.values()];if(p.length===1)gesto={...gesto,x:p[0][0],y:p[0][1],vb:{...vb},pinch:0};
    else if(p.length===2){const [a,b]=p;gesto={pinch:Math.hypot(a[0]-b[0],a[1]-b[1])||1,vb:{...vb},c:aUsuario((a[0]+b[0])/2,(a[1]+b[1])/2),movido:true}}};
  svg.addEventListener('pointerdown',e=>{if(e.button)return;parar();svg.setPointerCapture(e.pointerId);punteros.set(e.pointerId,[e.clientX,e.clientY]);if(punteros.size===1){objetivo=e.target;gesto={movido:false};rastro=[]}agarrar()});
  svg.addEventListener('pointermove',e=>{if(!punteros.has(e.pointerId)||!gesto)return;punteros.set(e.pointerId,[e.clientX,e.clientY]);const r=svg.getBoundingClientRect();
    if(!gesto.pinch){const dx=e.clientX-gesto.x,dy=e.clientY-gesto.y;if(!gesto.movido&&Math.hypot(dx,dy)<(e.pointerType==='touch'?9:5))return;gesto.movido=true;el.classList.add('arrastrando');
      vb={...gesto.vb,x:gesto.vb.x-dx/r.width*gesto.vb.w,y:gesto.vb.y-dy/r.height*gesto.vb.h};limitar();aplicar();rastro.push([e.timeStamp,e.clientX,e.clientY]);if(rastro.length>6)rastro.shift()}
    else{const [a,b]=[...punteros.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),mx=(a[0]+b[0])/2-r.left,my=(a[1]+b[1])/2-r.top; // el punto entre los dedos los sigue: se amplía y se arrastra a la vez
      const z=zoomVista(gesto.vb,d/gesto.pinch,gesto.c[0],gesto.c[1],opVista());vb=limitarVista({...z,x:gesto.c[0]-mx/r.width*z.w,y:gesto.c[1]-my/r.height*z.h},opVista());aplicar()}});
  const fin=e=>{if(!punteros.has(e.pointerId))return;punteros.delete(e.pointerId);
    if(punteros.size){agarrar();return}
    el.classList.remove('arrastrando');const g=gesto;gesto=null;
    if(e.type==='pointerup'&&g&&!g.movido)toque(objetivo,e);
    else if(g&&!g.pinch&&rastro.length>2){const a=rastro[0],b=rastro.at(-1),dt=b[0]-a[0]; // al soltar en marcha, el mapa sigue un poco
      if(dt>0&&e.timeStamp-b[0]<60){const vx=(b[1]-a[1])/dt,vy=(b[2]-a[2])/dt;if(Math.hypot(vx,vy)>.25){const px=vb.w/svg.clientWidth;volar(limitarVista({...vb,x:vb.x-vx*160*px,y:vb.y-vy*160*px},opVista()),480)}}}
    objetivo=null};
  svg.addEventListener('pointerup',fin);svg.addEventListener('pointercancel',fin);
  // Al contestar, el panel crece y sus botones salen debajo del dedo: sin esto, el clic que el navegador manda después puntuaba solo y el fallo no se llegaba a ver (26/12).
  svg.addEventListener('touchend',e=>{if(ui.modo!=='explorar'&&ui.modo!=='esquemas')e.preventDefault()},{passive:false});
  svg.addEventListener('wheel',e=>{e.preventDefault();const [cx,cy]=aUsuario(e.clientX,e.clientY);zoom(Math.exp(-e.deltaY*(e.deltaMode?.05:e.ctrlKey?.012:.0018)),cx,cy)},{passive:false});
  svg.addEventListener('dblclick',e=>{if(preguntaEnMapa()||ui.fase==='respuesta'&&ui.modo==='practicar')return;const [cx,cy]=aUsuario(e.clientX,e.clientY);zoom(1.8,cx,cy,260)});
  el.querySelector('.terr-ctl').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const z=b.dataset.z;
    if(z==='in')zoom(1.6,undefined,undefined,240);else if(z==='out')zoom(1/1.6,undefined,undefined,240);else if(z==='atras')deshacer();else if(z==='fit'){if(ui.serie?.com)encajar(cajaDe(ix.by.get(ui.serie.com).municipios),.15);else encajarTodo()}
    else if(z==='capas'){const c=el.querySelector('#terrCapas');c.hidden=!c.hidden;b.setAttribute('aria-expanded',String(!c.hidden))}});
  el.querySelector('#terrCapas').addEventListener('change',e=>{const k=e.target.dataset.capa;if(!k)return;e.target.checked?ui.capas.add(k):ui.capas.delete(k);pintarCapas()});
  const pintarCapas=()=>{for(const [k] of CAPAS)el.classList.toggle('sin-'+k,!ui.capas.has(k));rotularLuego()};
  pintarCapas();

  // ---------- al señalar comarca o municipio: el ratón ilumina la comarca que tiene debajo (y el municipio, si se pregunta uno) ----------
  const munDeCom=new Map();for(const m of pkg.municipios){if(!munDeCom.has(m.comarca))munDeCom.set(m.comarca,[]);munDeCom.get(m.comarca).push(elMun.get(m.id))}
  let hovC=null,hovM=null;
  const ponHover=(c,m)=>{if(c!==hovC){if(hovC)munDeCom.get(hovC)?.forEach(x=>x.classList.remove('hov'));hovC=c;if(c)munDeCom.get(c)?.forEach(x=>x.classList.add('hov'))}
    if(m!==hovM){if(hovM)elMun.get(hovM)?.classList.remove('hovm');hovM=m;const x=m&&elMun.get(m);if(x){x.classList.add('hovm');x.parentNode.appendChild(x)}}};
  const quitarHover=()=>ponHover(null,null);
  const capaDe=id=>{const c=ix.by.get(id)?.cat;return c==='carretera'?'via':c||null};
  // Qué se está preguntando sobre el mapa ahora mismo (tarjeta, recorrido o serie): su capa, o null.
  const preguntaEnMapa=()=>ui.modo==='serie'?(ui.serie?.s.cola.length&&!ui.serie.nombrar?capaDe(ui.serie.s.cola[0]):null):ui.modo==='practicar'&&ui.fase==='pregunta'&&ui.actual&&!ui.verRuta?(ui.actual.modo==='mapa'?ui.actual.capa:ui.paso&&!ui.paso.elige&&!ui.paso.et&&!ui.previo?capaDe(ui.paso.ids[ui.paso.i]):null):null;
  const nomRaton=el.querySelector('#terrNom');
  svg.addEventListener('pointermove',e=>{
    const capa=preguntaEnMapa(),raton=e.pointerType==='mouse'&&!gesto;
    // fuera de las preguntas, el nombre de lo que hay debajo acompaña al ratón
    const libre=raton&&(ui.modo==='explorar'||ui.modo==='esquemas'),id=libre?document.elementFromPoint(e.clientX,e.clientY)?.closest?.('[data-id]')?.dataset.id:null;
    nomRaton.hidden=!id;if(id){const r=wrap.getBoundingClientRect();if(nomRaton.dataset.id!==id){nomRaton.dataset.id=id;nomRaton.textContent=ix.nom(id)}nomRaton.style.transform=`translate(${Math.min(e.clientX-r.left+14,r.width-nomRaton.offsetWidth-6)}px,${Math.max(4,e.clientY-r.top-32)}px)`}
    if(!raton||(capa!=='comarca'&&capa!=='municipio')){if(hovC||hovM)quitarHover();return}
    const m=document.elementFromPoint(e.clientX,e.clientY)?.closest?.('.mun')?.dataset.id||null;
    ponHover(capa==='comarca'||(ui.modo!=='serie'&&!ui.paso)?ix.munCom.get(m)||null:null,capa==='municipio'?m:null)});
  svg.addEventListener('pointerleave',()=>{nomRaton.hidden=true;quitarHover()});

  // ---------- marcado ----------
  const limpiar=()=>{ui.paseo=null;quitarHover();cerrarChip();sinNumerar();el.classList.remove('foco','guiada','con-sierra');svg.querySelector('.guia')?.classList.remove('guia');svg.querySelectorAll('.on,.ok,.ko,.rev,.casi,.late').forEach(e=>e.classList.remove('on','ok','ko','rev','casi','late'));rotularLuego()};
  const piezas=id=>{const e=ix.by.get(id);return !e?[]:conMun(id)?e.municipios.map(m=>elMun.get(m)):[enElMapa(id)].filter(Boolean)};
  const rotDe=new Map(ROT.map(r=>[r.id,r.t]));
  // rotulo: enseña el nombre en el mapa (en Practicar solo tras responder)
  const marcar=(ids,cls,rotulo=false)=>{for(const id of ids){piezas(id).forEach(x=>x.classList.add(cls));const t=rotDe.get(id);if(t){t.classList.add(cls);if(rotulo)t.classList.add('rev')}}rotularLuego()};
  const desmarcar=(ids,...cls)=>{for(const id of ids){piezas(id).forEach(x=>x.classList.remove(...cls));rotDe.get(id)?.classList.remove(...cls,'rev')}rotularLuego()};
  // En la respuesta de un recorrido, el orden también se lee en el mapa: «1 Talavera», «2 …»
  let numerados=[];
  const numerar=(ids,base=0)=>{numerados=[...new Set(ids)].map(id=>{const r=ROT.find(r=>r.id===id),t=r.t.firstChild,n=ids.flatMap((x,i)=>x===id?[base+i+1]:[]).join(' y '),v=[t,t.textContent,r,r.w];t.textContent=`${n} ${t.textContent}`;r.w+=8+6*n.length;return v});rotularLuego()};
  const sinNumerar=()=>{for(const [t,x,r,w] of numerados){t.textContent=x;r.w=w}numerados=[]};
  const latir=id=>{const xs=piezas(id);xs.forEach(x=>x.classList.remove('late'));svg.getBoundingClientRect();xs.forEach(x=>x.classList.add('late'))};

  // ---------- el aviso que sale sobre el mapa y la onda del toque ----------
  let chipT=0;
  function cerrarChip(){clearTimeout(chipT);chip.hidden=true}
  function abrirChip(html,cls='',ms=0){clearTimeout(chipT);chip.className='terr-chip2 '+cls;chip.innerHTML=/^<(span|svg|button|b>.*<button)/.test(html)?html:`<span>${html}</span>`;chip.hidden=false;if(ms)chipT=setTimeout(cerrarChip,ms)}
  function onda(e,cls){if(!e||quieto.matches)return;const r=wrap.getBoundingClientRect(),i=document.createElement('i');i.className='terr-onda '+cls;i.style.left=e.clientX-r.left+'px';i.style.top=e.clientY-r.top+'px';wrap.appendChild(i);setTimeout(()=>i.remove(),600)}
  // Dónde queda lo bueno respecto a lo tocado (solo comarcas y municipios, que son superficies con su centro).
  const centroGeo=id=>{const e=ix.by.get(id);if(!e||(e.cat!=='municipio'&&e.cat!=='comarca'))return null;const ps=(e.cat==='comarca'?e.municipios:[id]).map(m=>centroMun.get(m)),n=ps.length,x=ps.reduce((a,p)=>a+p[0],0)/n,y=ps.reduce((a,p)=>a+p[1],0)/n;return [x/1000/C-5.45,40.45-y/1000]};
  let VEC=null;const vecinosDe=id=>(VEC||=vecindad(pkg)).get(id)||[];
  const ancla=(id,menos)=>{const v=vecinosDe(id).filter(x=>x!==menos);return v.find(x=>saberMunicipio(S,x)==='bien')||v.find(x=>saberMunicipio(S,x)==='va')||null};
  const rumboA=(mal,bien)=>{const a=centroGeo(mal),b=centroGeo(bien),r=a&&b?rumbo(a,b):'';if(!r)return '';const k=ix.by.get(bien).cat==='municipio'?ancla(bien,mal):null;
    return `${esc(ix.nom(bien))} está ${vecinosDe(bien).includes(mal)?`justo al lado, ${r.replace(/^.*? km /,'')}`:r}${k?`, junto a ${esc(ix.nom(k))}`:''}.`};
  const vecesPor=(id,x)=>(S.log||[]).filter(e=>e.id===id&&e.x===x).length;
  // Enseñar algo en el mapa sin irse de donde se está (listas de Esquemas y de «mira»).
  function localizar(id){const e=ix.by.get(id);if(!e)return;const ids=piezas(id).length?[id]:(e.municipios||[e.municipio]).filter(Boolean);
    svg.querySelectorAll('.casi').forEach(x=>x.classList.remove('casi'));marcar(ids,'casi',true);const caja=cajaDe(expandir(ids)),v=destino();ids.forEach(latir);
    if(caja&&(caja.x<v.x||caja.y<v.y||caja.x+caja.w>v.x+v.w||caja.y+caja.h>v.y+v.h))encajar(caja,1.6);
    if(ui.modo==='esquemas')abrirChip(`<b>${esc(e.nombre)}</b><button type="button" data-ficha="${esc(id)}">Ficha${ICO.sigue}</button>`)}
  chip.addEventListener('click',e=>{const a=e.target.closest('[data-anda]');if(a){andar(Number(a.dataset.anda));return}if(ui.paseo)return;const b=e.target.closest('[data-ficha]');if(b){irA(b.dataset.ficha,true);cambiarModo('explorar');return}if(ui.modo==='practicar'&&ui.fase==='respuesta')seguir()});

  // ---------- toques en el mapa ----------
  const CAT={municipio:'municipio',comarca:'municipio',rio:'rio',embalse:'embalse',sierra:'sierra',via:'carretera'};
  // Lo tocado; si el dedo cae justo al lado de algo fino (un río, un embalse), lo más cercano que valga.
  function loTocado(t,e,capa){const id=x=>x?.closest?.('[data-id]')?.dataset.id,vale=i=>i&&ix.by.get(i)?.cat===CAT[capa];let i=id(t);if(vale(i))return i;
    if(capa==='municipio'||capa==='comarca')return null;
    for(const r of [8,16,24])for(let k=0;k<8;k++){i=id(document.elementFromPoint(e.clientX+r*Math.cos(k*Math.PI/4),e.clientY+r*Math.sin(k*Math.PI/4)));if(vale(i))return i}return null}
  // Con el dedo, 151 de los 204 municipios son demasiado pequeños en el mapa entero: el primer toque abre su comarca, con el
  // mismo encuadre con que se aprendió, y el segundo contesta. Tocar fuera abre la otra comarca: equivocarse aquí no cuenta.
  function demasiadoPequeno(id,e){if(e.pointerType!=='touch')return false;const b=cajaDe1(id),lado=Math.sqrt(b.width*b.height)*svg.clientWidth/vb.w;if(lado>=30)return false;
    const com=ix.by.get(ix.munCom.get(id)),v=encajarVista(cajaDe(com.municipios),{...opVista(),margen:.12}),abre=com.municipios.length>1&&(v.w<vb.w*.8||!!ui.abierta&&ui.abierta!==com.id);
    if(!abre&&lado>=22)return false;
    if(!ui.vbAntes)ui.vbAntes={...destino()};
    if(abre){ui.abierta=com.id;volar(v,320);return true}
    const [x,y]=aUsuario(e.clientX,e.clientY);zoom(Math.max(2,Math.min(5,52/lado)),x,y,300);return true}
  function toque(t,e){
    if(ui.paseo){andar(1);return}
    if(ui.modo==='serie'){tocarEnSerie(t,e);return}
    if(ui.modo==='examen'){if(ui.exa.dada!=null&&performance.now()-ui.cuando>350)sigueExamen();return}
    if(ui.modo==='practicar'){
      if(ui.verRuta||ui.tipo==='mira')return;const tj=ui.actual;if(!tj)return;
      if(ui.fase==='respuesta'){if(performance.now()-ui.cuando>350)seguir();return}
      const capa=preguntaEnMapa();if(!capa)return;
      const id=loTocado(t,e,capa);if(!id||(capa==='municipio'&&demasiadoPequeno(id,e)))return;
      const suyo=capa==='comarca'?ix.munCom.get(id):id;
      if(ui.paso){tocarRecorrido(suyo,e);return}
      ui.resultado=aciertoMapa(tj,id);ui.pulsado=suyo;onda(e,ui.resultado?'ok':'ko');responderYa();
    }else if(ui.modo==='esquemas'){const id=t?.closest?.('[data-id]')?.dataset.id;if(!id)return;localizar(id);const f=side.querySelector(`[data-ir="${id}"]`);side.querySelectorAll('.aqui').forEach(x=>x.classList.remove('aqui'));if(f){const li=f.closest('li,tr')||f;li.classList.add('aqui');li.scrollIntoView({block:'nearest',behavior:quieto.matches?'auto':'smooth'})}
    }else{const id=t?.closest?.('[data-id]')?.dataset.id;if(!id){cerrarFicha();return}irA(id)}
  }
  const responderYa=()=>{ui.fase='respuesta';ui.cuando=performance.now();quitarHover();pintarTarjeta();seguirSolo()};
  // Al acertar en el mapa, sigue solo con «Bien»: la barra del botón lo enseña y cualquier toque manda. Se quita en Ajustes; con nota que leer, espera.
  const SOLO='bm-terr-solo';let solo=true;try{solo=localStorage.getItem(SOLO)!=='no'}catch(e){}
  let soloT=0;const pararSolo=()=>{clearTimeout(soloT);soloT=0;side.querySelector('.tn.solo')?.classList.remove('solo')};
  function seguirSolo(){pararSolo();const tj=ui.actual;if(!solo||tj?.modo!=='mapa'||!ui.resultado||tj.nota||document.hidden)return;
    side.querySelector('.tn.good')?.classList.add('solo');soloT=setTimeout(()=>{soloT=0;if(el.isConnected&&ui.modo==='practicar'&&!ui.verRuta&&ui.actual===tj&&ui.fase==='respuesta')calificar('good')},1500)}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pararSolo()});
  el.addEventListener('pointerdown',e=>{if(soloT&&!svg.contains(e.target))pararSolo()},true);
  // Seguir = la nota que ya está señalada. Tocar otra vez el mapa, el aviso, Intro o la barra: sin bajar a los botones.
  function seguir(){const n=ui.sugerida;if(n)calificar(n)}

  // ---------- recorridos: tocar los municipios (o las comarcas) en orden ----------
  const nomP=id=>ui.paso?.et?.get(id)??ix.nom(id);
  function tocarRecorrido(id,e){
    const p=ui.paso,bueno=p.ids[p.i],{r,que}=tocarPaso(p,id);ui.paso=r;onda(e,que==='bien'?'ok':'ko');
    if(que==='bien'){marcar([id],'ok',true);if(p.cad){sinNumerar();numerar(r.ids.slice(0,r.i).filter(x=>['municipio','comarca'].includes(capaDe(x))))};cerrarChip()}
    else if(que==='enseña'){marcar([bueno],'casi',true);latir(bueno);abrirChip(`Era <b>${esc(nomP(bueno))}</b>`,'casi',2200)}
    else{if(que!=='antes'){marcar([id],'ko',true);setTimeout(()=>{desmarcar([id],'ko')},900)}abrirChip(que==='despues'?`<b>${esc(nomP(id))}</b> va más adelante`:que==='antes'?`<b>${esc(nomP(id))}</b> ya está`:`${esc(nomP(id))} no`,'ko',2000)}
    if(r.i>=r.ids.length){setTimeout(()=>{if(ui.paso===r&&ui.fase==='pregunta')responderYa()},que==='bien'?350:1100);return}
    ponCapa();if(!p.cad||que==='bien')pintarPasos();if(capaDe(p.ids[p.i])!==capaDe(r.ids[r.i]))encuadrarPaso();
  }
  // «Después de Oropesa»: cuatro opciones, la buena, una que viene más adelante y las que tiene al lado.
  function pintarCadena(){const c=side.querySelector('.terr-cad'),p=ui.paso;if(!c)return;const id=p.ids[p.i];
    if(p.ops?.i!==p.i){let otras;
      if(p.et){const eti=p.et.get(id),todas=p.bolsa,v=new Set([eti]);otras=[];for(const x of [...p.ids.slice(p.i+1).map(k=>p.et.get(k)),...crearSerie(todas).cola])if(otras.length<3&&!v.has(x)){v.add(x);otras.push(x)}
        otras=otras.map(x=>{const k='o:'+x;p.et.set(k,x);return k})}
      else{const dichas=p.ids.slice(0,p.i),luego=p.ids.slice(p.i+1).find(x=>x!==id&&!dichas.includes(x));otras=[...(luego&&capaDe(luego)===capaDe(id)?[luego]:[]),...cercanos([...new Set(p.ids.filter(x=>capaDe(x)===capaDe(id)))],3)].slice(0,3)}
      p.ops={i:p.i,l:crearSerie([id,...otras]).cola}}
    const ant=p.ids[p.i-1],cosa={rio:'¿A qué río va?',embalse:'¿A qué embalse va?'}[capaDe(id)];
    c.innerHTML=`<p class="terr-ant"><span>${p.dice?p.dice(p.i):cosa||(ant&&capaDe(ant)===capaDe(id)?`Después de <b>${esc(ix.nom(ant))}</b>`:'Pasa primero por')}</span><span class="terr-mut num">${p.i+1} / ${p.ids.length}</span></p><div class="terr-nombres">${p.ops.l.map(o=>`<button class="btn sec" type="button" data-cad="${esc(o)}">${esc(nomP(o))}</button>`).join('')}</div>`;
    if(p.donde){svg.querySelectorAll('.on').forEach(x=>x.classList.remove('on'));svg.querySelectorAll('.l-lab .rev').forEach(x=>x.classList.remove('rev'));marcar(p.donde(p.i),'on',true)}
    c.querySelectorAll('[data-cad]').forEach(b=>b.onclick=()=>{if(ui.fase!=='pregunta'||ui.paso.ids[ui.paso.i]!==id)return;if(b.dataset.cad!==id){b.disabled=true;b.classList.add('ko')}tocarRecorrido(b.dataset.cad,null)})}

  // ---------- con ayuda, el municipio se busca solo dentro de su comarca, con los que ya se saben escritos ----------
  const cercaDe=()=>ui.verRuta||ui.modo!=='practicar'?null:comarcaAyuda(ui.actual,ix.by,ui.ayuda);
  function cercar(c){aislar(null);if(!c)return;el.dataset.aislar=c;for(const m of ix.by.get(c).municipios)elMun.get(m).classList.add('ais')}
  const areas=new Map(pkg.municipios.map(m=>[m.id,areaMun(m)]));
  // cuatro como mucho, siempre los mismos: así orientan y no dan la respuesta por descarte
  const anclas=(c,sin)=>ix.by.get(c).municipios.filter(m=>acertada(S.cartas['mun-loc:'+m])&&!sin.includes('mun-loc:'+m)).sort((a,b)=>areas.get(b)-areas.get(a)).slice(0,4);

  // ---------- pasear un recorrido: un toque, un municipio más, numerado en el mapa ----------
  // suelto: no es un recorrido, son cosas nuevas que se enseñan de una en una (sin número)
  function pasear(ids,{ent=null,base=0,fin=null,suelto=false,boton='Preguntar'}={}){
    limpiar();ui.paseo={ids,base,ent,fin,suelto,boton,i:-1,v0:{...destino()}};el.dataset.capa=capaDe(ids.at(-1))||'municipio';if(ent&&enElMapa(ent)&&['rio','via'].includes(capaDe(ent))){enElMapa(ent).classList.add('guia');el.classList.add('guiada')}
    encuadrar(()=>{const c=cajaDe(expandir(ids.filter(id=>ids.length<2||capaDe(id)!=='rio')));if(!c)return;if(suelto)encajarCon(c,ids,conMun(ids[0])?.05:.3,true);else encajar(c,.45)});andar(1)}
  function andar(d){const p=ui.paseo;if(!p)return;const i=p.i+d;if(i<0)return;if(i>=p.ids.length){acabarPaseo();return}
    if(d<0)desmarcar([p.ids[p.i]].filter(x=>!p.ids.slice(0,p.i).includes(x)),'on');p.i=i;const id=p.ids[i],mun=x=>['municipio','comarca'].includes(capaDe(x));
    if(capaDe(id)==='pico'){svg.querySelectorAll('.l-mun .on').forEach(x=>x.classList.remove('on'));marcar(ix.by.get(id).municipios,'on')}
    if(i&&d>0&&capaDe(id)==='parque')desmarcar([p.ids[i-1]],'on');if(d<0&&capaDe(id)==='parque')p.ids.forEach(x=>x!==id&&desmarcar([x],'on'));marcar([id],'on',true);sinNumerar();const hasta=p.ids.slice(0,i+1).filter(mun);if(!p.suelto)numerar(hasta,p.base);latir(id);
    abrirChip(`<button type="button" data-anda="-1" aria-label="Anterior"${i?'':' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><span><b>${mun(id)&&!p.suelto?`${p.base+hasta.length} `:''}${esc(ix.nom(id))}</b>${capaDe(id)==='pico'?`<small>${ix.by.get(id).altitud} m · ${esc(ix.by.get(id).municipios.map(ix.nom).join(' / '))}</small>`:''}</span><button type="button" data-anda="1" aria-label="${i<p.ids.length-1?'Siguiente':'Terminar'}">${i<p.ids.length-1?ICO.sigue:ICO.bien}</button>`,'paseo');
    const b=side.querySelector('#terrAnda');if(b)b.textContent=i<p.ids.length-1?'Siguiente':p.boton}
  function acabarPaseo(){const p=ui.paseo;if(!p)return;ui.paseo=null;cerrarChip();if(p.fin){p.fin();return}volar(conAlto(p.v0));if(ui.modo==='esquemas')pintarEsquemas();else if(ui.modo==='explorar')pintarExplorar();else pintarTarjeta()}
  // Otros de lo mismo, los más cercanos: las opciones que de verdad se confunden.
  function cercanos(ids,n){const cen=i=>{const b=cajaDe1(i)||cajaDe(expandir([i]));return [b.x+(b.width??b.w)/2,b.y+(b.height??b.h)/2]},ps=ids.map(cen),capa=capaDe(ids[0]);
    return [...ix.by.values()].filter(e=>capaDe(e.id)===capa&&!ids.includes(e.id)&&piezas(e.id).length).map(e=>{const q=cen(e.id);return [Math.min(...ps.map(p=>Math.hypot(p[0]-q[0],p[1]-q[1]))),e.id]}).sort((a,b)=>a[0]-b[0]).slice(0,n).map(x=>x[1])}
  // Los municipios de un recorrido, de cerca; pero no antes de que toque decirlos.
  function encuadrarPaso(){const p=ui.paso;if(!p||p.et||capaDe(p.ids[p.i])!=='municipio')return;encuadrar(()=>{if(ui.paso!==p&&ui.paso?.ids!==p.ids)return;if(!ui.vbAntes)ui.vbAntes={...destino()};encajar(cajaDe(p.ids.filter(id=>capaDe(id)==='municipio')),.45)})}
  function pintarPasos(){
    if(ui.paso.elige){side.querySelectorAll('[data-elige]').forEach(b=>{const k=ui.paso.ids.indexOf(b.dataset.elige),ya=k>=0&&k<ui.paso.i;b.classList.toggle('ok',ya);if(ya)b.disabled=true});return}
    if(ui.paso.cad){pintarCadena();return}
    const c=side.querySelector('.terr-pasos');if(!c)return;const p=ui.paso;
    c.innerHTML=p.ids.map((id,i)=>`<li class="${i<p.i?'ya':i===p.i?'cur':''}">${i<p.i?esc(ix.nom(id)):p.orden===false?'·':capaDe(id)==='rio'?'Río':capaDe(id)==='embalse'?'Embalse':i+1-(capaDe(p.ids[0])!==capaDe(id)?1:0)}</li>`).join('');c.scrollTo?.({left:c.querySelector('.cur')?.offsetLeft-80||0,behavior:quieto.matches?'auto':'smooth'})}

  // ---------- modo Practicar ----------
  const limiteNuevas=()=>{const n=Number(S.config?.nuevas);return Number.isFinite(n)&&n>0?n:NUEVAS_POR_DIA};
  function cargar(excluir=null){
    const r=siguiente(tarjetas,S,{nivel:ui.nivel,comarca:ui.comarca,excluir,limite:limiteNuevas(),lecciones});
    ui.actual=enMapa(r.tarjeta,ix.by,id=>!!piezas(id).length);const c0=S.cartas[ui.actual?.id];ui.ayuda=conAyuda(c0);if(ui.ayuda)ui.actual=altitudEnOpciones(ui.actual,ix.by,pkg.picos);ui.actual=barajar(comarcaEnOpciones(ui.actual));const rec=recorridoDe(ui.actual,id=>!!piezas(id).length),mas=k=>ui.ayuda?3:Math.max(3,Math.min(6,12-k));ui.paso=rec?{...rec,i:0,intento:0,fallos:0,...(rec.orden?(ui.ayuda?{cad:true,i:ui.actual.id.startsWith('arr-des:')?0:1}:{}):{elige:crearSerie([...rec.ids,...cercanos(rec.ids,mas(rec.ids.length))]).cola})}:pasosConNombres(ui.actual,mas);
    ui.abierta=null;ui.previo=!!(rec?.orden&&!c0);ui.sugerida=null;ui.tipo=r.tipo;ui.leccion=r.leccion||null;ui.fase='pregunta';ui.pulsado=null;ui.resultado=null;ui.elegida=null;
    ponCapa();
  }
  // Lo que no está dibujado en el mapa también se pregunta con opciones: los nudos de una carretera, en cadena («En Ocaña, ¿con qué enlaza?»);
  // los picos de una sierra, de más alto a más bajo; las lagunas de un municipio y los afluentes de un río, entre otros de verdad.
  function pasosConNombres(t,mas=()=>3){
    if(!t)return null;const [tipo,ent,n]=t.id.split(':'),k=(Number(n)||1)-1,base={i:0,intento:0,fallos:0};
    if(tipo==='via-nud'){const ns=ix.by.get(ent).nudos.map(id=>ix.by.get(id)).filter(Boolean).slice(k*6,k*6+6);
      return ns.length>1?{...base,orden:true,cad:true,ids:ns.map(x=>x.id),et:new Map(ns.map(x=>[x.id,x.enlace.join(' / ')])),bolsa:pkg.nudos.map(x=>x.enlace.join(' / ')),dice:i=>`En <b>${esc(ns[i].lugar)}</b>, ¿con qué enlaza?`,donde:i=>ns[i].municipios}:null}
    if(tipo==='sie-pic'){const ps=pkg.picos.filter(p=>p.sierra===ent).sort((a,b)=>b.altitud-a.altitud),tr=ps.slice(k*5,k*5+5),ant=i=>ps[k*5+i-1];
      return {...base,orden:true,cad:true,capa:'sierra',ids:tr.map(p=>p.id),et:new Map(tr.map(p=>[p.id,p.nombre])),bolsa:pkg.picos.filter(p=>p.sierra!==ent).map(p=>p.nombre),dice:i=>ant(i)?`Después de <b>${esc(ant(i).nombre)}</b>, ${ant(i).altitud} m`:ps.length>1?'El más alto':'Su único pico',donde:i=>[ent,...tr.slice(0,i).flatMap(p=>p.municipios)]}}
    if(tipo==='mun-lag'){const ids=t.r[0].items,c=ix.munCom.get(ent),otras=pkg.lagunas.filter(l=>!ids.includes(l.id)).sort((a,b)=>(ix.munCom.get(b.municipio)===c)-(ix.munCom.get(a.municipio)===c)).slice(0,mas(ids.length)).map(l=>l.id);
      return {...base,orden:false,ids,elige:crearSerie([...ids,...otras]).cola}}
    // alguna carretera o algún embalse sin dibujar: por su nombre
    if(tipo==='mun-via'){const ids=t.resaltar.slice(1),otras=crearSerie(pkg.carreteras.map(v=>v.id).filter(v=>!ids.includes(v))).cola.slice(0,mas(ids.length));return {...base,orden:false,ids,elige:crearSerie([...ids,...otras]).cola}}
    if(tipo==='rio-emb'){const noms=t.r[0].items,otros=crearSerie(pkg.rios.flatMap(x=>x.embalses_txt||[]).filter(x=>!noms.includes(x))).cola.slice(0,mas(noms.length)),k=x=>'o:'+x;return {...base,orden:false,ids:noms.map(k),et:new Map([...noms,...otros].map(x=>[k(x),x])),elige:crearSerie([...noms,...otros].map(k)).cola}}
    if(tipo==='rio-afl'){const r=ix.by.get(ent),noms=[...(r.afluentes_der||[]),...(r.afluentes_izq||[]),...(r.afluentes||[])],id=x=>pkg.rios.find(y=>y.corto===x)?.id||'o:'+x,
      otros=crearSerie(pkg.rios.map(x=>x.corto).filter(x=>x!==r.corto&&!noms.includes(x))).cola.slice(0,mas(noms.length)),todos=[...noms,...otros];
      return {...base,orden:false,ids:noms.map(id),et:new Map(todos.map(x=>[id(x),x])),elige:crearSerie(todos.map(id)).cola}}
    return null}
  // «¿Qué comarca está resaltada?», con ayuda: entre las que tiene al lado.
  function comarcaEnOpciones(t){
    if(t?.id.startsWith('pic-sie:')&&t.modo==='pregunta'){const n=t.r[0].v,o=crearSerie(pkg.sierras.map(x=>x.nombre).filter(x=>x!==n)).cola.slice(0,3),ops=crearSerie([n,...o]).cola;return {...t,modo:'test',opciones:ops,correcta:ops.indexOf(n),soloNombre:true}}
    if(!ui.ayuda||!t?.id.startsWith('com-nom:'))return t;const de=crearSerie([t.ent,...cercanos([t.ent],3)]).cola;return {...t,modo:'test',opciones:de.map(ix.nom),correcta:de.indexOf(t.ent),soloNombre:true}}
  // en las que no se tocan, el mapa enseña solo la capa de la que se habla
  const CAPA_TIPO={rio:'rio',emb:'rio',canal:'embalse',arr:'rio',sie:'sierra',pic:'sierra',via:'via',mun:'municipio',lag:'municipio',pue:'municipio',com:'comarca',par:'municipio',con:'parque'};
  const ponCapa=()=>{const t=ui.actual;el.dataset.capa=!t?'':/^(com|mun)-par:/.test(t.id)?ui.fase==='respuesta'?'parque':t.id.startsWith('com')?'comarca':'municipio':t.modo==='mapa'?t.capa:ui.paso?.elige&&ui.fase==='pregunta'?'nada':ui.paso?.et&&ui.fase==='pregunta'?ui.paso.capa||'municipio':ui.paso&&ui.fase==='pregunta'?capaDe(ui.paso.ids[Math.min(ui.paso.i,ui.paso.ids.length-1)]):t.id.startsWith('mun-via')?'via':CAPA_TIPO[t.id.split(/[-:]/)[0]]||''};
  function pintarSub(){
    const c=contador(tarjetas,S,{limite:limiteNuevas()}),cur=ui.modo==='practicar'&&ui.actual?({nueva:'new',cola:'learning',repaso:casiMadura(S.cartas[ui.actual.id],16)?'review':'learning'})[ui.tipo]:'';
    el.querySelector('#terrSub').innerHTML=[['new',c.nuevas,'nuevas'],['learning',c.fallos,'por afianzar'],['review',c.repasos,'casi sabidas']].map(([k,n,t])=>`<span class="${k}${cur===k?' cur':''}" title="${n} ${t}">${n}</span>`).join('');
    el.querySelector('#terrSub').dataset.tip=`${c.nuevas} nuevas · ${c.fallos} por afianzar · ${c.repasos} casi sabidas`;
    const tot=c.hechas+c.nuevas+c.fallos+c.repasos;el.querySelector('#terrProg i').style.width=(tot?Math.round(c.hechas/tot*100):0)+'%';
  }
  // ---------- bloques de respuesta (listas, recorridos, tablas, reglas) ----------
  let enlazar=false; // en Practicar los nombres no son enlaces (no distraen); en Explorar y Esquemas sí
  const ref=x=>{if(typeof x==='string'&&ix.by.has(x)){const n=esc(ix.nom(x));return enlazar?`<button class="terr-link plain" data-ir="${esc(x)}">${n}</button>`:`<span data-loc="${esc(x)}">${n}</span>`}return esc(x)};
  const celda=c=>c&&typeof c==='object'?(c.id?ref(c.id):c.ids?c.ids.map(ref).join(', '):''):esc(c??'');
  const sw=c=>c&&comIdx.has(c)?`<i class="sw c${comIdx.get(c)}"></i>`:'';
  function rutaHTML(items,ent='',base=0){
    const num=items.map((x,i)=>({...x,n:base+i+1}));if(items.length<5)return listaRuta(num);
    return `<div class="terr-etapas">${etapas(items,ix.munCom).map(e=>{const b=base;base+=e.length;const cs=[...new Set(e.map(x=>ix.munCom.get(x.mun)))];
      return `<button type="button" data-paseo="${esc(e.map(x=>x.mun).join())}" data-ent="${esc(ent)}" data-base="${b}"><span class="n">${b+1}-${base}</span><span><b>${esc(ix.nom(e[0].mun))}</b> <i>a</i> <b>${e[0].mun===e.at(-1).mun?`${esc(ix.nom(e.at(-2).mun))}</b> <i>y otra vez</i> <b>`:''}${esc(ix.nom(e.at(-1).mun))}</b><small>${cs.map(c=>sw(c)+esc(ix.nom(c))).join(' · ')}</small></span>${ICO.sigue}</button>`}).join('')}</div>
      <details class="terr-ver"><summary>Ver la lista</summary>${listaRuta(num)}</details>`;
  }
  // Municipios por zonas: cada fila son unos pocos vecinos; tocarla los enseña juntos en el mapa.
  const nms=ids=>ids.map((id,i)=>`<span class="terr-zn"><span class="terr-link plain">${esc(ix.nom(id))}</span>${i<ids.length-1?'<i> ·</i>':''}</span>`).join(' ');
  const zonaHTML=(ids,titulo='',sub='')=>`<button type="button" data-zona="${esc(ids.join())}"><span></span><span>${titulo?`<b>${titulo}</b>`:nms(ids)}${sub?`<small>${sub}</small>`:''}</span>${ICO.sigue}</button>`;
  function listaRuta(items){
    const grupos=[];for(const it of items){const c=ix.munCom.get(it.mun),g=grupos[grupos.length-1];if(g&&g.c===c)g.items.push(it);else grupos.push({c,items:[it]})}
    return `<ol class="terr-ruta">${grupos.map(g=>`<li class="terr-ruta-g"><p class="terr-ruta-h">${sw(g.c)}${esc(ix.nom(g.c)||'')}</p><ol>${g.items.map(it=>`<li><span class="n">${it.n??''}</span><span>${ref(it.mun)}${it.marca?'<sup>*</sup>':''}${it.nota?` <small>${esc(it.nota)}</small>`:''}</span></li>`).join('')}</ol></li>`).join('')}</ol>`;
  }
  function bloques(bs){return (bs||[]).map(b=>{
    if(b.k==='txt')return `<div class="terr-ans">${esc(b.v)}</div>`;
    if(b.k==='nota')return b.v?`<p class="terr-mut">${esc(b.v)}</p>`:'';
    if(b.k==='cifra')return `<div class="terr-cifra"><span class="terr-big">${esc(b.v)}</span></div>`; // 10/12: sin reglas mnemotécnicas
    if(b.k==='lista'){const tag=b.orden?'ol':'ul';return `<${tag} class="terr-lst${b.orden?' num':''}">${b.items.map(x=>`<li>${ix.by.get(x)?.cat==='comarca'?sw(x):''}${ref(x)}</li>`).join('')}</${tag}>`}
    if(b.k==='tabla')return `<div class="terr-tabw"><table class="terr-tab"><thead><tr>${b.cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${b.filas.map(f=>`<tr>${f.map(c=>`<td${typeof c==='string'&&/^\d[\d.]*( m)?$/.test(c)?' class="num"':''}>${celda(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    if(b.k==='ruta')return listaRuta(b.items);
    if(b.k==='grupos')return b.grupos.map(g=>`<div class="terr-row"><h4>${esc(g.t)}</h4><div class="terr-chips">${g.items.map(x=>`<span class="terr-chip">${ref(x)}</span>`).join('')}</div></div>`).join('');
    return '';
  }).join('')}

  // ---------- «Mira»: antes de cada bloque nuevo, lo que se va a preguntar, en el mapa y en una lista (10/12) ----------
  function pintarMira(l){
    const m=l.mira,nom=id=>`<span data-loc="${esc(id)}">${esc(ix.nom(id))}</span>`,lista=(ids,extra)=>`<ol class="terr-esq-l num">${ids.map(id=>`<li>${ix.by.get(id)?.cat==='comarca'?sw(id):''}<span class="nm">${nom(id)}</span>${extra?`<span class="terr-mut">${extra(id)}</span>`:''}</li>`).join('')}</ol>`;
    const de=l.de>1?`, ${l.n} de ${l.de}`:'';let tag='Nuevo',h='',cuerpo='',foco=[],capa='';
    el.classList.remove('con-vias');
    if(m.tipo==='com'){tag=m.todas?'Repaso':'Comarcas nuevas';h=m.todas?'Las 10 comarcas':`Mira dónde están estas ${m.ids.length} comarcas`;cuerpo=lista(m.ids,id=>`${ix.by.get(id).municipios.length} mun.`);capa='comarca';marcar(m.ids,'on',true)}
    else if(m.tipo==='mun'){tag=`Bloque nuevo · ${esc(l.titulo)}${de}`;h=`Mira dónde están estos ${m.ids.length} municipios`;cuerpo=lista(m.ids);capa='municipio';
      if(m.com){for(const id of ix.by.get(m.com).municipios)elMun.get(id)?.classList.add('ais');el.dataset.aislar=m.com}foco=m.ids;
      marcar(m.ids,'on',true)}
    else if(m.tipo==='comarca'){const c=ix.by.get(m.com);tag='Repaso de la comarca';h=`${esc(c.nombre)}: sus ${c.municipios.length} municipios`;cuerpo=`<ul class="terr-esq-l terr-cols">${porNombre(c.municipios).map(x=>`<li><span class="nm">${nom(x)}</span></li>`).join('')}</ul>`;capa='municipio';aislar(m.com)}
    else if(m.tipo==='rio'){const r=ix.by.get(m.rio),padre=pkg.rios.find(x=>(x.afluentes_der||[]).includes(r.corto)||(x.afluentes_izq||[]).includes(r.corto)||(x.afluentes||[]).includes(r.corto));
      const margen=padre?((padre.afluentes_der||[]).includes(r.corto)?' por la margen derecha':(padre.afluentes_izq||[]).includes(r.corto)?' por la margen izquierda':''):'';
      const trozo=m.hasta?r.municipios.slice(m.desde,m.hasta):r.municipios,embs=m.hasta?[]:pkg.embalses.filter(e=>e.rio===r.id);tag=`Río nuevo${de}`;h=esc(r.nombre);
      cuerpo=`<p>${padre?`Afluente del ${esc(padre.nombre.replace(/^Río /,''))}${margen}.`:r.id==='rio-tajo'?'El río principal de la provincia.':''}${embs.length?` Embalses: ${embs.map(e=>esc(e.nombre.replace(/^Embalse (de |del )?/,''))).join(', ')}.`:''}</p>${trozo.length?`<h4 class="terr-esq-h">Por dónde pasa, en orden</h4>${rutaHTML(trozo.map(x=>({mun:x})),r.id,m.desde||0)}`:''}${r.fuera?.length&&(!m.hasta||m.hasta===r.municipios.length)?`<p class="terr-mut">Fuera de la provincia: ${esc(r.fuera.join(', '))}.</p>`:''}`;
      capa='rio';foco=[...(m.hasta?[]:[r.id]),...trozo,...embs.map(e=>e.id)];marcar([r.id,...embs.map(e=>e.id)],'on',true)}
    else if(m.tipo==='emb'){tag='Embalses nuevos';h=l.titulo;cuerpo=lista(m.ids,id=>{const e=ix.by.get(id);return e.municipio?nom(e.municipio):''});capa='embalse';foco=m.ids;marcar(foco,'on',true)}
    else if(m.tipo==='picos'){capa='sierra';foco=m.ids}
    else if(m.tipo==='sie'){const x=m.sie&&ix.by.get(m.sie),ps=m.picos.map(id=>ix.by.get(id));tag=m.sie?`Sierra nueva${de}`:'Picos nuevos';h=x?esc(x.nombre):'Picos sin sierra';
      cuerpo=ps.length?bloques([{k:'tabla',cols:['Pico','Altitud','Municipio'],filas:ps.map(p=>[{id:p.id},`${p.altitud} m`,{ids:p.municipios}])}]):'<p class="terr-mut">El temario no le da picos.</p>';
      capa='sierra';foco=[...(x?[x.id]:[]),...new Set(ps.flatMap(p=>p.municipios)),...ps.filter(p=>p.punto).map(p=>p.id)];marcar(foco,'on',true)}
    else if(m.tipo==='pares'||m.tipo==='puertos'){tag='Nuevo';h=esc(l.titulo);cuerpo=l.tarjetas.map(id=>bloques(porId.get(id).r)).join('');foco=l.tarjetas.flatMap(id=>porId.get(id).resaltar||[]);marcar(foco,'on',true)}
    else if(m.tipo==='lag'){const ls=m.ids.map(id=>ix.by.get(id)),ms=[...new Set(ls.map(x=>x.municipio))];tag='Lagunas nuevas';h=esc(l.titulo);
      cuerpo=bloques([{k:'tabla',cols:['Municipio','Lagunas'],filas:ms.map(mu=>[{id:mu},{ids:ls.filter(x=>x.municipio===mu).map(x=>x.id)}])}]);capa='municipio';foco=ms;marcar(foco,'on',true)}
    else if(m.tipo==='arr'){const as=m.ids.map(id=>ix.by.get(id));tag=`Arroyos nuevos${de}`;h=esc(l.titulo);
      cuerpo=lista(m.ids,id=>ix.by.get(id).cara?`cara ${ix.by.get(id).cara}`:'');
      capa=m.dest&&ix.by.get(m.dest)?.cat==='embalse'?'embalse':'rio';foco=[...(m.dest?[m.dest]:[]),...new Set(as.flatMap(a=>a.municipios))];marcar(foco,'on',true)}
    else if(m.tipo==='via'){const v=ix.by.get(m.via),rec=(v.recorrido||[]).filter(x=>x.mun);tag=`Carretera nueva${de}`;h=esc(v.nombre);
      cuerpo=`${v.sentido?`<p>${esc(v.sentido)}.</p>`:''}${rec.length?`<h4 class="terr-esq-h">Por dónde pasa, en orden</h4>${rutaHTML(rec,v.id)}`:''}${v.fuera?.length?`<p class="terr-mut">${esc(lista0(v.fuera))}.</p>`:''}`;
      capa='via';el.classList.add('con-vias');foco=[v.id,...rec.map(x=>x.mun)];marcar([v.id],'on',true)}
    else if(m.tipo==='cruces'){tag=`Nuevo${de}`;h='Municipios donde se cruzan carreteras';cuerpo=lista(m.ids,id=>`${recorridoDe(porId.get('mun-via:'+id))?.ids.length||''} carreteras`);capa='via';el.classList.add('con-vias');foco=l.tarjetas.flatMap(id=>porId.get(id).resaltar||[]);marcar(foco,'on',true)}
    else if(m.tipo==='par'){capa='parque';foco=m.ids}
    else if(m.tipo==='tabla'){h=esc(l.titulo);cuerpo=bloques([{k:'tabla',cols:m.cols,filas:m.filas},{k:'nota',v:m.nota}]);capa='municipio';foco=m.foco||[];marcar(foco,'on',true)}
    else{tag='Nuevo';h=esc(l.titulo);cuerpo=`<p>${l.tarjetas.length} preguntas.</p>`}
    // Lo que se ve en el mapa se presenta de uno en uno, y su nombre se queda puesto: nada de leer una lista y buscar cada nombre (25/12).
    if(['com','mun','emb','par','picos'].includes(m.tipo)&&!m.todas&&m.ids.length>1){
      pon(`${lineaRuta(l)}<h3 class="terr-q">${{com:'Comarcas nuevas',mun:'Municipios nuevos',emb:'Embalses nuevos',par:'Los 8 parques y su zona',picos:'Cerros nuevos'}[m.tipo]}</h3>`,'<div class="terr-card"><div class="terr-pie"><button class="btn" id="terrAnda" type="button">Siguiente</button></div></div>');
      pasear(m.ids,{suelto:true,boton:'Empezar',fin:empezarBloque});el.classList.toggle('foco',m.tipo==='com'||m.tipo==='par');side.querySelector('#terrAnda').onclick=()=>andar(1);enlazarRuta();return}
    el.dataset.capa=capa;
    el.classList.toggle('foco',m.tipo==='com'&&!m.todas);
    pon(`${lineaRuta(l)}<h3 class="terr-q">${h}</h3>`,`<div class="terr-card terr-mira"><div class="terr-esq-b">${cuerpo}</div>
      <div class="terr-pie"><button class="btn" id="terrEmpezar" type="button">Empezar</button></div></div>`);
    encuadrar(()=>{const caja=foco.length?cajaDe(expandir(foco)):null;if(caja)encajarCon(caja,[...foco,...expandir(foco)],m.tipo==='mun'?1.3:.2);else encajarTodo()});
    side.querySelector('#terrEmpezar').onclick=empezarBloque;enlazarRuta();
  }
  // El panel cambia de alto en el móvil: se encuadra cuando el mapa ya mide lo que va a medir.
  function encuadrar(f){trasMedir=f;if(listo)requestAnimationFrame(()=>{if(trasMedir===f){limitar();f()}})}
  const lista0=xs=>xs.length<=1?(xs[0]||''):xs.slice(0,-1).join(', ')+' y '+xs[xs.length-1];
  function empezarBloque(){if(ui.tipo!=='mira'||!ui.leccion)return;cambiar(x=>marcarVista(x,ui.leccion.id));cargar();pintarTarjeta()}

  // ---------- La ruta (10/12): en qué orden salen los bloques, cuáles están hechos y por cuál vas ----------
  function lineaRuta(bloque=null){const l=bloque||leccionActual(lecciones,S);if(!l)return '';const i=lecciones.indexOf(l),ts=l.tarjetas;
    const marcas=bloque?`<span class="terr-marcas" aria-hidden="true">${ts.length<=16?ts.map(id=>`<i class="${!S.cartas[id]?'':acertada(S.cartas[id])?'ok':'ko'}${ui.actual?.id===id?' cur':''}"></i>`).join(''):`<b><i style="width:${Math.round(ts.filter(id=>acertada(S.cartas[id])).length/ts.length*100)}%"></i></b>`}</span>`:'';
    return `<button class="terr-rutabtn" id="terrRutaBtn" type="button" title="Ver el orden de la ruta" aria-label="Bloque ${i+1} de ${lecciones.length}: ${esc(l.titulo)}. Ver la ruta"><span class="terr-mut">${bloque?'':'Sigue: '}${esc(l.titulo)}${l.de>1?` ${l.n}/${l.de}`:''}</span>${marcas}${ICO.sigue}</button>`}
  function pintarRuta(){
    limpiar();pintarSub();if(el.dataset.aislar)aislar(null);el.dataset.capa='';encajarTodo();
    const actual=leccionActual(lecciones,S),hechos=lecciones.filter(l=>leccionHecha(l,S)).length,grupos=[...new Set(lecciones.map(l=>l.grupo))];
    const estado=l=>leccionHecha(l,S)?'hecho':l===actual?'actual':'pendiente';
    pon('',`<div class="terr-card terr-rutav">
      <div class="terr-esq-top"><button class="terr-atras" id="terrRutaVolver" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Practicar</button><span class="terr-mut">${hechos} de ${lecciones.length} bloques hechos</span></div>
      <h3 class="terr-q">La ruta, en orden</h3>
      <p class="terr-mut">Además, ${ALTITUD_DIA} tarjetas de altitud al día.</p>
      <div class="terr-esq-b">${grupos.map(g=>{const ls=lecciones.filter(l=>l.grupo===g),h=ls.filter(l=>leccionHecha(l,S)).length,abierto=ls.includes(actual);
        return `<details class="terr-esq-grp"${abierto?' open':''}><summary><span>${esc(g)}</span><span class="terr-mut">${h} de ${ls.length}</span></summary><ol class="terr-ruta-l">${ls.map(l=>{const e=estado(l),ok=l.tarjetas.filter(id=>S.cartas[id]&&S.cartas[id].lastGrade&&S.cartas[id].lastGrade!=='again').length;
          return `<li class="${e}"${e==='actual'?' aria-current="step"':''}><i aria-hidden="true"></i><span>${esc(l.titulo)}${l.de>1?` <span class="terr-mut">${l.n} de ${l.de}</span>`:''}</span><span class="terr-mut">${e==='pendiente'?l.tarjetas.length:`${ok}/${l.tarjetas.length}`}</span></li>`}).join('')}</ol></details>`}).join('')}</div></div>`);
    side.querySelector('#terrRutaVolver').onclick=()=>{ui.verRuta=false;pintarTarjeta()};
    requestAnimationFrame(()=>{const li=side.querySelector('.terr-ruta-l li.actual'),c=side.querySelector('.terr-rutav .terr-esq-b');if(li&&c)c.scrollTop=li.offsetTop-c.offsetTop-c.clientHeight/2});
  }

  function pintarTarjeta(){
    if(ui.verRuta)return pintarRuta();
    limpiar();pintarSub();enlazar=false;
    const cerca=cercaDe();if(ui.modo==='practicar'&&(el.dataset.aislar||'')!==(cerca||''))cercar(cerca);
    if(ui.tipo==='mira'&&ui.leccion){ui.lejos=true;pintarMira(ui.leccion);return}
    const tj=ui.actual;
    if(!tj){
      const lim=ui.tipo==='limite',hechas=S.nuevas?.dia===localDayKey(Date.now())?S.nuevas.n:0;
      const msg=lim?`${hechas} nuevas hechas hoy. Nada pendiente.`:'Nada pendiente.';
      encuadrar(encajarTodo);
      pon(lineaRuta(),`<div class="terr-card fin"><svg class="terr-fin-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg><div><h3>Al día</h3><p>${msg}</p></div>${lim?`<div class="terr-mas"><button class="btn" data-mas="10">10 nuevas más</button><button class="btn sec" data-mas="20">20 más</button></div>`:''}${(b=>b?`<div class="terr-mas">${b}</div>`:'')((loDeHoy(S,ix.by).length>2?'<button class="btn sec" id="terrHoy" type="button">Señalar lo de hoy</button>':'')+(hayExamen()?'<button class="btn sec" id="terrExa" type="button">Examen</button>':''))}</div>`);
      side.querySelector('#terrExa')?.addEventListener('click',()=>empezarExamen('practicar'));
      side.querySelector('#terrHoy')?.addEventListener('click',()=>empezarSerie('Lo de hoy',loDeHoy(S,ix.by),{vuelta:'practicar'}));
      enlazarRuta();
      side.querySelectorAll('[data-mas]').forEach(b=>b.onclick=()=>{cambiar(x=>masNuevas(x,Number(b.dataset.mas)));cargar();pintarTarjeta()});return}
    ponCapa();
    el.classList.toggle('con-vias',tj.capa==='via'||(ui.fase==='respuesta'||!ui.paso)&&(tj.resaltar||[]).some(id=>ix.by.get(id)?.cat==='carretera'));
    if(tj.mostrar){if(ui.fase==='pregunta'||!tj.ops)marcar(tj.mostrar,'on');el.classList.add('foco')}
    // con ayuda, el río o la carretera se ve mientras se tocan sus municipios; después, de memoria
    if(ui.fase==='pregunta'&&nivelRecorrido(S.cartas[tj.id])<3&&/^(rio-mun|via-rec|rio-com|via-com|rio-afl):/.test(tj.id)){enElMapa(tj.ent)?.classList.add('guia');el.classList.add('guiada')}
    if(ui.fase==='pregunta'){
      if(tj.id.startsWith('pic-mun:')&&ui.ayuda&&tj.resaltar&&ix.by.get(tj.ent).sierra){marcar([ix.by.get(tj.ent).sierra],'on');el.classList.add('con-sierra')}
      if(cerca){ui.lejos=true;for(const k of anclas(cerca,[tj.id,...(ui.leccion?.tarjetas||[])]))rotDe.get(k)?.classList.add('rev');encuadrar(()=>encajar(cajaDe(ix.by.get(cerca).municipios),.12))}
      else if(/^mun-(lag|via):/.test(tj.id)&&ui.paso){marcar([tj.ent],'on',true);if(!ui.vbAntes)ui.vbAntes={...destino()};encuadrar(()=>encajar(cajaDe([tj.ent]),3))}
      else if(tj.id.startsWith('sie-pic:')&&ui.paso){if(!ui.vbAntes)ui.vbAntes={...destino()};encuadrar(()=>encajar(cajaDe(tj.resaltar),.5))}
      else if(ui.lejos){ui.lejos=false;encuadrar(encajarTodo)}} // al salir de una comarca o de una presentación, otra vez toda la provincia
    let cuerpo='';ui.sugerida=null;
    const previo=ui.previo&&ui.fase==='pregunta';
    if(previo)cuerpo='<div class="terr-pie"><button class="btn" id="terrAnda" type="button">Siguiente</button></div>';
    else if(ui.fase==='pregunta'){
      if(tj.modo==='mapa')cuerpo=`<div class="terr-pie"><button class="btn sec" id="terrNoSe" type="button">No lo sé</button></div>`;
      else if(tj.modo==='test')cuerpo=`<div class="terr-ops">${tj.opciones.map((o,i)=>`<button class="terr-op" data-op="${i}"><b>${'ABCD'[i]}</b><span>${esc(o)}</span></button>`).join('')}</div>`;
      else if(ui.paso?.cad)cuerpo='<div class="terr-cad"></div>';
      else cuerpo=`${ui.paso?.elige?`<div class="terr-nombres terr-elige">${ui.paso.elige.map(id=>`<button class="btn sec" type="button" data-elige="${esc(id)}">${esc(nomP(id))}</button>`).join('')}</div>`:ui.paso?`<ol class="terr-pasos" aria-label="Tócalos en el mapa${ui.paso.orden?', en orden':''}"></ol>`:''}<div class="terr-pie"><button class="btn${ui.paso?' sec':''}" id="terrVer" type="button">Mostrar respuesta</button></div>`;
    }else{
      let res='',donde=tj.resaltar||[];
      if(tj.modo==='mapa'){ // la respuesta se lee en el mapa, donde ya se está mirando: el panel no cambia de alto
        const bien=(tj.marca||tj.ok)[0],dato=ui.resultado&&!tj.nota?datoDe(tj,ix.by):tj.nota,nota=dato?`<small>${esc(dato)}</small>`:'';
        marcar(tj.resaltar?.filter(id=>!(tj.marca||tj.ok).includes(id))||[],'on',true);marcar(tj.marca||tj.ok,'ok',true);if(elPic.has(tj.ent))marcar([tj.ent],'on',true);if(ui.pulsado&&!ui.resultado)marcar([ui.pulsado],'ko',true);
        const otros=tj.ok.length>1&&!tj.marca?lista(tj.ok.map(ix.nom)):ix.nom(ui.resultado&&!tj.marca?ui.pulsado:bien);
        const pista=tj.pista&&!ui.resultado&&(!ui.pulsado||ix.munCom.get(ui.pulsado)!==ix.munCom.get(bien))?tj.pista:'';
        abrirChip(ui.resultado?`${ICO.bien}<span><b>${esc(otros)}</b>${nota}</span>${ICO.sigue}`:`<span>${ui.pulsado?(n=>n?`${n+1}.ª vez que tocas ${esc(ix.nom(ui.pulsado))}. `:`Has tocado ${esc(ix.nom(ui.pulsado))}. `)(vecesPor(tj.id,ui.pulsado)):''}${(ui.pulsado&&rumboA(ui.pulsado,bien))||`Es <b>${esc(otros)}</b>. `}${pista?` ${esc(pista)}`:''}${nota}</span>${ICO.sigue}`,ui.resultado?'ok toca':'ko toca');
        if(!ui.resultado){latir(bien);const k=ui.pulsado&&capaDe(bien)==='municipio'&&ancla(bien,ui.pulsado);if(k)rotDe.get(k)?.classList.add('rev')}
        donde=[...tj.ok,...(ui.pulsado?[ui.pulsado]:[])];ui.sugerida=ui.resultado?'good':'again';
      }else if(tj.modo==='test'){
        res=`<div class="terr-ops">${tj.opciones.map((o,i)=>`<div class="terr-op ${i===tj.correcta?'ok':i===ui.elegida?'ko':'off'}"><b>${'ABCD'[i]}</b><span>${esc(o)}${tj.de?` <span class="terr-mut">${esc(ix.nom(tj.de[i]))}</span>`:''}</span></div>`).join('')}</div>
          ${tj.de?bloques(tj.r.filter(b=>b.k!=='cifra')):tj.ops?bloques(tj.r):tj.soloNombre?'':`<p class="terr-res ${ui.resultado?'ok':'ko'}"><b>${ui.resultado?'Correcto.':'Incorrecto.'}</b> La buena es la ${'ABCD'[tj.correcta]}.</p>${bloques(tj.r)}`}`;
        if(tj.es)desmarcar([tj.es],'on');marcar(tj.resaltar||[],'on',true);if(tj.es)marcar([tj.es],'ok',true);if((tj.resaltar||[]).some(id=>capaDe(id)==='parque')){el.dataset.capa='parque';el.classList.add('foco')}
        ui.sugerida=ui.resultado?'good':'again';
      }else{res=bloques(tj.r);marcar(tj.resaltar||[],'on',true);const rec=recorridoDe(tj);if(rec){donde=rec.ids;if(rec.orden){const larga=b=>b.k==='ruta'||b.k==='lista';res=bloques(tj.r.filter(b=>!larga(b)))+`<details class="terr-ver"><summary>Ver la lista</summary>${tj.r.filter(larga).map(b=>b.k==='ruta'?listaRuta(b.items):bloques([b])).join('')}</details>`}if(rec.orden){donde=rec.ids.filter(id=>!['rio','embalse'].includes(capaDe(id)));numerar(donde)}}
        if(ui.paso&&ui.paso.i>=ui.paso.ids.length)ui.sugerida=notaRecorrido(ui.paso.fallos)}
      // una altitud suelta no se retiene: al responder se ve entre las de su sierra, de más alta a más baja
      if(tj.id.startsWith('pic-alt:')&&tj.modo!=='test'){const p=ix.by.get(tj.ent),L=p.sierra?pkg.picos.filter(q=>q.sierra===p.sierra).sort((a,b)=>b.altitud-a.altitud):[],k=L.findIndex(q=>q.id===p.id),v=L.slice(Math.max(0,Math.min(k-1,L.length-3)),Math.max(3,k+2));
        if(v.length>1)res+=`<ol class="terr-esc" aria-label="${esc(ix.nom(p.sierra))}, de más alto a más bajo">${v.map(q=>`<li${q.id===p.id?' class="yo"':''}><span>${esc(q.nombre)}</span><b class="num">${q.altitud} m</b></li>`).join('')}</ol>`}
      const bloq=tj.modo!=='pregunta'&&!ui.resultado,plazo=new Map(previewAnswers(S.cartas[tj.id]||{phase:'new'},{timezone:DEFAULT_CONFIG.timezone}).map(x=>[x.grade,x.display]));
      const bot=(n,t,k)=>`<button class="tn ${n}${ui.sugerida===n?' sug':''}" data-nota="${n}" type="button" title="${t} (${k})"${bloq&&n!=='again'?' disabled':''}>${t}<small>${n==='again'?'hoy, al final':esc(plazo.get(n)||'')}</small></button>`;
      cuerpo=`${res?`<div class="terr-res-b">${res}</div>`:''}<div class="terr-pie"><div class="terr-notas" role="group" aria-label="¿Cómo lo recordabas?">${bot('again','Otra vez',1)}${bot('hard','Difícil',2)}${bot('good','Bien',3)}</div></div>`;
      const ids=expandir(donde),v0={...destino()};
      encuadrar(()=>{const caja=cajaDe(ids),v=destino();if(caja&&tj.modo!=='mapa'){if(!ui.vbAntes)ui.vbAntes=v0;encajarCon(caja,ids,.3)}else if(caja&&(caja.w<v.w*.06&&caja.h<v.h*.06||caja.x<v.x||caja.y<v.y||caja.x+caja.w>v.x+v.w||caja.y+caja.h>v.y+v.h)){if(!ui.vbAntes)ui.vbAntes=v0;encajar(caja,1)}});
    }
    pon(`${ui.leccion||ui.tipo!=='repaso'?lineaRuta(ui.leccion||lecciones.find(l=>l.tarjetas.includes(tj.id))):''}
      <h3 class="terr-q"><span class="terr-tag terr-tag-${ui.tipo==='nueva'?'nueva':ui.tipo==='cola'||!casiMadura(S.cartas[tj.id],16)?'fallo':'rep'}" title="${ui.tipo==='nueva'?'Nueva':ui.tipo==='cola'?'Fallada':'Repaso'}"><span class="sr">${ui.tipo==='nueva'?'Nueva.':ui.tipo==='cola'?'Fallada.':'Repaso.'}</span></span>${esc(tj.pregunta.replace(' Púlsalo en el mapa.','')).replace(/\b(?:A|N|R|AP|CM|TO)-\d+/g,'<span class="terr-nb">$&</span>')}</h3>${tj.contexto?`<p class="terr-ctx">${esc(tj.contexto[0].toUpperCase()+tj.contexto.slice(1))}.</p>`:''}`,
      `<div class="terr-card" data-modo="${tj.modo}">${cuerpo}</div>`);
    enlazarRuta();
    if(previo){const vuelta=ui.vbAntes||{...destino()};pasear(recorridoDe(tj).ids,{ent:tj.ent,fin:()=>{ui.previo=false;ui.vbAntes=vuelta;pintarTarjeta()}});side.querySelector('#terrAnda').onclick=()=>andar(1);return}
    if(ui.paso&&ui.fase==='pregunta'){if(ui.paso.cad&&ui.paso.i===1){marcar([ui.paso.ids[0]],'ok',true);numerar([ui.paso.ids[0]])}pintarPasos();encuadrarPaso()}
    side.querySelectorAll('[data-elige]').forEach(b=>b.onclick=ev=>{if(ui.fase!=='pregunta'||!ui.paso||ui.paso.i>=ui.paso.ids.length)return;if(!ui.paso.ids.includes(b.dataset.elige)){b.disabled=true;b.classList.add('ko')}tocarRecorrido(b.dataset.elige,null)});
    side.querySelector('#terrVer')?.addEventListener('click',responderYa);
    side.querySelector('#terrNoSe')?.addEventListener('click',()=>{ui.pulsado=null;ui.resultado=false;responderYa()});
    side.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>elegir(Number(b.dataset.op)));
    side.querySelectorAll('[data-nota]').forEach(b=>b.onclick=()=>calificar(b.dataset.nota));
  }
  function elegir(i){const tj=ui.actual;if(!tj||tj.modo!=='test'||ui.fase!=='pregunta'||!(i in tj.opciones))return;ui.elegida=i;ui.resultado=i===tj.correcta;responderYa()}
  function calificar(nota){
    const tj=ui.actual;if(!tj||ui.fase!=='respuesta')return;
    if(tj.modo!=='pregunta'&&!ui.resultado&&nota!=='again')return;
    pararSolo();
    ui.deshacer={antes:A.estado(),tj,elegida:ui.elegida,resultado:ui.resultado,pulsado:ui.pulsado,paso:ui.paso,tipo:ui.tipo,leccion:ui.leccion,ayuda:ui.ayuda};
    const bloque=leccionActual(lecciones,S);
    cambiar(x=>responder(x,tj.id,nota,Date.now(),{},tj.modo==='mapa'&&!ui.resultado?ui.pulsado:null));
    const vuelve=ui.vbAntes;ui.vbAntes=null;trasMedir=()=>{};cargar(tj.id);pintarTarjeta();
    if(vuelve&&ui.tipo!=='mira'&&!ui.vbAntes)encuadrarSi(()=>volar(conAlto(vuelve))); // vuelve al zoom que tenías antes de responder
    if(bloque&&leccionHecha(bloque,S))abrirChip(`${ICO.bien}<span><b>${esc(bloque.titulo)}${bloque.de>1?` ${bloque.n}/${bloque.de}`:''}</b></span>`,'ok hecho',1800);
    pintarDeshacer();
  }
  // El recorrido que entra ya pone su propio encuadre: no se le pisa.
  function encuadrarSi(f){if(!cercaDe()&&!(ui.paso&&capaDe(ui.paso.ids[0])==='municipio'))encuadrar(f)}
  const pintarDeshacer=()=>{el.querySelector('#terrDes').hidden=!(ui.deshacer&&ui.modo==='practicar'&&!ui.verRuta)};
  // 11/12: Ctrl+Z (o Cmd+Z) deshace la última respuesta: la tarjeta vuelve con la solución a la vista para calificarla otra vez.
  function deshacer(){const d=ui.deshacer;if(!d||ui.modo!=='practicar')return;ui.deshacer=null;const ahora=Date.now();
    cambiar(()=>{const c={...d.antes.cartas};const v=c[d.tj.id];if(v)c[d.tj.id]={...v,updatedAt:ahora};return {...d.antes,cartas:c}},{subir:'ya'});
    ui.actual=d.tj;ui.fase='respuesta';ui.elegida=d.elegida;ui.resultado=d.resultado;ui.pulsado=d.pulsado;ui.paso=d.paso;ui.tipo=d.tipo;ui.leccion=d.leccion;ui.ayuda=d.ayuda;ui.cuando=performance.now();pintarTarjeta();pintarDeshacer()}
  const enlazarRuta=()=>{const b=pre.querySelector('#terrRutaBtn');if(b)b.onclick=()=>{pararSolo();ui.verRuta=true;pintarRuta()}};


  // ---------- series: señalar todos los de un tema, uno detrás de otro ----------
  // Señalar: sale el nombre y se toca en el mapa. Nombrar: se ve en el mapa y se elige el nombre entre sus vecinos.
  function empezarSerie(titulo,ids,{com=null,vuelta=ui.modo,mezcla=true,nombrar=!!ui.nombrar}={}){
    if(ids.length<2)return;pararSolo();if(ui.aislar)aislar(null);limpiar();ui.serie={titulo,ids,com,vuelta,mezcla,nombrar,s:crearSerie(ids,mezcla?Math.random:()=>.999999),t0:Date.now()};
    ui.modo='serie';ui.vbAntes=null;ui.abierta=null;el.dataset.modo='serie';el.classList.toggle('con-vias',ids.some(id=>capaDe(id)==='via'));el.classList.remove('tapar','saber');
    if(com){el.dataset.aislar=com;for(const m of ix.by.get(com).municipios)elMun.get(m)?.classList.add('ais')}
    pintarDeshacer();pintarSerie();encuadrar(()=>{if(com)encajar(cajaDe(expandir([com])),.15);else encajarTodo()})}
  function dejarSerie(){if(!ui.serie)return;ui.serie=null;delete el.dataset.aislar;svg.querySelectorAll('.ais').forEach(x=>x.classList.remove('ais'));el.classList.remove('con-vias')}
  function pintarSerie(){
    const x=ui.serie,s=x.s,id=s.cola[0],hechas=s.total-s.cola.length;pintarSub();
    if(id)el.dataset.capa=capaDe(id);
    const cab=`<div class="terr-esq-top"><button class="terr-atras" id="serieSalir" type="button">${ICO.sigue}<span>${esc(x.titulo)}</span></button><span class="terr-par" role="group" aria-label="Cómo se pregunta"><button type="button" data-par="0" aria-pressed="${!x.nombrar}">Señalar</button><button type="button" data-par="1" aria-pressed="${x.nombrar}">Nombrar</button></span><span class="terr-mut num">${id?`${hechas+1} / ${s.total}`:''}</span></div>`;
    if(id&&x.nombrar){pintarNombrar(cab,id,hechas)}
    else if(id){pon(`${cab}<h3 class="terr-q">${esc(ix.nom(id))}</h3><div class="terr-serie" aria-hidden="true"><i style="width:${hechas/s.total*100}%"></i></div>`,`<div class="terr-card"><div class="terr-pie"><button class="btn sec" id="serieNoSe" type="button"${s.intento>1?' disabled':''}>No lo sé</button></div></div>`);
      side.querySelector('#serieNoSe').onclick=()=>{x.s={...x.s,intento:2};ensenarEnSerie()}}
    else{encuadrar(()=>{if(x.com)encajar(cajaDe(expandir([x.com])),.1);else encajarTodo()});const seg=Math.round((Date.now()-x.t0)/1000),n=s.limpias.length;
      pon(`${cab}<h3 class="terr-q">${n===s.total?"Todo a la primera":`${n} de ${s.total} a la primera`}</h3><p class="terr-ctx num">${Math.floor(seg/60)}:${String(seg%60).padStart(2,'0')}</p>`,
        `<div class="terr-card">${s.falladas.length?`<div class="terr-res-b"><ul class="terr-esq-l">${s.falladas.map(f=>`<li><span class="nm" data-loc="${esc(f)}">${esc(ix.nom(f))}</span></li>`).join('')}</ul></div>`:''}<div class="terr-pie terr-dos">${s.falladas.length>1?`<button class="btn" data-otra="fallos" type="button">Repetir ${s.falladas.length}</button>`:''}<button class="btn${s.falladas.length>1?' sec':''}" data-otra="todo" type="button">Otra vez</button></div></div>`);
      side.querySelectorAll('[data-otra]').forEach(b=>b.onclick=()=>empezarSerie(x.titulo,b.dataset.otra==='fallos'?s.falladas:x.ids,{com:x.com,vuelta:x.vuelta,mezcla:x.mezcla}))}
    pre.querySelectorAll('[data-par]').forEach(b=>b.onclick=()=>{const n=b.dataset.par==='1';if(n===x.nombrar)return;ui.nombrar=n;empezarSerie(x.titulo,x.ids,{com:x.com,vuelta:x.vuelta,mezcla:x.mezcla})});
    pre.querySelector('#serieSalir').onclick=()=>{const v=x.vuelta;cambiarModo(v==='serie'?'esquemas':v)};
  }
  // Las otras tres opciones son las que tiene más cerca: es con las que se confunde.
  const opcionesNombre=id=>crearSerie([id,...cercanos([id],3)]).cola;
  function pintarNombrar(cab,id,hechas){
    const x=ui.serie,s=x.s,ops=x.ops?.id===id?x.ops.l:(x.ops={id,l:opcionesNombre(id)}).l;
    marcar([id],'on');el.classList.toggle('foco',capaDe(id)==='comarca');
    pon(`${cab}<h3 class="terr-q sr">¿Cuál es?</h3><div class="terr-serie" aria-hidden="true"><i style="width:${hechas/s.total*100}%"></i></div>`,`<div class="terr-card"><div class="terr-pie terr-nombres">${ops.map(o=>`<button class="btn sec" type="button" data-nom="${esc(o)}">${esc(ix.nom(o))}</button>`).join('')}</div></div>`);
    side.querySelectorAll('[data-nom]').forEach(b=>b.onclick=()=>{
      if(ui.serie!==x||x.s.cola[0]!==id)return;const ok=b.dataset.nom===id,visto=x.s.intento;x.s=tocarSerie(x.s,ok);
      if(ok){desmarcar([id],'on');marcar([id],visto?'ko':'ok',true);const t=rotDe.get(id);setTimeout(()=>{if(ui.serie===x)t?.classList.remove('rev','ok','ko'),rotularLuego()},1400);cerrarChip();b.classList.add('ok');x.ops=null;setTimeout(()=>{if(ui.serie===x)pintarSerie()},x.s.cola.length?220:500);return}
      b.disabled=true;b.classList.add('ko');const mal=b.dataset.nom;marcar([mal],'casi',true);latir(mal);setTimeout(()=>{if(ui.serie===x)desmarcar([mal],'casi')},1300)});
    encuadrar(()=>{const caja=cajaDe(expandir([id])),v=destino();if(caja&&(caja.x<v.x||caja.y<v.y||caja.x+caja.w>v.x+v.w||caja.y+caja.h>v.y+v.h||caja.w<v.w*.03&&caja.h<v.h*.03))encajar(caja,3)})}
  function ensenarEnSerie(){const id=ui.serie.s.cola[0];marcar([id],'casi',true);latir(id);const caja=cajaDe(expandir([id])),v=destino();if(caja&&(caja.x<v.x||caja.y<v.y||caja.x+caja.w>v.x+v.w||caja.y+caja.h>v.y+v.h))encajar(caja,1.5);const b=side.querySelector('#serieNoSe');if(b)b.disabled=true}
  function tocarEnSerie(t,e){
    const x=ui.serie;if(!x?.s.cola.length)return;const bueno=x.s.cola[0];if(x.nombrar)return;const capa=capaDe(bueno);let id=loTocado(t,e,capa);if(!id||(capa==='municipio'&&demasiadoPequeno(id,e)))return;if(capa==='comarca')id=ix.munCom.get(id);
    const ok=id===bueno;onda(e,ok?'ok':'ko');const visto=x.s.intento;x.s=tocarSerie(x.s,ok);
    if(ok){ui.abierta=null;desmarcar([bueno],'casi','late');marcar([bueno],visto?'ko':'ok',true);cerrarChip();const v=ui.vbAntes;ui.vbAntes=null;pintarSerie();if(v&&x.s.cola.length)volar(conAlto(v));return}
    if(x.s.limpias.includes(id)||x.s.falladas.includes(id)){latir(id)}else{marcar([id],'ko',true);setTimeout(()=>{if(ui.serie===x&&!x.s.falladas.includes(id))desmarcar([id],'ko')},900)}
    abrirChip(`${esc(ix.nom(id))}${x.s.intento===1&&rumboA(id,bueno)?`. ${rumboA(id,bueno)}`:''}`,'ko',2400);
    if(x.s.intento>=2)ensenarEnSerie();
  }

  // ---------- modo Explorar ----------
  const fila=(t,ids)=>{if(!ids||!ids.length)return '';const ch=`<div class="terr-chips">${ids.map(id=>`<span class="terr-chip">${sw(ix.by.get(id)?.cat==='comarca'?id:null)}${ref(id)}</span>`).join('')}</div>`;
    return ids.length>10?`<details class="terr-row"><summary><h4>${t} (${ids.length})</h4></summary>${ch}</details>`:`<div class="terr-row"><h4>${t}</h4>${ch}</div>`};
  const sec=(t,html)=>html?`<div class="terr-row"><h4>${t}</h4>${html}</div>`:'';
  const porNombre=ids=>[...ids].sort((a,b)=>ix.nom(a).localeCompare(ix.nom(b),'es'));
  function fichaHTML(e){
    const cab=cat=>`<p class="terr-kick">${cat}</p><h3 class="terr-q">${esc(e.nombre)}</h3>`;
    if(e.cat==='comarca'){const rel=new Set(e.municipios.flatMap(m=>ix.enMun.get(m)||[]));const de=c=>[...rel].filter(id=>ix.by.get(id)?.cat===c);
      return cab('Comarca')+`<p>${e.municipios.length} municipio${e.municipios.length===1?'':'s'}.</p>`+sec('Municipios',`<ul class="terr-cols">${porNombre(e.municipios).map(m=>`<li>${ref(m)}</li>`).join('')}</ul>`)+fila('Ríos',de('rio'))+fila('Carreteras',de('carretera'))+fila('Lagunas',de('laguna'))+fila('Picos',de('pico'))}
    if(e.cat==='municipio'){const rel=ix.enMun.get(e.id)||[],de=c=>rel.filter(id=>ix.by.get(id)?.cat===c);
      const sies=[...new Set(de('pico').map(id=>ix.by.get(id).sierra).filter(Boolean))];
      return cab('Municipio')+fila('Comarca',[e.comarca])+(pkg.parques?fila('Parque de bomberos',de('parque'))||'<p class="terr-mut">No es del Consorcio: tiene sus propios bomberos.</p>':'')+fila('Ríos',de('rio'))+fila('Embalses',de('embalse'))+fila('Arroyos',de('arroyo'))+fila('Lagunas',de('laguna'))+
        (de('pico').length?sec('Picos',bloques([{k:'tabla',cols:['Pico','Altitud','Sierra'],filas:de('pico').map(id=>ix.by.get(id)).sort((a,b)=>b.altitud-a.altitud).map(p=>[{id:p.id},`${p.altitud} m`,p.sierra?{id:p.sierra}:'—'])}])):'')+
        fila('Puertos',de('puerto'))+fila('Carreteras',de('carretera'))+
        (de('nudo').length?sec('Nudos de carreteras',bloques([{k:'tabla',cols:['Vía','Enlace con'],filas:de('nudo').map(id=>ix.by.get(id)).map(n=>[{id:n.via},n.enlace.join(' / ')])}])):'')}
    if(e.cat==='rio'){const der=e.afluentes_der||[],izq=e.afluentes_izq||[];
      return cab('Río')+(e.nota?`<p class="terr-mut">${esc(e.nota)}</p>`:'')+sec('Recorrido, en orden',rutaHTML(e.municipios.map(m=>({mun:m})),e.id))+(e.fuera?.length?`<p class="terr-mut">Fuera de Toledo: ${esc(lista(e.fuera))}.</p>`:'')+
        (e.embalses_txt?.length?sec('Embalses',`<ul class="terr-lst">${e.embalses_txt.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`):'')+
        (der.length||izq.length?sec('Afluentes',bloques([{k:'tabla',cols:['Margen derecha','Margen izquierda'],filas:Array.from({length:Math.max(der.length,izq.length)},(_,i)=>[der[i]||'',izq[i]||''])}])):'')+
        (e.afluentes?.length?sec('Afluentes',`<ul class="terr-lst">${e.afluentes.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`):'')+
        arroyosDe(e.id)+`<p class="terr-mut">Trazado aproximado, copiado del mapa del temario.</p>`}
    if(e.cat==='embalse')return cab('Embalse')+fila('Río',e.rio?[e.rio]:[])+fila('Municipio',e.municipios||(e.municipio?[e.municipio]:[]))+fila('Ríos que llegan',e.rios_entrantes||[])+(e.nota?`<p class="terr-mut">${esc(e.nota)}</p>`:'')+arroyosDe(e.id);
    if(e.cat==='sierra'){const ps=pkg.picos.filter(p=>p.sierra===e.id).sort((a,b)=>b.altitud-a.altitud);
      return cab('Sierra')+fila('Municipios',e.municipios)+(ps.length?sec(`Picos (${ps.length}), de más alto a más bajo`,bloques([{k:'tabla',cols:['Pico','Altitud','Municipio'],filas:ps.map(p=>[{id:p.id},`${p.altitud} m`,{ids:p.municipios}])}])):'')}
    if(e.cat==='pico'){
      return cab('Pico')+bloques([{k:'cifra',v:`${e.altitud} m`}])+(e.nota?`<p class="terr-mut">${esc(e.nota)}</p>`:'')+fila('Sierra',e.sierra?[e.sierra]:[])+fila('Término municipal',e.municipios)+
        (e.confundir?`<p class="terr-mut">No confundir (${esc(e.confundir.marca)}) con ${ref(e.confundir.con)}.</p>`:'')+(e.misma_altitud?`<p class="terr-mut">Misma altitud: ${e.misma_altitud.map(ref).join(', ')}.</p>`:'')+(e.validacion==='pendiente'?'<p class="terr-mut">El temario no indica su municipio ni su sierra.</p>':'')}
    if(e.cat==='puerto')return cab('Puerto')+(e.altitud?bloques([{k:'cifra',v:`${e.altitud} m`}]):'')+fila('Municipio',[e.municipio])+(e.nota?`<p class="terr-mut">${esc(e.nota)}</p>`:'');
    if(e.cat==='laguna')return cab('Laguna')+fila('Municipio',[e.municipio])+fila('Otras lagunas del municipio',pkg.lagunas.filter(l=>l.municipio===e.municipio&&l.id!==e.id).map(l=>l.id));
    if(e.cat==='arroyo')return cab('Arroyo')+fila(e.tipo_destino==='embalse'?'Embalse':'Río',e.destino?[e.destino]:[])+(e.cara?`<p class="terr-mut">Cara ${esc(e.cara)} del Tajo.</p>`:'')+(e.municipios.length?sec('Por dónde pasa',rutaHTML(e.municipios.map((m,i)=>({mun:m,n:i+1})))):'')+fila('Linda con',e.linda)+(e.fuera?.length?`<p class="terr-mut">También: ${esc(lista(e.fuera))}.</p>`:'')+(e.nota?`<p class="terr-mut">${esc(e.nota)}</p>`:'');
    if(e.cat==='carretera'){const rec=(e.recorrido||[]).filter(x=>x.mun).map((x,i)=>({...x,n:i+1}));const ns=e.nudos.map(id=>ix.by.get(id)).filter(Boolean);
      return cab(TIPO_NOM[e.tipo]||'Carretera')+(e.sentido?`<p class="terr-mut">${esc(e.sentido)}.</p>`:'')+(rec.length?sec('Recorrido, en orden',rutaHTML(rec,e.id)):'')+(e.fuera?.length?`<p class="terr-mut">${esc(lista(e.fuera))}.</p>`:'')+
        (rec.some(x=>x.marca)?'<p class="terr-mut">* En rojo y con asterisco en el mapa del temario.</p>':'')+(ns.length?sec('Nudos y enlaces',bloques([{k:'tabla',cols:['Nº','Enlace con','Municipio'],filas:ns.map(n=>[String(n.orden),n.enlace.join(' / '),n.lugar])}])):'')}
    if(e.cat==='parque')return cab('Parque de bomberos')+fila('Está en',[e.sede])+fila('Municipios que cubre',porNombre(e.municipios))+(e.municipios.some(m=>(ix.enMun.get(m)||[]).filter(x=>x!==e.id&&ix.by.get(x).cat==='parque').length)?'<p class="terr-mut">Casarrubios del Monte se reparte entre Santa Olalla e Illescas.</p>':'');
    return cab('');
  }
  function arroyosDe(id){const as=pkg.arroyos.filter(a=>a.destino===id);if(!as.length)return '';
    const grupos=as.some(a=>a.cara)?[['Cara norte',as.filter(a=>a.cara==='norte')],['Cara sur',as.filter(a=>a.cara==='sur')]]:[['',as]];
    return `<details class="terr-row"><summary><h4>Arroyos que recibe (${as.length})</h4></summary>${grupos.map(([t,xs])=>xs.length?`${t?`<p class="terr-sub2">${t}</p>`:''}${bloques([{k:'tabla',cols:['Arroyo','Municipios'],filas:xs.map(a=>[{id:a.id},{ids:a.municipios}])}])}`:'').join('')}</details>`}
  // Explorar (10/12): las fichas guardan de dónde vienes (botón atrás) y una comarca se puede aislar en el mapa.
  function irA(id,sinPintar=false){if(ui.sel&&ui.sel!==id){ui.hist.push(ui.sel);if(ui.hist.length>30)ui.hist.shift()}ui.sel=id;if(!sinPintar)pintarExplorar()}
  function atras(){ui.sel=ui.hist.pop()||null;pintarExplorar()}
  function cerrarFicha(){ui.sel=null;ui.hist=[];pintarExplorar()}
  function aislar(cid){svg.querySelectorAll('.ais').forEach(x=>x.classList.remove('ais'));ui.aislar=cid||null;
    if(cid){const c=ix.by.get(cid);for(const m of c.municipios){elMun.get(m)?.classList.add('ais');svg.querySelectorAll(`.lab-mun[data-id="${m}"]`).forEach(t=>t.classList.add('ais'))}el.dataset.aislar=cid;const caja=cajaDe(c.municipios);if(caja)encajar(caja,.15)}
    else delete el.dataset.aislar;rotularLuego()}
  function pintarExplorar(){
    limpiar();pintarSub();enlazar=true;el.classList.remove('con-vias');
    const e=ui.sel&&ix.by.get(ui.sel);
    const buscar=`<div class="terr-busca" role="search">${ICO.buscar}<input id="terrBusca" type="search" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="Municipio, río, sierra, pico, carretera…" aria-label="Buscar en el territorio" role="combobox" aria-expanded="false" aria-controls="terrRes"><ul id="terrRes" role="listbox" hidden></ul></div>`;
    let h='';
    if(!e){
      const pr=progresoComarcas(pkg,tarjetas,S);
      const fallas=loQueFallas(S,ix.by);
      h=`<div class="terr-card"><button class="terr-aislar terr-sabido${ui.saber?' on':''}" id="terrSaber" type="button" aria-pressed="${!!ui.saber}">${ui.saber?'<i class="sb bien"></i>En verde <i class="sb va"></i>En marcha <i class="sb mal"></i>Fallado':'Ver en el mapa lo que me sé'}</button>${fallas.length>1?`<button class="terr-aislar terr-sabido" id="terrFallas" type="button">Practicar lo que más fallo</button>`:''}${hayExamen()?'<button class="terr-aislar terr-sabido" id="terrExa" type="button">Examen de ${EXAMEN_N} preguntas</button>':''}<ul class="terr-prog">${progresoTemas(lecciones,tarjetas,S).map(p=>`<li><span>${esc(p.nombre)}</span><span class="terr-bar"><i style="width:${p.aprendidas/p.total*100}%"></i></span><span class="terr-pc">${Math.round(p.aprendidas/p.total*100)}%</span></li>`).join('')}</ul>${(d=>d?`<p class="terr-mut terr-fecha">A ${limiteNuevas()} nuevas al día, el ${new Date(Date.now()+(d-1)*864e5).toLocaleDateString('es-ES',{day:'numeric',month:'long',timeZone:DEFAULT_CONFIG.timezone})} las habrás visto todas.</p>`:'')(diasDeNuevas(tarjetas,S,limiteNuevas()))}
      <details class="terr-row"><summary><h4>Por comarca</h4></summary><ul class="terr-prog">${pr.map(p=>`<li><button class="terr-link plain" data-ir="${p.id}">${sw(p.id)}${esc(p.nombre)}</button><span class="terr-bar"><i style="width:${p.total?Math.round(p.aprendidas/p.total*100):0}%"></i></span><span class="terr-pc">${p.total?Math.round(p.aprendidas/p.total*100):0}%</span></li>`).join('')}</ul></details>
      <details class="terr-row terr-aj"><summary><h4>Ajustes</h4></summary><label class="terr-solo"><input type="checkbox" id="terrSolo"${solo?' checked':''}> Al acertar en el mapa, seguir solo</label><p class="terr-mut terr-nube"><span id="terrNube">${esc(textoNube())}</span> <button class="terr-drive-btn" id="terrSync" type="button">Sincronizar ahora</button></p>
      <button class="terr-reset" id="terrReset" type="button">Reiniciar mi progreso de Territorio</button>
      <label class="terr-cfg">Tarjetas nuevas al día <select id="terrNuevas">${[10,20,30,50].map(n=>`<option${n===limiteNuevas()?' selected':''}>${n}</option>`).join('')}</select></label></details></div>`;
    }else{
      marcar([e.id],'on');if(e.cat==='carretera')el.classList.add('con-vias');
      const alrededor=e.cat==='pico'||e.cat==='arroyo'?e.municipios:e.cat==='laguna'||e.cat==='puerto'?[e.municipio]:null;
      if(alrededor)marcar(alrededor,'on');
      const prev=ui.hist.length?ix.by.get(ui.hist[ui.hist.length-1]):null,comA=e.cat==='comarca'?e.id:e.cat==='municipio'?ix.munCom.get(e.id):null;
      const botones=`${e.cat==='comarca'&&e.municipios.length>1?`<button class="btn terr-senala" id="terrSerie" type="button">Practicar sus municipios</button>`:''}
        ${comA?`<button class="terr-aislar${ui.aislar===comA?' on':''}" id="terrAislar" type="button" aria-pressed="${ui.aislar===comA}">${ui.aislar===comA?'Ver toda la provincia':e.cat==='comarca'?'Ver solo esta comarca':'Ver solo su comarca'}</button>`:''}`;
      h=`<div class="terr-card terr-ficha">
        <button class="terr-x" id="terrCerrar" type="button" aria-label="Cerrar la ficha" title="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
        ${prev?`<button class="terr-atras" id="terrAtras" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>${esc(prev.nombre)}</button>`:''}
        ${fichaHTML(e).replace('</h3>','</h3>'+botones)}</div>`;
      const ids=expandir(alrededor||[e.id]);
      encuadrar(()=>{const caja=cajaDe(ids),v=destino();if(caja&&(caja.w<v.w*.12&&caja.h<v.h*.12||caja.x<v.x||caja.y<v.y||caja.x+caja.w>v.x+v.w||caja.y+caja.h>v.y+v.h))encajar(caja,.8)});
    }
    el.classList.toggle('saber',!!ui.saber);if(ui.saber)for(const m of pkg.municipios)elMun.get(m.id).dataset.sb=saberMunicipio(S,m.id);
    pon(buscar,h);
    side.querySelector('#terrSaber')?.addEventListener('click',()=>{ui.saber=!ui.saber;pintarExplorar()});
    side.querySelector('#terrExa')?.addEventListener('click',()=>empezarExamen('explorar'));
    side.querySelector('#terrFallas')?.addEventListener('click',()=>empezarSerie('Lo que más fallo',loQueFallas(S,ix.by),{mezcla:false}));
    side.querySelector('#terrSolo')?.addEventListener('change',ev=>{solo=ev.target.checked;try{localStorage.setItem(SOLO,solo?'si':'no')}catch(e){}});
    side.querySelector('#terrSerie')?.addEventListener('click',()=>empezarSerie(e.nombre,e.municipios,{com:e.id}));
    side.querySelector('#terrCerrar')?.addEventListener('click',cerrarFicha);
    side.querySelector('#terrAtras')?.addEventListener('click',atras);
    side.querySelector('#terrAislar')?.addEventListener('click',()=>{const cid=e.cat==='comarca'?e.id:ix.munCom.get(e.id);aislar(ui.aislar===cid?null:cid);if(!ui.aislar)encajarTodo();pintarExplorar()});
    side.querySelector('#terrSync')?.addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;b.textContent='Sincronizando…';await leerNube();await subir().catch(()=>{});escucharNube();b.disabled=false;b.textContent='Sincronizar ahora'});
    const br=side.querySelector('#terrReset');if(br){let armado=false,t=null;br.onclick=()=>{
      if(!armado){armado=true;br.classList.add('armado');br.textContent='Se borrará todo, en todos tus dispositivos. Pulsa otra vez';t=setTimeout(()=>{armado=false;br.classList.remove('armado');br.textContent='Reiniciar mi progreso de Territorio'},5000);return}
      clearTimeout(t);cambiar(x=>reiniciarEstado(x),{subir:'ya'});ui.actual=null;ui.verRuta=false;cargar();br.classList.remove('armado');br.textContent='Progreso reiniciado';br.disabled=true;pintarSub()}}
    side.querySelector('#terrNuevas')?.addEventListener('change',e=>{cambiar(x=>({...x,config:{...(x.config||{}),nuevas:Number(e.target.value),t:Date.now()}}),{subir:'pronto'});ui.actual=null});
    side.querySelectorAll('[data-ir]').forEach(b=>b.onclick=()=>irA(b.dataset.ir));
    const bus=pre.querySelector('#terrBusca'),res=pre.querySelector('#terrRes');let L=[],n=0;
    const CATS={comarca:'Comarca',municipio:'Municipio',rio:'Río',embalse:'Embalse',arroyo:'Arroyo',laguna:'Laguna',sierra:'Sierra',pico:'Pico',carretera:'Carretera',puerto:'Puerto',parque:'Parque'},todas=[...ix.by.values()];
    const ver=()=>{res.hidden=!L.length;bus.setAttribute('aria-expanded',String(!!L.length));res.innerHTML=L.map((x,i)=>`<li role="option" id="tr${i}" aria-selected="${i===n}" data-r="${esc(x.id)}"><span>${esc(x.nombre)}</span><span class="terr-mut">${CATS[x.cat]||''}${x.cat==='municipio'?` · ${esc(ix.nom(x.comarca))}`:''}</span></li>`).join('');if(L.length)bus.setAttribute('aria-activedescendant','tr'+n);else bus.removeAttribute('aria-activedescendant')};
    const ir=id=>{bus.blur();if(id===ui.sel)pintarExplorar();else irA(id)};
    bus.oninput=()=>{L=buscarEn(todas,bus.value);n=0;ver()};
    bus.onkeydown=ev=>{if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){if(!L.length)return;ev.preventDefault();n=(n+(ev.key==='ArrowDown'?1:-1)+L.length)%L.length;ver()}else if(ev.key==='Enter'&&L[n]){ev.preventDefault();ir(L[n].id)}else if(ev.key==='Escape'){bus.value='';L=[];ver()}};
    bus.onblur=()=>setTimeout(()=>{res.hidden=true},150);bus.onfocus=()=>{if(L.length)res.hidden=false};
    res.onpointerdown=ev=>ev.preventDefault();res.onclick=ev=>{const li=ev.target.closest('[data-r]');if(li)ir(li.dataset.r)};
  }

  // ---------- examen: preguntas de texto con cuatro opciones, solo de lo que ya se ha visto; no cuenta para los repasos ----------
  const vistasYa=()=>new Set(Object.keys(S.cartas).filter(id=>S.cartas[id].lastGrade).map(entidad));
  const hayExamen=()=>vistasYa().size>=20;
  function empezarExamen(vuelta=ui.modo){const qs=crearExamen(pkg,vistasYa());if(!qs.length)return;pararSolo();if(ui.aislar)aislar(null);ui.modo='examen';el.dataset.modo='serie';el.classList.remove('con-vias','tapar','saber');ui.vbAntes=null;ui.exa={qs,i:0,dada:null,mal:[],vuelta,t0:Date.now()};pintarDeshacer();pintarExamen()}
  function sigueExamen(){const x=ui.exa;x.i++;x.dada=null;pintarExamen()}
  function pintarExamen(){
    limpiar();pintarSub();const x=ui.exa,q=x.qs[x.i],n=x.qs.length,dada=x.dada!=null;
    el.dataset.capa=dada?q.capa:'municipio';el.classList.toggle('con-vias',dada&&q.capa==='via');
    const cab=`<div class="terr-esq-top"><button class="terr-atras" id="exaSalir" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>Examen</span></button><span class="terr-mut num">${q?`${x.i+1} / ${n}`:''}</span></div>`,barra=`<div class="terr-serie" aria-hidden="true"><i style="width:${(x.i+(dada?1:0))/n*100}%"></i></div>`;
    if(q){
      pon(`${cab}<h3 class="terr-q terr-dosl">${esc(q.q)}</h3>${barra}`,`<div class="terr-card"><div class="terr-ops">${q.ops.map((o,i)=>dada?`<div class="terr-op ${i===q.ok?'ok':i===x.dada?'ko':'off'}"><b>${'ABCD'[i]}</b><span>${esc(o)}</span></div>`:`<button class="terr-op" type="button" data-op="${i}"><b>${'ABCD'[i]}</b><span>${esc(o)}</span></button>`).join('')}</div><div class="terr-pie"><button class="btn" id="exaSigue" type="button"${dada?'':' disabled'}>${x.i<n-1?'Siguiente':'Ver la nota'}</button></div></div>`);
      side.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>respondeExamen(Number(b.dataset.op)));side.querySelector('#exaSigue').onclick=sigueExamen;
      if(dada){marcar(q.ver.filter(id=>id!==q.no),'on',true);if(q.no)marcar([q.no],'casi',true)}
      const caja=dada&&cajaDe(expandir(q.ver));encuadrar(()=>caja?encajar(caja,q.ver.length>1?.3:3):encajarTodo());
    }else{const b=n-x.mal.length,seg=Math.round((Date.now()-x.t0)/1000);el.dataset.capa='comarca';encuadrar(encajarTodo);
      pon(`${cab}<h3 class="terr-q">${b} de ${n}</h3><p class="terr-ctx num">${(p=>`${p.toLocaleString('es-ES',{maximumFractionDigits:2})} puntos, ${p>=n/2?'aprobado':'suspenso'}`)(notaExamen(n,x.mal.length))} · ${Math.floor(seg/60)}:${String(seg%60).padStart(2,'0')}${x.vuelven?` · ${x.vuelven===1?'La fallada vuelve':'Las falladas vuelven'} hoy en Practicar`:''}</p>`,`<div class="terr-card"><div class="terr-res-b"><ul class="terr-esq-l terr-exa">${x.mal.map(m=>`<li><span><small>${esc(m.q)}</small><b>${esc(m.ops[m.ok])}</b></span></li>`).join('')}</ul></div><div class="terr-pie"><button class="btn" id="exaOtro" type="button">Otro examen</button></div></div>`);
      side.querySelector('#exaOtro').onclick=()=>empezarExamen(x.vuelta)}
    pre.querySelector('#exaSalir').onclick=()=>cambiarModo(x.vuelta);
  }
  function respondeExamen(i){const x=ui.exa,q=x.qs[x.i];if(!q||x.dada!=null||!(i in q.ops))return;x.dada=i;ui.cuando=performance.now();if(i!==q.ok){x.mal.push(q);
      // de un recorrido vuelve el tramo de los municipios que salían en la pregunta
      const c=q.cartas.find(id=>S.cartas[id]&&!enCola(S.cartas[id])&&(q.cartas.length===1||/^(mun|com)-par:/.test(id)||porId.get(id)?.resaltar.some(m=>q.ver.includes(m)&&m!==q.id)));if(c&&porId.has(c)){cambiar(s=>responder(s,c,'again'));x.vuelven=(x.vuelven||0)+1;ui.actual=null}}
    pintarExamen()}

  // ---------- modo Esquemas: el temario organizado para estudiar ----------
  const TIPO_NOM={autovia:'Autovía',autopista:'Autopista',nacional:'Carretera nacional',autonomica:'Carretera autonómica',local:'Carretera local',variante:'Variante'};
  function arbolRio(r,vistos=new Set()){
    vistos.add(r.id);const hijos=nm=>nm.map(n=>pkg.rios.find(x=>x.corto===n)).filter(x=>x&&!vistos.has(x.id));
    const emb=r.embalses_txt?.length?` <span class="terr-emb">${esc(r.embalses_txt.join(' · '))}</span>`:'';
    const der=hijos(r.afluentes_der||[]),izq=hijos(r.afluentes_izq||[]),otr=hijos(r.afluentes||[]);
    const ul=xs=>xs.length?`<ul>${xs.map(x=>`<li>${arbolRio(x,vistos)}</li>`).join('')}</ul>`:'';
    return `${ref(r.id)}${emb}${der.length?`<div class="terr-margen"><p>Margen derecha</p>${ul(der)}</div>`:''}${izq.length?`<div class="terr-margen"><p>Margen izquierda</p>${ul(izq)}</div>`:''}${ul(otr)}`;
  }
  function pintarEsquemas(){
    limpiar();pintarSub();enlazar=true;el.classList.remove('con-vias');
    const rioTajo=pkg.rios.find(r=>r.id==='rio-tajo'),cig=pkg.rios.find(r=>r.id==='rio-cigueela'||r.corto==='Cigüela'),mil=pkg.rios.find(r=>r.corto==='Milagro');
    const cij=pkg.embalses.find(e=>e.id==='emb-cijara');
    // los embalses, por su río: 21 seguidos no hay quien los estudie
    const rioEmb=[...new Set(pkg.embalses.map(e=>e.rio||''))].sort((a,b)=>(a?0:1)-(b?0:1)||pkg.embalses.filter(e=>(e.rio||'')===b).length-pkg.embalses.filter(e=>(e.rio||'')===a).length);
    const embalses=rioEmb.map(r=>`<h4 class="terr-esq-h">${r?ref(r):'Sin río en el temario'}</h4><ul class="terr-esq-l">${pkg.embalses.filter(e=>(e.rio||'')===r).map(e=>`<li><span class="nm">${ref(e.id)}</span>${e.municipio||e.municipios?`<span class="terr-mut">${esc((e.municipios||[e.municipio]).map(ix.nom).join(', '))}</span>`:''}</li>`).join('')}</ul>`).join('')+'<p class="terr-mut">El Canal de Castrejón une los embalses de Castrejón y de Castrejón-Carpio.</p>';
    // sierras agrupadas por la comarca de sus picos
    const porCom=new Map();for(const s of pkg.sierras){const c=s.municipios.length?ix.munCom.get(s.municipios[0]):null;if(!porCom.has(c))porCom.set(c,[]);porCom.get(c).push(s)}
    const sinS=pkg.picos.filter(p=>!p.sierra);
    const top=[...pkg.picos].sort((a,b)=>b.altitud-a.altitud).slice(0,10);
    const pares=pkg.picos.filter(p=>p.confundir).sort((a,b)=>a.confundir.marca.localeCompare(b.confundir.marca));
    const puertos=bloques([{k:'tabla',cols:['Puerto','Altitud','Municipio'],filas:(pkg.puertos||[]).map(q=>[{id:q.id},q.altitud?`${q.altitud} m`:'—',{id:q.municipio}])}]);
    const lagC=new Map();for(const l of pkg.lagunas){const c=ix.munCom.get(l.municipio);if(!lagC.has(c))lagC.set(c,new Map());const m=lagC.get(c);if(!m.has(l.municipio))m.set(l.municipio,[]);m.get(l.municipio).push(l.id)}
    const dests=[...new Set(pkg.arroyos.map(a=>a.destino).filter(Boolean))];
    const tablaArr=xs=>bloques([{k:'tabla',cols:['Arroyo','Municipios'],filas:xs.map(a=>[{id:a.id},{ids:a.municipios}])}]);
    // más de 8 arroyos, plegados por la comarca donde empiezan
    const arroyosPorCom=xs=>{if(xs.length<9)return tablaArr(xs);const g=new Map();for(const a of xs){const c=ix.munCom.get(a.municipios[0])||'';g.set(c,[...(g.get(c)||[]),a])}
      return [...g].sort((a,b)=>b[1].length-a[1].length).map(([c,as])=>`<details class="terr-esq-grp"><summary><span>${sw(c)}${esc(c?ix.nom(c):'Sin municipio')}</span><span class="terr-mut">${as.length}</span></summary>${tablaArr(as)}</details>`).join('')};
    const GR=[['Autovías y autopistas',['autovia','autopista']],['Nacionales',['nacional']],['Autonómicas',['autonomica']],['Locales y variantes',['local','variante']]];
    // 10/12 (usuario: «mucha información junta que no sé cómo estudiarme»): Esquemas se estudia por temas pequeños.
    // Cada tema enseña en el mapa solo lo suyo, se pasa con Anterior/Siguiente y se puede «Tapar» para ponerse a prueba.
    const U=[],add=(g,id,t,n,html,o={})=>U.push({g,id,t,n,html,practica:o.practica,enOrden:o.enOrden,marca:o.marca||[],capa:o.capa||'',aislarCom:o.aislarCom||null});
    const lst=(ids,{num=false,extra=null}={})=>`<${num?'ol':'ul'} class="terr-esq-l${num?' num':''}">${ids.map(x=>`<li>${ix.by.get(x)?.cat==='comarca'?sw(x):''}<span class="nm">${ref(x)}</span>${extra?`<span class="terr-mut">${extra(x)}</span>`:''}</li>`).join('')}</${num?'ol':'ul'}>`;
    const cs=[...pkg.comarcas].sort((a,b)=>b.municipios.length-a.municipios.length);
    add('Comarcas','comarcas','Las 10 comarcas',10,lst(cs.map(c=>c.id),{num:true,extra:x=>`${ix.by.get(x).municipios.length} municipios`})+'<p class="terr-mut">De más a menos municipios.</p>',{marca:cs.map(c=>c.id),capa:'comarca'});
    for(const c of cs){const zs=lecciones.filter(l=>l.com===c.id).map(l=>l.mira.ids),todos=`<ul class="terr-esq-l terr-cols">${porNombre(c.municipios).map(m=>`<li><span class="nm">${ref(m)}</span></li>`).join('')}</ul>`;
      add('Municipios de cada comarca','mun-'+c.id,c.nombre,c.municipios.length,zs.length>1?`<div class="terr-etapas terr-zonas">${zs.map(z=>zonaHTML(z)).join('')}</div><details class="terr-ver"><summary>Ver la lista</summary>${todos}</details>`:todos,{capa:'municipio',aislarCom:c.id})}
    const AP=apellidos(pkg),porTxt=new Map(pkg.municipios.map(m=>[m.nombre,m.id])),PA=PARECIDOS.map(g=>g.map(n=>porTxt.get(n)).filter(Boolean));
    add('Los nombres ayudan','apellidos','El apellido dice la comarca',AP.length,`<div class="terr-etapas terr-zonas">${AP.map(x=>zonaHTML([...x.ids,...x.fuera],'… '+esc(x.a),`<span>${sw(x.com)}<span class="terr-link plain">${esc(ix.nom(x.com))}</span></span>${x.fuera.length?`<span>Menos ${x.fuera.map(m=>`${esc(ix.nom(m))} (${esc(ix.nom(ix.munCom.get(m)))})`).join(' y ')}</span>`:''}`)).join('')}</div>`,{capa:'municipio',practica:AP.flatMap(x=>[...x.ids,...x.fuera])});
    add('Los nombres ayudan','parecidos','Nombres que se confunden',PA.length,`<div class="terr-etapas terr-zonas">${PA.map(z=>zonaHTML(z)).join('')}</div>`,{capa:'municipio',practica:PA.flat(),enOrden:true});
    if(pkg.parques){const reg=reglaParques(pkg),G1='Parques y medios',tab=(cols,filas)=>bloques([{k:'tabla',cols,filas}]);
      add(G1,'parques','Los 8 parques y su zona',8,`<div class="terr-etapas terr-zonas">${pkg.parques.map(p=>zonaHTML(p.municipios,esc(p.nombre),`${p.municipios.length} municipios`)).join('')}</div>`,{capa:'parque'});
      add(G1,'parques-com','Qué parque lleva cada comarca',reg.length,tab(['Comarca','Parque'],reg.map(x=>[{id:x.com},{id:x.par}])),{capa:'comarca'});
      add(G1,'parques-fuera','Los que se salen',reg.reduce((a,x)=>a+x.fuera.length,0),reg.filter(x=>x.fuera.length).map(x=>`<h4 class="terr-esq-h">${ref(x.com)} <span class="terr-mut">menos</span></h4><div class="terr-etapas terr-zonas">${[...new Set(x.fuera.map(m=>m.par))].map(p=>{const ms=x.fuera.filter(m=>m.par===p).map(m=>m.mun);return zonaHTML(ms,esc(ix.nom(p)),ms.map(m=>esc(ix.nom(m))).join(' · '))}).join('')}</div>`).join(''),{capa:'municipio'});
      for(const q of pkg.consorcio.temas)add(G1,'con-'+q.id,q.titulo,q.filas.length,tab(q.cols,q.filas)+(q.nota?`<p class="terr-mut">${esc(q.nota)}</p>`:''),{capa:'parque'})}
    const desc=(r,v=new Set())=>{v.add(r.id);for(const n of [...(r.afluentes_der||[]),...(r.afluentes_izq||[]),...(r.afluentes||[])]){const x=pkg.rios.find(y=>y.corto===n);if(x&&!v.has(x.id))desc(x,v)}return [...v]};
    const arbol=r=>`<div class="terr-arbol"><ul><li>${arbolRio(r)}</li></ul></div>`;
    if(rioTajo){const ids=desc(rioTajo);add('Ríos y embalses','tajo','Cuenca del Tajo',ids.length,arbol(rioTajo)+'<p class="terr-mut">Margen derecha: bajan del norte (Sistema Central). Margen izquierda: bajan de los Montes de Toledo.</p>',{marca:ids,capa:'rio'})}
    if(cig){const ids=desc(cig);add('Ríos y embalses','guadiana','Afluentes del Guadiana',ids.length,arbol(cig),{marca:ids,capa:'rio'})}
    if(mil){const ids=desc(mil);add('Ríos y embalses','milagro',mil.nombre,ids.length,arbol(mil),{marca:ids,capa:'rio'})}
    if(cij)add('Ríos y embalses','cijara','Embalse de Cíjara',cij.rios_entrantes.length,`<p>En ${ref(cij.municipio)}. Ríos que entran:</p><div class="terr-arbol"><ul>${cij.rios_entrantes.map(id=>`<li>${arbolRio(ix.by.get(id))}</li>`).join('')}</ul></div>`,{marca:[cij.id,...cij.rios_entrantes],capa:'embalse'});
    add('Ríos y embalses','embalses','Los 21 embalses',pkg.embalses.length,embalses,{marca:pkg.embalses.map(e=>e.id),capa:'embalse'});
    add('Sierras y picos','top10','Los 10 picos más altos',10,bloques([{k:'tabla',cols:['','Pico','Altitud','Sierra'],filas:top.map((p,i)=>[String(i+1),{id:p.id},`${p.altitud} m`,p.sierra?{id:p.sierra}:'—'])}]),{marca:[...new Set(top.map(p=>p.sierra).filter(Boolean))],capa:'sierra'});
    if(pares.length)add('Sierras y picos','pares','No confundir',pares.length,bloques([{k:'tabla',cols:['','Pico','Altitud','Municipio'],filas:pares.map(p=>[p.confundir.marca,{id:p.id},`${p.altitud} m`,{ids:p.municipios}])}])+'<p class="terr-mut">Parejas marcadas en el temario.</p>',{marca:[...new Set(pares.map(p=>p.sierra).filter(Boolean))],capa:'sierra'});
    for(const [c,ss] of [...porCom].sort((a,b)=>(comIdx.get(a[0])??99)-(comIdx.get(b[0])??99))){
      const n=ss.reduce((k,x)=>k+pkg.picos.filter(p=>p.sierra===x.id).length,0);
      add('Sierras y picos','sie-'+(c||'x'),c?`Sierras de ${ix.nom(c)}`:'Otras sierras',n,ss.map(x=>{const ps=pkg.picos.filter(p=>p.sierra===x.id).sort((a,b)=>b.altitud-a.altitud);
        return `<h4 class="terr-esq-h">${ref(x.id)}</h4>${ps.length?bloques([{k:'tabla',cols:['Pico','Altitud','Municipio'],filas:ps.map(p=>[{id:p.id},`${p.altitud} m`,{ids:p.municipios}])}]):'<p class="terr-mut">Sin picos en el temario.</p>'}`}).join(''),{marca:ss.map(x=>x.id),capa:'sierra'})}
    for(const c of pkg.comarcas){const ps=sinS.filter(p=>ix.munCom.get(p.municipios[0])===c.id);if(!ps.length)continue;
      add('Cerros y puertos','cerros-'+c.id,`Cerros de ${c.nombre}`,ps.length,lecciones.filter(l=>l.id.startsWith(`L-pic-${c.id}-`)).map((l,i,a)=>`${a.length>1?`<h4 class="terr-esq-h">${i+1} de ${a.length}</h4>`:''}${bloques([{k:'tabla',cols:['Nombre','Altitud','Municipio'],filas:l.mira.ids.map(id=>ix.by.get(id)).sort((x,y)=>y.altitud-x.altitud).map(p=>[{id:p.id},`${p.altitud} m`,{ids:p.municipios}])}])}`).join(''),{marca:ps.filter(p=>p.punto).map(p=>p.id),capa:'sierra'})}
    if(pkg.puertos?.length)add('Sierras y picos','puertos','Puertos',pkg.puertos.length,puertos,{marca:pkg.puertos.map(q=>q.municipio).filter(Boolean),capa:'municipio'});
    for(const [c,ms] of lagC)add('Lagunas','lag-'+c,`Lagunas de ${ix.nom(c)}`,[...ms.values()].flat().length,bloques([{k:'tabla',cols:['Municipio','Lagunas'],filas:[...ms].map(([m,ls])=>[{id:m},{ids:ls}])}]),{marca:[...ms.keys()],capa:'municipio'});
    for(const d of dests){const as=pkg.arroyos.filter(a=>a.destino===d);const gr=as.some(a=>a.cara)?[['Cara norte',as.filter(a=>a.cara==='norte')],['Cara sur',as.filter(a=>a.cara==='sur')]]:[['',as]];
      add('Arroyos','arr-'+d,`Arroyos al ${ix.by.get(d)?.cat==='embalse'?'embalse':'río'} ${ix.nom(d).replace(/^(Río|Embalse de|Embalse del|Embalse) /,'')}`,as.length,gr.map(([t,xs])=>xs.length?`${t?`<h4 class="terr-esq-h">${t}</h4>`:''}${arroyosPorCom(xs)}`:'').join(''),{marca:[d],capa:ix.by.get(d)?.cat==='embalse'?'embalse':'rio'})}
    for(const [t,ts] of GR){const vs=pkg.carreteras.filter(v=>ts.includes(v.tipo));if(!vs.length)continue;
      add('Carreteras','via-'+ts[0],t,vs.length,vs.map(v=>{const rec=(v.recorrido||[]).filter(x=>x.mun);const ns=v.nudos.map(id=>ix.by.get(id)).filter(Boolean);
        return `<div class="terr-via"><h4 class="terr-esq-h">${ref(v.id)} ${v.sentido?`<span class="terr-mut">${esc(v.sentido)}</span>`:''}</h4>${rec.length?rutaHTML(rec,v.id):''}${ns.length?`<details><summary>Nudos y enlaces (${ns.length})</summary>${bloques([{k:'tabla',cols:['Nº','Enlace con','Municipio'],filas:ns.map(n=>[String(n.orden),n.enlace.join(' / '),n.lugar])}])}</details>`:''}</div>`}).join('')+'<p class="terr-mut">* En rojo y con asterisco en el mapa del temario.</p>',{marca:vs.map(v=>v.id),capa:'via'})}
    const i=U.findIndex(u=>u.id===ui.esq);
    el.classList.remove('tapar');
    if(i<0){ // índice
      el.dataset.capa='';encuadrar(encajarTodo);
      const grupos=[...new Set(U.map(u=>u.g))];
      pon('',`<div class="terr-card terr-esq-ind">
        ${grupos.map(g=>{const us=U.filter(u=>u.g===g),abierto=us.length===1||g===ui.esqGrupo;
          return us.length===1?`<div class="terr-esq-its uno"><button class="terr-esq-it" data-u="${esc(us[0].id)}" type="button"><span>${esc(us[0].t)}</span><span class="terr-mut">${us[0].n}</span></button></div>`
          :`<details class="terr-esq-grp" data-g="${esc(g)}"${abierto?' open':''}><summary><span>${esc(g)}</span><span class="terr-mut">${us.length} temas</span></summary><div class="terr-esq-its">${us.map(u=>`<button class="terr-esq-it" data-u="${esc(u.id)}" type="button"><span>${esc(u.t)}</span><span class="terr-mut">${u.n}</span></button>`).join('')}</div></details>`}).join('')}
        <p class="terr-mut terr-esq-nota">Pendiente de validar: ${esc(pkg.pendiente.join(' '))}</p></div>`);
      side.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>{ui.esq=b.dataset.u;ui.esqGrupo=U.find(u=>u.id===ui.esq)?.g;pintarEsquemas()});
      return;
    }
    const u=U[i];el.dataset.capa=u.capa;el.classList.toggle('con-vias',u.capa==='via');
    if(u.aislarCom)aislar(u.aislarCom);else{if(ui.aislar)aislar(null);if(u.marca.length)marcar(u.marca,'on',true)}
    encuadrar(()=>{const caja=cajaDe(u.aislarCom?ix.by.get(u.aislarCom).municipios:expandir(u.marca));if(caja)encajarCon(caja,[...u.marca,...expandir(u.marca)],.2);else encajarTodo()});
    const cat={comarca:'comarca',municipio:'municipio',rio:'rio',embalse:'embalse',sierra:'sierra',via:'carretera'}[u.capa],aSenalar=(u.practica?[...new Set(u.practica)]:u.aislarCom?ix.by.get(u.aislarCom).municipios:u.id.startsWith('lag-')||u.id==='puertos'?[]:u.marca).filter(id=>ix.by.get(id)?.cat===cat&&piezas(id).length);
    pon(`<div class="terr-esq-top"><button class="terr-atras" id="esqIndice" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Esquemas</button><div class="terr-esq-pasos"><button type="button" id="esqAnt" aria-label="Tema anterior"${i?'':' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><span class="terr-mut">${i+1} / ${U.length}</span><button type="button" id="esqSig" aria-label="Tema siguiente"${i<U.length-1?'':' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div></div>
      <h3 class="terr-q">${esc(u.t)}</h3>`,`<div class="terr-card terr-esq-u"><div class="terr-esq-b">${u.html}</div>
      <div class="terr-esq-pie">
        <button class="terr-esq-tapar" id="esqTapar" type="button" aria-pressed="false">Tapar nombres</button>
        ${aSenalar.length>1?`<button class="btn" id="esqSerie" type="button">Practicar</button>`:''}
      </div></div>`);
    side.querySelector('#esqSerie')?.addEventListener('click',()=>empezarSerie(u.t,aSenalar,{com:u.aislarCom,vuelta:'esquemas',mezcla:!u.enOrden}));
    const ir=k=>{ui.esq=U[k]?.id||null;pintarEsquemas()};
    pre.querySelector('#esqIndice').onclick=()=>ir(-1);
    pre.querySelector('#esqAnt').onclick=()=>ir(i-1);pre.querySelector('#esqSig').onclick=()=>ir(i+1);
    const bt=side.querySelector('#esqTapar');
    bt.onclick=()=>{const on=!el.classList.contains('tapar');el.classList.toggle('tapar',on);bt.setAttribute('aria-pressed',on);bt.textContent=on?'Destapar todo':'Tapar nombres';side.querySelectorAll('.visto').forEach(x=>x.classList.remove('visto'))};
    // con los nombres tapados, tocar uno lo destapa (y no salta a Explorar)
    side.querySelector('.terr-esq-b').addEventListener('click',e=>{if(!el.classList.contains('tapar'))return;const t=e.target.closest('.terr-link,td.num,.nm span');if(t&&!t.classList.contains('visto')){e.preventDefault();e.stopImmediatePropagation();t.classList.add('visto')}},true);
    side.querySelectorAll('[data-ir]').forEach(b=>b.onclick=()=>localizar(b.dataset.ir));
  }

  // ---------- modo y teclado ----------
  function cambiarModo(m){pararSolo();dejarSerie();limpiar();ui.vbAntes=null;trasMedir=()=>{};if(m!=='practicar')ui.verRuta=false;if(m!=='explorar')el.classList.remove('saber');if(ui.aislar&&(m!=='explorar'||ui.modo==='esquemas'))aislar(null);if(m!=='esquemas')el.classList.remove('tapar');ui.modo=m;el.dataset.modo=m;el.querySelectorAll('[data-modo]').forEach(b=>b.tagName==='BUTTON'&&b.parentElement.classList.contains('terr-seg')&&b.setAttribute('aria-selected',String(b.dataset.modo===m)));
    if(m==='practicar'){if(!ui.actual)cargar();ponCapa();if(ui.actual)encuadrar(encajarTodo);if(ui.paso&&ui.fase==='pregunta')ui.paso={...ui.paso,i:ui.paso.cad&&!ui.paso.et&&!ui.actual.id.startsWith('arr-des:')?1:0,intento:0,fallos:0,ops:null};ponCapa();pintarTarjeta()}else if(m==='esquemas'){el.dataset.capa='';pintarEsquemas()}else{el.dataset.capa='';if(!ui.sel)encuadrar(encajarTodo);pintarExplorar()}pintarDeshacer()}
  el.querySelector('.terr-seg').addEventListener('click',e=>{const b=e.target.closest('button');if(b)cambiarModo(b.dataset.modo)});
  // en Practicar los nombres del panel no son enlaces, pero tocarlos los señala en el mapa
  side.addEventListener('click',e=>{const z=e.target.closest('[data-zona]');if(z){const ids=z.dataset.zona.split(',');side.querySelectorAll('.aqui').forEach(x=>x.classList.remove('aqui'));z.classList.add('aqui');svg.querySelectorAll('.casi').forEach(x=>x.classList.remove('casi','rev'));marcar(ids,'casi',true);encajarCon(cajaDe(ids),ids,.3,true);return}
    const w=e.target.closest('[data-paseo]');if(w){side.querySelectorAll('.aqui').forEach(x=>x.classList.remove('aqui'));w.classList.add('aqui');pasear(w.dataset.paseo.split(','),{ent:w.dataset.ent||null,base:Number(w.dataset.base)||0});return}const x=e.target.closest('[data-loc]');if(x&&(ui.modo!=='practicar'||ui.tipo==='mira'||ui.fase==='respuesta'))localizar(x.dataset.loc)});
  const tecla=e=>{if(!el.isConnected){document.removeEventListener('keydown',tecla);return}
    if(e.target.closest('input,select,textarea'))return;
    if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&(e.key==='z'||e.key==='Z')){if(ui.modo==='practicar'&&ui.deshacer){e.preventDefault();deshacer()}return}
    if((e.key==='f'||e.key==='F')&&!e.ctrlKey&&!e.metaKey){alternarFull();return}
    if(e.key==='Escape'&&el.classList.contains('terr-full')&&!document.fullscreenElement){ponFull(false);return}
    if(e.key==='+'||e.key==='=')zoom(1.6,undefined,undefined,240);else if(e.key==='-')zoom(1/1.6,undefined,undefined,240);else if(e.key==='0')encajarTodo();
    else if(ui.modo==='esquemas'&&ui.esq&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){const b=pre.querySelector(e.key==='ArrowLeft'?'#esqAnt':'#esqSig');if(b&&!b.disabled)b.click()}
    else if(ui.modo==='examen'){const i='ABCD1234'.indexOf(e.key.toUpperCase())%4;if(i>=0)respondeExamen(i);else if((e.key==='Enter'||e.key===' ')&&ui.exa.dada!=null&&!e.target.closest('button')){e.preventDefault();sigueExamen()}}
    else if(ui.modo==='practicar'&&ui.tipo==='mira'&&(e.key==='Enter'||e.key===' '||ui.paseo&&/^Arrow(Left|Right)$/.test(e.key))){e.preventDefault();ui.paseo?andar(e.key==='ArrowLeft'?-1:1):empezarBloque()}
    else if(ui.modo==='practicar'&&ui.actual){
      if(ui.paseo&&(e.key==='Enter'||e.key===' '||e.key==='ArrowRight'||e.key==='ArrowLeft')&&!e.target.closest('button')){e.preventDefault();andar(e.key==='ArrowLeft'?-1:1)}
      else if(ui.fase==='respuesta'&&ui.sugerida&&(e.key==='Enter'||e.key===' ')&&!e.target.closest('button')){e.preventDefault();seguir()}
      else if(ui.fase==='pregunta'&&ui.actual.modo==='test'){const k=e.key.toUpperCase(),i='ABCD'.indexOf(k)>=0?'ABCD'.indexOf(k):['1','2','3','4'].indexOf(e.key);if(i>=0)elegir(i)}
      else if(ui.fase==='pregunta'&&(e.key===' '||e.key==='Enter')&&ui.actual.modo==='pregunta'){e.preventDefault();responderYa()}
      else if(ui.fase==='respuesta'&&['1','2','3'].includes(e.key)){calificar({1:'again',2:'hard',3:'good'}[e.key])}}};
  document.addEventListener('keydown',tecla);
  // ---------- pantalla completa (10/12): mapa y preguntas juntos; en iPhone, sin API, ocupa la ventana ----------
  const bFull=el.querySelector('#terrFull');
  const ponFull=on=>{el.classList.toggle('terr-full',on);bFull.setAttribute('aria-pressed',on);bFull.innerHTML=on?ICO.salirPantalla:ICO.pantalla;
    bFull.setAttribute('aria-label',on?'Salir de pantalla completa (F)':'Pantalla completa (F)');bFull.title=bFull.getAttribute('aria-label');
    requestAnimationFrame(()=>{limitar();aplicar()})};
  const alternarFull=()=>{const on=!el.classList.contains('terr-full');ponFull(on);
    if(on){try{el.requestFullscreen?.({navigationUI:'hide'}).catch(()=>{})}catch(e){}}else if(document.fullscreenElement){document.exitFullscreen().catch(()=>{})}};
  bFull.onclick=alternarFull;
  const alCambiarFull=()=>{if(!el.isConnected){document.removeEventListener('fullscreenchange',alCambiarFull);return}if(!document.fullscreenElement&&el.classList.contains('terr-full'))ponFull(false)};
  document.addEventListener('fullscreenchange',alCambiarFull);
  // ---------- nube (la lleva el almacén) ----------
  const leerNube=async()=>{await A.leerNube();S=A.estado()},escucharNube=()=>A.escucharNube(),subir=()=>A.subir(),apis=()=>A.infoNube().hay?[1]:[];
  const alSalir=()=>A.alSalir();
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')alSalir()});addEventListener('pagehide',alSalir);
  const alCambiar=()=>setTimeout(()=>{if(!el.isConnected){removeEventListener('hashchange',alCambiar);alSalir();A.dejarDeEscuchar()}},0);addEventListener('hashchange',alCambiar);
  // al volver a la app (móvil en segundo plano), se vuelve a leer por si la escucha se cortó
  let ultimaLectura=0;document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&el.isConnected&&Date.now()-ultimaLectura>20000){ultimaLectura=Date.now();leerNube().then(escucharNube)}});
  function textoNube(){const {estado:nubeEstado,error:nubeError,hora:nubeHora}=A.infoNube();if(!apis().length)return 'Tu progreso se guarda en este dispositivo; se sincronizará con tu cuenta en cuanto haya conexión.';
    if(nubeEstado==='error')return `No se ha podido sincronizar con tu cuenta (${nubeError}). Tu progreso está guardado en este dispositivo.`;
    if(!nubeHora)return 'Sincronizando con tu cuenta…';const min=Math.round((Date.now()-nubeHora)/60000);
    return `Sincronizado con tu cuenta ${min<1?'ahora mismo':`hace ${min} min`}. Lo que hagas aquí aparece solo en tus otros dispositivos.`}
  function pintarNube(){const p=el.querySelector('#terrNube');if(p)p.textContent=textoNube()}
  (async()=>{if(esperarNube){try{await esperarNube}catch(e){}}ultimaLectura=Date.now();await leerNube();escucharNube()})();
  // 25/12: Territorio ocupa justo lo que queda de pantalla; lo largo se desplaza dentro de su panel, nunca la página.
  const ajustarAlto=()=>{if(!el.isConnected){removeEventListener('resize',ajustarAlto);return}if(el.classList.contains('terr-full'))return;
    el.style.setProperty('--terr-arriba',Math.round(el.getBoundingClientRect().top+scrollY)+'px')};
  addEventListener('resize',ajustarAlto);ajustarAlto();
  cargar();cambiarModo('practicar');requestAnimationFrame(ajustarAlto);
  return {tarjetas,estado:()=>A.estado()};
}
