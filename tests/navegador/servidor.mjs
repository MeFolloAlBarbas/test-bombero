// El servidor de verdad (servidor/src) dentro de las pruebas del navegador: base de datos en memoria y el Firebase simulado de firebase.mjs. Lo que conteste mal, falla aquí.
import {baseDatos,firma,jwk} from '../servidor-prueba.js';import srv from '../../servidor/src/index.js';
const CAB={'access-control-allow-origin':'*','access-control-allow-headers':'*, authorization, content-type','access-control-allow-methods':'GET, POST'};
export function crearServidor(nube){
  const {sq,DB}=baseDatos(),env={DB,BCM_ABIERTA:'si'},S={sq,ahora:Date.now(),pedidas:[]},fetchReal=globalThis.fetch;
  globalThis.fetch=async(u,o)=>{const x=String(u?.url||u);if(x.includes('/jwk/'))return Response.json({keys:[jwk]});if(!x.includes('firestore.googleapis.com'))return fetchReal(u,o);
    const d=nube.D.get(decodeURIComponent(x.split('/documents/')[1]));return d?Response.json({fields:Object.fromEntries(Object.entries(d).filter(([,v])=>typeof v==='string').map(([k,v])=>[k,{stringValue:v}]))}):new Response('',{status:404});};
  S.pon=q=>sq.prepare('INSERT OR REPLACE INTO preguntas VALUES (?,?)').run(q.id,JSON.stringify(q));
  /** Contesta a una petición de la web. La sesión de mentira de firebase.mjs es el uid: aquí se firma. S.ahora: la hora del servidor. */
  S.atiende=async r=>{const q=r.request(),u=new URL(q.url());if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:CAB});
    const uid=(q.headers().authorization||'').replace('Bearer ',''),body=q.postData();if(body)S.pedidas.push([u.pathname,JSON.parse(body)]);
    const x=await srv.fetch(new Request('https://x'+u.pathname+u.search,{method:q.method(),headers:uid?{authorization:'Bearer '+await firma(uid,S.ahora)}:{},...(body&&{body})}),env,{waitUntil(){}},()=>S.ahora);
    return r.fulfill({status:x.status,body:await x.text(),contentType:'application/json',headers:CAB});};
  /** Lo de la Comunidad de Madrid de un dispositivo, a este servidor; lo demás sigue con lo simulado. */
  S.comunidad=g=>g.route('**/dia**',r=>{const q=r.request(),u=new URL(q.url());if(!u.hostname.endsWith('workers.dev'))return r.fallback();const b=q.postData();return (b?JSON.parse(b).opo:u.searchParams.get('opo'))==='bcm'?S.atiende(r):r.fallback();});
  return S;
}
