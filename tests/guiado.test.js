import test from 'node:test';
import assert from 'node:assert/strict';
import {planGuiado,CARGA_POR_NUEVA,elegirCarga,cargaSugerida} from '../monkey/guiado.js';

const semana={1:1,2:1,3:1,4:1,5:1,6:.5,0:0},hoy=new Date(2027,0,4);
test('guiado: con poco que estudiar cabe el tope de 16 días',()=>{
  const p=planGuiado({cartas:2000,tarjetas:400,semana,hoy});
  assert.equal(p.cabe16,true);assert.equal(p.tope,16);assert.ok(p.alDia<=p.cap*1.05);
});
test('guiado: con 12.000 tarjetas y 1 h no cabe el 16 y propone un tope mayor',()=>{
  const p=planGuiado({cartas:12000,tarjetas:400,semana,hoy});
  assert.equal(p.cabe16,false);assert.ok(p.tope>16);
  assert.equal(p.nuevas,Math.floor(400/CARGA_POR_NUEVA));assert.equal(p.luegoNoCabe,true,'avisa de que luego no cabe');
  assert.ok(p.fin>'2027-06-01','las nuevas tardan meses');
});
test('guiado: con fecha de examen, las nuevas entran antes y avisa si no caben',()=>{
  const p=planGuiado({cartas:12000,tarjetas:400,semana,examen:'2027-06-01',hoy});
  assert.ok(p.nuevas>Math.floor(400/CARGA_POR_NUEVA));assert.equal(p.prisa,true);assert.ok(p.fin<'2027-06-01');
});
test('guiado: el domingo de descanso no lleva tarjetas en la previsión y el sábado la mitad de nuevas',()=>{
  const p=planGuiado({cartas:5000,tarjetas:800,semana,hoy});
  const dom=p.prevision.find(x=>x.wd===0),sab=p.prevision.find(x=>x.wd===6),lun=p.prevision.find(x=>x.wd===1);
  assert.equal(dom.nuevas+dom.repasos,0);assert.equal(sab.nuevas,Math.round(lun.nuevas/2));
});
test('guiado: el tope elegido a mano manda',()=>{
  assert.equal(planGuiado({cartas:12000,tarjetas:400,semana,tope:16,hoy}).tope,16);
});

test('guiado: «No lo sé» parte de 300 tarjetas y los ajustes antiguos en minutos siguen valiendo',()=>{
  assert.equal(planGuiado({cartas:2000,semana,hoy}).cap,300);
  assert.equal(planGuiado({cartas:2000,minutos:60,semana,hoy}).cap,400);
});

test('guiado: con 150 al día y 10.000 tarjetas dice cuántas se quedarían sin repasar',()=>{
  const p=planGuiado({cartas:10000,tarjetas:150,semana,hoy});
  assert.equal(p.luegoNoCabe,true);assert.equal(p.sinRepasar,p.despues-150);assert.ok(p.sinRepasar>300);
  const q=planGuiado({cartas:10000,tarjetas:150,semana,examen:'2027-10-01',hoy});
  assert.equal(q.prisa,true);assert.ok(q.finQueCabe>'2027-10-01','al ritmo que cabe, termina después del examen');
});

test('guiado: consejo de julio (todas las nuevas dentro antes del 1 de julio)',()=>{
  const bien=planGuiado({cartas:1000,tarjetas:500,semana,hoy});assert.equal(bien.julio.julio,'2027-07-01');assert.equal(bien.julio.aTiempo,true);
  const mal=planGuiado({cartas:10000,tarjetas:150,semana,hoy});assert.equal(mal.julio.aTiempo,false);assert.ok(mal.julio.nuevasDia>60);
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
