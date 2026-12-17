import test from 'node:test';
import assert from 'node:assert/strict';
import {elegirCarga,cargaSugerida,metaJulio} from '../monkey/guiado.js';

test('la meta es el 1 de julio siguiente',()=>{
  assert.equal(metaJulio(new Date(2026,11,17)),'2027-07-01');assert.equal(metaJulio(new Date(2027,5,30)),'2027-07-01');assert.equal(metaJulio(new Date(2027,6,1)),'2028-07-01');
});
test('guiado: el índice de mazos lista los temas principales con sus tarjetas',async()=>{
  const fs=await import('node:fs');const idx=JSON.parse(fs.readFileSync(new URL('../temario/mazos/indice.json',import.meta.url)));
  const p=idx.filter(m=>m.tipo==='principal');assert.ok(p.length>5);assert.ok(p.every(m=>m.mazo&&Number(m.tarjetas)>0));
});

test('cargas: se elige el máximo más corto con el que se llega; si no, el que acaba antes; «No lo sé», la menor que llega',()=>{
  const x=(dias,fin)=>({dias,fin}),P=new Map([[16,new Map([[300,null],[500,null],[800,x(300,'2027-10-12')],[1200,x(150,'2027-05-15')]])],
    [30,new Map([[300,null],[500,x(400,'2028-01-20')],[800,x(180,'2027-06-14')],[1200,x(120,'2027-04-15')]])],[45,new Map([[300,null],[500,x(380,'2028-01-01')],[800,x(170,'2027-06-04')],[1200,x(119,'2027-04-14')]])]]),meta='2027-07-01';
  assert.equal(elegirCarga(P,300,meta),null);assert.equal(elegirCarga(P,1200,meta).tope,16);
  assert.equal(elegirCarga(P,800,meta).tope,30);const q=elegirCarga(P,500,meta);assert.equal(q.tope,30,'20 días antes no compensan alargar el máximo');assert.equal(q.aTiempo,false);
  assert.equal(cargaSugerida(P,meta).n,800);assert.equal(cargaSugerida(new Map(),meta),null);
});
