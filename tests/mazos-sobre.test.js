import test from 'node:test';import assert from 'node:assert/strict';
import {publica,cierra,abre} from '../scripts/mazos-sobre.mjs';
test('los mazos de la Comunidad se cierran sin MAZOS_CLAVE y solo se abren con ella',()=>{
  const d=Buffer.from('mazo de prueba'),s=cierra(publica('clave-a'),d);assert.deepEqual(abre('clave-a',s),d);assert.ok(!s.includes(d));
  assert.throws(()=>abre('clave-b',s));const mal=Buffer.from(s);mal[mal.length-1]^=1;assert.throws(()=>abre('clave-a',mal));});
test('los mazos, ni cifrados, están en este repo: se cifran y se abren en el privado',async()=>{
  const {execFileSync:x}=await import('node:child_process'),fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path'),raiz=new URL('../',import.meta.url).pathname;
  if(fs.existsSync(raiz+'.git'))assert.equal(x('git',['ls-files','temario/mazos/*.enc'],{cwd:raiz,encoding:'utf8'}),'');
  const t=fs.mkdtempSync(path.join(os.tmpdir(),'mz-')),web=t+'/web',env={...process.env,MAZOS_CLAVE:'prueba'};fs.mkdirSync(web+'/scripts',{recursive:true});fs.mkdirSync(web+'/.datos/mazos',{recursive:true});fs.copyFileSync(raiz+'scripts/temario.sh',web+'/scripts/temario.sh');
  const sh=(...a)=>x('sh',['scripts/temario.sh',...a],{cwd:web,env,encoding:'utf8',stdio:'pipe'});
  assert.throws(()=>sh('mazos',t+'/nada'),'sin mazos se para: no se publica un servidor vacío');
  fs.writeFileSync(t+'/Uno α.apkg','hola');sh('mazo',t+'/Uno α.apkg');assert.ok(fs.existsSync(web+'/.datos/mazos/Uno α.apkg.enc'));sh('mazos',t+'/sale');assert.equal(fs.readFileSync(t+'/sale/Uno α.apkg','utf8'),'hola');fs.rmSync(t,{recursive:true});
});
