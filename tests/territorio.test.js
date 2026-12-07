import test from 'node:test';
import assert from 'node:assert/strict';
import {validateTerritorioPackage,TOLEDO_BBOX,CATEGORIAS,TIPOS_RELACION} from '../monkey/territorio.js';

const ring=[[-4.1,39.8],[-4.0,39.8],[-4.0,39.9],[-4.1,39.9],[-4.1,39.8]];
const comarca=(over={})=>({id:'comarca-toledo',nombre:'Toledo',categoria:'comarca',geometria:{type:'Polygon',coordinates:[ring]},relaciones:[],fuente:'Territorio - 01',nivel:1,dificultad:1,validacion:'pendiente',...over});
const municipio=(over={})=>({id:'municipio-toledo',nombre:'Toledo',categoria:'municipio',comarca:'comarca-toledo',geometria:{type:'Polygon',coordinates:[ring]},relaciones:[],fuente:'Territorio - 02',nivel:2,dificultad:2,validacion:'pendiente',...over});
const pkg=(over={})=>({schema:1,oposicion:'toledo',fuente:'Temario CPEIS Toledo',entidades:[comarca({relaciones:[{tipo:'contiene',destino:'municipio-toledo'}]}),municipio({relaciones:[{tipo:'pertenece-a',destino:'comarca-toledo'}]})],ejercicios:[],...over});

test('acepta el paquete mínimo válido y cuenta entidades, relaciones y puntos',()=>{
  const r=validateTerritorioPackage(pkg());
  assert.equal(r.ok,true,JSON.stringify(r.errors));
  assert.equal(r.errors.length,0);
  assert.equal(r.stats.entidades,2);
  assert.equal(r.stats.relaciones,2);
  assert.equal(r.stats.categorias,2);
  assert.equal(r.stats.puntos,10);
  assert.equal(r.stats.porCategoria.comarca,1);
  assert.equal(r.stats.porCategoria.municipio,1);
});

test('exige el esquema y la oposición de Toledo',()=>{
  for(const bad of [pkg({schema:2}),pkg({oposicion:'madrid'}),pkg({oposicion:undefined})]){
    const r=validateTerritorioPackage(bad);
    assert.equal(r.ok,false);
    assert.ok(r.errors.some(e=>e.code==='schema'||e.code==='oposicion'));
  }
});

test('detecta identificadores no estables y repetidos',()=>{
  const r=validateTerritorioPackage(pkg({entidades:[
    comarca({id:'Comarca Toledo'}),
    comarca({id:'comarca-toledo',nombre:'Otra'}),
    comarca({id:'comarca-toledo',nombre:'Repetida'})
  ]}));
  assert.equal(r.ok,false);
  assert.ok(r.errors.some(e=>e.code==='id'&&e.path==='entidades[0].id'));
  assert.ok(r.errors.some(e=>e.code==='id-duplicado'));
});

test('permite el mismo nombre en categorías distintas y lo prohíbe en la misma',()=>{
  assert.equal(validateTerritorioPackage(pkg()).ok,true,'Toledo como comarca y municipio es válido');
  const r=validateTerritorioPackage(pkg({entidades:[comarca(),comarca({id:'comarca-otra'})]}));
  assert.equal(r.ok,false);
  assert.ok(r.errors.some(e=>e.code==='nombre-duplicado'));
});

test('rechaza categorías desconocidas y geometrías incompatibles',()=>{
  const r=validateTerritorioPackage(pkg({entidades:[
    comarca({categoria:'inventada'}),
    municipio({geometria:{type:'Point',coordinates:[-4.0,39.8]}})
  ]}));
  assert.equal(r.ok,false);
  assert.ok(r.errors.some(e=>e.code==='categoria'));
  assert.ok(r.errors.some(e=>e.code==='geometria-incompatible'));
});

test('avisa de coordenadas fuera de la provincia de Toledo',()=>{
  const r=validateTerritorioPackage(pkg({entidades:[
    comarca({geometria:{type:'Point',coordinates:[TOLEDO_BBOX.maxLon+1,TOLEDO_BBOX.maxLat+1]}})
  ]}));
  assert.equal(r.ok,false);
  assert.ok(r.errors.some(e=>e.code==='fuera-de-toledo'));
});

test('detecta anillos abiertos, con pocos puntos y líneas incompletas',()=>{
  const abierto=[[-4.1,39.8],[-4.0,39.8],[-4.0,39.9],[-4.1,39.9]];
  const r=validateTerritorioPackage(pkg({entidades:[
    comarca({geometria:{type:'Polygon',coordinates:[abierto]}}),
    {id:'rio-tajo',nombre:'Tajo',categoria:'rio',geometria:{type:'LineString',coordinates:[[-4.0,39.8]]},fuente:'Territorio - 03'}
  ]}));
  assert.equal(r.ok,false);
  assert.ok(r.errors.some(e=>e.code==='anillo-abierto'));
  assert.ok(r.errors.some(e=>e.code==='linea'));
});

test('detecta referencias y relaciones que no existen o se apuntan a sí mismas',()=>{
  const r=validateTerritorioPackage(pkg({entidades:[
    comarca({comarca:'comarca-fantasma',relaciones:[{tipo:'contiene',destino:'no-existe'},{tipo:'incluye',destino:'comarca-toledo'}]})
  ]}));
  assert.equal(r.ok,false);
  assert.ok(r.errors.some(e=>e.code==='referencia'&&e.path.endsWith('.comarca')));
  assert.ok(r.errors.some(e=>e.code==='referencia'&&e.path.includes('.relaciones')));
  assert.ok(r.errors.some(e=>e.code==='relacion-propia'));
});

test('valida los ejercicios y sus referencias',()=>{
  const r=validateTerritorioPackage(pkg({ejercicios:[
    {id:'bien',entidad:'municipio-toledo',modalidad:'mapa',pregunta:'Localiza Toledo.'},
    {id:'mal',entidad:'no-existe',modalidad:'otra',pregunta:''},
    {id:'sin-respuesta',entidad:'municipio-toledo',modalidad:'pregunta',pregunta:'¿Cuál es la capital?'}
  ]}));
  assert.equal(r.ok,false);
  assert.ok(r.errors.some(e=>e.code==='referencia'&&e.path==='ejercicios[1].entidad'));
  assert.ok(r.errors.some(e=>e.code==='modalidad'));
  assert.ok(r.errors.some(e=>e.code==='pregunta'));
  assert.ok(r.errors.some(e=>e.code==='respuesta'));
});

test('acepta las categorías y relaciones declaradas y avisa de la falta de fuente',()=>{
  for(const categoria of CATEGORIAS){
    const geo=categoria==='pico'||categoria==='montana'||categoria==='nudo'||categoria==='localidad'
      ? {type:'Point',coordinates:[-4.0,39.8]}
      : categoria==='rio'||categoria==='arroyo'||categoria==='carretera'
        ? {type:'LineString',coordinates:[[-4.0,39.8],[-3.9,39.9]]}
        : {type:'Polygon',coordinates:[ring]};
    const e={id:'e-'+categoria,nombre:'Elemento '+categoria,categoria,geometria:geo,fuente:''};
    const r=validateTerritorioPackage({schema:1,oposicion:'toledo',fuente:'Temario',entidades:[e],ejercicios:[]});
    assert.equal(r.ok,true,`${categoria}: ${JSON.stringify(r.errors)}`);
    assert.ok(r.warnings.some(w=>w.code==='fuente-entidad'),`${categoria} debe avisar de la fuente`);
  }
  assert.deepEqual([...TIPOS_RELACION].includes('contiene'),true);
});

test('no lanza con paquetes malformados y explica el problema',()=>{
  for(const bad of [null,[],'texto',{schema:1,oposicion:'toledo',entidades:'no'}]){
    const r=validateTerritorioPackage(bad);
    assert.equal(r.ok,false);
    assert.ok(r.errors.length>0);
  }
});

test('marca pendientes los datos sin altitud y los estados de validación desconocidos',()=>{
  const r=validateTerritorioPackage(pkg({entidades:[
    {id:'pico-prueba',nombre:'Pico',categoria:'pico',geometria:{type:'Point',coordinates:[-4.0,39.8]},fuente:'Territorio - 04',validacion:'inventada'}
  ]}));
  assert.equal(r.ok,false);
  assert.ok(r.errors.some(e=>e.code==='validacion'));
  assert.ok(r.warnings.some(e=>e.code==='altitud'));
});
