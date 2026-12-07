const CRC_TABLE=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
export function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=CRC_TABLE[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function u16(v,o){return v.getUint16(o,true)}function u32(v,o){return v.getUint32(o,true)}
function u64(v,o){const n=v.getBigUint64(o,true);if(n>BigInt(Number.MAX_SAFE_INTEGER))throw new Error('El ZIP64 contiene un desplazamiento o tamaño fuera del rango seguro del navegador.');return Number(n);}
function safeName(name){const n=name.replace(/\\/g,'/');const parts=n.replace(/\/$/,'').split('/');if(n.startsWith('/')||/^[a-zA-Z]:/.test(n)||parts.some(x=>x==='..'||x===''))throw new Error(`Ruta ZIP no segura: ${name}`);return n;}
async function inflateRaw(data,maxOutputSize){
  if(typeof DecompressionStream!=='undefined'){
    try{const ds=new DecompressionStream('deflate-raw'),w=ds.writable.getWriter();/* Escribir y leer a la vez: si se espera a write() antes de leer, Chrome se bloquea por contrapresión con salidas grandes. */const wp=w.write(data).then(()=>w.close());wp.catch(()=>{});const reader=ds.readable.getReader(),chunks=[];let total=0;while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>maxOutputSize){await reader.cancel();throw new Error('El contenido descomprimido supera el tamaño declarado.');}chunks.push(value);}await wp;const out=new Uint8Array(total);let p=0;for(const c of chunks){out.set(c,p);p+=c.length;}return out;}catch(e){if(typeof process==='undefined')throw e;}
  }
  if(typeof process!=='undefined'&&process.versions?.node){const {inflateRawSync}=await import('node:zlib');return new Uint8Array(inflateRawSync(data,{maxOutputLength:Math.max(1,maxOutputSize)}));}
  throw new Error('Este navegador no puede descomprimir este archivo ZIP.');
}
function parseExtra(view,start,length,need){
  const out={};let p=start,end=start+length;
  while(p+4<=end){const id=view.getUint16(p,true),n=view.getUint16(p+2,true);p+=4;if(p+n>end)throw new Error('Campo adicional ZIP truncado.');
    if(id===1){const v=new DataView(view.buffer,view.byteOffset+p,n);let q=0;
      if(need.uncompressed){if(q+8>n)throw new Error('Campo ZIP64 sin tamaño descomprimido.');out.uncompressed=u64(v,q);q+=8;}
      if(need.compressed){if(q+8>n)throw new Error('Campo ZIP64 sin tamaño comprimido.');out.compressed=u64(v,q);q+=8;}
      if(need.offset){if(q+8>n)throw new Error('Campo ZIP64 sin desplazamiento local.');out.offset=u64(v,q);q+=8;}
      if(need.disk){if(q+4>n)throw new Error('Campo ZIP64 sin número de disco.');out.disk=u32(v,q);q+=4;}
    }
    p+=n;
  }
  if(p!==end)throw new Error('Campo adicional ZIP mal formado.');return out;
}
// Un File/Blob grande se lee por trozos (solo el final y el directorio central al abrir, y cada
// entrada al pedirla). Así un .apkg de cientos de MB no obliga a tener el archivo entero en memoria.
// Un Uint8Array se usa tal cual (pruebas y copias de seguridad pequeñas).
function byteSource(input){
  if(input instanceof Uint8Array)return {size:input.length,read:async(o,n)=>input.subarray(o,Math.min(input.length,o+n))};
  if(input&&typeof input.slice==='function'&&typeof input.size==='number'){
    return {size:input.size,read:async(o,n)=>{if(o<0||n<0||o>=input.size)return new Uint8Array();const end=Math.min(input.size,o+n);return new Uint8Array(await input.slice(o,end).arrayBuffer());}};
  }
  throw new Error('El archivo ZIP no se puede leer.');
}
export async function readZip(input,{maxEntries=100000,maxTotalSize=2*1024**3,maxEntrySize=512*1024**2,maxRatio=2000}={}){
  const source=byteSource(input),fileSize=source.size;
  if(fileSize<22)throw new Error('El archivo no contiene un directorio ZIP válido.');
  // El comentario final del ZIP puede ocupar hasta 65.535 bytes: solo hace falta leer ese tramo.
  const tailStart=Math.max(0,fileSize-22-65535),tail=await source.read(tailStart,fileSize-tailStart),tailView=new DataView(tail.buffer,tail.byteOffset,tail.byteLength);
  let eocd=-1;for(let i=tail.length-22;i>=0;i--){if(u32(tailView,i)===0x06054b50){const comment=u16(tailView,i+20);if(i+22+comment<=tail.length){eocd=tailStart+i;break;}}}
  if(eocd<0)throw new Error('El archivo no contiene un directorio ZIP válido.');
  const endBytes=await source.read(eocd,22),eocdView=new DataView(endBytes.buffer,endBytes.byteOffset,endBytes.byteLength);
  const classicDisk=u16(eocdView,4),classicCdDisk=u16(eocdView,6),classicDiskCount=u16(eocdView,8),classicCount=u16(eocdView,10),classicCdSize=u32(eocdView,12),classicCdOffset=u32(eocdView,16),commentLength=u16(eocdView,20);
  if(eocd+22+commentLength>fileSize)throw new Error('Comentario ZIP truncado.');
  let count=classicCount,cdSize=classicCdSize,cdOffset=classicCdOffset,cdLimit=eocd,zip64=false;
  const needs64=classicDiskCount===0xffff||classicCount===0xffff||classicCdSize===0xffffffff||classicCdOffset===0xffffffff;
  if(needs64){
    const locator=eocd-20;if(locator<0)throw new Error('Falta el localizador ZIP64.');
    const loc=await source.read(locator,20),locView=new DataView(loc.buffer,loc.byteOffset,loc.byteLength);
    if(u32(locView,0)!==0x07064b50)throw new Error('Falta el localizador ZIP64.');
    const locatorDisk=u32(locView,4),zip64Offset=u64(locView,8),diskCount=u32(locView,16);
    if(locatorDisk!==0||diskCount!==1)throw new Error('Los ZIP64 multidisco no son compatibles.');
    if(zip64Offset+56>locator)throw new Error('Registro final ZIP64 inválido.');
    const rec=await source.read(zip64Offset,56),recView=new DataView(rec.buffer,rec.byteOffset,rec.byteLength);
    if(u32(recView,0)!==0x06064b50)throw new Error('Registro final ZIP64 inválido.');
    const recordSize=u64(recView,4);if(recordSize<44||zip64Offset+12+recordSize>locator)throw new Error('Registro final ZIP64 truncado.');
    const disk=u32(recView,16),cdDisk=u32(recView,20),onDisk=u64(recView,24),total=u64(recView,32);
    if(disk!==0||cdDisk!==0||onDisk!==total)throw new Error('Los ZIP64 multidisco no son compatibles.');
    count=total;cdSize=u64(recView,40);cdOffset=u64(recView,48);cdLimit=zip64Offset;zip64=true;
  }else if(classicDisk!==0||classicCdDisk!==0||classicDiskCount!==classicCount){throw new Error('Los ZIP multidisco no son compatibles.');}
  if(count>maxEntries||cdOffset+cdSize>cdLimit||cdOffset+cdSize>fileSize)throw new Error('El directorio ZIP excede los límites permitidos.');
  const cd=await source.read(cdOffset,cdSize),cdView=new DataView(cd.buffer,cd.byteOffset,cd.byteLength);
  let p=0,total=0;const entries=new Map();
  for(let n=0;n<count;n++){
    if(p+46>cd.length||u32(cdView,p)!==0x02014b50)throw new Error('Directorio ZIP dañado.');
    const flags=u16(cdView,p+8),method=u16(cdView,p+10),crc=u32(cdView,p+16),c32=u32(cdView,p+20),s32=u32(cdView,p+24),nl=u16(cdView,p+28),el=u16(cdView,p+30),cl=u16(cdView,p+32),diskStart=u16(cdView,p+34),local32=u32(cdView,p+42);
    const entryEnd=p+46+nl+el+cl;if(entryEnd>cd.length)throw new Error('Directorio ZIP truncado.');
    if(flags&(1|0x40|0x2000))throw new Error('No se admiten archivos ZIP cifrados.');
    if(method!==0&&method!==8)throw new Error(`Método de compresión ZIP no compatible: ${method}.`);
    const name=new TextDecoder('utf-8',{fatal:false}).decode(cd.subarray(p+46,p+46+nl));const key=safeName(name);
    if(entries.has(key))throw new Error(`Entrada duplicada en el ZIP: ${key}`);
    const extra=parseExtra(cdView,p+46+nl,el,{uncompressed:s32===0xffffffff,compressed:c32===0xffffffff,offset:local32===0xffffffff,disk:diskStart===0xffff});
    const size=s32===0xffffffff?extra.uncompressed:s32,compressed=c32===0xffffffff?extra.compressed:c32,local=local32===0xffffffff?extra.offset:local32,disk=diskStart===0xffff?extra.disk:diskStart;
    if(disk!==0)throw new Error('Los ZIP multidisco no son compatibles.');
    if(size===undefined||compressed===undefined||local===undefined)throw new Error('Entrada ZIP64 incompleta.');
    if(size>maxEntrySize)throw new Error(`El archivo interno ${key} supera el límite de tamaño.`);
    if(compressed===0?size>0:size/compressed>maxRatio)throw new Error(`Ratio de compresión sospechoso en ${key}.`);
    total+=size;if(!Number.isSafeInteger(total)||total>maxTotalSize)throw new Error('El contenido descomprimido supera el límite de seguridad.');
    if(local>=cdOffset)throw new Error(`Cabecera local fuera de la zona de datos: ${key}`);entries.set(key,{name:key,flags,method,crc,compressedSize:compressed,size,localOffset:local});p=entryEnd;
  }
  if(p!==cd.length)throw new Error('El directorio central ZIP no coincide con su tamaño declarado.');
  const archive={entries,uncompressedSize:total,zip64,async get(name){const e=entries.get(name);if(!e)return null;const o=e.localOffset;if(o+30>fileSize)throw new Error('Cabecera ZIP local dañada.');
    const head=await source.read(o,30),hv=new DataView(head.buffer,head.byteOffset,head.byteLength);if(u32(hv,0)!==0x04034b50)throw new Error('Cabecera ZIP local dañada.');
    const nl=u16(hv,26),el=u16(hv,28),start=o+30+nl+el,end=start+e.compressedSize;if(end>fileSize)throw new Error(`Entrada truncada: ${name}`);
    const names=await source.read(o+30,nl+el),localFlags=u16(hv,6),localMethod=u16(hv,8),localName=new TextDecoder('utf-8',{fatal:false}).decode(names.subarray(0,nl));
    if(localFlags!==e.flags||localMethod!==e.method||safeName(localName)!==name)throw new Error(`Cabecera local incoherente: ${name}`);
    if(end>cdOffset)throw new Error(`Entrada ZIP solapada con el directorio central: ${name}`);
    const raw=await source.read(start,e.compressedSize);const out=e.method===0?new Uint8Array(raw):await inflateRaw(raw,e.size);
    if(out.length!==e.size)throw new Error(`Tamaño incorrecto en ${name}`);if(crc32(out)!==e.crc)throw new Error(`CRC32 incorrecto en ${name}`);return out;}};
  return archive;
}
export function zipStore(entries,{forceZip64=false}={}){
  const enc=new TextEncoder(),locals=[],centrals=[];let offset=0;const U32=0xffffffff,U16=0xffff;
  for(const [name,value] of entries){
    const n=enc.encode(name),data=value instanceof Uint8Array?value:new Uint8Array(value),size=data.length,crc=crc32(data);if(n.length>U16)throw new Error('Nombre demasiado largo para ZIP.');
    const local64=forceZip64||size>=U32,localExtra=local64?new Uint8Array(20):new Uint8Array(0),local=new Uint8Array(30+n.length+localExtra.length),lv=new DataView(local.buffer);
    lv.setUint32(0,0x04034b50,true);lv.setUint16(4,local64?45:20,true);lv.setUint16(6,0x800,true);lv.setUint16(8,0,true);lv.setUint32(14,crc,true);lv.setUint32(18,local64?U32:size,true);lv.setUint32(22,local64?U32:size,true);lv.setUint16(26,n.length,true);lv.setUint16(28,localExtra.length,true);local.set(n,30);
    if(local64){const x=30+n.length,xv=new DataView(local.buffer);xv.setUint16(x,1,true);xv.setUint16(x+2,16,true);xv.setBigUint64(x+4,BigInt(size),true);xv.setBigUint64(x+12,BigInt(size),true);}locals.push(local,data);
    const offset64=forceZip64||offset>=U32,centralSize64=local64,extraLen=(centralSize64?20:0)+(offset64?12:0),c=new Uint8Array(46+n.length+extraLen),cv=new DataView(c.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,45,true);cv.setUint16(6,(local64||offset64)?45:20,true);cv.setUint16(8,0x800,true);cv.setUint16(10,0,true);cv.setUint32(16,crc,true);cv.setUint32(20,centralSize64?U32:size,true);cv.setUint32(24,centralSize64?U32:size,true);cv.setUint16(28,n.length,true);cv.setUint16(30,extraLen,true);cv.setUint32(42,offset64?U32:offset,true);c.set(n,46);
    if(extraLen){let x=46+n.length;cv.setUint16(x,1,true);cv.setUint16(x+2,extraLen-4,true);x+=4;if(centralSize64){cv.setBigUint64(x,BigInt(size),true);cv.setBigUint64(x+8,BigInt(size),true);x+=16;}if(offset64)cv.setBigUint64(x,BigInt(offset),true);}centrals.push(c);
    offset+=local.length+size;if(!Number.isSafeInteger(offset))throw new Error('Desplazamiento ZIP fuera del rango seguro del navegador.');
  }
  const cdSize=centrals.reduce((n,x)=>n+x.length,0),cdOff=offset,zip64=forceZip64||entries.length>=U16||cdOff+cdSize>=U32;
  if(!Number.isSafeInteger(cdOff+cdSize))throw new Error('Tamaño ZIP fuera del rango seguro del navegador.');
  const end=[];
  if(zip64){const zoff=cdOff+cdSize,z=new Uint8Array(56),zv=new DataView(z.buffer);zv.setUint32(0,0x06064b50,true);zv.setBigUint64(4,44n,true);zv.setUint16(12,45,true);zv.setUint16(14,45,true);zv.setBigUint64(24,BigInt(entries.length),true);zv.setBigUint64(32,BigInt(entries.length),true);zv.setBigUint64(40,BigInt(cdSize),true);zv.setBigUint64(48,BigInt(cdOff),true);const loc=new Uint8Array(20),lv=new DataView(loc.buffer);lv.setUint32(0,0x07064b50,true);lv.setBigUint64(8,BigInt(zoff),true);lv.setUint32(16,1,true);end.push(z,loc);}
  const eocd=new Uint8Array(22),v=new DataView(eocd.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,zip64?U16:entries.length,true);v.setUint16(10,zip64?U16:entries.length,true);v.setUint32(12,zip64?U32:cdSize,true);v.setUint32(16,zip64?U32:cdOff,true);end.push(eocd);
  return new Blob([...locals,...centrals,...end],{type:'application/zip'});
}
export async function sha256(data){const bytes=data instanceof Uint8Array?data:new Uint8Array(data);const digest=await crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');}
