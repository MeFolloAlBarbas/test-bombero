import test from 'node:test';
import assert from 'node:assert/strict';
import {TIPOS,ORDEN_TIPOS,camposVacios,ordinales,nombreTarjeta,pintar,compararTecleado,convertir,faltaParaGuardar,completarReverso,pintarEditable,limpiarCampo} from '../monkey/note-types.js';

test('los nueve tipos de nota existen y tienen campos', ()=>{
  assert.equal(ORDEN_TIPOS.length,9);
  for(const t of ORDEN_TIPOS){assert.ok(TIPOS[t],t);assert.ok(Object.keys(camposVacios(t)).length>0,t);}
  assert.ok(!TIPOS['mk-basic-plus'].campos.includes('Fuente'),'Básico+ ya no lleva Fuente');
});

test('ordinales: cuántas tarjetas genera cada nota', ()=>{
  assert.deepEqual(ordinales('mk-basic',{Anverso:'a',Reverso:'b'}),[0]);
  assert.deepEqual(ordinales('mk-basic-rev',{Anverso:'a',Reverso:'b'}),[0,1]);
  assert.deepEqual(ordinales('mk-basic-optrev',{Anverso:'a',Reverso:'b',Invertida:''}),[0]);
  assert.deepEqual(ordinales('mk-basic-optrev',{Anverso:'a',Reverso:'b',Invertida:'s'}),[0,1]);
  assert.deepEqual(ordinales('mk-cloze',{Texto:'{{c1::uno}} y {{c3::tres}} {{c1::otra}}'}),[0,2]);
  assert.deepEqual(ordinales('mk-io',{Imagen:'x.png',Zonas:JSON.stringify([{x:0,y:0,w:.1,h:.1,g:1},{x:.2,y:0,w:.1,h:.1,g:2},{x:.4,y:0,w:.1,h:.1,g:1}])}),[0,1]);
  assert.deepEqual(ordinales('mk-io',{Imagen:'',Zonas:'[{"x":0,"y":0,"w":0.1,"h":0.1,"g":1}]'}),[]);
  assert.deepEqual(ordinales('mk-nested',{'Pregunta 1':'p','Pregunta 3':'q'}),[0,2]);
  assert.equal(nombreTarjeta('mk-cloze',2),'Hueco 3');
});

test('pintar devuelve anverso, reverso y estilos', ()=>{
  for(const t of ORDEN_TIPOS){
    const c={...camposVacios(t),Anverso:'¿Pregunta?',Reverso:'Respuesta',Texto:'El {{c1::agua}} hierve','Pregunta 1':'P1','Respuesta 1':'R1',Imagen:'a.png',Zonas:'[{"x":0,"y":0,"w":0.5,"h":0.5,"g":1}]'};
    const r=pintar(t,c,0);assert.equal(typeof r.frontHtml,'string',t);assert.ok(r.backHtml.length>0,t);assert.ok(r.css.length>0,t);
  }
  const cz=pintar('mk-cloze',{Texto:'El {{c1::agua}} hierve',Extra:''},0);
  assert.doesNotMatch(cz.frontHtml,/agua/);assert.match(cz.backHtml,/agua/);
});

test('compararTecleado tolera mayúsculas y signos, no tildes (por defecto)', ()=>{
  assert.equal(compararTecleado('madrid','Madrid.').acierto,true);
  assert.equal(compararTecleado('camion','camión').acierto,false);
  assert.equal(compararTecleado('camion','camión',{tildes:true}).acierto,true);
  assert.equal(compararTecleado('Madri','Madrid').acierto,false);
  assert.match(compararTecleado('','Madrid').html,/sin respuesta/);
});

test('completarReverso sin respuesta escrita enseña la solución', ()=>{
  const r=pintar('mk-basic-type',{Anverso:'Capital',Reverso:'Madrid'},0);
  const out=completarReverso(r.backHtml,{Anverso:'Capital',Reverso:'Madrid'},null);
  assert.doesNotMatch(out,/<mk-cmp /);assert.match(out,/Madrid/);
});

test('convertir conserva lo que puede y avisa de lo que se pierde', ()=>{
  const a=convertir('mk-basic','mk-cloze',{Anverso:'Texto largo',Reverso:'extra'});
  assert.equal(a.campos.Texto,'Texto largo');assert.equal(a.campos.Extra,'extra');assert.deepEqual(a.perdidos,[]);
  const b=convertir('mk-cloze','mk-basic',{Texto:'El {{c1::agua}} hierve',Extra:''});
  assert.equal(b.campos.Anverso,'El agua hierve');
  const c=convertir('mk-basic-plus','mk-basic',{Anverso:'a',Reverso:'b',Pista:'p'});
  assert.deepEqual(c.perdidos,['Pista']);
  const d=convertir('mk-io','mk-basic',{Imagen:'a.png',Zonas:'[{"x":0,"y":0,"w":0.5,"h":0.5,"g":1}]'});
  assert.ok(d.perdidos.includes('Zonas'));
});

test('faltaParaGuardar explica qué falta', ()=>{
  assert.equal(faltaParaGuardar('mk-basic',{Anverso:'',Reverso:''}),'Escribe la pregunta.');
  assert.equal(faltaParaGuardar('mk-basic',{Anverso:'a',Reverso:'b'}),'');
  assert.match(faltaParaGuardar('mk-cloze',{Texto:'sin huecos'}),/Ocultar/);
  assert.match(faltaParaGuardar('mk-io',{Imagen:'a.png',Zonas:'[]'}),/zona/);
  assert.equal(faltaParaGuardar('mk-nested',{'Pregunta 1':'p'}),'');
});

test('el editor pinta campos editables y limpia los restos del navegador', ()=>{
  const h=pintarEditable('mk-basic',{Anverso:'',Reverso:''},0,'q',(k,v)=>`<mk-f data-f="${k}">${v}</mk-f>`);
  assert.match(h,/<mk-f data-f="Anverso"/);
  assert.equal(limpiarCampo('hola​<br><br>'),'hola');
});

test('pregunta anidada (9/12): texto libre; [...] misma tarjeta, [...]+ otra; cadena al estudiar', ()=>{
  const c={Texto:'El Uso nace en {{c1::Sevilleja}}, pasa por {{c1::Buenasbodas}} y llega a {{c2::San Vicente}}',Extra:''};
  assert.deepEqual(ordinales('mk-nested',c),[0,1],'dos tarjetas: la 1 con dos huecos y la 2');
  const t1=pintar('mk-nested',c,0),t2=pintar('mk-nested',c,1);
  assert.doesNotMatch(t1.frontHtml,/Sevilleja|Buenasbodas|San Vicente/,'en la 1 todo está oculto');
  assert.match(t1.backHtml,/Sevilleja/);assert.doesNotMatch(t1.backHtml,/San Vicente/,'la siguiente sigue oculta al responder la 1');
  assert.match(t2.frontHtml,/an-ok">Sevilleja/,'en la 2 se ven resueltas las anteriores');assert.doesNotMatch(t2.frontHtml,/San Vicente/);
  assert.match(faltaParaGuardar('mk-nested',{Texto:'sin nada anidado'}),/\[\.\.\.\]/);
  const legado={Enunciado:'Río Uso','Pregunta 1':'¿Nace?','Respuesta 1':'Sevilleja','Pregunta 2':'¿Embalse?','Respuesta 2':'San Vicente'};
  assert.deepEqual(ordinales('mk-nested',legado),[0,1],'las notas del formato anterior siguen funcionando');
  assert.equal(convertir('mk-nested','mk-cloze',c).campos.Texto,c.Texto,'pasa a Cloze sin perder nada');
});
