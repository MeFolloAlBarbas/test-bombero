// Panel del administrador (salió de index.html el 31/12: lo bajaba todo el mundo y solo lo abre el dueño). Quién lo es lo decide index.html (esAdmin) y lo comprueban
// las reglas de Firestore y el servidor. h: lo que la web le presta; FS, PID y NAME cambian al conectar o al entrar otra persona, por eso se leen siempre de h.
export function crear(h){
const {app,esc,servidorApi,madrid,monday,weekDays,dow,hasDay,hrs,abre,byId,parse,keyOf,cara,qimg,OT,comApi,COM,traeResumen,rkRef,esAdmin,admTag,esq,lsSet,adminTab,aviso,rkFromAgg,RANKING,fsUseHTML,go,entra,elige,testApi,weeklyPopup,expulsar,readmitir,CUENTA,protObligado,pagoApi}=h;
let PANEL='mando';   // apartado abierto: se conserva al volver a pintar
// Quién paga (1/1/2027): la etiqueta en cada persona, la cifra de Mando y los cobros que han fallado. El dueño no cuenta. Si el servidor no responde, queda la raya.
const PLAN=P=>{const o={};for(const bcm of [false,true]){const L=P.filter(p=>p.startsWith('bcm-')===bcm).map(p=>p.replace('bcm-',''));if(L.length)o[bcm]=(bcm?'Comunidad · ':'')+(L.length>1?'Las dos':L[0]==='test'?'Test':'Tarjetas')}return Object.values(o).join(' y ')};
async function panelPagan(){let r;try{r=(await pagoApi('/suscriptores')).lista}catch(e){return}if(!document.getElementById('panPagan'))return;
  const P=new Map();for(const x of r)if(x.pid!==h.PID)(P.get(x.pid)||P.set(x.pid,[]).get(x.pid)).push(x);
  document.getElementById('panPagan').textContent=P.size;
  let fallan=0;for(const d of app.querySelectorAll('.pan details[data-p]')){const l=P.get(d.dataset.p);if(!l)continue;const mal=l.some(x=>x.impago);fallan+=mal;d.dataset.paga=1;
    d.querySelector('.pn').insertAdjacentHTML('beforeend',`<span class="paga${mal?' mal':''}">${mal?'Cobro fallido':esc(PLAN(l.map(x=>x.producto)))}</span>`);
    d.querySelector('.pcu').insertAdjacentHTML('afterbegin',`<p class="note">Paga ${esc(PLAN(l.map(x=>x.producto)))}. Acceso hasta el ${new Date(Math.max(...l.map(x=>x.hasta))).toLocaleDateString('es-ES',{day:'numeric',month:'long'})}.</p>`)}
  if(fallan)pide('impago',`${fallan} ${fallan>1?'cobros fallidos':'cobro fallido'}`,'personas');filtra()}
// Lo que pide una decisión, arriba en Mando.
function pide(k,t,a){const c=document.getElementById('panOjo');if(!c)return;c.querySelector(`[data-k="${k}"]`)?.remove();if(!t)return;
  c.insertAdjacentHTML('beforeend',`<button type="button" data-k="${k}">${esc(t)}<span aria-hidden="true">›</span></button>`);c.lastElementChild.onclick=()=>app.querySelector(`.pan>.pf-tema [data-s=${a}]`).click()}
let BUSCA='',SOLO=false;
function filtra(){const q=BUSCA.trim().toLocaleLowerCase('es');for(const d of app.querySelectorAll('.pan details[data-p]'))d.hidden=(SOLO&&!d.dataset.paga)||!d.querySelector('.pn').firstChild.textContent.toLocaleLowerCase('es').includes(q)}
// Quién tiene los mazos de la plataforma. Si el servidor no responde, el botón no sale.
async function panelAccesos(clase,api,que,dado,quitado){let con;try{con=new Set((await api('/acceso')).con)}catch(e){return}
  for(const b of app.querySelectorAll('.'+clase)){const pid=b.closest('details').dataset.p,m=b.closest('details').querySelector('.pmsg'),pinta=()=>{b.textContent=(con.has(pid)?'Quitar ':'Dar ')+que;b.hidden=false};pinta();
    b.onclick=async()=>{b.disabled=true;try{con=new Set((await api('/acceso',{pid,dar:!con.has(pid)})).con);pinta();m.textContent=con.has(pid)?dado:quitado}catch(e){m.textContent=e.message}b.disabled=false}}}
// Cuánta gente ha probado cada demo (Pedro, 23/12). Si el servidor no responde, no sale.
async function panelDemos(){let r;try{r=await window.MonkeyMazos('/demos')}catch(e){return}const el=document.getElementById('panDemos');
  const n=document.getElementById('panDemosHoy');if(n)n.textContent=r.test.hoy+r.monkey.hoy;
  el.innerHTML=`<h3>Demos<small>Personas que las han probado</small></h3><div class="pf-lista">${[['Test',r.test],['Monkey',r.monkey]].map(([n,x])=>`<div>${n}<span>${x.n}${x.hoy?` (${x.hoy} hoy por primera vez)`:''}</span></div>`).join('')}</div>`}
// Quién ha llegado cerca del tope diario de tarjetas o preguntas 3 días o más de los últimos 14 (25/12): puede estar llevándoselas, o estudiar mucho.
async function panelTopes(L){let r;try{r=(await window.MonkeyMazos('/descargas')).lista}catch(e){return}const el=document.getElementById('panTopes');if(!el)return;
  const A=r.filter(x=>x.mazos+x.test>=3);
  el.innerHTML=A.length?`<h3>Cerca del tope diario<small>Días, de 14</small></h3><div class="pf-lista">${A.map(x=>`<div>${esc((L.find(p=>p.pid===x.pid)||{}).n||x.pid)}<span>${[x.mazos&&'Tarjetas '+x.mazos,x.test&&'Test '+x.test].filter(Boolean).join(' · ')}</span></div>`).join('')}</div>`:''}
// Juego limpio (31/12): señales de trampas en Hoy y en el último Open. Es para mirar, no una prueba: aquí no se expulsa a nadie.
async function panelLimpio(){let r;try{r=await servidorApi('/limpio',null,'')}catch(e){return}const el=document.getElementById('panLimpio');if(!el)return;
  const parte=(t,L,no)=>`<p><b>${t}</b></p>${L.length?L.map(x=>`<p>${esc(x.nombre)}<br>${x.por.map(esc).join('<br>')}</p>`).join(''):`<p>${no}</p>`}`;
  if(!r.hoy.length&&!r.open.length)return;
  el.innerHTML=`<h3>Juego limpio<small>Para mirar, no es una prueba</small></h3><div class="pan-v">${parte('Hoy, últimos 28 días',r.hoy,'Nada raro.')}${r.fecha?parte(`Open del ${+r.fecha.slice(8)}/${+r.fecha.slice(5,7)}`,r.open,'Nada raro.'):''}</div>`}
// De qué cuenta salió un texto copiado de los mazos (30/12): solo viajan las marcas, no el texto.
function panelCopia(L){const c=document.getElementById('panCopia'),r=document.getElementById('panCopiaR');if(!c)return;
  c.oninput=async()=>{const t=c.value;if(!t.trim()){r.textContent='';return}const M=[...new Set(t.match(/[\u200c\u200d\u2060]{16}/g)||[])].slice(0,60);
    if(!M.length){r.textContent='Este texto no lleva ninguna marca.';return}r.textContent='Buscando…';
    try{const {pids}=await window.MonkeyMazos('/marca',{t:M.join(' ')});if(c.value!==t)return;r.textContent=pids.length?'Salió de la cuenta de: '+pids.map(p=>(L.find(x=>x.pid===p)||{}).n||p).join(', '):'Lleva marca, pero no es de ninguna cuenta con los mazos.'}catch(e){if(c.value===t)r.textContent=e.message}}}
// De dónde llega la gente nueva de las últimas 8 semanas y hasta dónde sigue. «Vuelven», sobre los que llegaron hace 14 días o más: los demás aún están a tiempo.
async function panelCanales(){let r;try{r=(await servidorApi('/canal',null,'')).lista}catch(e){return}const el=document.getElementById('panCanales');if(!el||!r.length)return;
  const N={directo:'Directo',invita:'Enlaces de invitar',otro:'Otro',wa:'WhatsApp',tg:'Telegram',ig:'Instagram',tt:'TikTok',ca:'Cartel',ac:'Academia',fi:'Físicas',te:'Temario',go:'Buscadores'},nom=d=>(N[d]||N[d.slice(0,2)]||d)+(/\d/.test(d)?' '+d.slice(2):'');
  el.innerHTML=`<h3>De dónde llegan<small>Gente nueva, 8 semanas</small></h3><div class="pan-v">${r.map(x=>`<p><b>${esc(nom(x.de))}: ${x.llega}</b><br>${x.responde} responden, ${x.cuenta} crean cuenta${x.antes?`, vuelven ${x.vuelve} de ${x.antes}`:''}</p>`).join('')}</div>`}
function panelAdmin(L,st){
  const now=madrid(),today=now.key,m=monday(today),wk=weekDays(m);
  const open=dow(today)!==0&&hasDay(today)?hrs(today).filter(h=>abre(h)<=now.hour).length:0;
  const answered=e=>Object.keys((e.daily||{})[today]||{}).length;
  const last=e=>Object.keys(e.daily||{}).filter(k=>/^202\d-\d\d-\d\d$/.test(k)&&Object.keys(e.daily[k]||{}).length).sort().pop();
  const hoy=L.filter(r=>answered(r.e)>0).length;
  const Q=Object.entries(st).map(([id,s])=>({q:byId(+id),...s,n:s.o+s.x+s.b})).filter(r=>r.q&&r.n>=2);
  const tot=Q.reduce((t,r)=>({o:t.o+r.o,n:t.n+r.n}),{o:0,n:0});
  const pct=o=>`${Math.round(o*100)} %`,tono=v=>v<.55?'var(--kol)':v<.7?'var(--wal)':'var(--okl)',barra=(v,c)=>`<span class="pbar"><i style="width:${Math.min(100,Math.round(v*100))}%;background:${c}"></i></span>`;
  const act=L.map(r=>{const a=answered(r.e);let x='';
    if(open&&a)x=barra(a/open,a>=open?'var(--okl)':a>=open/2?'var(--wal)':'var(--kol)')+`<b>${a}/${open}</b>`;
    else if(open){const lk=last(r.e);let n=0;if(lk)for(let t=parse(lk)+864e5;t<parse(today);t+=864e5){const k=keyOf(t);if(dow(k)!==0&&hasDay(k))n++}
      x=`<small>${lk?(n?`Sin entrar, ${n} día${n>1?'s':''}`:'Sin entrar hoy'):'Nunca ha respondido'}</small>`}
    return [a,`<details name="persona" data-p="${esc(r.pid)}"><summary>${cara(r.pid,r.n)}<span class="pn">${esc(r.n)}</span>${x}</summary><div class="pcu">
      <form class="ppin"><input inputmode="numeric" maxlength="4" autocomplete="off" placeholder="PIN nuevo" aria-label="PIN nuevo de ${esc(r.n)}"><button class="ares">Restablecer PIN</button></form>
      <p class="note">Conserva todo su progreso. Después debe cambiarlo en su Perfil.</p>
      ${r.pid!==h.PID?`<button type="button" class="amz" hidden></button><button type="button" class="ats" hidden></button><button type="button" class="aex">Expulsar</button><p class="note">Sale del ranking y se bloquean su perfil y sus dispositivos. Se puede deshacer.</p>`:''}<p class="note">Si pide borrar sus datos, su pid es <code style="user-select:all">${esc(r.pid)}</code>.</p><p class="pmsg" role="status"></p></div></details>`]}).sort((a,b)=>b[0]-a[0]).map(x=>x[1]).join('');
  const fail=Q.slice().sort((a,b)=>a.o/a.n-b.o/b.n||b.n-a.n).slice(0,5).filter(r=>r.o/r.n<0.7);
  const failH=fail.map(r=>{const e=Object.entries(r.w).sort((a,b)=>b[1]-a[1])[0];
    return `<details><summary><b class="ppc">${pct(r.o/r.n)}</b><span class="pq">${esc(r.q.q)}<small>${esc(r.q.t)}</small></span></summary><div class="pcu">
    ${qimg(r.q)}<p class="note">Pregunta ${r.q.id}. Aciertan ${r.o} de ${r.n}, fallan ${r.x} y en blanco ${r.b}.</p><p class="note" style="color:var(--okt)">Correcta: ${esc(r.q.o[r.q.c])}</p>${e?`<p class="note" style="color:var(--kot)">Error más repetido (${e[1]}): ${esc(OT(r.q,+e[0])||'')}</p>`:''}</div></details>`}).join('');
  const T={};for(const r of Q){const t=T[r.q.t]=T[r.q.t]||{o:0,n:0};t.o+=r.o;t.n+=r.n}
  const temasH=Object.entries(T).map(([k,t])=>[k,t.o/t.n]).sort((a,b)=>a[1]-b[1]).map(([k,v])=>`<div class="ptm"><span>${esc(k)}</span>${barra(v,tono(v))}<b>${pct(v)}</b></div>`).join('');
  const C={chu:0,esc:0,f50:0},inW=k=>k>=m&&k<=wk[5];
  for(const r of L)for(const id in r.e.gasto||{}){const t=r.e.gasto[id];if(!(t in C))continue;const ms=+id.split('-')[1],k=t==='chu'?ms>0&&ms<4e12?keyOf(ms+36e5):'':id.split('-').slice(1,4).join('-');if(inW(k))C[t]++}
  return {hoy:open?`${hoy}<i>/${L.length}</i>`:'—',
  personas:`${act?`<div class="plis">${act}</div>`:'<p class="note">Todavía no hay participantes. Aparecen cuando entran en la web.</p>'}`,
  preguntas:`<h3>Más falladas<small>Esta semana</small></h3>${failH?`<div class="plis">${failH}</div>`:'<p class="note">Ninguna baja del 70 % de acierto, o aún hay pocas respuestas.</p>'}
  <h3>Aciertos por tema${tot.n?`<small>Media del grupo: ${pct(tot.o/tot.n)}</small>`:''}</h3>${temasH||'<p class="note">Todavía no hay respuestas esta semana.</p>'}
  <h3>Comodines<small>Esta semana</small></h3><div class="pf-lista"><div>Chulitos lanzados<span>${C.chu}</span></div><div>Escudos usados<span>${C.esc}</span></div><div>50/50 usados<span>${C.f50}</span></div></div>`};
}
// Preguntas de la Comunidad que alguien ha denunciado: siguen a la vista hasta que el administrador decide.
async function panelDenuncias(){const c=document.getElementById('comDen');if(!c)return;let L;try{L=(await Promise.all([false,true].map(bcm=>comApi('/denuncias',null,bcm).then(r=>r.denuncias.map(p=>({...p,bcm})))))).flat()}catch(e){c.innerHTML=`<h3>Denuncias</h3><p class="note">${esc(e.message)}</p>`;return}
  const pinta=()=>{pide('den',L.length&&`${L.length} ${L.length>1?'preguntas denunciadas':'pregunta denunciada'}`,'preguntas');const t=app.querySelector('.pan [data-s="preguntas"]');if(t)t.textContent=L.length?`Preguntas (${L.length})`:'Preguntas';
    c.innerHTML=L.length?`<h3>Denunciadas en la Comunidad</h3><div class="plis">${L.map(p=>`<details data-id="${p.id}"${p.bcm?' data-bcm':''}><summary><b class="ppc">${p.motivos.length}</b><span class="pq">${esc(p.q)}<small>${esc(p.n||'Alguien')}, ${esc([...new Set(p.motivos)].join(', ').toLowerCase())}</small></span></summary><div class="pcu">${p.o.map((o,i)=>`<p class="note"${i===p.c?' style="color:var(--okt)"':''}>${i===p.c?'Correcta: ':''}${esc(o)}</p>`).join('')}<p class="note">Por qué: ${esc(p.porque)}</p>${p.ojo?`<p class="note">Ojo: ${esc(p.ojo)}</p>`:''}<button type="button" class="aex" data-d="borrar">Borrar pregunta</button><button type="button" class="area" data-d="descartar">Está bien, quitar denuncias</button><p class="pmsg" role="status"></p></div></details>`).join('')}</div>`:'';
    c.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{const d=b.closest('details'),id=+d.dataset.id;
      if(b.dataset.d==='borrar'&&!b.dataset.ok){b.dataset.ok=1;b.textContent='¿Seguro? Pulsa otra vez';b.classList.add('warn');setTimeout(()=>{if(b.isConnected){delete b.dataset.ok;b.textContent='Borrar pregunta';b.classList.remove('warn')}},4000);return}
      b.disabled=true;try{const bcm='bcm' in d.dataset;await comApi('/'+b.dataset.d,{id},bcm);L=L.filter(x=>x.id!==id||x.bcm!==bcm);COM.t=0;pinta()}catch(e){b.disabled=false;d.querySelector('.pmsg').textContent=e.message}})};pinta()}
const ADMC={},PAN_CAB='<div class="pan-cab"><a class="vuelve" href="#perfil" aria-label="Volver a Perfil"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a><h2>Panel</h2></div>';
async function admin(msg){
  window.scrollTo(0,0);
  if(!h.FS){app.innerHTML='<p class="empty">Conectando con la base de datos… vuelve a intentarlo en unos segundos.</p>';return}
  const {fs,db,uid}=h.FS;
  // Las cuatro lecturas a la vez (antes, una detrás de otra). Cada una se espera donde se usa, con su propio aviso si falla.
  // 18/12: las listas enteras (~140 lecturas) se reusan 10 min; tras expulsar, readmitir o cambiar un PIN (llega msg) se vuelven a leer.
  // 18/12 (tarde): `copias` ya no se lee entera cada vez: la primera vez (y cada 6 h, o tras expulsar/readmitir) sí; después solo las que
  // han cambiado (`actualizado`, con 10 min de margen por relojes distintos). `ranking` casi no cambia: se reusa 1 h.
  const lee=(k,f,ms=6e5)=>{const c=ADMC[k];if(!msg&&c&&Date.now()-c.t<ms)return c.p;const p=f();ADMC[k]={t:Date.now(),p};p.catch(()=>{delete ADMC[k]});return p};
  const copias=async()=>{const c=ADMC.cop,ahora=Date.now();
    if(msg||!c||ahora-c.full>216e5){const qs=await fs.getDocs(fs.collection(db,'copias'));ADMC.cop={m:new Map(qs.docs.map(d=>[d.id,d.data()])),full:ahora,t:ahora};return ADMC.cop.m}
    if(ahora-c.t>6e4){const qs=await fs.getDocs(fs.query(fs.collection(db,'copias'),fs.where('actualizado','>',c.t-6e5)));for(const d of qs.docs)c.m.set(d.id,d.data());c.t=ahora}
    return c.m};
  const pedir=()=>{const L={st:traeResumen(monday(madrid().key),1),copias:copias(),ranking:lee('ranking',()=>fs.getDocs(fs.collection(db,'ranking')),36e5),rk:fs.getDoc(rkRef()),bloq:lee('bloq',()=>fs.getDocs(fs.collection(db,'bloqueados')))};for(const x of Object.values(L))x.catch(()=>{});return L};
  // 25/12: en el dispositivo que ya puso el código, lo último visto sale al tocar y se lee a la vez que se comprueba. Antes se esperaba a la comprobación con el Perfil delante, como si no se hubiera tocado.
  const suyo=esAdmin();let pide=suyo?pedir():null;if(suyo&&!msg){if(ADMC.visto?.de===admTag())pintaPanel(...ADMC.visto.a);else app.innerHTML=`<div class="pan">${PAN_CAB}</div>`+esq('Cargando panel…')}
  let ok=false;try{const d=await fs.getDoc(fs.doc(db,'admins',uid));ok=d.exists()&&(!d.data().pid||d.data().pid===h.PID)}catch(e){}
  lsSet('adm-si',ok?admTag():'');adminTab();
  // 11/12: si mientras se leía la base de datos se cambió de pestaña, no se pinta el panel encima
  if(location.hash!=='#admin')return;
  if(!ok&&!msg)try{if((await fs.getDoc(fs.doc(db,'admins',uid))).exists()){if(location.hash!=='#admin')return;app.innerHTML='<p class="empty">Este panel es solo para el administrador.</p>';return}}catch(e){}
  if(!ok){
    app.innerHTML=`<h2 style="font-size:19px;text-align:center;margin:0 0 12px">Administración</h2>
    <p class="note" style="text-align:center">Escribe el código de administrador.</p>
    <input id="acode" type="password" aria-label="Código de administrador" autocomplete="off" style="width:100%;margin:8px 0">
    <button class="go" id="aok" style="font-size:17px;padding:10px">Entrar</button><p class="note" id="aerr" style="color:var(--kot)">${msg||''}</p>`;
    document.getElementById('aok').onclick=async()=>{const c=document.getElementById('acode').value.trim();
      try{await fs.setDoc(fs.doc(db,'admins',uid),{code:c,t:Date.now(),pid:h.PID,nombre:h.NAME.slice(0,30)});admin()}catch(e){document.getElementById('aerr').textContent='Código incorrecto.'}};
    return;
  }
  pide||=pedir();if(!suyo)app.innerHTML=esq('Cargando panel…');
  let L=[],R=[];try{L=[...(await pide.copias)].map(([pid,d])=>({pid,n:String(d.nombre||'(sin nombre)').slice(0,30),e:d.estado&&typeof d.estado==='object'?d.estado:{}}))   /* lo escribe cada persona: con un nombre que no fuera texto no salía nadie */.sort((a,b)=>a.n.localeCompare(b.n,'es'))}
  catch(e){if(location.hash!=='#admin')return;if(!msg&&app.querySelector('.pan>section'))return aviso('No se ha podido poner al día el Panel.');app.innerHTML='<p class="empty">No se ha podido cargar la lista. Revisa que las reglas nuevas estén publicadas.</p>';return}
  try{R=(await pide.ranking).docs.map(d=>({...Ranking.fila(d.id,d.data()),n:String(d.data().nombre||'')}))}catch(e){}
  // Pasa al documento único del ranking a quien todavía no esté (solo lo hace el administrador).
  try{const ag=await pide.rk,live=rkFromAgg(ag),have=new Set(live.map(x=>x.id)),add={};for(const r of R){if(!have.has(r.id)&&r.n)add[r.id]={nombre:r.n,weeks:RANKING.recortar(r.w)}}if(Object.keys(add).length)await fs.setDoc(rkRef(),{p:add},{merge:true})}catch(e){}
  let st={};try{st=await pide.st}catch(e){}
  let BQ=[];try{BQ=(await pide.bloq).docs.map(d=>({pid:d.id,n:d.data().nombre||'(sin nombre)',k:(d.data().uids||[]).length}))}catch(e){}
  const bq=new Set(BQ.map(x=>x.pid));L=L.filter(r=>!bq.has(r.pid));
  if(location.hash!=='#admin')return;
  // Lo nuevo no se pinta encima de una ficha abierta: sale al volver a entrar.
  const era=ADMC.visto?.de===admTag()&&app.querySelector('.pan>section');ADMC.visto={de:admTag(),a:[L,st,BQ]};if(!msg&&era&&(app.querySelector('.pan details[open]')||JSON.stringify(panelAdmin(L,st))+BQ.length===pintaPanel.de))return;
  pintaPanel(L,st,BQ,msg);
}
// Dónde está alojada cada cosa (Pedro, 19/12). Texto fijo: si cambia la infraestructura, cambiarlo aquí.
const SERVICIOS=`<h3>Dónde está cada cosa<small>Al 19/12/2026</small></h3>
  <p class="note">El usuario abre la web en Cloudflare, entra con Firebase y estudia contra el servidor de Cloudflare. GitHub no atiende a nadie: guarda el código, publica y manda los avisos.</p>
  <svg class="pinfra" viewBox="0 0 360 548" role="img" aria-label="Esquema: el usuario abre la web y estudia en Cloudflare, entra con Firebase y guarda copias en Google Drive; GitHub publica" style="display:block;width:100%;max-width:480px;margin:4px auto 20px;font-size:11px">
  <defs><marker id="pinfra-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--mut)"/></marker></defs>
  <g fill="none" stroke="var(--mut)" stroke-width="1.25"><path d="M24 56V346"/><path d="M24 150H40" marker-end="url(#pinfra-a)"/><path d="M24 262H40" marker-end="url(#pinfra-a)"/><path d="M24 346H40" marker-end="url(#pinfra-a)"/></g>
  <rect x="8" y="8" width="200" height="48" rx="8" fill="var(--surf)" stroke="var(--line)" stroke-width="1.25"/><text x="20" y="28" font-size="12.5" font-weight="600" fill="var(--ink)">Usuario</text><text x="20" y="45" fill="var(--mut)">Navegador con copia local</text>
  <rect x="40" y="80" width="312" height="122" rx="8" fill="var(--card)" stroke="var(--line)" stroke-width="1.25"/><text x="52" y="100" font-size="12.5" font-weight="600" fill="var(--ink)">Cloudflare</text>
  <rect x="52" y="110" width="140" height="80" rx="8" fill="var(--surf)" stroke="var(--line)" stroke-width="1.25"/><text x="62" y="130" font-size="12" font-weight="600" fill="var(--ink)">test-bombero-web</text><text x="62" y="146" fill="var(--mut)">Páginas, código,</text><text x="62" y="162" fill="var(--mut)">temario y mazos</text>
  <rect x="200" y="110" width="140" height="80" rx="8" fill="var(--surf)" stroke="var(--nvac)" stroke-width="2"/><text x="210" y="130" font-size="12" font-weight="600" fill="var(--ink)">test-bombero-api</text><text x="210" y="146" fill="var(--ink)">Base de datos D1</text><text x="210" y="162" fill="var(--ink)">Monkey, Test,</text><text x="210" y="178" fill="var(--ink)">Comunidad y muro</text>
  <rect x="40" y="222" width="312" height="80" rx="8" fill="var(--surf)" stroke="var(--line)" stroke-width="1.25"/><text x="52" y="242" font-size="12.5" font-weight="600" fill="var(--ink)">Firebase</text><text x="52" y="258" fill="var(--mut)">Entrada con Google o PIN, perfiles y ranking</text><text x="52" y="274" fill="var(--mut)">Preguntas del día, Territorio y mensajes</text><text x="52" y="290" fill="var(--mut)">Avisos al móvil</text>
  <rect x="40" y="322" width="312" height="48" rx="8" fill="var(--surf)" stroke="var(--line)" stroke-width="1.25"/><text x="52" y="342" font-size="12.5" font-weight="600" fill="var(--ink)">Google Drive</text><text x="52" y="358" fill="var(--mut)">Copias manuales de Monkey</text>
  <rect x="8" y="398" width="344" height="142" rx="8" fill="var(--card)" stroke="var(--line)" stroke-width="1.25"/><text x="20" y="418" font-size="12.5" font-weight="600" fill="var(--ink)">GitHub</text><text x="340" y="418" text-anchor="end" fill="var(--mut)">publica; no atiende a usuarios</text>
  <rect x="20" y="428" width="152" height="48" rx="8" fill="var(--surf)" stroke="var(--line)" stroke-width="1.25"/><text x="30" y="447" font-size="12" font-weight="600" fill="var(--ink)">Repo público</text><text x="30" y="464" fill="var(--mut)">Web y servidor</text>
  <rect x="188" y="428" width="152" height="48" rx="8" fill="var(--surf)" stroke="var(--line)" stroke-width="1.25"/><text x="198" y="447" font-size="12" font-weight="600" fill="var(--ink)">Repo privado</text><text x="198" y="464" fill="var(--mut)">Preguntas y tandas</text>
  <rect x="20" y="484" width="152" height="48" rx="8" fill="var(--surf)" stroke="var(--line)" stroke-width="1.25"/><text x="30" y="503" font-size="12" font-weight="600" fill="var(--ink)">Actions</text><text x="30" y="520" fill="var(--mut)">Publica, prueba, avisa</text>
  <rect x="188" y="484" width="152" height="48" rx="8" fill="var(--surf)" stroke="var(--line)" stroke-width="1.25"/><text x="198" y="503" font-size="12" font-weight="600" fill="var(--ink)">Pages</text><text x="198" y="520" fill="var(--mut)">Dirección antigua</text>
  </svg>
  <h3>Dominio y correo<small>DonDominio</small></h3>
  <p class="note">mefollolaviga.es está comprado en DonDominio y vence el 24/12/2027; mefolloalbarbas.es, que solo manda a la nueva, el 18/12/2027 (las dos con renovación en manual). Cloudflare gestiona los DNS y reenvía hola@mefollolaviga.es a tu Gmail (solo recibe).</p>
  <h3>Web<small>Cloudflare</small></h3>
  <p class="note">Worker <code>test-bombero-web</code>: páginas, código, imágenes, temario y mazos cifrados. Se publica sola al subir a <code>main</code>. También pasa a Firebase la entrada con Google, para que salga tu dominio.</p>
  <h3>Servidor<small>Cloudflare</small></h3>
  <p class="note">Worker <code>test-bombero-api</code> y base de datos D1: sincronización de Monkey, Test, Comunidad, muro y los datos del Profesor IA. Gratis hasta 100.000 filas escritas al día (unas 350–400 personas estudiando el mismo día).</p>
  <h3>Cuentas<small>Firebase</small></h3>
  <p class="note">Plan Blaze con alerta de 10 €. Entrada con Google o nombre + PIN; perfiles, preguntas del día, ranking, Territorio, mensajes y sabotajes; una parte de Monkey que se quitará; avisos al móvil. Es lo primero que se llena al crecer.</p>
  <h3>Código<small>GitHub</small></h3>
  <p class="note">Repo público <code>test-bombero</code>: web y servidor. Repo privado <code>test-bombero-datos</code>: preguntas, plan y tandas. Actions publica, pasa las pruebas, manda los avisos y hace la copia de los domingos. Pages es la dirección vieja, que solo hace de puente.</p>
  <h3>Fuera de los servidores</h3>
  <p class="note">Cada navegador guarda su copia de Monkey, los ajustes y lo que aún no ha subido. Las copias manuales de Monkey van al Google Drive de cada uno.</p>`;
function pintaPanel(L,st,BQ,msg){
  const P=panelAdmin(L,st);pintaPanel.de=JSON.stringify(P)+BQ.length;
  P.personas+=BQ.length?`<h3>Expulsados</h3><div class="plis">${BQ.map(r=>`<div class="pfu">${cara(r.pid,r.n)}<span class="pn">${esc(r.n)}<small>${r.k} ${r.k===1?'dispositivo':'dispositivos'}</small></span><button type="button" class="area" data-p="${esc(r.pid)}">Readmitir</button></div>`).join('')}</div>`:'';
  P.personas=`<input type="search" id="panBusca" class="pan-busca" placeholder="Buscar" aria-label="Buscar persona" autocomplete="off" value="${esc(BUSCA)}"><div class="pf-tema" id="panSolo" role="group" aria-label="Quién">${[[false,'Todos'],[true,'Pagan']].map(([k,n])=>`<button type="button" data-v="${+k}" aria-pressed="${k===SOLO}">${n}</button>`).join('')}</div>`+P.personas;
  P.mando=`<div class="pan-cifras">${[['panPagan','Pagan','—'],['panHoy','Han entrado hoy',P.hoy],['panDemosHoy','Demos nuevas hoy','—']].map(([id,n,v])=>`<p><b id="${id}">${v}</b>${n}</p>`).join('')}</div>
  <div id="panOjo" class="pf-lista"></div><div id="panLimpio"></div><div id="panTopes"></div><div id="panCanales"></div><div id="panDemos"></div>`;
  P.sistema=`<div class="pf-lista"><button type="button" id="avista">Resumen del lunes<span>Vista previa</span></button></div>
  <h3>De quién es una copia</h3><textarea id="panCopia" class="pan-busca" rows="2" aria-label="Texto de la tarjeta copiada" placeholder="Pega el texto de la tarjeta"></textarea><p class="note" id="panCopiaR" role="status"></p>
  <details class="pan-mas"><summary>Consumo de Firebase</summary><p class="note">Lo pedido desde este dispositivo. El total está en la consola de Firebase: Firestore, Uso.</p>${fsUseHTML()}</details>
  <details class="pan-mas"><summary>Dónde está cada cosa</summary>${SERVICIOS}</details>`;
  P.preguntas=`<div id="comDen"></div>`+P.preguntas;P.hacienda='';   // está en su página: #hacienda
  const ap=[['mando','Mando'],['personas','Personas'],['preguntas','Preguntas'],['hacienda','Hacienda'],['sistema','Sistema']];
  app.innerHTML=`<div class="pan">${PAN_CAB}<div class="pf-tema" role="group" aria-label="Apartado">${ap.map(([k,n])=>`<button type="button" data-s="${k}" aria-pressed="${k===PANEL}">${n}</button>`).join('')}</div>
  <p class="pmsg ok" id="amsg" role="status">${esc(msg||'')}</p>${ap.map(([k])=>`<section data-s="${k}"${k===PANEL?'':' hidden'}>${P[k]}</section>`).join('')}</div>`;
  for(const b of app.querySelectorAll('.pan>.pf-tema button'))b.onclick=()=>{if(b.dataset.s==='hacienda')return go('hacienda');PANEL=b.dataset.s;for(const x of app.querySelectorAll('.pan [data-s]'))if(x.tagName==='SECTION')x.hidden=x.dataset.s!==PANEL;entra(app.querySelector('.pan>section:not([hidden])'),0,8);elige(b.parentElement.children,b);document.getElementById('amsg').textContent=''};
  panelDenuncias();panelAccesos('amz',window.MonkeyMazos,'los mazos','Le saldrán en Monkey a partir de mañana. Para tenerlos ya: Sincronización y copias → «Sincronizar ahora».','Dejará de ver los mazos al abrir Monkey con conexión. Su progreso se guarda.');panelAccesos('ats',testApi,'acceso a Test','Le saldrá la pestaña al abrir la web, mañana como muy tarde.','Dejará de verla mañana como muy tarde.');
  panelLimpio();panelCanales();panelDemos();panelTopes(L);panelCopia(L);panelPagan();
  document.getElementById('panBusca').oninput=e=>{BUSCA=e.target.value;filtra()};filtra();
  for(const b of app.querySelectorAll('#panSolo button'))b.onclick=()=>{SOLO=!!+b.dataset.v;elige(b.parentElement.children,b);filtra()};
  const av=document.getElementById('avista');if(av)av.onclick=()=>weeklyPopup(true);
  const nom=p=>(L.find(r=>r.pid===p)||BQ.find(r=>r.pid===p)||{}).n||'';
  const ficha=el=>el.closest('details'),quien=el=>L.find(x=>x.pid===ficha(el).dataset.p);
  app.querySelectorAll('.aex').forEach(b=>b.onclick=async()=>{const r=quien(b);
    if(!b.dataset.ok){b.dataset.ok=1;b.textContent='¿Seguro? Pulsa otra vez';b.classList.add('warn');setTimeout(()=>{if(b.isConnected){delete b.dataset.ok;b.textContent='Expulsar';b.classList.remove('warn')}},4000);return}
    b.disabled=true;b.textContent='Expulsando…';
    try{const n=await expulsar(r);admin(`${r.n} ha sido expulsado (${n} ${n===1?'dispositivo bloqueado':'dispositivos bloqueados'}).`)}catch(e){b.disabled=false;b.textContent='Expulsar';ficha(b).querySelector('.pmsg').textContent='No se ha podido expulsar. Revisa que las reglas nuevas estén publicadas.'}});
  app.querySelectorAll('.area').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await readmitir(b.dataset.p);admin(`${nom(b.dataset.p)} vuelve a tener acceso, con su progreso intacto.`)}catch(e){b.disabled=false;aviso('No se ha podido readmitir.')}});
  app.querySelectorAll('.ppin').forEach(f=>f.onsubmit=async ev=>{ev.preventDefault();
    const r=quien(f),pin=f.querySelector('input').value.trim(),m=ficha(f).querySelector('.pmsg');
    if(!/^\d{4}$/.test(pin)){m.textContent='El PIN debe tener 4 cifras.';return}
    const e=await CUENTA.restablecer(r.pid,r.n,pin);if(e){m.textContent=e;return}
    admin(protObligado()?`Listo: durante 24 horas, ${r.n} puede pulsar «Entrar con Google», «Ya tenía perfil» y poner su nombre y el PIN ${pin}.`:`Listo: ${r.n} ya puede entrar con su nombre y el PIN ${pin}.`);
  });
}
return {abre:admin};}
