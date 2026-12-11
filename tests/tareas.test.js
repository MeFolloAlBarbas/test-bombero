import test from 'node:test';
import assert from 'node:assert/strict';
import {respondidaTrasTarea,tareaCaducada} from '../monkey/core.js';

const now=Date.UTC(2026,11,11,12),today='2026-12-11',tarea={createdAt:now-60e3};

test('respondida tras la tarea: solo si se respondió después de crearla', () => {
  assert.equal(respondidaTrasTarea({lastAnsweredAt:now},tarea),true);
  assert.equal(respondidaTrasTarea({lastAnsweredAt:now-120e3},tarea),false);
  assert.equal(respondidaTrasTarea({},tarea),false);
  assert.equal(respondidaTrasTarea(undefined,tarea),false);
  assert.equal(respondidaTrasTarea({lastAnsweredAt:1},{}),true);
});

test('caducada: respondida en otro sitio y ya no le toca hoy', () => {
  // Repaso de días que pasa a mañana: caducada
  assert.equal(tareaCaducada({lastAnsweredAt:now,dueDay:'2026-12-12'},tarea,now,today),true);
  // Sigue tocando hoy: no
  assert.equal(tareaCaducada({lastAnsweredAt:now,dueDay:today},tarea,now,today),false);
  // Paso corto: caduca si vuelve dentro de más de 20 minutos
  assert.equal(tareaCaducada({lastAnsweredAt:now,dueKind:'short',dueAt:now+30*60e3},tarea,now,today),true);
  assert.equal(tareaCaducada({lastAnsweredAt:now,dueKind:'short',dueAt:now+10*60e3},tarea,now,today),false);
  // No se respondió después: nunca caduca
  assert.equal(tareaCaducada({lastAnsweredAt:now-120e3,dueDay:'2026-12-20'},tarea,now,today),false);
});
