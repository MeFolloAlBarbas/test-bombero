// Abre la web en un navegador de verdad y la usa como una persona. Salta si algo no abre, si sale un error o si se pierde progreso.
//   npm install --no-save playwright fake-indexeddb && npx playwright install chromium && node tests/navegador/web.mjs
// Todo es inventado: Firebase simulado (firebase.mjs), una pregunta y un mazo de 30 tarjetas. Nada sale a internet.
import {chromium} from 'playwright';
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {crearNube,MODULOS} from './firebase.mjs';
const RAIZ=path.resolve(import.meta.dirname,'../..'),MAZO=path.join(import.meta.dirname,'mazo.apkg'),TIPOS={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.wasm':'application/wasm','.woff2':'font/woff2'};
const web=http.createServer((q,r)=>{const f=path.join(RAIZ,decodeURIComponent(new URL(q.url,'http://x').pathname));if(!f.startsWith(RAIZ)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404).end();return;}r.writeHead(200,{'content-type':TIPOS[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(si=>web.listen(0,'127.0.0.1',si));
const URL_WEB=`http://localhost:${web.address().port}`,nube=crearNube(),errores=[],fuera=new Set(),navegador=await chromium.launch();
const pregunta=n=>({id:'q'+n,t:'ACS',q:`¿Pregunta inventada ${n}?`,o:['Opción buena','Opción mala uno','Opción mala dos'],o4:'Opción cuatro',c:0,que:'Qué es.',porque:'Porque sí.',ojo:'Ojo.',rec:'Recuerda esto.',f:'Prueba'});
// Cuatro preguntas de un miércoles (solo las ve quien abre con «hora»); los demás las tienen como días pasados.
const DATOS={hoy:'2026-12-16',plan:{'2026-12-16':['q1','q2','q3','q4']},banco:[1,2,3,4].map(pregunta)};
const abiertos=[];
class Dispositivo{
  static async abre(nombre,viewport,{hora,sinRed=false}={}){const d=new Dispositivo();abiertos.push(d);const c=await navegador.newContext({viewport,serviceWorkers:sinRed?'allow':'block',locale:'es-ES',timezoneId:'Europe/Madrid'}),g=await c.newPage();Object.assign(d,{nombre,g});
    g.setDefaultTimeout(20000);await g.exposeFunction('__op',j=>{const a=JSON.parse(j);return JSON.stringify(nube.op(a.uid,a));});
    g.on('pageerror',e=>/sandboxed/.test(e.message)||errores.push(`${nombre}: ${e.message}`));g.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|sandboxed/.test(m.text()))errores.push(`${nombre}: ${m.text().slice(0,300)}`);});
    d.red=true;if(hora)await g.clock.setFixedTime(new Date(hora));
    await c.route('**/*',r=>{const u=new URL(r.request().url());if(!d.red){d.cortadas=(d.cortadas||0)+1;return r.abort('internetdisconnected');}if(u.hostname==='localhost')return r.continue();
      if(d.fallosRecordados&&r.request().resourceType()==='script')return r.abort();   // como Chrome cuando recuerda que un módulo no bajó
      if(u.pathname.endsWith('-compat.js'))return r.fulfill({body:'self.firebase={initializeApp(){},messaging:()=>({onBackgroundMessage(){}})}',contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}});
      const m=MODULOS[path.basename(u.pathname)],js={'access-control-allow-origin':'*'};
      if(m)return r.fulfill({body:m,contentType:'text/javascript',headers:js});if(u.pathname.endsWith('/datos'))return r.fulfill({json:DATOS,headers:js});fuera.add(u.hostname);return r.abort();});
    await g.goto(URL_WEB+'/index.html#inicio');return d;}
  limpia(){return this.g.evaluate(()=>document.querySelectorAll('#maq,body>.modal,.maq-ov').forEach(x=>x.remove()));}
  async entra(pin,quien='Ana Prueba'){const {g}=this;await g.waitForSelector('#nm');await g.waitForTimeout(600);await g.fill('#nm',quien);await g.fill('#pn',pin);await g.click('#nb');
    await g.waitForFunction(()=>!document.querySelector('#nb')||document.querySelector('#ne')?.textContent.trim());await g.waitForTimeout(600);await this.limpia();return g.evaluate(()=>document.querySelector('#ne')?.textContent.trim()||'');}
  async ve(hash,espera='#app'){await this.g.evaluate(h=>{location.hash=h},hash);await this.g.waitForSelector(espera);await this.g.waitForTimeout(700);const t=await this.texto('#app');assert.ok(t.length>20,`${hash} sale vacía`);assert.doesNotMatch(t,/No se ha podido abrir|is not defined|undefined|\bNaN\b/,`${hash}: ${t.slice(0,200)}`);return t;}
  texto(q){return this.g.evaluate(q=>(document.querySelector(q)?.innerText||'').replace(/\s+/g,' '),q);}
  async monkey(){await this.ve('#tarjetas','.monkey-app:not(.mk-foto) #mk-view');this.pid=await this.g.evaluate(()=>localStorage.getItem('bm-test-v1-pid'));}
  // Pulsa una acción de Monkey; si su botón está en un menú cerrado, la lanza igual.
  accion(a,id){return this.g.evaluate(([a,id])=>{const r=document.querySelector('.monkey-app');let b=[...r.querySelectorAll(`[data-action="${a}"]`)].find(x=>!id||x.dataset.id===id);if(b)return b.click();b=document.createElement('button');b.dataset.action=a;if(id)b.dataset.id=id;r.append(b);b.click();b.remove();},[a,id]);}
  async importa(){const {g}=this,[f]=await Promise.all([g.waitForEvent('filechooser'),this.accion('import')]);await f.setFiles(MAZO);
    for(let i=0;i<150&&!(i>5&&!await g.locator('#mk-import-progress').count());i++){await g.waitForTimeout(200);for(const q of ['#mk-import-progress button.mk-primary','#mk-import-progress [data-imp=close]']){const b=g.locator(q).first();if(await b.isVisible().catch(()=>false)&&await b.isEnabled().catch(()=>false)){await b.click({timeout:1000}).catch(()=>{});break;}}}
    await this.cierraHojas();await this.accion('library');await g.waitForSelector('.mk-deck-row');this.mazo=await g.evaluate(()=>document.querySelector('.mk-deck-row').dataset.deck);}
  cierraHojas(){return this.g.evaluate(()=>document.querySelectorAll('.mk-sheet-wrap').forEach(x=>x.remove()));}
  async estudia(){await this.accion('study-deck',this.mazo);await this.g.waitForSelector('.mk-reveal');}
  async responde(nota){const {g}=this;await g.waitForSelector('.mk-reveal');await this.accion('reveal');await g.waitForSelector(`.mk-rate[data-grade=${nota}]:not([disabled])`);await g.evaluate(n=>document.querySelector(`.mk-rate[data-grade=${n}]`).click(),nota);await g.waitForTimeout(350);}
  // Pasar a otra aplicación y volver: es cuando se envía y se recibe todo.
  async visible(si){await this.g.evaluate(v=>{Object.defineProperty(document,'visibilityState',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'));},si?'visible':'hidden');await this.g.waitForTimeout(1800);await this.limpia();}
  datos(){return this.g.evaluate(async pid=>{const o=await new Promise(r=>{const q=indexedDB.open('monkey_user_'+pid);q.onsuccess=()=>r(q.result);}),g=s=>new Promise(r=>{const q=o.transaction(s).objectStore(s).getAll();q.onsuccess=()=>r(q.result);}),c=await g('cards'),n=await g('notes'),re=await g('reviews');o.close();
    return {estudiadas:c.filter(x=>x.lastAnsweredAt).map(x=>[x.id,x.phase,x.dueDay,x.lastAnsweredAt].join()).sort(),respuestas:re.length,textos:n.map(x=>JSON.stringify(x.fields)).join()};},this.pid);}
}
const paso=async(n,f)=>{const t=Date.now();try{await f();console.log(`ok    ${n} (${((Date.now()-t)/1000).toFixed(1)} s)`);}catch(e){console.error(`FALLA ${n}\n${e.stack}`);if(errores.length)console.error('Errores de la web:\n'+[...new Set(errores)].join('\n'));for(const d of abiertos)console.error(`En pantalla (${d.nombre}): ${(await d.texto('body').catch(()=>'?')).slice(0,400)}`);await navegador.close();process.exit(1);}};
const sinErrores=()=>assert.deepEqual([...new Set(errores)],[],'la web ha dado errores');
let pc,movil;
await paso('entrar con un nombre nuevo',async()=>{pc=await Dispositivo.abre('ordenador',{width:1280,height:800});assert.equal(await pc.entra('1111'),'');});
await paso('todas las pantallas abren',async()=>{for(const h of ['#hoy','#ranking','#perfil','#repaso-tj','#repaso-par','#repaso-err','#repaso-nor'])await pc.ve(h);sinErrores();});
const cerradas=()=>pc.g.evaluate(()=>{const L=[...document.querySelectorAll('.mk-puerta')];L.forEach(b=>b.click());return L.map(b=>[b.disabled,b.querySelector('.tx').innerText.replace(/\s+/g,' ')].join());});
const PROXIMAMENTE=['Bomberil','Legislación','Edificaciones'].map(n=>`true,${n} Próximamente`);
await paso('sin los mazos del temario, las tres puertas salen cerradas',async()=>{await pc.monkey();assert.deepEqual(await cerradas(),PROXIMAMENTE);assert.equal(await pc.g.locator('.mk-puerta').count(),3,'no se entra');
  await pc.importa();await pc.g.waitForSelector('.mk-puerta');assert.deepEqual(await cerradas(),PROXIMAMENTE,'un mazo propio no las abre');
  const nombre=await pc.g.evaluate(()=>document.querySelector('.mk-deck-name').innerText.trim().toLowerCase()),orden=o=>pc.g.evaluate(o=>localStorage.setItem('mk-orden-temas',JSON.stringify(o)),o);
  await pc.g.route('**/indice.json*',r=>r.abort());await orden({[nombre]:1040});await pc.visible(false);await pc.g.reload();await pc.g.waitForTimeout(2500);await pc.limpia();await pc.monkey();await pc.g.waitForSelector('.mk-deck-row');
  assert.deepEqual(await cerradas(),PROXIMAMENTE,'ni aunque se llame como un tema');
  // El administrador sí los tiene dentro.
  const adm=v=>pc.g.evaluate(v=>{localStorage.setItem('bm-test-v1-adm-si',v?'x|'+localStorage.getItem('bm-test-v1-pid'):'');},v),pinta=async()=>{await pc.accion('search');await pc.g.waitForTimeout(300);await pc.accion('library');await pc.g.waitForTimeout(400);};
  await adm(true);await pinta();assert.equal(await pc.g.locator('.mk-puerta:not([disabled])').count(),1);assert.equal(await pc.g.locator('.mk-deck-row').count(),0);
  if(process.env.CAPTURA)await pc.g.screenshot({path:process.env.CAPTURA});
  await adm(false);await pinta();assert.deepEqual(await cerradas(),PROXIMAMENTE);await orden({});await pc.g.unroute('**/indice.json*');sinErrores();});
await paso('importar un mazo',async()=>{await pc.monkey();await pc.importa();assert.match(await pc.texto('.mk-deck-row'),/Mazo de prueba.*30/);sinErrores();});
await paso('estudiar, deshacer y editar',async()=>{await pc.estudia();for(const n of ['good','again','hard','good'])await pc.responde(n);let d=await pc.datos();assert.equal(d.respuestas,4);assert.equal(d.estudiadas.length,4);
  await pc.accion('undo-answer');await pc.g.waitForTimeout(500);assert.equal((await pc.datos()).respuestas,3,'deshacer quita la respuesta');await pc.responde('good');
  await pc.g.waitForSelector('.mk-reveal');const antes=await pc.datos();await pc.accion('edit-current');await pc.g.waitForTimeout(400);await pc.accion('edit-html');await pc.g.waitForSelector('[data-note-field]',{state:'attached'});await pc.g.evaluate(()=>{document.querySelector('[data-note-field]').innerHTML='Texto cambiado';});await pc.accion('save-inline');await pc.g.waitForTimeout(900);
  d=await pc.datos();assert.match(d.textos,/Texto cambiado/);assert.deepEqual(d.estudiadas,antes.estudiadas,'editar no toca el progreso');sinErrores();});
await paso('pasar una tarjeta a la extensión trae la siguiente',async()=>{const {g}=pc,marco=async()=>{await g.waitForTimeout(500);return (await g.frameLocator('.mk-card-area iframe').first().locator('body').innerText()).trim();};
  await pc.accion('library');await g.evaluate(async([pid,id])=>{const o=await new Promise(r=>{const q=indexedDB.open('monkey_user_'+pid);q.onsuccess=()=>r(q.result);}),m=await new Promise(r=>{const q=o.transaction('meta').objectStore('meta').get('activeCollectionIds');q.onsuccess=()=>r(q.result.value[0]);}),t=o.transaction('decks','readwrite');
    t.objectStore('decks').put({id:'ext:'+id,name:'Extensión de prueba',fullName:'Extensión de prueba',parentId:null,order:9,source:'manual',collectionId:m,extOf:id,extOn:false,deletedAt:null,revision:1});await new Promise(r=>{t.oncomplete=r;});o.close();},[pc.pid,pc.mazo]);
  await pc.visible(false);await g.reload();await g.waitForTimeout(2500);await pc.limpia();await pc.monkey();await g.waitForSelector('.mk-deck-row');await pc.estudia();
  const una=await marco();assert.ok(una);await pc.accion('reveal');await g.waitForSelector('.mk-rate');await g.click('[data-action="move-card"]');await g.waitForSelector('.mk-toast');await g.waitForSelector('.mk-reveal');
  assert.notEqual(await marco(),una,'sale otra');assert.equal(await g.locator('.mk-pasar.en-ext').count(),0);assert.match(await pc.texto('.mk-toast'),/Pasada a «Extensión de prueba»/);
  if(process.env.CAPTURA)await g.screenshot({path:process.env.CAPTURA+'.ext.png'});
  await g.click('.mk-toast button');await g.waitForTimeout(900);assert.equal(await marco(),una,'deshacer la trae de vuelta');sinErrores();});
await paso('deshacer varias veces seguidas: el botón no se mueve y no se pierde ningún toque',async()=>{const {g}=pc;await pc.accion('library');await g.setViewportSize({width:390,height:844});await pc.estudia();
  const sitio=()=>g.evaluate(()=>{const r=document.querySelector('[data-action=undo-answer]').getBoundingClientRect();return [r.x,r.y,r.width].map(Math.round).join()});const antes=await sitio(),n=(await pc.datos()).respuestas;
  for(const x of ['good','good','good'])await pc.responde(x);await g.evaluate(()=>{document.querySelector('.mk-varia').innerHTML='<button class="mk-pasar"><span class="mk-pasar-par"><span class="pz-m">Mazo</span><span class="pz-e">Ext.</span><i></i></span></button>';});assert.equal(await sitio(),antes,'lo que solo sale en algunas tarjetas no lo mueve');
  await g.evaluate(()=>{for(let i=0;i<3;i++)document.querySelector('[data-action=undo-answer]').click();});await g.waitForTimeout(1500);assert.equal((await pc.datos()).respuestas,n);assert.equal(await sitio(),antes);await g.setViewportSize({width:1280,height:800});sinErrores();});
await paso('las demás pantallas de Monkey abren',async()=>{await pc.accion('library');await pc.g.waitForTimeout(400);for(const a of ['statistics','settings','search','reparto','spell-review','backup']){await pc.accion(a);await pc.g.waitForTimeout(900);const t=await pc.texto('.monkey-app');assert.ok(t.length>40,a+' sale vacía');assert.doesNotMatch(t,/is not defined|undefined|\bNaN\b/,a);await pc.cierraHojas();await pc.accion('library');await pc.g.waitForTimeout(300);}sinErrores();});
await paso('eliminar para siempre borra también la foto de la tarjeta',async()=>{const {g}=pc,fotos=()=>g.evaluate(async pid=>{const o=await new Promise(r=>{const q=indexedDB.open('monkey_user_'+pid);q.onsuccess=()=>r(q.result);}),n=await new Promise(r=>{const q=o.transaction('media').objectStore('media').getAll();q.onsuccess=()=>r(q.result.filter(x=>x.collectionId==='mias').length);});o.close();return n;},pc.pid);
  const hoja=async t=>{await g.waitForSelector('.mk-sheet-wrap');await g.waitForTimeout(250);await g.evaluate(t=>[...document.querySelectorAll('.mk-sheet-wrap button')].find(b=>b.textContent.trim()===t).click(),t);await g.waitForTimeout(700);};
  await pc.estudia();const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
  const elige=g.waitForEvent('filechooser');await pc.accion('mia');await g.waitForTimeout(400);await g.evaluate(()=>[...document.querySelectorAll('.mk-sheet-wrap button')].find(b=>/Elegir/.test(b.textContent))?.click());await (await elige).setFiles({name:'foto.png',mimeType:'image/png',buffer:png});await g.waitForTimeout(900);await pc.cierraHojas();assert.equal(await fotos(),1,'la foto se guarda');
  await pc.accion('delete-current');await hoja('Eliminar');await pc.accion('settings');await g.waitForTimeout(500);await pc.accion('purge-all');await hoja('Eliminar para siempre');assert.equal(await fotos(),0,'la foto se borra con la tarjeta');await pc.accion('library');sinErrores();});
await paso('al recargar no se pierde nada',async()=>{const antes=await pc.datos();await pc.visible(false);await pc.g.reload();await pc.g.waitForTimeout(2500);await pc.limpia();await pc.monkey();await pc.g.waitForSelector('.mk-deck-row');assert.deepEqual(await pc.datos(),antes);sinErrores();});
await paso('el progreso llega al móvil y vuelve',async()=>{movil=await Dispositivo.abre('móvil',{width:390,height:844});assert.equal(await movil.entra('1111'),'');await movil.monkey();await movil.importa();await movil.visible(false);await movil.visible(true);await pc.visible(false);await movil.g.waitForTimeout(1500);
  assert.deepEqual((await movil.datos()).estudiadas,(await pc.datos()).estudiadas);await movil.estudia();for(const n of ['good','again'])await movil.responde(n);await movil.accion('library');await movil.visible(false);await pc.visible(true);await pc.g.waitForTimeout(1500);assert.deepEqual((await pc.datos()).estudiadas,(await movil.datos()).estudiadas);sinErrores();});
await paso('cambiar el PIN echa al otro dispositivo',async()=>{await pc.ve('#perfil');await pc.limpia();await pc.g.click('#chName');await pc.g.waitForSelector('#pn');await pc.g.fill('#pn','2222');await pc.g.click('#nb');await pc.g.waitForTimeout(2000);assert.equal([...nube.D.keys()].filter(k=>k.startsWith('devices/')).length,1);
  await movil.visible(true);await movil.g.reload();await movil.g.waitForSelector('#nm');assert.notEqual(await movil.entra('1111'),'','el PIN antiguo no entra');assert.equal(await movil.entra('2222'),'');});
await paso('responder las preguntas del día y salir en el ranking',async()=>{for(let i=0;i<40;i++){const D=nube.D.get('rk/todo')||{p:{}};D.p['p'+i]={nombre:'Persona '+i,weeks:{'2026-12-14':{resp:20,ok:15,neta:20-i/3},'2026-12-07':{resp:60,ok:50,neta:60-i}}};nube.D.set('rk/todo',D);}
  const d=await Dispositivo.abre('día',{width:390,height:844},{hora:'2026-12-16T12:30:00+01:00'}),{g}=d;assert.equal(await d.entra('3333','Bea Prueba'),'');assert.match(await d.ve('#hoy'),/4 preguntas pendientes/);
  const pulsa=t=>g.evaluate(t=>[...document.querySelectorAll('#app button')].find(b=>b.textContent.toLowerCase().includes(t)).click(),t);
  await pulsa('comenzar');await g.waitForSelector('#ops .op');await pulsa('opción buena');await g.waitForFunction(()=>/\+1 neta/.test(document.querySelector('#app').innerText));assert.match(await d.texto('#app'),/Recuerda esto/);
  await pulsa('siguiente pregunta');await g.waitForFunction(()=>/inventada 2/.test(document.querySelector('#app').innerText));await pulsa('opción mala uno');await g.waitForTimeout(700);
  assert.match(await d.ve('#ranking'),/Persona 0.*Persona 1/i);assert.match(await d.ve('#repaso-tj'),/inventada 2/,'el fallo sale en Fallos');sinErrores();await g.context().close();});
await paso('sin conexión se abre, se estudia y no se pierde nada',async()=>{const d=await Dispositivo.abre('sin red',{width:390,height:844},{sinRed:true}),{g}=d;assert.equal(await d.entra('4444','Carla Prueba'),'');await d.monkey();await d.importa();await g.evaluate(()=>navigator.serviceWorker.ready.then(()=>{}));await g.waitForTimeout(1500);
  d.red=false;await g.reload();assert.ok(d.cortadas>5,'la recarga no ha pedido nada a la red');await g.waitForTimeout(2500);await d.limpia();await d.monkey();await g.waitForSelector('.mk-deck-row');await d.cierraHojas();await d.estudia();for(const n of ['good','again'])await d.responde(n);const antes=await d.datos();assert.equal(antes.respuestas,2);
  d.red=true;await g.reload();await g.waitForTimeout(2500);await d.limpia();await d.monkey();assert.deepEqual(await d.datos(),antes);sinErrores();await g.context().close();});
await paso('sin conexión sale la web y no Privacidad; al volver la red conecta sola; cerrar sesión no pierde respuestas',async()=>{const d=await Dispositivo.abre('reconexión',{width:390,height:844},{hora:'2026-12-16T12:30:00+01:00',sinRed:true}),{g}=d,ops=()=>g.waitForSelector('#ops .op');
  const pulsa=t=>g.evaluate(t=>[...document.querySelectorAll('#app button')].find(b=>b.textContent.toLowerCase().includes(t)).click(),t);
  const respuestas=()=>Object.keys([...nube.D].find(([k,v])=>k.startsWith('perfiles/')&&v.nombre==='Dani Prueba')?.[1].estado.daily?.['2026-12-16']||{}).length;
  const responde=async()=>{await d.ve('#hoy');if(!await g.locator('#ops .op').count())await pulsa('comenzar');await ops();await pulsa('opción buena');await g.waitForTimeout(500);};
  const sale=async()=>{await d.ve('#perfil');await d.limpia();await g.click('#lo');};
  assert.equal(await d.entra('5555','Dani Prueba'),'');await g.evaluate(()=>navigator.serviceWorker.register('firebase-messaging-sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{}));await g.waitForTimeout(1500);await g.evaluate(()=>{const S=JSON.parse(localStorage.getItem('bm-test-v1'));S.tir={'2026-12-16':'none'};localStorage.setItem('bm-test-v1',JSON.stringify(S));});await g.reload();await g.waitForTimeout(1500);
  await g.goto(URL_WEB+'/privacidad.html');await g.waitForTimeout(500);d.red=false;await g.goto(URL_WEB+'/index.html#inicio');await g.waitForTimeout(1500);assert.doesNotMatch(await g.title(),/Privacidad/);
  await responde();assert.equal(respuestas(),0);
  await sale();await g.waitForSelector('#cqSi');await g.click('#cqNo');await g.waitForTimeout(300);assert.match(await d.texto('#app'),/Cerrar sesión/);assert.equal(await g.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('bm-test-v1')).daily).length),1,'lo respondido sigue aquí');
  d.red=d.fallosRecordados=true;const vuelve=()=>g.evaluate(()=>dispatchEvent(new Event('online')));
  await g.evaluate(()=>{location.hash='#hoy'});await ops();await vuelve();await g.waitForTimeout(1500);assert.equal(await g.locator('#ops .op').count(),3,'con una pregunta abierta no se recarga');
  await d.ve('#perfil');g.once('domcontentloaded',()=>{d.fallosRecordados=false;});await vuelve();await g.waitForFunction(()=>window.MonkeyContext?.().fs);await d.ve('#ranking');await g.waitForFunction(()=>/Dani Prueba/i.test(document.querySelector('#app').innerText));await d.visible(false);for(let i=0;i<40&&!respuestas();i++)await g.waitForTimeout(250);assert.equal(respuestas(),1,'lo respondido sin red llega solo');
  await d.visible(true);await responde();await sale();await g.waitForSelector('#nm');assert.equal(respuestas(),2,'cerrar sesión sube lo pendiente');sinErrores();await g.context().close();});
await paso('las páginas sueltas abren',async()=>{for(const p of ['temario.html','privacidad.html','404.html']){await pc.g.goto(`${URL_WEB}/${p}`);await pc.g.waitForTimeout(500);assert.ok((await pc.texto('body')).length>40,p);}sinErrores();});
await navegador.close();web.close();console.log(`Todo bien. Peticiones a otros sitios (cortadas): ${[...fuera].join(', ')||'ninguna'}`);
