import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
// 18/12: si la web nueva ya tenía Monkey (bajado de la nube), la mudanza junta tarjeta a tarjeta y gana la respuesta más reciente.
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('../mudanza.js',import.meta.url),'utf8')+';this.Mudanza=Mudanza;',ctx);
const {masNueva}=ctx.Mudanza;
test('mudanza: gana la tarjeta con la respuesta más reciente',()=>{
  assert.equal(masNueva({lastAnsweredAt:500},{lastAnsweredAt:200}),true);
  assert.equal(masNueva({lastAnsweredAt:100},{lastAnsweredAt:300}),false);
  assert.equal(masNueva({lastAnsweredAt:300,updatedAt:9},{lastAnsweredAt:300,updatedAt:5}),true);
  assert.equal(masNueva({updatedAt:9},{updatedAt:5}),false);   // nueva sin responder en las dos: se queda la de la web nueva
});
test('mudanza: Monkey ya abierto en la nueva se junta en vez de ignorarse',()=>{
  const src=fs.readFileSync(new URL('../mudanza.js',import.meta.url),'utf8');
  assert.match(src,/else if \(\/\^monkey_user_\/\.test\(b\.name\)\) n \+= await juntarBase\(b\)/);
});
