import test from 'node:test';import assert from 'node:assert/strict';
import {parseSearch,searchCards,normalizeSearch,parecidas} from '../monkey/search.js';
const cards=[
{id:'1',fields:{Front:'Agua potable caliente',Back:'Combustión interna'},tags:['instalaciones/agua','calderas'],deckPath:'Instalaciones::Agua',noteType:'Basic',cardType:'Forward',phase:'new',dueDay:null,nominalInterval:0},
{id:'2',fields:{Front:'Año hidráulico',Back:'Vapor combustión'},tags:['instalaciones/vapor'],deckPath:'Instalaciones::Calderas',noteType:'Cloze',cardType:'Cloze',phase:'learning',dueDay:'2026-12-01',dueKind:'short',dueAt:1,nominalInterval:1},
{id:'3',fields:{Front:'Tubería',Back:'Aire'},tags:['normas'],deckPath:'Normas',noteType:'Basic',cardType:'Reverse',phase:'review',dueDay:'2026-12-02',dueKind:'calendar',dueAt:2,nominalInterval:5}
];
test('AND implícito, OR y precedencia',()=>{assert.equal(searchCards(cards,'agua caliente').length,1);assert.equal(searchCards(cards,'agua OR vapor combustion').length,2);});
test('frases y palabra completa',()=>{assert.equal(searchCards(cards,'"agua potable"').length,1);assert.equal(searchCards(cards,'w:"agua potable"').length,1);assert.equal(searchCards(cards,'w:ano').length,0);});
test('campos, exactitud y campos con espacios',()=>{assert.equal(searchCards(cards,'Front:agua').length,1);assert.equal(searchCards(cards,'Front:=Tubería').length,1);assert.equal(searchCards(cards,'field["Front"]:Tubería').length,1);});
test('etiquetas y mazos jerárquicos',()=>{assert.equal(searchCards(cards,'tag:instalaciones').length,2);assert.equal(searchCards(cards,'deck:"Instalaciones"').length,2);});
test('estados y propiedades',()=>{assert.equal(searchCards(cards,'is:learn').length,1);assert.equal(searchCards(cards,'ivl>=5').length,1);assert.equal(searchCards(cards,'due:today',{now:Date.UTC(2026,11,1,12)}).length,1);});
test('NOT y paréntesis',()=>{assert.equal(searchCards(cards,'(agua OR vapor) NOT is:new').length,1);});
test('normalización conserva diferencia n/ñ',()=>{assert.equal(normalizeSearch('combustión'),'combustion');assert.notEqual(normalizeSearch('año'),normalizeSearch('ano'));});
test('errores sintácticos visibles',()=>{for(const q of ['"sin cerrar','(agua','agua OR','AND agua','agua AND AND vapor'])assert.throws(()=>parseSearch(q));});
test('estados de suspensión, enterrada, eliminada y huérfana',()=>{const extra=[{...cards[0],id:'4',suspended:true},{...cards[0],id:'5',buried:true,buriedUntilDay:'2026-12-02'},{...cards[0],id:'6',deletedAt:123},{...cards[0],id:'7',orphan:true}];const now=Date.UTC(2026,11,2,12);assert.equal(searchCards(extra,'is:suspended',{now}).length,1);assert.equal(searchCards(extra,'is:buried',{now}).length,1);assert.equal(searchCards(extra,'is:deleted',{now}).length,1);assert.equal(searchCards(extra,'is:orphan',{now}).length,1);});

test('comodines de campo: * varios caracteres y _ exactamente uno',()=>{
  const sample=[
    {id:'a',fields:{Front:'calor', 'Texto ] raro':'combustión "limpia"'} ,tags:['Instalaciones/Agua'],deckPath:'Instalaciones::Calderas',phase:'review',dueDay:'2026-12-01',nominalInterval:7},
    {id:'b',fields:{Front:'calores'},tags:['xInstalaciones'],deckPath:'SuperInstalaciones',phase:'review',dueDay:null,nominalInterval:2},
  ];
  assert.equal(searchCards(sample,'Front:calo_').length,1);
  assert.equal(searchCards(sample,'Front:calo*').length,2);
  assert.equal(searchCards(sample,'Front:*lor').length,1);
  assert.equal(searchCards(sample,'Front:*').length,2);
  assert.equal(searchCards(sample,'tag:instalaciones').length,1);
  assert.equal(searchCards(sample,'deck:Instalaciones').length,1);
});

test('campos personalizados con caracteres escapados',()=>{
  const sample=[{id:'a',fields:{'Texto ] raro':'combustión "limpia"'},tags:[],deckPath:'X',phase:'new'}];
  assert.equal(searchCards(sample,String.raw`field["Texto \] raro"]:"combustión \"limpia\""`).length,1);
  assert.equal(searchCards(sample,'field["Texto ] raro"]:combustión').length,1);
});

test('campo vacío y comodín no vacío',()=>{
  const sample=[{id:'a',fields:{Front:''},tags:[],deckPath:'X'},{id:'b',fields:{Front:'texto'},tags:[],deckPath:'X'}];
  assert.equal(searchCards(sample,'Front:=""').length,1);
  assert.equal(searchCards(sample,'Front:*').length,1);
});

test('fecha de vencimiento con comparadores y tarjetas sin vencimiento',()=>{
  const sample=[
    {id:'a',fields:{Front:'a'},tags:[],deckPath:'X',dueDay:'2026-11-30'},
    {id:'b',fields:{Front:'b'},tags:[],deckPath:'X',dueDay:'2026-12-02'},
    {id:'c',fields:{Front:'c'},tags:[],deckPath:'X',dueDay:null},
  ];
  assert.equal(searchCards(sample,'due:<=2026-12-01').length,1);
  assert.equal(searchCards(sample,'due>=2026-12-02').length,1);
  assert.equal(searchCards(sample,'due:overdue',{now:Date.UTC(2026,11,2,12)}).length,1);
  assert.throws(()=>searchCards(sample,'due:2026-02-31'));
  assert.throws(()=>searchCards(sample,'ivl>=abc'));
  assert.throws(()=>searchCards(sample,'is:unknown'));
});

test('los comodines no alteran la búsqueda de texto general',()=>{
  assert.equal(searchCards(cards,'agua*').length,0);
  assert.equal(searchCards(cards,'agua').length,1);
});

test('una pregunta pegada entera encuentra las parecidas, y con operadores no se inventa nada',()=>{
  const c=(id,Front,Back,o)=>({id,fields:{Front,Back},tags:[],deckPath:'X',...o}),L=[c('1','Ángulo de avance (plano horizontal)','70º a 80º como máximo'),c('2','Ángulo de trabajo (plano vertical)','90º'),c('3','Longitud de arco','La del electrodo'),c('4','Plano de evacuación','En cada planta'),c('5','Ángulo de avance (plano horizontal), máximo','A la papelera',{deletedAt:1})];
  const q='¿Cuál es el ángulo de avance máximo recomendado en el plano horizontal?';assert.equal(searchCards(L,q).length,0);
  assert.deepEqual(parecidas(L,q).cartas.map(x=>x.id),['1']);
  assert.deepEqual(parecidas(L,'Señale los ángulos de trabajo:').cartas.map(x=>x.id),['2']);
  for(const x of ['xyz qwerty','avance','avance trabajo is:new','plano -avance','"','deck:X avance trabajo'])assert.deepEqual(parecidas(L,x).cartas,[],x);
});
