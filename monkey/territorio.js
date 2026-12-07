// Territorio (CPEIS Toledo): contrato de datos y validación.
// Este módulo NO contiene datos geográficos reales ni crea tarjetas. Claude entrega
// el paquete del temario y aquí se comprueba que sea coherente antes de usarlo.
export const TERRITORIO_SCHEMA=1;
export const TERRITORIO_OPOSICION='toledo';
// Caja aproximada de la provincia de Toledo. Sirve para detectar coordenadas
// claramente fuera del territorio, no para certificar precisión cartográfica.
export const TOLEDO_BBOX=Object.freeze({minLon:-5.35,maxLon:-2.55,minLat:39.15,maxLat:40.45});
export const CATEGORIAS=Object.freeze(['comarca','municipio','rio','arroyo','embalse','laguna','sierra','montana','pico','valle','carretera','nudo','localidad']);
export const TIPOS_RELACION=Object.freeze(['contiene','pertenece-a','atraviesa','nace-en','desemboca-en','limita-con','incluye','situado-en']);
export const MODALIDADES=Object.freeze(['mapa','pregunta']);
export const VALIDACIONES=Object.freeze(['pendiente','verificada','descartada']);

const GEOMETRIAS=['Point','MultiPoint','LineString','MultiLineString','Polygon','MultiPolygon'];
const GEOM_POR_CATEGORIA={
  comarca:['Polygon','MultiPolygon'],
  municipio:['Polygon','MultiPolygon'],
  rio:['LineString','MultiLineString'],
  arroyo:['LineString','MultiLineString'],
  carretera:['LineString','MultiLineString'],
  sierra:['LineString','MultiLineString','Polygon','MultiPolygon'],
  valle:['LineString','MultiLineString','Polygon','MultiPolygon'],
  embalse:['Point','Polygon','MultiPolygon'],
  laguna:['Point','Polygon','MultiPolygon'],
  pico:['Point'],
  montana:['Point'],
  nudo:['Point'],
  localidad:['Point']
};
const ID_RE=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isObj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const text=v=>String(v??'').trim();
const normName=s=>text(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');
const push=(list,code,path,message)=>list.push({code,path,message});

function position(p,path,errors){
  if(!Array.isArray(p)||p.length<2||!finite(p[0])||!finite(p[1])){
    push(errors,'posicion',path,'Cada punto debe ser [longitud, latitud] con números finitos.');
    return null;
  }
  const [lon,lat]=p;
  if(lon<TOLEDO_BBOX.minLon||lon>TOLEDO_BBOX.maxLon||lat<TOLEDO_BBOX.minLat||lat>TOLEDO_BBOX.maxLat){
    push(errors,'fuera-de-toledo',path,`El punto (${lon}, ${lat}) queda fuera del área de la provincia de Toledo.`);
  }
  return [lon,lat];
}
function line(coords,path,errors,min){
  if(!Array.isArray(coords)||coords.length<min){
    push(errors,'linea',path,`Una línea necesita al menos ${min} puntos.`);
    return 0;
  }
  let n=0;
  coords.forEach((p,i)=>{if(position(p,`${path}[${i}]`,errors))n++});
  return n;
}
function polygon(coords,path,errors){
  if(!Array.isArray(coords)||!coords.length){
    push(errors,'poligono',path,'Un polígono necesita al menos un anillo.');
    return 0;
  }
  let n=0;
  coords.forEach((ring,ri)=>{
    const rp=`${path}[${ri}]`;
    if(!Array.isArray(ring)||ring.length<4){
      push(errors,'anillo',rp,'Un anillo necesita al menos 4 puntos (el primero y el último iguales).');
      return;
    }
    ring.forEach((p,i)=>{if(position(p,`${rp}[${i}]`,errors))n++});
    const a=ring[0],b=ring[ring.length-1];
    if(!Array.isArray(a)||!Array.isArray(b)||a[0]!==b[0]||a[1]!==b[1])push(errors,'anillo-abierto',rp,'El primer y el último punto del anillo deben coincidir.');
  });
  return n;
}
function geometry(g,path,categoria,errors){
  if(!isObj(g)){
    push(errors,'geometria',path,'Falta la geometría o no es un objeto GeoJSON.');
    return 0;
  }
  const type=g.type;
  if(!GEOMETRIAS.includes(type)){
    push(errors,'geometria',path+'.type',`Tipo de geometría no admitido: ${String(type||'(vacío)')}.`);
    return 0;
  }
  const allowed=GEOM_POR_CATEGORIA[categoria];
  if(allowed&&!allowed.includes(type))push(errors,'geometria-incompatible',path+'.type',`La categoría «${categoria}» no admite una geometría ${type}.`);
  let n=0;
  const c=g.coordinates;
  if(type==='Point'){if(position(c,path+'.coordinates',errors))n++}
  else if(type==='MultiPoint'){
    if(!Array.isArray(c)||!c.length)push(errors,'geometria',path+'.coordinates','MultiPoint necesita una lista de puntos.');
    else c.forEach((p,i)=>{if(position(p,`${path}.coordinates[${i}]`,errors))n++});
  }
  else if(type==='LineString')n+=line(c,path+'.coordinates',errors,2);
  else if(type==='MultiLineString'){
    if(!Array.isArray(c)||!c.length)push(errors,'geometria',path+'.coordinates','MultiLineString necesita una lista de líneas.');
    else c.forEach((l,i)=>{n+=line(l,`${path}.coordinates[${i}]`,errors,2)});
  }
  else if(type==='Polygon')n+=polygon(c,path+'.coordinates',errors);
  else if(type==='MultiPolygon'){
    if(!Array.isArray(c)||!c.length)push(errors,'geometria',path+'.coordinates','MultiPolygon necesita una lista de polígonos.');
    else c.forEach((p,i)=>{n+=polygon(p,`${path}.coordinates[${i}]`,errors)});
  }
  return n;
}

// Devuelve {ok, errors, warnings, stats}. No lanza: el cargador puede enseñar
// todos los problemas de golpe y Claude puede corregir el paquete.
export function validateTerritorioPackage(pkg){
  const errors=[],warnings=[];
  const stats={entidades:0,relaciones:0,ejercicios:0,categorias:0,puntos:0,porCategoria:{},sinFuente:0};
  if(!isObj(pkg)){
    push(errors,'paquete', '', 'El paquete debe ser un objeto JSON.');
    return {ok:false,errors,warnings,stats};
  }
  const extra=Object.keys(pkg).filter(k=>!['schema','oposicion','fuente','entidades','ejercicios'].includes(k));
  if(extra.length)push(warnings,'campo-desconocido','',`Campos no reconocidos: ${extra.join(', ')}.`);
  if(pkg.schema!==TERRITORIO_SCHEMA)push(errors,'schema','schema',`El esquema debe ser ${TERRITORIO_SCHEMA}.`);
  if(pkg.oposicion!==TERRITORIO_OPOSICION)push(errors,'oposicion','oposicion',`La oposición debe ser «${TERRITORIO_OPOSICION}».`);
  if(!text(pkg.fuente))push(warnings,'fuente','fuente','Falta la fuente general del paquete.');
  if(!Array.isArray(pkg.entidades))push(errors,'entidades','entidades','Falta la lista de entidades.');
  const entities=Array.isArray(pkg.entidades)?pkg.entidades:[];
  if(!entities.length)push(warnings,'vacio','entidades','El paquete no contiene entidades.');

  const ids=new Map(),names=new Map();
  entities.forEach((e,i)=>{
    const path=`entidades[${i}]`;
    if(!isObj(e)){push(errors,'entidad',path,'Cada entidad debe ser un objeto.');return}
    const id=text(e.id);
    const nombre=text(e.nombre);
    const categoria=text(e.categoria);
    if(!ID_RE.test(id))push(errors,'id',path+'.id','El identificador debe ser estable: minúsculas, números y guiones (ejemplo: comarca-la-mancha).');
    else if(ids.has(id))push(errors,'id-duplicado',path+'.id',`El identificador «${id}» está repetido.`);
    else ids.set(id,{index:i,categoria,comarca:text(e.comarca),municipio:text(e.municipio),relaciones:Array.isArray(e.relaciones)?e.relaciones:[],fuente:text(e.fuente)});
    if(nombre.length<2)push(errors,'nombre',path+'.nombre','Falta el nombre.');
    else{
      const key=normName(nombre)+'|'+categoria;
      if(names.has(key))push(errors,'nombre-duplicado',path+'.nombre',`«${nombre}» está repetido en la categoría «${categoria}».`);
      else names.set(key,id);
    }
    if(!CATEGORIAS.includes(categoria))push(errors,'categoria',path+'.categoria',`Categoría no admitida: ${categoria||'(vacía)'}.`);
    else stats.porCategoria[categoria]=(stats.porCategoria[categoria]||0)+1;
    if(e.nivel!==undefined&&(!Number.isInteger(e.nivel)||e.nivel<1||e.nivel>5))push(errors,'nivel',path+'.nivel','El nivel debe ser un entero de 1 a 5.');
    if(e.dificultad!==undefined&&(!Number.isInteger(e.dificultad)||e.dificultad<1||e.dificultad>5))push(errors,'dificultad',path+'.dificultad','La dificultad debe ser un entero de 1 a 5.');
    if(e.validacion!==undefined&&!VALIDACIONES.includes(e.validacion))push(errors,'validacion',path+'.validacion','El estado debe ser pendiente, verificada o descartada.');
    if(!text(e.fuente)){stats.sinFuente++;push(warnings,'fuente-entidad',path+'.fuente','Falta la fuente documental de esta entidad.')}
    if(e.comarca!==undefined&&typeof e.comarca!=='string')push(errors,'comarca',path+'.comarca','La comarca debe ser un identificador.');
    if(e.municipio!==undefined&&typeof e.municipio!=='string')push(errors,'municipio',path+'.municipio','El municipio debe ser un identificador.');
    if(e.relaciones!==undefined&&!Array.isArray(e.relaciones))push(errors,'relaciones',path+'.relaciones','Las relaciones deben ser una lista.');
    if(e.geometria===undefined||e.geometria===null)push(errors,'geometria',path+'.geometria','Falta la geometría. Las tarjetas se generan después, pero la entidad necesita su forma real.');
    else stats.puntos+=geometry(e.geometria,path+'.geometria',categoria,errors);
    if(categoria==='pico'||categoria==='montana'){
      if(e.altitud===undefined)push(warnings,'altitud',path+'.altitud','Falta la altitud; no se puede comprobar.');
      else if(!finite(e.altitud))push(errors,'altitud',path+'.altitud','La altitud debe ser un número en metros.');
    }
    stats.entidades++;
  });

  // Segunda pasada: referencias y relaciones solo cuando ya se conocen todos los ids.
  for(const [id,info] of ids){
    const path=`entidades[${info.index}]`;
    if(info.comarca){
      const ref=ids.get(info.comarca);
      if(!ref)push(errors,'referencia',path+'.comarca',`La comarca «${info.comarca}» no existe en el paquete.`);
      else if(ref.categoria!=='comarca')push(errors,'referencia',path+'.comarca',`«${info.comarca}» no es una comarca.`);
    }
    if(info.municipio){
      const ref=ids.get(info.municipio);
      if(!ref)push(errors,'referencia',path+'.municipio',`El municipio «${info.municipio}» no existe en el paquete.`);
      else if(ref.categoria!=='municipio')push(errors,'referencia',path+'.municipio',`«${info.municipio}» no es un municipio.`);
    }
    const seen=new Set();
    info.relaciones.forEach((rel,ri)=>{
      const rp=`${path}.relaciones[${ri}]`;
      if(!isObj(rel)){push(errors,'relacion',rp,'Cada relación debe ser un objeto.');return}
      const tipo=text(rel.tipo),destino=text(rel.destino);
      if(!TIPOS_RELACION.includes(tipo))push(errors,'relacion-tipo',rp+'.tipo',`Tipo de relación no admitido: ${tipo||'(vacío)'}.`);
      if(!destino)push(errors,'relacion-destino',rp+'.destino','Falta el identificador de destino.');
      else if(destino===id)push(errors,'relacion-propia',rp+'.destino','Una entidad no puede relacionarse consigo misma.');
      else if(!ids.has(destino))push(errors,'referencia',rp+'.destino',`El destino «${destino}» no existe en el paquete.`);
      const key=tipo+'|'+destino;
      if(seen.has(key))push(warnings,'relacion-repetida',rp,`Relación repetida: ${tipo} → ${destino}.`);
      seen.add(key);
      if(tipo&&destino&&ids.has(destino)&&destino!==id)stats.relaciones++;
    });
  }

  const exercises=Array.isArray(pkg.ejercicios)?pkg.ejercicios:[];
  if(pkg.ejercicios!==undefined&&!Array.isArray(pkg.ejercicios))push(errors,'ejercicios','ejercicios','Los ejercicios deben ser una lista.');
  const exIds=new Set();
  exercises.forEach((x,i)=>{
    const path=`ejercicios[${i}]`;
    if(!isObj(x)){push(errors,'ejercicio',path,'Cada ejercicio debe ser un objeto.');return}
    const id=text(x.id);
    if(!ID_RE.test(id))push(errors,'id',path+'.id','El identificador del ejercicio debe ser estable: minúsculas, números y guiones.');
    else if(exIds.has(id))push(errors,'id-duplicado',path+'.id',`El identificador «${id}» está repetido.`);
    else exIds.add(id);
    if(!ids.has(text(x.entidad)))push(errors,'referencia',path+'.entidad',`La entidad «${text(x.entidad)}» no existe en el paquete.`);
    if(!MODALIDADES.includes(x.modalidad))push(errors,'modalidad',path+'.modalidad','La modalidad debe ser mapa o pregunta.');
    if(!text(x.pregunta))push(errors,'pregunta',path+'.pregunta','Falta el enunciado del ejercicio.');
    if(x.modalidad==='pregunta'&&!text(x.respuesta))push(errors,'respuesta',path+'.respuesta','Una pregunta tradicional necesita respuesta.');
    if(x.nivel!==undefined&&(!Number.isInteger(x.nivel)||x.nivel<1||x.nivel>5))push(errors,'nivel',path+'.nivel','El nivel debe ser un entero de 1 a 5.');
  });
  stats.ejercicios=exercises.length;
  stats.categorias=Object.keys(stats.porCategoria).length;
  return {ok:errors.length===0,errors,warnings,stats};
}
