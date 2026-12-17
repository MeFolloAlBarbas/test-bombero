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
await paso('sin conexión sale la web y no Privacidad; al volver la red conecta sola; cerrar sesión no pierde respuestas',async()=>{const d=await Dispositivo.abre('reconexión',{width:390,height:844},{hora:'2026-12-16T12:30:00+01:00',sinRed:true}),{g}=d,_z=(d.g.on('console',m=>/^TZ/.test(m.text())&&console.log('   ',new Date().toISOString().slice(17,23),m.text())),['request','requestfailed','requestfinished'].forEach(e=>d.g.context().on(e,r=>/gstatic|googleapis/.test(r.url())&&console.log('   ',new Date().toISOString().slice(17,23),e,r.serviceWorker()?'SW':'pag',r.url().slice(0,90),r.failure()?.errorText||''))),0),ops=()=>g.waitForSelector('#ops .op');
  const pulsa=t=>g.evaluate(t=>[...document.querySelectorAll('#app button')].find(b=>b.textContent.toLowerCase().includes(t)).click(),t),sinTirada=()=>g.addStyleTag({content:'#maq{display:none!important}'});
  const respuestas=()=>Object.keys([...nube.D].find(([k,v])=>k.startsWith('perfiles/')&&v.nombre==='Dani Prueba')?.[1].estado.daily?.['2026-12-16']||{}).length;
  const responde=async()=>{await d.ve('#hoy');if(!await g.locator('#ops .op').count())await pulsa('comenzar');await ops();await pulsa('opción buena');await g.waitForTimeout(500);};
  const sale=async()=>{await d.ve('#perfil');await d.limpia();await g.click('#lo');};
  assert.equal(await d.entra('5555','Dani Prueba'),'');await g.evaluate(()=>navigator.serviceWorker.register('firebase-messaging-sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{}));await g.waitForTimeout(1500);await g.reload();await g.waitForTimeout(1500);
  await g.goto(URL_WEB+'/privacidad.html');await g.waitForTimeout(500);console.log('--- RED FUERA');d.red=false;await g.goto(URL_WEB+'/index.html#inicio');await g.waitForTimeout(1500);await sinTirada();await d.limpia();assert.doesNotMatch(await g.title(),/Privacidad/);
  await responde();assert.equal(respuestas(),0);
  await sale();await g.waitForSelector('#cqSi');await g.click('#cqNo');await g.waitForTimeout(300);assert.match(await d.texto('#app'),/Cerrar sesión/);assert.equal(await g.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('bm-test-v1')).daily).length),1,'lo respondido sigue aquí');
  console.log('--- RED VUELVE');d.red=true;await g.evaluate(()=>dispatchEvent(new Event('online')));const t1=Date.now();for(const e of ['requestfailed','requestfinished'])g.on(e,r=>/gstatic/.test(r.url())&&console.log('   ',e,r.url().split('/').pop(),Date.now()-t1));await g.waitForFunction(()=>window.MonkeyContext().fs,null,{timeout:70000});console.log('    CONECTA EN',Date.now()-t1,'ms');await d.ve('#ranking');await g.waitForFunction(()=>/Dani Prueba/i.test(document.querySelector('#app').innerText));await d.visible(false);for(let i=0;i<40&&!respuestas();i++)await g.waitForTimeout(250);assert.equal(respuestas(),1,'lo respondido sin red llega solo');
  await d.visible(true);await responde();await sale();await g.waitForSelector('#nm');assert.equal(respuestas(),2,'cerrar sesión sube lo pendiente');sinErrores();await g.context().close();});
process.exit(0);