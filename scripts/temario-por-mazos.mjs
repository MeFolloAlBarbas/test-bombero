// Lo ejecuta GitHub al publicar: parte monkey/temario.json en una lista por mazo del Ayuntamiento (monkey/temario/<id del mazo>.json) y otra con el resto, que es
// la de la Comunidad (bcm.json). Las lee monkey/enlaces.js. Qué tarjetas tiene cada mazo sale de mazos-ids/, en el repo privado; aquí solo se copian números.
//   node scripts/temario-por-mazos.mjs <repo de datos> <carpeta de la web>
import fs from 'node:fs';import path from 'node:path';
const [datos,web]=process.argv.slice(2),lee=f=>JSON.parse(fs.readFileSync(f,'utf8')),destino=path.join(web,'monkey/temario');
const resto=lee(path.join(web,'monkey/temario.json'));let n=0;fs.mkdirSync(destino,{recursive:true});
const pon=(f,x)=>fs.writeFileSync(path.join(destino,f+'.json'),JSON.stringify(x));
for(const m of lee(path.join(web,'temario/mazos/indice.json'))){
  const f=path.join(datos,'mazos-ids',m.nombre.replace(/\.apkg$/,'.json')),d=fs.existsSync(f)?lee(f):null,L={};
  for(const id in d?.tarjetas)if(id in resto){L[id]=resto[id];delete resto[id];}
  // Sin id, o con la lista de tarjetas de otra versión, no se parte: Monkey baja la entera y no falta ningún enlace.
  if(m.id&&d?.version===m.version){pon(m.id,L);n++;}else console.log(`::warning::«${m.nombre}» no se parte: ${m.id?'sus tarjetas son de otra versión':'le falta el id en el índice'}`);
}
pon('bcm',resto);console.log(`«Ver en el temario»: ${n} mazos y ${Object.keys(resto).length} enlaces en bcm.json`);
