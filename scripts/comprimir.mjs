// Lo ejecuta GitHub al publicar, lo último y sobre la copia que se sube: quita comentarios y espacios a index.html y a los .js y .css (30/12/2026: un 20 % menos
// de descarga). En el repo todo sigue legible. Solo espacios, sin reescribir el código: así un navegador antiguo entiende lo mismo que antes, y lo otro no ahorraba más.
//   npm install --no-save --no-package-lock esbuild && node scripts/comprimir.mjs <carpeta> [<destino>]
import fs from 'node:fs';import path from 'node:path';import {transform} from 'esbuild';
const [de,a=de]=process.argv.slice(2);if(!de)throw new Error('Falta la carpeta');
const pon=async(t,loader)=>(await transform(t,{loader,minifyWhitespace:true,legalComments:'none',charset:'utf8'})).code.trim();
const lee=f=>fs.readFileSync(path.join(de,f),'utf8'),guarda=(f,t)=>{fs.mkdirSync(path.dirname(path.join(a,f)),{recursive:true});fs.writeFileSync(path.join(a,f),t)};
const html=lee('index.html'),trozos=[...html.matchAll(/<(script|style)>([\s\S]*?)<\/\1>/g)];let sale='',i=0;
for(const m of trozos){sale+=html.slice(i,m.index)+`<${m[1]}>${await pon(m[2],m[1]==='style'?'css':'js')}</${m[1]}>`;i=m.index+m[0].length}
// «monkeyAdelanta» sigue los import de Monkey leyendo el texto: si dejara de reconocerlos no daría ningún error, solo abriría más despacio.
const exp=html.match(/matchAll\(\/(.+?)\/gm\)\]\.map\(m=>monkeyAdelanta/);if(!exp)throw new Error('No encuentro la expresión de monkeyAdelanta en index.html');
const importa=t=>[...t.matchAll(new RegExp(exp[1],'gm'))].map(m=>m[1]).sort().join();
let antes=html.length,despues=0;const F=['.','monkey'].flatMap(d=>fs.readdirSync(path.join(de,d)).filter(f=>/\.(js|css)$/.test(f)).map(f=>path.posix.join(d,f)));
for(const f of F){const t=lee(f),c=await pon(t,f.endsWith('.css')?'css':'js');if(f.startsWith('monkey/')&&f.endsWith('.js')&&importa(t)!==importa(c))throw new Error(`${f}: monkeyAdelanta no reconoce sus import comprimidos`);
  antes+=t.length;despues+=c.length;guarda(f,c)}
sale+=html.slice(i);guarda('index.html',sale);despues+=sale.length;
console.log(`${F.length+1} archivos: de ${Math.round(antes/1024)} a ${Math.round(despues/1024)} KB`);
