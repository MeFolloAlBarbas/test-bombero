import test from 'node:test';
import assert from 'node:assert/strict';
import {wordCode,buildIndex,searchDigits} from '../monkey/mnemo.js';

test('código del método (esquema de Pedro): J y G = 8, X = 6, W = 9, la Y no cuenta',()=>{
  const cases={rata:'01',dado:'11',niño:'22',mamá:'33',casa:'46',queso:'46',kilo:'45',calle:'455',lluvia:'559',sol:'65',
    cine:'42',zapato:'691',foca:'74',jamón:'832',gente:'821',girasol:'8065',web:'99',chino:'82',gato:'81',guerra:'80',guitarra:'810',
    pingüino:'9282',vaso:'96',bebé:'99',pipa:'99',huevo:'9',hielo:'5',acción:'442',perro:'90',pero:'90',taxi:'16',
    rey:'0',hoy:'',muy:'3',yate:'1',mayo:'3',playa:'95',queque:'44',cerezas:'4066'};
  for(const [w,c] of Object.entries(cases))assert.equal(wordCode(w),c,w);
});
test('índice y búsqueda: exactas y partidas',()=>{
  const idx=buildIndex(['casa','queso','gato','sol','rata','mesa','toro','dado']);
  assert.deepEqual(searchDigits('46',idx).exact,['casa','queso']);
  const r=searchDigits('4681',idx);assert.equal(r.exact.length,0);
  assert.deepEqual(r.splits[0].map(p=>p.digits),['46','81']);
  assert.deepEqual(searchDigits('4 6',idx).exact,['casa','queso']);
  assert.deepEqual(searchDigits('',idx),{digits:'',exact:[],splits:[]});
});
