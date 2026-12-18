import test from 'node:test';import assert from 'node:assert/strict';import {ficha,fichaCss} from '../monkey/ficha.js';
const c=(k,t)=>`<span style="color: rgb(${{a:'255, 255, 127',z:'170, 255, 255',m:'255, 170, 255'}[k]});"><b>${t}</b></span>`;
const del=q=>`GAS NATURAL<br><span style="font-size: 14px; color: #9a9a9a;">Redes &nbsp;/&nbsp; Presiones</span><br><br>${q}`;
const notas=(...n)=>'<br>'.repeat(10)+`<div style="max-width: 40em; margin: 0 auto;">${n.map(x=>`<i>${x}</i>`).join('<br>')}</div>`;
const letras=h=>h.replace(/<header>|<\/(header|div|b|span)>/g,' ').replace(/ data-n="(\d+)">/g,'>$1. ').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/(^|\s)[-*](?=\s)/g,' ').replace(/[\s:]+/g,'').toLowerCase();
test('lo que no es de un mazo α se pinta como siempre',()=>{for(const h of ['','Hola',null,'<div>TEMA</div><hr id=answer>Respuesta','TEMA<br><br><br>Pregunta<hr id=answer>Respuesta'])assert.equal(ficha(h),null);});
test('no se pierde ni una palabra',()=>{const L='<div style="display: table; margin: 0 auto; text-align: left; min-width: min(20.0em, 92%);">';
  for(const h of [del('Qué es?'),del('Qué es?')+'<hr id=answer>'+c('z','230&nbsp;V')+notas('* Por qué: el '+c('m','neutro')+' va a tierra.','* Ojo: entre 2 fases hay 400&nbsp;V.','* En la intervención: cortar.','* Dato suelto.'),
    del('Qué 2?')+`<hr id="answer">${L}<div style="margin: 0.45em 0;">- ${c('z','Uno')}</div><div style="margin: 0.45em 0;">2. Dos</div><div style="margin: 0.1em 0;">Sin guion</div></div><br><img src="monkey-media:a.png" style="max-height: 260px; max-width: 70%;">`,
    del('Editada a mano')+'<hr id="answer"><p>Otra cosa</p><br><br><div style="max-width: 40em; margin: 0 auto;">Nota sin cursiva<br><i>* Truco: <div>raro</div></i></div>'])
    assert.equal(letras(ficha(h)),letras(h.replace(/<hr[^>]*>/,' ')));});
test('notas, listas, imágenes y colores quedan con su estructura',()=>{const h=ficha(del(c('a','Red'))+'<hr id=answer><div style="display: flex; justify-content: center;"><div style="text-align: left;"><div style="margin: 0.45em 0;">1. '+c('z','Uno')+'</div></div><img src="x" style="max-height: 260px; max-width: 70%;"></div><br><br><br><div style="max-width: 40em; margin: 0 auto;"><i>* Ojo: entre fases</i></div>');
  assert.match(h,/class="a"><b>Red/);assert.match(h,/class="lado"/);assert.match(h,/class="li num" data-n="1"><span class="z">/);assert.match(h,/class="n con ojo"><b>Ojo<\/b><span>Entre fases/);assert.doesNotMatch(h,/style=/);});
test('al quitar el rótulo de la nota no cambian símbolos ni unidades',()=>{const n=t=>/<span>([^<]*)<\/span><\/div><\/div><\/div>$/.exec(ficha(del('x')+'<hr id=answer>y'+notas('* Truco: '+t)))[1];
  for(const t of ['h = 5 − 2d','kW y kVA','km por hora','cm² justos','pH bajo','230 V'])assert.equal(n(t),t);assert.equal(n('a 24 m'),'a 24 m');assert.equal(n('el natural sube'),'El natural sube');assert.equal(n('a más calor'),'A más calor');});
test('siempre oscuro no depende del modo de la web',()=>{assert.doesNotMatch(fichaCss(''),/@media (all|not all|\(prefers)/);assert.match(fichaCss('not all'),/@media not all\{:root/);});

test('nota escrita a mano al final, sin su bloque',()=>{for(const det of ['Abajo<br><br>* Truco: el retorno nace arriba','Abajo<div><br></div><div>* Truco: el retorno nace arriba</div>','Abajo<br><br><i>* Truco: el retorno nace arriba</i><br>']){const h=ficha(del('Pregunta')+'<hr id=answer>'+det);assert.match(h,/<b>Truco<\/b><span>El retorno nace arriba<\/span>/);assert.doesNotMatch(h,/class="r[^"]*">[^]*\*/);}});
