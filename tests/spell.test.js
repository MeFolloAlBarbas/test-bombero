import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {
  analyzeHtml, analyzeText, applyCorrections, correctText, analyzeFields, correctFields,
  groupIssues, tokenizeHtml, foldWord, safeSuggestion, BASE_WHITELIST, createSpell, loadSpell, resetSpellCache
} from '../monkey/spell.js';

// Diccionario simulado: rápido y controlado para las reglas de decisión.
const lexicon=new Set(['hola','mundo','de','la','casa','caza','extintor','toledo','había','prevención','niño','año','el','un','una','fuego','agua','ejemplo','com','http','https','www']);
const suggestions={
  habia:['había','haba','sabia'],
  prevencion:['prevención','presencio'],
  nino:['niño','vino'],
  cassa:['casa','caza'],
  extintorr:['extintor','extintores']
};
const mockSpell={
  check:word=>lexicon.has(word)||lexicon.has(String(word).toLowerCase()),
  suggest:(word,limit=8)=>{
    const base=suggestions[String(word).toLowerCase()]||[];
    const out=/^[A-ZÁÉÍÓÚÜÑ]/.test(word)?base.map(s=>s.charAt(0).toUpperCase()+s.slice(1)):base;
    return out.slice(0,limit);
  }
};
const ctx={spell:mockSpell};

test('tokeniza solo el texto real y salta etiquetas, atributos y entidades',()=>{
  const html='<b>hola</b> <span title="habia">mundo</span> &amp; <img alt="prevencion">';
  assert.deepEqual(tokenizeHtml(html).map(t=>t.word),['hola','mundo']);
});

test('no marca palabras correctas, siglas, cifras ni términos de la lista blanca',()=>{
  const {issues}=analyzeHtml('Hola mundo. BIC ONU 112 McDonald http://ejemplo.com correo@ejemplo.com autobomba',{...ctx,whitelist:BASE_WHITELIST});
  assert.equal(issues.length,0,JSON.stringify(issues));
});

test('corrige automáticamente tildes y ñ cuando la única candidata cambia solo en eso',()=>{
  for(const [word,expected] of [['habia','había'],['prevencion','prevención'],['nino','niño'],['Habia','Había']]){
    const {issues}=analyzeText(word,ctx);
    assert.equal(issues.length,1,word);
    assert.equal(issues[0].safe,true,word);
    assert.equal(issues[0].replacement,expected,word);
    assert.equal(applyCorrections(word,issues).text,expected,word);
  }
});

test('mantiene como sugerencia lo que no es una corrección inequívoca',()=>{
  const {issues}=analyzeText('cassa',ctx);
  assert.equal(issues.length,1);
  assert.equal(issues[0].safe,false);
  assert.deepEqual(issues[0].suggestions,['casa','caza']);
});

test('detecta palabras repetidas solo si están separadas por espacios',()=>{
  const duplicated=analyzeText('la la casa de de fuego',ctx);
  assert.equal(duplicated.issues.filter(i=>i.kind==='duplicate').length,2);
  assert.equal(applyCorrections('la la casa de de fuego',duplicated.issues).text,'la casa de fuego');
  const separated=analyzeText('de <b>de</b>',ctx);
  assert.equal(separated.issues.filter(i=>i.kind==='duplicate').length,0);
});

test('aplica las correcciones sin tocar etiquetas ni atributos',()=>{
  const html='<p class="habia"><b>habia</b> agua</p>';
  const {issues}=analyzeHtml(html,ctx);
  const fixed=applyCorrections(html,issues.filter(i=>i.safe));
  assert.equal(fixed.text,'<p class="habia"><b>había</b> agua</p>');
  assert.equal(fixed.applied,1);
});

test('no modifica una posición si el texto cambió entre el análisis y la corrección',()=>{
  const result=applyCorrections('<b>hola</b>',[{start:3,end:7,word:'otra',replacement:'otra2'}]);
  assert.equal(result.text,'<b>hola</b>');
  assert.equal(result.applied,0);
  assert.equal(result.skipped,1);
});

test('corrige los campos y deja pendiente lo dudoso',()=>{
  const result=correctFields({Front:'habia cassa',Back:'de de agua'},ctx);
  assert.equal(result.fields.Front,'había cassa');
  assert.equal(result.fields.Back,'de agua');
  assert.equal(result.applied,2);
  assert.equal(result.pending.length,1);
  assert.equal(result.pending[0].word,'cassa');
  assert.equal(result.pending[0].field,'Front');
});

test('respeta las palabras ignoradas por campo',()=>{
  const result=analyzeFields({Front:'habia',Back:'cassa'},{...ctx,ignored:{Front:new Set(['habia'])}});
  assert.equal(result.pending.length,1);
  assert.equal(result.safeCount,0);
  assert.equal(result.details.Back.length,1);
  assert.equal(result.details.Front,undefined);
});

test('agrupa las incidencias repetidas sin perder la cuenta',()=>{
  const result=analyzeFields({Front:'cassa cassa'},ctx);
  const groups=groupIssues(result.pending.map(i=>({...i,field:'Front'})));
  assert.equal(groups.length,1);
  assert.equal(groups[0].count,2);
});

test('la lista blanca y el plegado de tildes son estables',()=>{
  assert.equal(foldWord('ÑANDÚ'),'nandu');
  assert.equal(BASE_WHITELIST.has('autobomba'),true);
  assert.equal(BASE_WHITELIST.has('toledo'),true);
  assert.equal(safeSuggestion('habia',['Había','haba']),'había');
  assert.equal(safeSuggestion('habia',['había','avíax']),'había');
});

// Prueba con el diccionario real incluido en la web.
const here=fileURLToPath(new URL('.',import.meta.url));
const aff=fs.readFileSync(`${here}../monkey/spell/es_ES.aff`,'utf8');
const dic=fs.readFileSync(`${here}../monkey/spell/es_ES.dic`,'utf8');
let realSpell=null;

test('el diccionario real carga y reconoce vocabulario corriente y técnico',async()=>{
  realSpell=await createSpell(aff,dic);
  assert.equal(realSpell.check('extintor'),true);
  assert.equal(realSpell.check('hidrante'),true);
  assert.equal(realSpell.check('siniestro'),true);
  assert.equal(realSpell.check('Toledo'),true);
  assert.equal(realSpell.check('habia'),false);
});

test('el diccionario real corrige tildes inequívocas y respeta la lista blanca',()=>{
  const result=correctText('El extintor tenia habia agua y prevencion',{spell:realSpell,whitelist:BASE_WHITELIST});
  assert.equal(result.text,'El extintor tenia había agua y prevención');
  assert.equal(result.applied,2);
  const tech=analyzeHtml('autobomba desfibrilador excarcelación interoperabilidad BIC EPI',{spell:realSpell,whitelist:BASE_WHITELIST});
  assert.equal(tech.issues.length,0,JSON.stringify(tech.issues));
});

test('loadSpell descarga el diccionario una sola vez y lo cachea',async()=>{
  resetSpellCache();
  let calls=0;
  const fetchImpl=async url=>{
    calls++;
    const text=String(url).endsWith('.aff')?aff:url.toString().endsWith('.dic')?dic:'';
    return {ok:true,text:async()=>text};
  };
  const [a,b]=await Promise.all([loadSpell({fetchImpl}),loadSpell({fetchImpl})]);
  assert.equal(a,b);
  assert.equal(calls,2);
  assert.equal(a.check('habia'),false);
  resetSpellCache();
});

// 9/12/2026: una letra resaltada (negrita o color) dentro de una palabra no la parte en trozos.
test('una letra en negrita o en color dentro de una palabra no es una falta',()=>{
  for(const html of ['ex<b>t</b>intor','<b>H</b>ola mundo','<span style="color: rgb(170, 255, 255);"><b>e</b></span>xtintor','ca<font color="red">s</font>a','<strong>fue</strong>go']){
    const {issues}=analyzeHtml(html,ctx);
    assert.equal(issues.length,0,html+' → '+JSON.stringify(issues));
  }
  assert.deepEqual(tokenizeHtml('ex<b>t</b>intor').map(t=>t.word),['extintor']);
});

test('las etiquetas de bloque y los saltos de línea sí separan palabras',()=>{
  assert.deepEqual(tokenizeHtml('hola<br>mundo').map(t=>t.word),['hola','mundo']);
  assert.deepEqual(tokenizeHtml('<div>casa</div><div>fuego</div>').map(t=>t.word),['casa','fuego']);
  assert.deepEqual(tokenizeHtml('<b>casa</b> <i>fuego</i>').map(t=>t.word),['casa','fuego']);
});

test('una palabra con formato dentro se corrige letra a letra sin mover las etiquetas',()=>{
  const html='Ha<b>b</b>ia fuego';
  const r=correctText(html,ctx);
  assert.equal(r.text,'Ha<b>b</b>ía fuego');
  assert.equal(r.applied,1);
});

test('si la corrección cambia la longitud de una palabra con formato, queda como sugerencia',()=>{
  const {issues}=analyzeHtml('ex<b>t</b>intorr',ctx);
  assert.equal(issues.length,1);
  assert.equal(issues[0].safe,false);
  const r=applyCorrections('ex<b>t</b>intorr',[{...issues[0],replacement:'extintor'}]);
  assert.equal(r.applied,0);assert.equal(r.text,'ex<b>t</b>intorr');
});

test('las palabras con prefijo técnico y raíz conocida no son faltas',()=>{
  const sp={check:w=>['tensiones','incendios','fuego'].includes(String(w).toLowerCase()),suggest:()=>['otra']};
  for(const w of ['sobretensiones','Sobretensiones','contraincendios','cortafuego'.replace('corta','anti')])
    assert.equal(analyzeHtml(w,{spell:sp}).issues.length,0,w);
});

test('una palabra desconocida sin ninguna sugerencia no se marca (probable tecnicismo)',()=>{
  const sp={check:()=>false,suggest:()=>[]};
  assert.equal(analyzeHtml('cortocircuitador',{spell:sp}).issues.length,0);
});

test('ortografía (9/12): inglés y vocabulario repetido del manual no se marcan; las tildes sí', async ()=>{
  const {pareceExtranjera,contarVocabulario,MIN_FRECUENCIA}=await import('../monkey/spell.js');
  for(const w of ['flashover','backdraft','spray','test','software','checklist'])assert.equal(pareceExtranjera(w),true,w);
  for(const w of ['prevencion','manguera','hidrante','camion'])assert.equal(pareceExtranjera(w),false,w);
  const v=contarVocabulario(['las bies del garaje','dos bies','tres bies','una sola vez']);
  assert.equal(v.get('bies'),3);assert.ok(!v.has('sola'));assert.equal(MIN_FRECUENCIA,3);
});

test('ortografía (10/12): las sugerencias se ordenan por el contexto de tus tarjetas', async ()=>{
  const {contarVocabulario,setVocabulario,ordenarPorContexto,distancia}=await import('../monkey/spell.js');
  setVocabulario(contarVocabulario(['la presión de la bomba','presión de trabajo','la prisión de la ciudad','abrir la lanza','la lanza de agua','la lanza']));
  assert.equal(ordenarPorContexto('presion',['prisión','presión'],'la','de')[0],'presión','gana la que aparece en ese contexto en tus tarjetas');
  assert.equal(ordenarPorContexto('lansa',['lansa'.replace('s','c'),'llana'],'la','de')[0],'lanza','entra una palabra de tus tarjetas que encaja y se escribe casi igual');
  assert.equal(distancia('lansa','lanza'),1);
  setVocabulario(new Map());
});
