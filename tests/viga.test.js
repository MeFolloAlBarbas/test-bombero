import test from 'node:test';import assert from 'node:assert/strict';
const {BAREMO,masDura,compensa,rebote,seccion}=await import('../viga-pantalla.js'),{BLOQUES,EJER,FASES,ritmo}=await import('../viga-datos.js'),{estado,golpe,ejercicio,ERRORES,PARADA}=await import('../viga-figura.js');
const limpio=s=>assert.doesNotMatch(s,/NaN|undefined|Infinity/);
test('la viga: el baremo es el de las bases del 18/12/2026 y los porcentajes salen de la cuenta',()=>{
  for(const [n,h,m] of BAREMO){assert.equal(h,40-(n-5)*4);assert.ok(Math.abs(m-(52-(n-5)*5.2))<1e-9);for(const t of [h,m]){const r=ritmo(t);assert.ok(Math.abs(r.n*r.cm-200)<1e-9&&Math.abs(r.n*r.cada-t)<1e-9)}}
  assert.deepEqual(ritmo(20),{n:25,cada:.8,cm:8});assert.deepEqual([10,20,30].map(masDura),[20,42,65]);assert.deepEqual([20,33,50].map(compensa),[12,22,41])});
test('la viga: el dibujo no salta al repetirse y todo lo que se dibuja sale',()=>{
  const a=estado(.9999999),b=estado(0);a.p.forEach((v,i)=>assert.ok(Math.abs(v-b.p[i])<.1));assert.ok(Math.abs((a.av-a.d*a.paso)-(b.av-b.d*b.paso))<1e-6);
  // El pie plantado no se mueve del suelo y, de un golpe al siguiente, ninguno da un salto.
  for(let U=0;U<4;U+=.01){const e=estado(U),n=Math.floor(U),quieto=e.pies[n%2===0?1:0];assert.ok(Math.abs(quieto[0]+e.d*e.paso-e.d/2)<1e-9);estado(U+.01).pies.forEach((p,i)=>assert.ok(Math.abs(p[0]-e.pies[i][0])<1.5))}
  for(let u=0;u<=1;u+=.02){limpio(golpe(estado(u)));for(const k in EJER)limpio(ejercicio(k,u));limpio(rebote(0,u));limpio(rebote(1,u))}for(const e of ERRORES)limpio(golpe(e,e.cara));limpio(seccion());
  assert.equal(FASES.length,ERRORES.length);assert.equal(FASES.length,PARADA.length);assert.equal(BLOQUES.length,3);for(const b of BLOQUES){assert.equal(b.s.length,3);for(const [,,E] of b.s)for(const [k,dosis,nota] of E)assert.ok(dosis&&(nota||EJER[k][1]),k)}});
