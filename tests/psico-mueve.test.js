import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia??=()=>({matches:true});
const {dibuja,cuerpo,monta}=await import('../psico-mueve.js');
// Mirando desde +x: a la derecha, +y; hacia abajo, -z.
const K=[[0,1,0],[0,0,-1],[1,0,0]],caras=s=>(s.match(/<path/g)||[]).length;
test('las piezas se dibujan de lejos a cerca, y lo que cambia, en naranja',()=>{
  const P=[[0,0,0],[1,0,0],[0,1,0]].map(cuerpo),s=dibuja(P,K,20,new Set(['1,0,0']),'');
  assert.equal(caras(s),3,'una cara por cubo: las demás no miran al ojo');const naranja=/fill="rgb\((\d+[^,]*),(\d+[^,]*),(\d+[^)]*)\)/g,C=[...s.matchAll(naranja)].map(m=>m[1]!==m[2]);
  assert.deepEqual(C,[false,false,true],'el de delante, el último, tapa al de detrás');
});
test('la letra solo se ve si su cara mira al ojo',()=>{
  const cubo=cuerpo([0,0,0]),L={...cubo,k:10,m:[[1,.5,.5],[0,0,1],[1,0,0]]};
  assert.match(dibuja([L],K,20,new Set(),'F'),/<text[^>]*>F</);assert.doesNotMatch(dibuja([L],[[0,-1,0],[0,0,-1],[-1,0,0]],20,new Set(),'F'),/<text/);
});
test('con un dibujo que no se entiende no se monta nada: se queda la solución quieta',()=>{
  for(const q of [{t:'Series',sol:'<svg/>'},{t:'Cuadros',sol:'<svg/>'},{t:'Cuadros',psi:'Comparar cuadros',sol:'<svg/>'},{t:'Piezas en 3D',sol:'<svg/>'},{t:'Texto',sol:'<svg/>'}])assert.equal(monta(null,q),false);
});
