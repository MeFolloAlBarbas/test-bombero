// Un perfil «antiguo», creado con nombre y PIN antes del 18/12/2026 (desde entonces, los nuevos solo se crean con Google).
// Lo mete directamente en el Firestore de las pruebas, como estaría en el de verdad. Misma clave que cuenta.js.
import {createHash} from 'node:crypto';
const norm=n=>n.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const claveDe=(nombre,pin)=>createHash('sha256').update(norm(nombre)+'|'+pin+'|test-bombero').digest('hex');
export function perfilAntiguo(D,nombre,pin){if(D.has('nombres/'+norm(nombre)))return;
  const pid='P'+claveDe(nombre,pin).slice(0,15).toUpperCase();
  D.set('nombres/'+norm(nombre),{creado:Date.now()});D.set('perfiles/'+claveDe(nombre,pin),{estado:{},pid,nombre:nombre.trim(),creado:Date.now()});}
