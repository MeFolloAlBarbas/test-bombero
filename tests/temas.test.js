import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../temas.js';
const {Temas}=globalThis,json=f=>JSON.parse(fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'));
test('Fallos se agrupa en Legislación, CTE + Vehículos, Bomberil y Edificaciones',()=>{
  assert.deepEqual(Temas.GRUPOS,['Legislación','CTE + Vehículos','Bomberil','Edificaciones']);
  assert.deepEqual(['Procedimiento administrativo','Protección civil','CTE DB-SI','Vehículos','NRBQ','Trabajos en altura','Técnicas de estabilización'].map(Temas.grupo),['Legislación','Legislación','CTE + Vehículos','CTE + Vehículos','Bomberil','Bomberil','Edificaciones']);});
test('en la Comunidad, los temas van sin repetir, con ANETVA y NTP aparte',()=>{const C=Temas.COMUNIDAD;
  assert.equal(new Set(C).size,C.length);assert.equal(C[0],'Constitución');assert.ok(C.includes('Trabajos verticales (ANETVA)')&&C.includes('Trabajos verticales (NTP)')&&!C.includes('Trabajos en altura'));});
test('el glosario, los parecidos y las erratas solo usan temas de la lista (si falla: añade el tema en temas.js o corrige su nombre)',()=>{
  const l=json('laboratorio.json'),raros=[...json('glosario.json'),...l.par,...l.err].map(x=>x.tema).filter(t=>!Temas.BANCO.includes(t));
  assert.deepEqual([...new Set(raros)],[]);});
