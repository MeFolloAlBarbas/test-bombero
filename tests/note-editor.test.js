import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareNoteEdit,findCardTemplate} from '../monkey/note-editor.js';

const note={id:'n1',collectionId:'col1',modelId:'7',fields:{Text:'old'},tags:['one'],revision:2};
const templates=[
 {id:'col1:7:0',collectionId:'col1',sourceModelId:'7',templateName:'Card 1',qfmt:'<b>{{Text}}</b>',afmt:'{{FrontSide}} / {{Text}}',css:'p{color:red}',modelType:0},
 {id:'col1:7:1',collectionId:'col1',sourceModelId:'7',templateName:'Card 2',qfmt:'{{Text}} ?',afmt:'{{Text}}!',css:'p{color:red}',modelType:0},
 {id:'col2:7:0',collectionId:'col2',sourceModelId:'7',qfmt:'WRONG',afmt:'WRONG',css:'',modelType:0}
];
const cards=[
 {id:'c1',noteId:'n1',collectionId:'col1',ordinal:0,templateId:'7:0',phase:'review',dueDay:'2027-01-01',nominalInterval:16},
 {id:'c2',noteId:'n1',collectionId:'col1',ordinal:1,templateId:'7:1',phase:'learning',dueAt:123,stepIndex:1},
 {id:'c3',noteId:'n2',collectionId:'col1',ordinal:0,templateId:'7:0',phase:'new'},
 {id:'c4',noteId:'n3',collectionId:'col2',ordinal:0,templateId:'7:0',phase:'review'}
];
const notes=[note,{id:'n2',collectionId:'col1',modelId:'7',fields:{Text:'second'},tags:[]},{id:'n3',collectionId:'col2',modelId:'7',fields:{Text:'foreign'},tags:[]}];

test('editar campos de nota actualiza sus tarjetas sin alterar el progreso',()=>{
 const result=prepareNoteEdit({note,fields:{Text:'nuevo'},tags:['two'],cards,notes,templates});
 assert.equal(result.note.fields.Text,'nuevo');assert.deepEqual(result.note.tags,['two']);assert.equal(result.cards.length,2);
 const a=result.cards.find(c=>c.id==='c1'),b=result.cards.find(c=>c.id==='c2');
 assert.equal(a.frontHtml,'<b>nuevo</b>');assert.equal(b.frontHtml,'nuevo ?');assert.equal(a.phase,'review');assert.equal(a.nominalInterval,16);assert.equal(b.dueAt,123);assert.equal(a.localContentOverride,true);
});

test('editar plantilla propaga CSS al tipo de nota y HTML solo a su ordinal',()=>{
 const result=prepareNoteEdit({note,fields:note.fields,tags:note.tags,cards,notes,templates,templateId:'col1:7:0',templateChanges:{qfmt:'<i>{{Text}}</i>',afmt:'{{Text}}',css:'p{color:blue}'}});
 assert.equal(result.affectedCardCount,3);assert.equal(result.templates.length,2);
 const c1=result.cards.find(c=>c.id==='c1'),c2=result.cards.find(c=>c.id==='c2'),c3=result.cards.find(c=>c.id==='c3');
 assert.equal(c1.frontHtml,'<i>old</i>');assert.equal(c2.frontHtml,'old ?');assert.equal(c1.css,'p{color:blue}');assert.equal(c2.css,'p{color:blue}');assert.equal(c3.frontHtml,'<i>second</i>');
 assert.equal(result.cards.some(c=>c.id==='c4'),false);
});

test('la plantilla se resuelve por colección y ordinal, no por ID de modelo aislado',()=>{
 assert.equal(findCardTemplate(cards[0],note,templates).id,'col1:7:0');
 assert.equal(findCardTemplate(cards[3],notes[2],templates).id,'col2:7:0');
});

test('los archivos adjuntos locales se convierten en referencias de medio seguras',()=>{
 const mediaNote={id:'nm',collectionId:'col1',modelId:'7',fields:{Text:'<img src="foto.png"><audio src="voz.mp3"></audio>'},tags:[]};
 const result=prepareNoteEdit({note:mediaNote,fields:mediaNote.fields,tags:[],cards:[{id:'cm',noteId:'nm',collectionId:'col1',ordinal:0,phase:'new'}],notes:[mediaNote],templates:[{id:'col1:7:0',collectionId:'col1',sourceModelId:'7',qfmt:'{{Text}}',afmt:'{{Text}}',css:''}],mediaNames:['foto.png','voz.mp3']});
 assert.match(result.cards[0].frontHtml,/monkey-media:foto\.png/);
 assert.match(result.cards[0].frontHtml,/monkey-media:voz\.mp3/);
});
