import test from 'node:test';import assert from 'node:assert/strict';
const {nota,tiempoDe,analiza,consejo,dureza,postura,dibujo,BLOQUES}=await import('../viga-pantalla.js');
test('la viga: la nota sigue el baremo de las bases del 18/12/2026',()=>{
  const H=[[40,5],[36,6],[32,7],[28,8],[24,9],[20,10]],M=[[52,5],[46.8,6],[41.6,7],[36.4,8],[31.2,9],[26,10]];
  for(const [t,n] of H){assert.equal(nota(t),n);assert.equal(tiempoDe(n),t)}for(const [t,n] of M)assert.equal(nota(t,'m'),n);
  assert.equal(nota(40.01),0);assert.equal(nota(52.01,'m'),0);assert.equal(nota(12),10);assert.equal(nota(0),0);assert.equal(nota(39.6),5.1)});
test('la viga: el análisis distingue ritmo, avance y cansancio',()=>{
  const x=analiza({t:32,n:20});assert.equal(x.cm,10);assert.equal(x.margen,25);assert.equal(x.meta.nota,8);assert.ok(Math.abs(x.meta.cm-10*32/28)<1e-9);assert.ok(Math.abs(x.meta.ritmo-1.4)<1e-9);assert.match(consejo(x),/avance/);
  assert.match(consejo(analiza({t:36,n:18})),/entre golpe/);assert.equal(analiza({t:45,n:20}).meta.nota,5);assert.equal(analiza({t:18,n:14}).meta,undefined);
  let t=0;const g=Array.from({length:20},(_,i)=>t+=i<10?1:1.4);assert.match(consejo(analiza({t:25,n:20,g})),/40\s%/);
  assert.equal(Math.round((dureza(10)-1)*100),20);assert.equal(Math.round((dureza(20)-1)*100),42);assert.ok(analiza({t:40,n:20,kg:20}).limpio<29)});
test('la viga: el dibujo no salta al repetirse y el plan está entero',()=>{
  const a=postura(.9999999),b=postura(0);a.p.forEach((v,i)=>assert.ok(Math.abs(v-b.p[i])<.1));assert.equal(a.av-14*a.paso,b.av-14*b.paso);
  for(let u=0;u<1;u+=.01)assert.doesNotMatch(dibujo(u),/NaN|undefined/);assert.equal(BLOQUES.length,3);for(const b of BLOQUES)assert.equal(b.s.length,3)});
