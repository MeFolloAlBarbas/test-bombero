// Exportar mazos de Monkey a Anki (.apkg, formato clásico «collection.anki2», que abre cualquier Anki 2.1).
// Mantiene notas, campos, tipos de nota y plantillas de Anki cuando existen; las tarjetas creadas en Monkey van con
// un tipo «Monkey» de dos campos. Incluye imágenes/audio y el progreso (nuevas, aprendizaje, repaso, suspendidas).
import {buildSQLite} from './sqlite-writer.js?v=1';
import {zipStore} from './zip-reader.js?v=1';
import {findCardTemplate} from './note-editor.js?v=1';
import {completarReverso} from './note-types.js?v=1';

const SQL={
  col:'CREATE TABLE col (id integer primary key, crt integer not null, mod integer not null, scm integer not null, ver integer not null, dty integer not null, usn integer not null, ls integer not null, conf text not null, models text not null, decks text not null, dconf text not null, tags text not null)',
  notes:'CREATE TABLE notes (id integer primary key, guid text not null, mid integer not null, mod integer not null, usn integer not null, tags text not null, flds text not null, sfld integer not null, csum integer not null, flags integer not null, data text not null)',
  cards:'CREATE TABLE cards (id integer primary key, nid integer not null, did integer not null, ord integer not null, mod integer not null, usn integer not null, type integer not null, queue integer not null, due integer not null, ivl integer not null, factor integer not null, reps integer not null, lapses integer not null, left integer not null, odue integer not null, odid integer not null, flags integer not null, data text not null)',
  revlog:'CREATE TABLE revlog (id integer primary key, cid integer not null, usn integer not null, ease integer not null, ivl integer not null, lastIvl integer not null, factor integer not null, time integer not null, type integer not null)',
  graves:'CREATE TABLE graves (usn integer not null, oid integer not null, type integer not null)'};
const DCONF={1:{id:1,name:'Default',replayq:true,lapse:{delays:[10],mult:0,minInt:1,leechFails:8,leechAction:1},rev:{perDay:200,ease4:1.3,fuzz:0.05,minSpace:1,ivlFct:1,maxIvl:36500,bury:false,hardFactor:1.2},timer:0,maxTaken:60,usn:0,new:{delays:[1,10],ints:[1,4,7],initialFactor:2500,separate:true,order:1,perDay:20,bury:false},mod:0,autoplay:true,dyn:false}};
const SEP='\x1f',GUID_CHARS='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!#$%&()*+,-./:;<=>?@[]^_`{|}~';

const decodeMedia=s=>String(s??'').replace(/<audio[^>]*src="monkey-media:([^"]+)"[^>]*><\/audio>/gi,(_,n)=>`[sound:${safeDecode(n)}]`).replace(/monkey-media:([^"')\s>]+)/g,(_,n)=>safeDecode(n));
function safeDecode(s){try{return decodeURIComponent(s);}catch{return s;}}
const stripHtml=s=>String(s??'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
async function csumOf(text){const d=new Uint8Array(await crypto.subtle.digest('SHA-1',new TextEncoder().encode(stripHtml(text))));return ((d[0]<<24)>>>0)+(d[1]<<16)+(d[2]<<8)+d[3];}
const randGuid=()=>{let s='';const r=crypto.getRandomValues(new Uint8Array(10));for(const b of r)s+=GUID_CHARS[b%GUID_CHARS.length];return s;};
const numericId=(v,used,base)=>{let n=Number(v);if(!Number.isSafeInteger(n)||n<=0||used.has(n)){n=base.v++;while(used.has(n))n=base.v++;}used.add(n);return n;};
const dayNum=k=>Math.floor(Date.parse(k+'T12:00:00Z')/864e5);

/** deckIds: Set con los mazos (y submazos) a exportar. getMedia(id) → Blob. Devuelve {blob, cards, notes, media}. */
export async function exportApkg({deckIds,decks,cards,notes,templates,media,getMedia,today,onProgress=()=>{}}){
  const now=Date.now(),nowS=Math.floor(now/1000),base={v:now},usedNote=new Set(),usedCard=new Set(),usedDeck=new Set([1]),usedModel=new Set();
  const deckById=new Map(decks.map(d=>[d.id,d])),pathOf=d=>{const parts=[];let x=d,g=0;while(x&&g++<50){parts.unshift(x.name);x=x.parentId?deckById.get(x.parentId):null;}return parts.join('::');};
  // Mazos: los elegidos y sus padres (para que el árbol llegue igual a Anki)
  const deckSet=new Set();for(const id of deckIds){let x=deckById.get(id),g=0;while(x&&g++<50){deckSet.add(x.id);x=x.parentId?deckById.get(x.parentId):null;}}
  const ankiDeck=new Map(),decksJson={1:{id:1,name:'Default',mod:nowS,usn:0,lrnToday:[0,0],revToday:[0,0],newToday:[0,0],timeToday:[0,0],collapsed:true,browserCollapsed:true,desc:'',dyn:0,conf:1,extendNew:0,extendRev:0}};
  for(const id of deckSet){const d=deckById.get(id),aid=numericId(String(d.sourceDeckId||'').replace(/\D/g,''),usedDeck,base);ankiDeck.set(id,aid);decksJson[aid]={id:aid,name:pathOf(d),mod:nowS,usn:-1,lrnToday:[0,0],revToday:[0,0],newToday:[0,0],timeToday:[0,0],collapsed:false,browserCollapsed:false,desc:d.description||'',dyn:0,conf:1,extendNew:0,extendRev:0};}
  const chosen=cards.filter(c=>!c.deletedAt&&deckIds.has(c.deckId)),noteById=new Map(notes.map(n=>[n.id,n]));
  // Tipos de nota
  const models=new Map(),modelsJson={},mediaNames=new Set();
  const MONKEY_KEY='__monkey__';
  function modelFor(card,note){const tpl=note?findCardTemplate(card,note,templates):null;
    if(tpl&&note.fields&&Object.keys(note.fields).length){const key=`${tpl.collectionId||card.collectionId||''}:${tpl.sourceModelId}`;
      if(!models.has(key)){const tpls=templates.filter(t=>String(t.sourceModelId)===String(tpl.sourceModelId)&&(t.collectionId||'')===(tpl.collectionId||'')).sort((a,b)=>Number(String(a.id).split(':').pop())-Number(String(b.id).split(':').pop()));
        const mid=numericId(tpl.sourceModelId,usedModel,base),names=Object.keys(note.fields);
        models.set(key,{mid,names,cloze:Number(tpl.modelType)===1});
        modelsJson[mid]={id:mid,name:note.modelName||tpl.name||'Monkey',type:Number(tpl.modelType)===1?1:0,mod:nowS,usn:-1,sortf:0,did:1,
          tmpls:(tpls.length?tpls:[tpl]).map((t,i)=>({name:t.templateName||`Tarjeta ${i+1}`,ord:Number(String(t.id).split(':').pop())||i,qfmt:decodeMedia(t.qfmt),afmt:decodeMedia(t.afmt),did:null,bqfmt:'',bafmt:''})),
          flds:names.map((n,i)=>({name:n,ord:i,sticky:false,rtl:false,font:'Arial',size:20,media:[]})),css:decodeMedia(tpl.css||''),latexPre:'\\documentclass[12pt]{article}\n\\special{papersize=3in,5in}\n\\usepackage[utf8]{inputenc}\n\\usepackage{amssymb,amsmath}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0in}\n\\begin{document}\n',latexPost:'\\end{document}',latexsvg:false,req:[[0,'any',[0]]],tags:[],vers:[]};}
      return {key,...models.get(key),fromTemplate:true};}
    if(!models.has(MONKEY_KEY)){const mid=numericId(0,usedModel,base);models.set(MONKEY_KEY,{mid,names:['Anverso','Reverso'],cloze:false});
      modelsJson[mid]={id:mid,name:'Monkey',type:0,mod:nowS,usn:-1,sortf:0,did:1,tmpls:[{name:'Tarjeta 1',ord:0,qfmt:'{{Anverso}}',afmt:'{{Reverso}}',did:null,bqfmt:'',bafmt:''}],
        flds:[{name:'Anverso',ord:0,sticky:false,rtl:false,font:'Arial',size:20,media:[]},{name:'Reverso',ord:1,sticky:false,rtl:false,font:'Arial',size:20,media:[]}],css:decodeMedia(card.css||'.card{font-family:arial;font-size:20px;text-align:center;color:black;background-color:white;}'),latexPre:'',latexPost:'',latexsvg:false,req:[[0,'any',[0]]],tags:[],vers:[]};}
    return {key:MONKEY_KEY,...models.get(MONKEY_KEY),fromTemplate:false};}
  const noteRows=[],cardRows=[],ankiNote=new Map();let newPos=1,i=0;
  const sorted=chosen.slice().sort((a,b)=>(a.phase==='new'&&b.phase==='new')?(Number(a.sourceOrder)||0)-(Number(b.sourceOrder)||0):0);
  for(const c of sorted){if(++i%500===0)onProgress(i/sorted.length*0.6);
    const note=c.noteId?noteById.get(c.noteId):null,m=modelFor(c,note),noteKey=m.fromTemplate?note.id:`card:${c.id}`;
    let nid=ankiNote.get(noteKey);
    if(!nid){nid=numericId(m.fromTemplate?note.sourceNoteId:0,usedNote,base);ankiNote.set(noteKey,nid);
      let vals;if(m.fromTemplate)vals=m.names.map(n=>decodeMedia(note.fields[n]??''));
      else{const front=decodeMedia(c.frontHtml||''),backFull=decodeMedia(completarReverso(c.backHtml||'',note?.fields||c.fields||{},null)),cut=backFull.search(/<hr[^>]*id=["']?answer["']?[^>]*>/i),back=cut>=0?backFull.slice(cut).replace(/^<hr[^>]*>/i,''):backFull;vals=[front,back];}
      for(const v of vals)for(const mm of v.matchAll(/src\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'>]+))|\[sound:([^\]]+)\]/gi)){const n=mm[1]||mm[2]||mm[3]||mm[4];   // también sin comillas, como las lee el importador
        if(n&&!/^(data:|https?:)/i.test(n))mediaNames.add(n);}
      const tags=(note?.tags||c.tags||[]).map(t=>String(t).replace(/\s+/g,'_')).filter(Boolean);
      noteRows.push({rowid:nid,values:[null,(m.fromTemplate&&note.sourceGuid)||randGuid(),m.mid,nowS,-1,tags.length?` ${tags.join(' ')} `:'',vals.join(SEP),stripHtml(vals[0]).slice(0,500),await csumOf(vals[0]),0,'']});}
    // Programación → Anki
    let type=0,queue=0,due=newPos,ivl=0,left=0;const tdn=dayNum(today);
    if(c.phase==='new'){due=newPos++;}
    else if((c.phase==='learning'||c.phase==='relearning')&&c.dueKind==='short'&&c.dueAt){type=c.phase==='learning'?1:3;queue=1;due=Math.floor(c.dueAt/1000);ivl=c.phase==='relearning'?Math.max(1,Math.round(c.frozenInterval||1)):0;left=1001;}
    else{type=2;queue=2;ivl=Math.max(1,Math.round(c.nominalInterval||c.frozenInterval||1));due=c.dueDay?dayNum(c.dueDay)-tdn:0;}
    if(c.suspended)queue=-1;
    const cid=numericId(c.sourceCardId,usedCard,base),ord=m.fromTemplate?(Number(c.ordinal)||0):0;
    cardRows.push({rowid:cid,values:[null,nid,ankiDeck.get(c.deckId)||1,ord,nowS,-1,type,queue,due,ivl,type===0?0:Math.max(1300,Number(c.sourceFactor)||2500),Number(c.reviewCount||c.totalResponses||0),Number(c.lapses||0),left,0,0,Number(c.flagColor||0)&7,c.fsrsS>0&&c.fsrsD>0?JSON.stringify({s:+Number(c.fsrsS).toFixed(4),d:+Number(c.fsrsD).toFixed(4)}):'']});}
  // La fecha 0 de Anki («crt») es hoy: los repasos llevan el día relativo a hoy
  const crt=Math.floor(Date.parse(today+'T00:00:00')/1000);
  const colRow={rowid:1,values:[null,crt,now,now,11,0,0,0,JSON.stringify({nextPos:newPos,estTimes:true,activeDecks:[1],sortType:'noteFld',timeLim:0,sortBackwards:false,addToCur:true,curDeck:1,newBury:true,newSpread:0,dueCounts:true,curModel:String([...models.values()][0]?.mid||1),collapseTime:1200}),JSON.stringify(modelsJson),JSON.stringify(decksJson),JSON.stringify(DCONF),'{}']};
  onProgress(0.65);
  const db=buildSQLite([{name:'col',sql:SQL.col,rows:[colRow]},{name:'notes',sql:SQL.notes,rows:noteRows,indexes:[{name:'ix_notes_usn',sql:'CREATE INDEX ix_notes_usn on notes (usn)',cols:[4]},{name:'ix_notes_csum',sql:'CREATE INDEX ix_notes_csum on notes (csum)',cols:[8]}]},{name:'cards',sql:SQL.cards,rows:cardRows,indexes:[{name:'ix_cards_usn',sql:'CREATE INDEX ix_cards_usn on cards (usn)',cols:[5]},{name:'ix_cards_nid',sql:'CREATE INDEX ix_cards_nid on cards (nid)',cols:[1]},{name:'ix_cards_sched',sql:'CREATE INDEX ix_cards_sched on cards (did, queue, due)',cols:[2,7,8]}]},{name:'revlog',sql:SQL.revlog,rows:[],indexes:[{name:'ix_revlog_usn',sql:'CREATE INDEX ix_revlog_usn on revlog (usn)',cols:[2]},{name:'ix_revlog_cid',sql:'CREATE INDEX ix_revlog_cid on revlog (cid)',cols:[1]}]},{name:'graves',sql:SQL.graves,rows:[]}]);
  // Archivos: imágenes y audio usados
  const entries=[['collection.anki2',db]],map={};let k=0;const byName=new Map();for(const m of media)if(m?.name&&!byName.has(m.name))byName.set(m.name,m);
  for(const name of mediaNames){const m=byName.get(name);if(!m)continue;try{const b=await getMedia(m.id);if(!b)continue;entries.push([String(k),new Uint8Array(await b.arrayBuffer())]);map[k]=name;k++;}catch{}}
  entries.push(['media',new TextEncoder().encode(JSON.stringify(map))]);onProgress(1);
  return {blob:zipStore(entries),cards:cardRows.length,notes:noteRows.length,media:k};}
