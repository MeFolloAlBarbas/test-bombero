// Mazos de fondo oscuro en modo día: se leen bien y solo cambia lo pintado (4.4).
import test from 'node:test';import assert from 'node:assert/strict';import {mazoOscuro,cssDeDia,htmlDeDia} from '../monkey/colores.js';
const CSS='.card { font-family: arial; color: #e8e8e8; background-color: #2c2c2e; }\nimg { max-width: 100%; }';
const L=h=>{const [r,g,b]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(x=>x<=.03928?x/12.92:((x+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;},contraste=h=>1.05/(L(h)+.05);
test('reconoce los mazos pensados para fondo oscuro',()=>{
  assert.ok(mazoOscuro(CSS));assert.ok(mazoOscuro('.card{color:white}'));
  for(const c of ['','.card{color:black;background-color:white}','.card{font-size:20px}','.nota{background:#111}.card{color:#222}'])assert.equal(mazoOscuro(c),false,c);});
test('de día el texto se lee sobre blanco y conserva su tono',()=>{
  for(const c of ['#a6ffff','#ffff7f','#ff7f7f','#ffffff','#55ff55']){const o=/color: (#[0-9a-f]{6})/.exec(htmlDeDia(`<span style="color: ${c};"><b>x</b></span>`))[1];assert.ok(contraste(o)>=4.9,c+' → '+o);}
  assert.match(htmlDeDia('<font color="yellow">x</font>'),/color="#[0-9a-f]{6}"/);
  const css=cssDeDia(CSS);assert.ok(contraste(/[^-]color: (#[0-9a-f]{6})/.exec(css)[1])>=4.9);assert.match(css,/background:transparent!important/);});
test('no toca textos, enlaces ni imágenes; los colores oscuros y los fondos claros se quedan',()=>{
  for(const h of ['Qué color: #ffffff tiene?','<img src="color: #fff.png">','<b style="color: #222222">x</b>','<td style="background: #ffffaa; color: #000000">x</td>'])assert.equal(htmlDeDia(h),h);
  const o=/background: (#[0-9a-f]{6})/.exec(htmlDeDia('<td style="background: #2d4a2d">x</td>'))[1];assert.ok(L(o)>.6,o);});
