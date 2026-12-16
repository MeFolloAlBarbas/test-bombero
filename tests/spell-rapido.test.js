// Corrector (16/12): sugerencias rápidas y corregir una palabra sin volver a pasar el diccionario por la colección.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createSpell,apariciones,applyCorrections} from '../monkey/spell.js';
const lee=f=>fs.readFileSync(new URL('../monkey/spell/'+f,import.meta.url),'utf8');

test('las faltas normales tienen su corrección y no tardan',async()=>{const spell=await createSpell(lee('es_ES.aff'),lee('es_ES.dic'));
  const casos={prevencion:'prevención',incedio:'incendio',estintor:'extintor',prevencoin:'prevención',hidratne:'hidrante',Escaelra:'Escalera',desague:'desagüe',valbula:'válvula'};
  const t=performance.now();for(const [mal,bien] of Object.entries(casos))assert.ok(spell.suggest(mal,8).includes(bien),`${mal} → ${spell.suggest(mal,8)}`);
  assert.ok(performance.now()-t<3000);});
test('se corrige en todas sus apariciones sin tocar etiquetas ni enlaces',()=>{const html='<a href="x/prevencion">La prevencion</a> y Prevencion, <b>prevencion</b>. www.prevencion.es';
  const r=applyCorrections(html,apariciones(html,'prevencion').map(x=>({...x,replacement:'prevención'})));
  assert.equal(r.text,'<a href="x/prevencion">La prevención</a> y Prevencion, <b>prevención</b>. www.prevencion.es');});
test('quita solo la palabra repetida que se ha elegido',()=>{const html='agua de de la la red',r=applyCorrections(html,apariciones(html,'de',true).map(x=>({...x,replacement:''})));
  assert.equal(r.text,'agua de la la red');});
test('una sigla seguida de la misma palabra no es una repetición',()=>{assert.equal(apariciones('El DB-SE se completa','se',true).length,0);assert.equal(apariciones('De de agua','de',true).length,1);assert.equal(apariciones('EL EL AGUA','EL',true).length,1);});
