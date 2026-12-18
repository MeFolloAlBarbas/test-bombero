import test from 'node:test';import assert from 'node:assert/strict';
import web from '../web/src/index.js';
// 18/12: en mefolloalbarbas.es la entrada con Google pasa por /__/ sin redirigir; lo demás son los archivos de la web.
test('el Worker de la web pasa /__/auth y /__/firebase a firebaseapp.com y lo demás a los archivos',async()=>{
  const pedidas=[],env={ASSETS:{fetch:r=>{pedidas.push('archivo '+new URL(r.url).pathname);return new Response('a')}}};
  const antes=globalThis.fetch;globalThis.fetch=async r=>{pedidas.push('firebase '+r.url+' '+r.method);return new Response('f')};
  try{
    await web.fetch(new Request('https://mefolloalbarbas.es/__/auth/handler?x=1'),env);
    await web.fetch(new Request('https://mefolloalbarbas.es/__/firebase/init.json'),env);
    await web.fetch(new Request('https://mefolloalbarbas.es/__/otra'),env);
    await web.fetch(new Request('https://mefolloalbarbas.es/index.html'),env);
  }finally{globalThis.fetch=antes}
  assert.deepEqual(pedidas,['firebase https://test-bombero-7268b.firebaseapp.com/__/auth/handler?x=1 GET','firebase https://test-bombero-7268b.firebaseapp.com/__/firebase/init.json GET','archivo /__/otra','archivo /index.html']);
});
