import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {NOMBRES} from '../monkey/animacion.js';
import {NOMBRES_BCM,comunidad} from '../monkey/anim-bcm.js';
const lee=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('cada animación tiene su mecanismo, su miniatura y su sitio sin conexión',async()=>{
  const A=JSON.parse(lee('monkey/animaciones.json')),sw=lee('firebase-messaging-sw.js');
  assert.ok(Object.keys(A).every(k=>/^\d+$/.test(k)));assert.deepEqual([...new Set(Object.values(A))].sort(),[...NOMBRES,...NOMBRES_BCM.map(n=>n+'-bcm')].sort());
  for(const n of NOMBRES){assert.ok(fs.existsSync(new URL(`../img/anim/${n}.webp`,import.meta.url)),n);assert.ok(sw.includes(`'monkey/anim-${n}.js'`),n);
    const M=await import(`../monkey/anim-${n}.js`);assert.ok(M.titulo&&M.pasos.length>1&&M.pasos.every(p=>p.length===2));assert.equal(!!M.modelo,!!M.separa);if(M.fluye)assert.match(M.fluye,new RegExp(`^[01]{${M.pasos.length}}$`),n);
    for(let t=0;t<=M.pasos.length-1;t+=.25){const s=M.dibuja(t);assert.match(s,/^<svg [\s\S]*<\/svg>$/);assert.doesNotMatch(s,/NaN|undefined/);}}
});
test('la versión de la Comunidad cambia textos y pasos, no el dibujo del Ayuntamiento',async()=>{
  assert.ok(lee('firebase-messaging-sw.js').includes("'monkey/anim-bcm.js'"));
  for(const n of NOMBRES_BCM){const M=await import(`../monkey/anim-${n}.js`),antes=M.dibuja(1),C=comunidad(n,M);assert.notDeepEqual(C.pasos,M.pasos,n);assert.ok(C.titulo&&C.pasos.length>1&&C.pasos.every(p=>p.length===2),n);if(C.fluye)assert.equal(C.fluye.length,C.pasos.length,n);
    for(let t=0;t<=C.pasos.length-1;t+=.25){const s=C.dibuja(t);assert.match(s,/^<svg [\s\S]*<\/svg>$/);assert.doesNotMatch(s,/NaN|undefined|Pleno desarrollo|Gas<|paracaídas|Obturador/);assert.equal((s.match(/<g[ >]/g)||[]).length,(s.match(/<\/g>/g)||[]).length,n+' '+t);}
    assert.equal(M.dibuja(1),antes);}
  assert.ok(comunidad('cilindro',await import('../monkey/anim-cilindro.js')).modelo,'el bombín conserva su modelo 3D');
});
test('polipasto y pistón 2:1: la cuerda no se estira',async()=>{
  const P=await import('../monkey/anim-polipasto.js'),D=await import('../monkey/anim-dosuno.js');assert.match(P.pasos[2][1],/un tercio, \{r:10 kg\}/);const tres=t=>{const m=P.dibuja(t).match(/M178 ([\d.]+)V44A10 10 0 0 1 198 44V([\d.]+)A10 10 0 0 0 218 ([\d.]+)V([\d.]+)/).slice(1).map(Number);return m[0]-44+m[1]-44+m[2]-m[3];};for(const t of [1.5,2,2.5,3])assert.ok(Math.abs(tres(t)-tres(2))<.3,'misma cuerda en '+t);
  const largo=t=>{const s=D.dibuja(t),[,a,y]=s.match(/V([\d.]+)A13 13 0 0 1 [\d.]+ ([\d.]+)V/),b=+s.match(/A13 13[^V]*V([\d.]+)H146/)[1];assert.equal(a,y);return (174-a)+(b-y);};for(const t of [0,.5,1,2.5,3])assert.ok(Math.abs(largo(t)-largo(0))<.3,'mismo cable en '+t);assert.equal(D.est(3).p,2);
});
test('gorjas: con las placas arriba el pilar cabe por todos los pasos, y con ellas abajo por ninguno',async()=>{
  const {LIFT,est}=await import('../monkey/anim-gorjas.js');const cabe=t=>LIFT.map(l=>Math.abs(l*est(t).l-l)<=2);
  assert.ok(cabe(1).every(Boolean));assert.ok(cabe(2).every(Boolean));assert.ok(!cabe(0).some(Boolean));assert.ok(!cabe(3).some(Boolean));
  for(let t=1;t<=2;t+=.1)assert.ok(cabe(t).every(Boolean),'mientras se mueve el carro, siguen arriba');assert.ok(est(1).x===0);assert.equal(est(2).x,est(3).x);
});
test('cilindro: con la llave dentro todos los contrapernos acaban en la línea de corte, y antes ninguno la deja libre',async()=>{
  const {RR,est}=await import('../monkey/anim-cilindro.js');for(const p of est(2).pin)assert.ok(Math.abs(p.con+RR)<.05,'en la línea: '+p.con);for(const p of est(0).pin)assert.ok(p.con>-RR+1,'sin llave, trabado');assert.deepEqual(est(3).pin.map(p=>p.con.toFixed(2)),est(2).pin.map(p=>p.con.toFixed(2)));
});
