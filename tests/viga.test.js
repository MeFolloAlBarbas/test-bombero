import test from 'node:test';import assert from 'node:assert/strict';
const {BAREMO,BLOQUES,masDura,compensa,postura,dibujo,seccion}=await import('../viga-pantalla.js');
test('la viga: el baremo es el de las bases del 18/12/2026 y los porcentajes salen de la cuenta',()=>{
  for(const [n,h,m] of BAREMO){assert.equal(h,40-(n-5)*4);assert.ok(Math.abs(m-(52-(n-5)*5.2))<1e-9)}
  assert.deepEqual([10,20,30].map(masDura),[20,42,65]);assert.deepEqual([20,33,50].map(compensa),[12,22,41])});
test('la viga: el dibujo no salta al repetirse y el plan está entero',()=>{
  const a=postura(.9999999),b=postura(0);a.p.forEach((v,i)=>assert.ok(Math.abs(v-b.p[i])<.1));assert.equal(a.av-14*a.paso,b.av-14*b.paso);
  for(let u=0;u<1;u+=.01)assert.doesNotMatch(dibujo(u),/NaN|undefined/);assert.doesNotMatch(seccion(),/NaN|undefined/);
  assert.equal(BLOQUES.length,3);for(const b of BLOQUES){assert.equal(b.s.length,3);for(const [,,E] of b.s)for(const x of E)assert.ok(x.length===3&&x.every(Boolean),x[0])}});
