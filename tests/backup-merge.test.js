import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeActiveRows} from '../monkey/backup.js';

test('la copia conserva el contenido actual de la generación activa y el progreso reciente',()=>{
  const generated=[{id:'c1',generation:'g1',collectionId:'col1',frontHtml:'contenido-importado-nuevo',backHtml:'respuesta',phase:'review',dueDay:'2026-12-10',monkeyReviewCount:0}];
  const base=[{id:'c1',collectionId:'col1',frontHtml:'contenido-antiguo',backHtml:'respuesta-antigua',phase:'learning',dueAt:123,monkeyReviewCount:7,monkeyGood:5}];
  const [merged]=mergeActiveRows(base,generated,{activeGens:new Set(['g1']),activeIds:new Set(['col1'])});
  assert.equal(merged.frontHtml,'contenido-importado-nuevo');
  assert.equal(merged.backHtml,'respuesta');
  assert.equal(merged.phase,'learning');
  assert.equal(merged.dueAt,123);
  assert.equal(merged.monkeyReviewCount,7);
});

test('la copia sí incluye el contenido local editado explícitamente',()=>{
  const generated=[{id:'c1',generation:'g1',collectionId:'col1',frontHtml:'contenido-importado',backHtml:'respuesta'}];
  const base=[{id:'c1',collectionId:'col1',frontHtml:'edición-local',backHtml:'respuesta-local',localContentOverride:true,phase:'review'}];
  const [merged]=mergeActiveRows(base,generated,{activeGens:new Set(['g1']),activeIds:new Set(['col1'])});
  assert.equal(merged.frontHtml,'edición-local');
  assert.equal(merged.backHtml,'respuesta-local');
  assert.equal(merged.localContentOverride,true);
});

test('no se filtran generaciones inactivas ni registros de otra colección',()=>{
  const generated=[
    {id:'active',generation:'g1',collectionId:'col1'},
    {id:'stale',generation:'g0',collectionId:'col1'},
    {id:'other',generation:'g1',collectionId:'col2'}
  ];
  const rows=mergeActiveRows([] ,generated,{activeGens:new Set(['g1']),activeIds:new Set(['col1'])});
  assert.deepEqual(rows.map(x=>x.id),['active']);
});

test('la copia diaria combina estadísticas confirmadas con la planificación generada',()=>{
  const generated=[{day:'2026-12-02',generation:'g1',plannedByDeck:{d1:20},theoreticalLoadCost:20,responses:0}];
  const base=[{day:'2026-12-02',responses:6,distinctCards:['a','b'],newIntroduced:1}];
  const [merged]=mergeActiveRows(base,generated,{activeGens:new Set(['g1']),activeIds:new Set(),keyField:'day',store:'daily'});
  assert.deepEqual(merged.plannedByDeck,{d1:20});
  assert.equal(merged.responses,6);
  assert.deepEqual(merged.distinctCards,['a','b']);
});

test('la copia conserva campos y etiquetas de notas editadas localmente',()=>{
  const generated=[{id:'n1',generation:'g1',collectionId:'col1',modelId:'7',fields:{Text:'Anki'},tags:['anki'],modelName:'Básica'}];
  const base=[{id:'n1',collectionId:'col1',modelId:'7',fields:{Text:'Edición'},tags:['local'],localContentOverride:true,revision:4}];
  const [merged]=mergeActiveRows(base,generated,{activeGens:new Set(['g1']),activeIds:new Set(['col1']),store:'notes'});
  assert.deepEqual(merged.fields,{Text:'Edición'});assert.deepEqual(merged.tags,['local']);assert.equal(merged.modelName,'Básica');assert.equal(merged.revision,4);
});

test('la copia conserva plantillas y CSS editados localmente',()=>{
  const generated=[{id:'t1',generation:'g1',collectionId:'col1',qfmt:'{{Front}}',afmt:'{{Back}}',css:'old',templateName:'Card 1'}];
  const base=[{id:'t1',collectionId:'col1',qfmt:'<b>{{Front}}</b>',afmt:'{{FrontSide}} / {{Back}}',css:'new',localContentOverride:true,revision:2}];
  const [merged]=mergeActiveRows(base,generated,{activeGens:new Set(['g1']),activeIds:new Set(['col1']),store:'templates'});
  assert.equal(merged.qfmt,'<b>{{Front}}</b>');assert.equal(merged.afmt,'{{FrontSide}} / {{Back}}');assert.equal(merged.css,'new');assert.equal(merged.templateName,'Card 1');
});

test('la copia conserva cambios locales del nombre y límite de mazos',()=>{
  const generated=[{id:'d1',generation:'g1',collectionId:'col1',name:'Original',fullName:'Original',order:0}];
  const base=[{id:'d1',collectionId:'col1',name:'Editado',fullName:'Editado',order:2,newLimit:8,localContentOverride:true,revision:3}];
  const [merged]=mergeActiveRows(base,generated,{activeGens:new Set(['g1']),activeIds:new Set(['col1']),store:'decks'});
  assert.equal(merged.name,'Editado');assert.equal(merged.fullName,'Editado');assert.equal(merged.order,2);assert.equal(merged.newLimit,8);assert.equal(merged.revision,3);
});

test('al juntar lo importado con lo guardado, la hora del último cambio es la guardada (19/12)', async () => {
  const {mergeActiveRows} = await import('../monkey/backup.js');
  const [c] = mergeActiveRows([{ id: 'a', updatedAt: 5000, phase: 'review' }], [{ id: 'a', generation: 'g', updatedAt: 1000, phase: 'new' }], { activeGens: new Set(['g']), activeIds: new Set(), store: 'cards' });
  assert.equal(c.updatedAt, 5000);
});
