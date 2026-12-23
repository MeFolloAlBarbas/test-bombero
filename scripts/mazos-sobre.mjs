// Mazos de la Comunidad de Madrid: llegan a GitHub cerrados con una clave pública y aquí se guardan como los demás, con MAZOS_CLAVE.
// Así quien los prepara no necesita MAZOS_CLAVE: solo existe en los secretos del repo (Pedro, 23/12/2026: «usa la que ya hay y los separas»).
//   node scripts/mazos-sobre.mjs publica                     (en GitHub) enseña la clave pública, que sale de MAZOS_CLAVE
//   node scripts/mazos-sobre.mjs cierra <publica> <de> <a>    cierra cada .apkg de una carpeta en <a>/<nombre>.sobre
//   node scripts/mazos-sobre.mjs abre <de> <a>                (en GitHub) los abre en una carpeta de fuera del repo
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
import {pbkdf2Sync,createPrivateKey,createPublicKey,generateKeyPairSync,diffieHellman,hkdfSync,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
const PRI=Buffer.from('302e020100300506032b656e04220420','hex'),PUB=Buffer.from('302a300506032b656e032100','hex');
const publicaDe=b=>createPublicKey({key:Buffer.concat([PUB,b]),format:'der',type:'spki'}),bytes=k=>k.export({format:'der',type:'spki'}).subarray(-32);
export const privada=clave=>createPrivateKey({key:Buffer.concat([PRI,pbkdf2Sync(clave,'mazos-comunidad',200000,32,'sha256')]),format:'der',type:'pkcs8'});
export const publica=clave=>bytes(createPublicKey(privada(clave))).toString('hex');
const llave=(pri,pub,efimera)=>Buffer.from(hkdfSync('sha256',diffieHellman({privateKey:pri,publicKey:pub}),efimera,'mazo',32));
export function cierra(pub,datos){const {publicKey,privateKey}=generateKeyPairSync('x25519'),e=bytes(publicKey),iv=randomBytes(12),c=createCipheriv('aes-256-gcm',llave(privateKey,publicaDe(Buffer.from(pub,'hex')),e),iv),t=Buffer.concat([c.update(datos),c.final()]);return Buffer.concat([e,iv,c.getAuthTag(),t]);}
export function abre(clave,s){const e=s.subarray(0,32),d=createDecipheriv('aes-256-gcm',llave(privada(clave),publicaDe(e),e),s.subarray(32,44));d.setAuthTag(s.subarray(44,60));return Buffer.concat([d.update(s.subarray(60)),d.final()]);}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const [,,que,x,y,z]=process.argv,K=process.env.MAZOS_CLAVE;if(que!=='cierra'&&!K)throw new Error('Falta MAZOS_CLAVE');
  if(que==='publica')console.log('PUBLICA '+publica(K));
  else{const [de,a]=que==='cierra'?[y,z]:[x,y],ext=que==='cierra'?'.apkg':'.sobre';fs.mkdirSync(a,{recursive:true});let n=0;
    for(const f of fs.readdirSync(de).filter(f=>f.endsWith(ext))){const d=fs.readFileSync(path.join(de,f));fs.writeFileSync(path.join(a,que==='cierra'?f+'.sobre':f.slice(0,-6)),que==='cierra'?cierra(x,d):abre(K,d));n++;}console.log(n+' mazos');}}
