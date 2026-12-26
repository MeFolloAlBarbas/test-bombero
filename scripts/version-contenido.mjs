// Lo ejecuta GitHub al publicar, después de version.sh y sobre la copia que se sube: cambia el ?v= de cada .js y .css, que era la hora, por una huella de su
// contenido y del de todo lo que carga. Así solo se vuelve a descargar lo que ha cambiado; antes, cada publicación obligaba a todos a bajarlo entero (26/12).
// APPV y version.txt siguen con la hora: es lo que avisa de que hay versión nueva.
// shortcut: si se vuelve atrás a un archivo idéntico a uno anterior, repite huella; si alguien se quedara con una copia mala, cambiar SAL.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
const SAL='1',raiz=process.argv[2]||'.',lee=f=>fs.readFileSync(path.join(raiz,f),'utf8'),sinV=t=>t.replace(/\?v=\d+/g,'');
const lista=d=>fs.readdirSync(path.join(raiz,d)).filter(f=>/\.(js|css)$/.test(f)).map(f=>path.posix.join(d,f)),existe=new Set([...lista('.'),...lista('monkey')]),directos=new Map();
const carga=f=>{if(!directos.has(f))directos.set(f,f.endsWith('.js')?[...lee(f).matchAll(/['"`](\.\.?\/[a-z0-9/-]+\.(?:js|css))/g)].map(m=>path.posix.join(path.posix.dirname(f),m[1])).filter(x=>existe.has(x)):[]);return directos.get(f)};
const huella=f=>{const todo=new Set([f]);for(const x of todo)carga(x).forEach(y=>todo.add(y));const h=createHash('sha256').update(SAL);for(const x of [...todo].sort())h.update(x).update(sinV(lee(x)));return h.digest('hex').slice(0,10)};
const H=new Map([...existe].map(f=>[f,huella(f)])),paginas=fs.readdirSync(raiz).filter(f=>f.endsWith('.html'));
for(const f of [...existe,...paginas]){const antes=lee(f),t=antes.replace(/((?:\.{0,2}\/)?[a-z0-9/-]+\.(?:js|css))\?v=(\d+|'\+APPV(?![\w$]))/g,(todo,ruta,v)=>{const h=H.get(path.posix.join(path.posix.dirname(f),ruta));if(!h)throw new Error(`${f}: no encuentro ${ruta}`);return `${ruta}?v=${h}${v[0]==="'"?"'":''}`});if(t!==antes)fs.writeFileSync(path.join(raiz,f),t)}
