import test from 'node:test';import assert from 'node:assert/strict';
import {zipStore,readZip,crc32} from '../monkey/zip-reader.js';
import {deflateRawSync} from 'node:zlib';
test('CRC32 estándar',()=>assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926));
test('ZIP STORE roundtrip',async()=>{const b=zipStore([['a.txt',new TextEncoder().encode('hola')],['folder/b.txt',new TextEncoder().encode('mundo')]]);const z=await readZip(b);assert.equal(new TextDecoder().decode(await z.get('a.txt')),'hola');assert.equal(new TextDecoder().decode(await z.get('folder/b.txt')),'mundo');});
function deflatedZip(name,data){const enc=new TextEncoder(),n=enc.encode(name),compressed=deflateRawSync(data),crc=crc32(data),local=new Uint8Array(30+n.length),lv=new DataView(local.buffer);lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x800,true);lv.setUint16(8,8,true);lv.setUint32(14,crc,true);lv.setUint32(18,compressed.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,n.length,true);local.set(n,30);const central=new Uint8Array(46+n.length),cv=new DataView(central.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint16(10,8,true);cv.setUint32(16,crc,true);cv.setUint32(20,compressed.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,n.length,true);central.set(n,46);const eocd=new Uint8Array(22),ev=new DataView(eocd.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,1,true);ev.setUint16(10,1,true);ev.setUint32(12,central.length,true);ev.setUint32(16,local.length+compressed.length,true);return new Blob([local,compressed,central,eocd]);}
test('ZIP DEFLATE roundtrip',async()=>{const data=new TextEncoder().encode('monkey '.repeat(100));const z=await readZip(deflatedZip('data.bin',data));assert.deepEqual(await z.get('data.bin'),data);});
test('ZIP traversal rejected',async()=>{const b=zipStore([['../escape.txt',new Uint8Array([1])]]);await assert.rejects(()=>readZip(b));});

test('CRC alterado rechazado',async()=>{const b=new Uint8Array(await zipStore([['a',new Uint8Array([1,2,3])]]).arrayBuffer());const v=new DataView(b.buffer);let p=-1;for(let i=0;i<b.length-4;i++)if(v.getUint32(i,true)===0x02014b50){p=i;break;}v.setUint32(p+16,0,true);await assert.rejects(async()=>{const z=await readZip(b);await z.get('a');},/CRC32/);});
test('entradas duplicadas rechazadas',async()=>{await assert.rejects(()=>readZip(zipStore([['a',new Uint8Array()],['a',new Uint8Array()]])),/duplicada/);});
test('cifrado ZIP rechazado',async()=>{const b=new Uint8Array(await zipStore([['a',new Uint8Array([1])]]).arrayBuffer());const v=new DataView(b.buffer);for(let i=0;i<b.length-4;i++)if(v.getUint32(i,true)===0x02014b50){v.setUint16(i+8,1,true);break;}await assert.rejects(()=>readZip(b),/cifrados/);});
test('ZIP multidisco rechazado',async()=>{const b=new Uint8Array(await zipStore([['a',new Uint8Array([1])]]).arrayBuffer());const v=new DataView(b.buffer);for(let i=b.length-22;i>=0;i--)if(v.getUint32(i,true)===0x06054b50){v.setUint16(i+4,1,true);break;}await assert.rejects(()=>readZip(b),/multidisco/);});
test('ZIP64 roundtrip: cabeceras locales, directorio central y fin de archivo',async()=>{const payload=new TextEncoder().encode('colección ZIP64 '.repeat(30));const blob=zipStore([['collection.bin',payload],['empty.bin',new Uint8Array()]],{forceZip64:true});const archive=await readZip(blob);assert.equal(archive.zip64,true);assert.deepEqual(await archive.get('collection.bin'),payload);assert.deepEqual(await archive.get('empty.bin'),new Uint8Array());});
test('ZIP64 multidisco rechazado',async()=>{const b=new Uint8Array(await zipStore([['a',new Uint8Array([1])]],{forceZip64:true}).arrayBuffer());const v=new DataView(b.buffer);let locator=-1;for(let i=0;i<b.length-20;i++)if(v.getUint32(i,true)===0x07064b50){locator=i;break;}assert.ok(locator>=0);v.setUint32(locator+16,2,true);await assert.rejects(()=>readZip(b),/multidisco/);});
test('ZIP64 sin localizador rechazado',async()=>{const b=new Uint8Array(await zipStore([['a',new Uint8Array([1])]],{forceZip64:true}).arrayBuffer());const v=new DataView(b.buffer);let eocd=-1;for(let i=b.length-22;i>=0;i--)if(v.getUint32(i,true)===0x06054b50){eocd=i;break;}v.setUint32(eocd+16,0xffffffff,true);b.fill(0,eocd-20,eocd);await assert.rejects(()=>readZip(b),/localizador ZIP64/);});
test('un paquete grande se lee por trozos y nunca se carga entero en memoria',async()=>{
  const payload=new Uint8Array(300_000);for(let i=0;i<payload.length;i++)payload[i]=(i*31+7)&255;
  const blob=zipStore([['collection.anki2',payload],['media',new Uint8Array([1,2,3])]]);
  const reads=[];const fake={size:blob.size,slice:(a,b)=>{reads.push([a,b]);const part=blob.slice(a,b);return {arrayBuffer:()=>part.arrayBuffer()};}};
  const z=await readZip(fake);
  assert.deepEqual(await z.get('collection.anki2'),payload);
  assert.ok(reads.length>=3,'se hacen varias lecturas');
  assert.ok(reads.every(([a,b])=>b-a<blob.size),'ninguna lectura pide el archivo completo');
  assert.ok(reads.some(([a,b])=>b-a<=65_557),'primero se lee solo el final para localizar el directorio');
});
