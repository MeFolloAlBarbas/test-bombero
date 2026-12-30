import test from 'node:test';
import assert from 'node:assert/strict';
import {desarrollo,pliega,postura,parte} from '../cubo3d.js';
// Un cubo inventado: cruz con las caras 1 a 6.   1 / 2 3 4 5 / 6
const cara=(n,m)=>`<g transform="matrix(${m})"><text>${n}</text></g>`,RED=[[1,0,1],[0,1,2],[1,1,3],[2,1,4],[3,1,5],[1,2,6]].map(([c,f,n])=>cara(n,`30 .000 .000 30 ${c*30} ${f*30}`)).join('');
const SOL=`<svg>${RED}${Array.from({length:6},(_,i)=>`<rect fill="#abc" fill-opacity=".28" stroke="#00000${i}"/>`).join('')}</svg>`;
test('el desarrollo se pliega en un cubo: seis caras hacia fuera, y las enfrentadas, las de dos más allá',()=>{
  const D=desarrollo(SOL),F=pliega(D,1),n=x=>F[D.findIndex(d=>d.dentro.includes(`>${x}<`))].n.map(Math.round).join(),op=x=>n(x).split(',').map(v=>-v||0).join();
  assert.equal(D[0].color,'#000000');assert.equal(new Set(F.map(f=>f.n.map(Math.round).join())).size,6);for(const [a,b] of [[1,6],[2,4],[3,5]])assert.equal(op(a),n(b).split(',').map(v=>+v||0).join());
  for(const f of F)assert.ok(Math.abs(Math.hypot(...f.p)-.5)<1e-9,'todas a la misma distancia del centro');assert.ok(pliega(D,0).every(f=>f.n[2]===1),'abierto, plano');
});
test('acaba en la postura de la opción correcta, y un cubo que no sale de ese desarrollo no se monta',()=>{
  const D=desarrollo(SOL),a='45.033 -26 45.033 26 0 0',i='45.033 26 .000 52 0 0',d='45.033 -26 .000 52 0 0';
  // Con el 3 de frente a la izquierda y derecho: arriba el 1 y a la derecha el 4.
  const img=`<svg>${RED}${cara(1,'45.033 26 45.033 -26 0 0')}${cara(3,i)}${cara(4,d)}${cara(1,a)}${cara(6,i)}${cara(4,d)}</svg>`,M=postura(D,img,0);
  assert.ok(M);const F=pliega(D,1),z=x=>M[2].reduce((s,v,k)=>s+v*F[D.findIndex(q=>q.dentro.includes(`>${x}<`))].n[k],0);for(const x of [1,3,4])assert.ok(z(x)>.5,'se ve');for(const x of [6,5,2])assert.ok(z(x)<-.5,'no se ve');
  assert.equal(postura(D,img,1),null,'el 1 y el 6 están enfrentados');const p=parte(M,1);for(let r=0;r<3;r++)for(let k=0;k<3;k++)assert.ok(Math.abs(p[r][k]-M[r][k])<1e-9);
});
