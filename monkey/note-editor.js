import {mapMediaRefs,replaceFields} from './anki-import.js?v=1796900446';
import {esTipoMonkey,pintar} from './note-types.js?v=1796900446';

export function findCardTemplate(card,note,templates){
  if(!note?.modelId)return null;
  const sourceModelId=String(note.modelId),ordinal=String(Number(card.ordinal)||0),collectionId=card.collectionId||note.collectionId;
  return templates.find(t=>String(t.sourceModelId)===sourceModelId&&String(t.id).endsWith(`:${ordinal}`)&&(!collectionId||!t.collectionId||t.collectionId===collectionId))
    ||templates.find(t=>t.id===card.templateId&&(!collectionId||!t.collectionId||t.collectionId===collectionId))||null;
}

export function renderFromTemplate(card,note,template,mediaNames){
  const clozeIndex=(Number(card.ordinal)||0)+(Number(template.modelType)===1?1:0);
  const front=replaceFields(template.qfmt||'{{Front}}',note.fields||{},'',clozeIndex,false);
  const back=replaceFields(template.afmt||'{{Back}}',note.fields||{},front,clozeIndex,true);
  return {frontHtml:mapMediaRefs(front,mediaNames),backHtml:mapMediaRefs(back,mediaNames),css:mapMediaRefs(template.css||'',mediaNames)};
}

/** Prepare an atomic note/template edit without mutating the caller's cache rows. */
export function prepareNoteEdit({note,fields,tags,cards,notes,templates,mediaNames=[],templateId=null,templateChanges=null}){
  const nextNote={...note,fields:{...(fields||{})},tags:[...(tags||[])],revision:(note.revision||0)+1,contentRevision:(note.contentRevision||0)+1,localContentOverride:true};
  let nextTemplates=(templates||[]).map(t=>({...t})),updatedTemplateIds=[];
  if(templateId&&templateChanges){
    const selected=nextTemplates.find(t=>t.id===templateId);if(!selected)throw new Error('La plantilla seleccionada ya no existe.');
    const modelId=String(selected.sourceModelId),collectionId=selected.collectionId||note.collectionId;
    for(const t of nextTemplates){
      if(String(t.sourceModelId)!==modelId||(collectionId&&t.collectionId&&t.collectionId!==collectionId))continue;
      const changed={...t};
      if(t.id===templateId){for(const k of ['qfmt','afmt'])if(Object.hasOwn(templateChanges,k))changed[k]=String(templateChanges[k]);}
      if(Object.hasOwn(templateChanges,'css'))changed.css=String(templateChanges.css);
      if(changed.qfmt!==t.qfmt||changed.afmt!==t.afmt||changed.css!==t.css){changed.revision=(t.revision||0)+1;changed.contentRevision=(t.contentRevision||0)+1;changed.localContentOverride=true;nextTemplates[nextTemplates.indexOf(t)]=changed;updatedTemplateIds.push(t.id);}
    }
  }
  const notesById=new Map((notes||[]).map(n=>[n.id,n]));notesById.set(nextNote.id,nextNote);
  const templateChanged=updatedTemplateIds.length>0,selectedTemplate=templateId?nextTemplates.find(t=>t.id===templateId):null;
  const selectedModelId=selectedTemplate?String(selectedTemplate.sourceModelId):null,selectedCollection=selectedTemplate?.collectionId||note.collectionId;
  const affected=new Map();
  for(const card of cards||[]){
    if(card.deletedAt)continue;
    const cardNote=notesById.get(card.noteId);if(!cardNote)continue;
    const isEditedNote=card.noteId===nextNote.id;
    const isTemplateCard=templateChanged&&String(cardNote.modelId)===selectedModelId&&(!selectedCollection||!card.collectionId||card.collectionId===selectedCollection);
    if(!isEditedNote&&!isTemplateCard)continue;
    const nextCard={...card,fields:{...(isEditedNote?nextNote.fields:cardNote.fields||{})},tags:[...(isEditedNote?nextNote.tags:cardNote.tags||[])],revision:(card.revision||0)+1,contentRevision:(card.contentRevision||0)+1,localContentOverride:true};
    const activeNote=isEditedNote?nextNote:cardNote;
    const template=esTipoMonkey(activeNote.modelId)?null:findCardTemplate(card,activeNote,nextTemplates);
    if(esTipoMonkey(activeNote.modelId)){const r=pintar(activeNote.modelId,activeNote.fields||{},Number(card.ordinal)||0);nextCard.frontHtml=mapMediaRefs(r.frontHtml,mediaNames);nextCard.backHtml=mapMediaRefs(r.backHtml,mediaNames);nextCard.css=r.css;}   // tipos de nota de Monkey
    else if(template){Object.assign(nextCard,renderFromTemplate(card,activeNote,template,mediaNames));}
    else{const f=activeNote.fields?.Front??card.frontHtml??'',b=activeNote.fields?.Back??card.backHtml??'';nextCard.frontHtml=mapMediaRefs(f,mediaNames);nextCard.backHtml=mapMediaRefs(`${f}<hr id="answer">${b}`,mediaNames);}   // como la «Básica» de Anki: el reverso muestra también la pregunta
    affected.set(card.id,nextCard);
  }
  return {note:nextNote,cards:[...affected.values()],templates:nextTemplates.filter(t=>updatedTemplateIds.includes(t.id)),allTemplates:nextTemplates,affectedCardCount:affected.size,updatedTemplateIds};
}
