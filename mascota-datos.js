// Lo que vigila cada animal (1/1). Sale de lo respondido en Hoy (S.daily), en Test, de las tarjetas de Monkey y de las marcas físicas.
// Función pura: devuelve la ficha {vigila,cifra,que,consejo,boton} y qué hace el botón: ids (preguntas), cartas (tarjetas), ir (ruta) o marcas.
const DIA=864e5,PLAZO=/\b(d[ií]as?|mes(es)?|años?|horas?|plazo)\b|\b(19|20)\d\d\b/i,CIFRA=/^\W*\d/;
const pl=(n,uno,varios)=>n===1?uno:varios;
const coma=x=>String(Math.round(x*10)/10).replace('.',',');
// Tarjetas cuya nota dice que cayeron en el examen oficial: solo el número de Anki (como monkey/apartadas.js).
export const OFICIALES=new Set(`2204906818070110 2807237092411649 4054093229577194 258240880823835 3472770150078133 1465638273215412 2430421085538384 3774720544484964 3765062817177556 4246758535044169 620412187100946 1110812524757739 3028149032899718 3970271244961162 408768868853565 2477287656313982 3299132986300505 2266430696046164 3204256418326527 909706163076785 3789850129156985 3475794052886340 4325586958399867 3021673689659138 878131773655905 1580819027634083 1620271406794923 2859660679780038 3327100425070702 3971100320848699 2198927548696750 4264944649059102 498653313612548 83043997254881 1076335215956343 4351277166304654 4378191128286008 3813759728026719 2493501879724148 437908641142050 1918778440835389 1484173157563772 1293521192649416 552749763483919 3220848439291118 1430066234715445 2266971242165713 4010701600563401 3466021227732958 3567376955767707 3270906626020024 483286047840531 278243121300476 634624816047491 2544991698655347 4309931248295620 4060798227252422 1533847329203078 4044798900302605 1598545790767557 265640713666410 1717197778642725 1921311336876231 2477855732896508 793688964444131 1878233772387205 3127901976336153 2772564440611563 2185676372823980 1508105441775887 1682864075021716 1235831286072816`.split(' '));
// Anexo IV de las bases (BOAM 10.276, 18/12/2026): segundos para un 5 y para un 10, hombres y mujeres; entre medias, lineal.
// Las pruebas 6 y 7 son de apto o no apto.
export const PRUEBAS=[[1,'200 metros',27,24,30.38,27],[2,'1.500 metros',290,240,330.6,273.6],[3,'Buceo y natación',85,60,96.9,68.4],[4,'Cuerda',10,6,13,7.8],[5,'Torre',95,70,114,84],
  [8,'Sacos',97,75,121.25,93.75],[9,'Maza',40,20,52,26],[10,'Corte de madera',50,30,60,36],[11,'Puntal',75,50,82.5,55],[12,'Pala',110,80,143,104]];
const limites=(p,sexo)=>sexo==='m'?[p[4],p[5]]:[p[2],p[3]];
// 0 = no apto (más lento que la marca del 5).
export function nota(p,sexo,s){const [a,b]=limites(p,sexo);return s>a?0:Math.min(10,5+5*(a-s)/(a-b))}
const practica=(ids,texto)=>ids.length?{boton:texto||pl(ids.length,'Practicarla','Practicar '+Math.min(5,ids.length)),ids:ids.slice(0,5)}:{};

export const claveErrata=e=>e.tema+'|'+(e.dice||e.e||'');
export function datos(a,{S,byId,temas,porCazar,erratas,vistasErr=[],test={},fechasTest={},cartas=null,marcas=null,ritmo=null,nombre=t=>t,hoy,ahora=Date.now(),azar=Math.random}){
  const R=[];for(const k in S.daily)for(const h in S.daily[k]){const e=S.daily[k][h],q=byId(e.id);if(q&&q.c!=null)R.push({k,q,t:e.t||Date.parse(k),blanco:e.a==null,ok:e.a===q.c})}
  R.sort((x,y)=>x.t-y.t);
  const ultima=new Map(R.map(r=>[r.q.id,r])),vistas=[...ultima.values()].map(r=>r.q),st=id=>S.stats[id]||{ok:0,ko:0},mezcla=L=>L.map(x=>[azar(),x]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
  const peor=L=>mezcla(L).sort((x,y)=>(st(y.id).ko-st(y.id).ok)-(st(x.id).ko-st(x.id).ok)).map(q=>q.id);
  const porTema=new Map();for(const q of vistas){const s=st(q.id),k=nombre(q.t),t=porTema.get(k)||{t:k,ok:0,n:0,ult:0,qs:[]};t.ok+=s.ok;t.n+=s.ok+s.ko;t.ult=Math.max(t.ult,ultima.get(q.id).t);t.qs.push(q);porTema.set(k,t)}
  for(const tema of temas){const r=test[tema],f=fechasTest[tema];if(!r&&!f)continue;const t=porTema.get(tema)||{t:tema,ok:0,n:0,ult:0,qs:[]};if(r){t.ok+=r[0];t.n+=r[1]}if(f)t.ult=Math.max(t.ult,Date.parse(f));porTema.set(tema,t)}
  const aTest={boton:'Ir a Test',ir:'test'},diaDe=t=>{const L=t.qs.map(q=>ultima.get(q.id).k);if(fechasTest[t.t])L.push(fechasTest[t.t]);return L.sort().at(-1)};
  const flojo=()=>[...porTema.values()].filter(t=>t.n>=3).sort((x,y)=>x.ok/x.n-y.ok/y.n)[0];
  const repetidas=()=>peor(vistas.filter(q=>st(q.id).ko>=2));
  const deHoy=()=>{const d=R.at(-1)?.k;return {d,ids:peor([...new Set(R.filter(r=>r.k===d&&!r.ok).map(r=>r.q))])}};
  const sinTocar=()=>temas.filter(t=>!porTema.has(t)),tocados=()=>temas.length-sinTocar().length;
  const F={
    rana(){const n=porCazar.length;return {vigila:'Vigila tus fallos',cifra:n,que:pl(n,'fallo de Hoy sin acertar','fallos de Hoy sin acertar'),consejo:n?'Son los puntos que tienes más cerca.':'Ninguno pendiente. Sigue así.',...(n&&{boton:n>5?'Cazar 5':pl(n,'Cazarlo','Cazarlos'),ids:mezcla(porCazar).slice(0,5).map(q=>q.id)})}},
    mamut(){const L=repetidas();return {vigila:'Carga con las que repites mal',cifra:L.length,que:pl(L.length,'pregunta fallada dos veces o más','preguntas falladas dos veces o más'),consejo:L.length?'Estas no se arreglan leyendo: vuelve a contestarlas.':'Ninguna se te ha atravesado.',...practica(L)}},
    fenix(){let L=vistas.filter(q=>S.fallos.includes(q.id)&&st(q.id).ok>0);const caidas=L.length;if(!caidas)L=vistas.filter(q=>ultima.get(q.id).ok&&ahora-ultima.get(q.id).t>21*DIA);
      return {vigila:'Recupera lo que sabías',cifra:L.length,que:caidas?pl(L.length,'pregunta que acertabas y ya fallas','preguntas que acertabas y ya fallas'):pl(L.length,'acierto de hace más de tres semanas','aciertos de hace más de tres semanas'),consejo:L.length?'Rescátalas antes de que se olviden del todo.':'Todavía no se te ha escapado nada.',...practica(mezcla(L).map(q=>q.id),L.length&&'Recuperar '+Math.min(5,L.length))}},
    sable(){const t=flojo();return t?{vigila:'Ataca tu tema más flojo',cifra:Math.round(100*t.ok/t.n)+' %',que:'de aciertos en '+t.t,consejo:'Es donde más puedes subir. Cuento Hoy y Test.',...(t.qs.length?practica(peor(t.qs),'Atacar '+Math.min(5,t.qs.length)):aTest)}:{vigila:'Ataca tu tema más flojo',consejo:'Aún no hay respuestas suficientes. Contesta en Hoy o en Test.'}},
    oso(){const t=[...porTema.values()].filter(t=>t.ult).sort((x,y)=>x.ult-y.ult)[0];if(!t)return {vigila:'Despierta lo abandonado',consejo:'Contesta en Hoy o en Test y te diré qué vas dejando atrás.'};const d=Math.round((Date.parse(hoy)-Date.parse(diaDe(t)))/DIA);   // días de calendario
      return {vigila:'Despierta lo abandonado',cifra:d,que:pl(d,'día','días')+' sin tocar '+t.t,consejo:'Un repaso corto basta para que no se pierda.',...(t.qs.length?practica(peor(t.qs),'Despertarlo'):aTest)}},
    tejon(){const L=sinTocar();return {vigila:'Se mete donde no has entrado',cifra:L.length,que:pl(L.length,'tema sin ninguna respuesta en Hoy ni en Test','temas sin ninguna respuesta en Hoy ni en Test'),consejo:L.length?'Empieza por '+L[0]+'.':'Los has tocado todos.',...(L.length&&aTest)}},
    cobra(){const L=vistas.filter(q=>q.o.every(o=>CIFRA.test(o)));return {vigila:'Muerde las cifras',cifra:L.length,que:pl(L.length,'pregunta de cifras que has visto','preguntas de cifras que has visto'),consejo:L.length?'Los números se parecen: repítelos hasta no dudar.':'Aún no te ha salido ninguna en Hoy.',...practica(peor(L))}},
    bisonte(){const L=vistas.filter(q=>q.o.filter(o=>PLAZO.test(o)).length>1);return {vigila:'Embiste plazos y fechas',cifra:L.length,que:pl(L.length,'pregunta de plazos que has visto','preguntas de plazos que has visto'),consejo:L.length?'Relaciona cada plazo con quién lo tiene que cumplir.':'Aún no te ha salido ninguna en Hoy.',...practica(peor(L))}},
    murcielago(){const {d,ids}=deHoy();return {vigila:'Repasa antes de dormir',cifra:ids.length,que:pl(ids.length,'fallo o blanco','fallos o blancos')+(d===hoy?' de hoy':' de tu último día'),consejo:ids.length?'Repásalos esta noche: mientras duermes se fijan.':'Nada que repasar. A dormir.',...practica(ids,'Repasar '+Math.min(5,ids.length))}},
    lobo(){const L=mezcla(vistas.filter(q=>q.rec&&S.fallos.includes(q.id))),q=L[0]||mezcla(vistas.filter(q=>q.rec))[0];return q?{vigila:'Trae un truco de su manada',consejo:q.rec.replace(/<[^>]+>/g,''),boton:'Ponme a prueba',ids:[q.id]}:{vigila:'Trae un truco de su manada',consejo:'Contesta en Hoy y guardaré trucos de lo que te salga.'}},
    ptero(){const b=R.filter(r=>r.blanco).length;   // al azar entre 3: 1/3 de acertar (+1) y 2/3 de fallar (−0,33)
      if(!b)return {vigila:'Vigila tus blancos',consejo:'No has dejado ninguna pregunta de Hoy en blanco. Sigue así.'};
      return {vigila:'Vigila tus blancos',cifra:coma(b*(1-2*.33)/3),que:'puntos que te han costado '+b+' '+pl(b,'blanco','blancos')+' en Hoy, de media',consejo:'Contestando al azar habrías sumado eso. No dejes blancos.'}},
    raptor(){const L=mezcla(vistas).slice(0,5),r=ritmo;const consejo=!r?'En el examen tienes un minuto por pregunta. Al acabar te digo a qué ritmo vas.':r.previo==null?'Repítelo otro día y te digo si mejoras.':r.ultimo<r.previo?'La última vez fuiste '+(r.previo-r.ultimo)+' s más rápido que la anterior.':r.ultimo>r.previo?'La última vez fuiste '+(r.ultimo-r.previo)+' s más lento que la anterior.':'La última vez, al mismo ritmo que la anterior.';
      return {vigila:'Mide tu velocidad',...(r&&{cifra:r.mejor,que:'segundos por pregunta, tu mejor ritmo'}),consejo,...(L.length&&{boton:'Contrarreloj',ids:L.map(q=>q.id),crono:true})}},
    golem(){const n=tocados(),total=temas.length,dias=R.length?Math.max(1,Math.ceil((ahora-R[0].t)/DIA)):0,faltan=total-n;
      return {vigila:'Mide si llegas a todo',cifra:n+' de '+total,que:'temas tocados en Hoy y Test',consejo:!n?'Empieza hoy y calcularé tu ritmo.':!faltan?'Ya has pasado por todos. Ahora toca repetir.':dias<7?'Con una semana de respuestas calculo cuándo los habrás tocado todos.':'A tu ritmo, los habrás tocado todos en unas '+Math.ceil(faltan/(n/(dias/7)))+' semanas.'}},
    hercules(){const v='Carga con lo que ya cayó';if(!cartas)return {vigila:v,consejo:'No he podido leer tus tarjetas. Prueba a abrir Monkey.',boton:'Abrir Monkey',ir:'tarjetas'};
      const L=mezcla(cartas.filter(c=>OFICIALES.has(c.s))),n=L.length;return {vigila:v,cifra:n,que:pl(n,'tarjeta tuya que cayó en el examen oficial','tarjetas tuyas que cayeron en el examen oficial'),consejo:n?'Lo que ya preguntaron una vez. Verlas no cambia tu calendario.':'Aparecerán cuando tengas puestos los mazos del temario.',...(n&&{boton:'Ver '+Math.min(10,n),cartas:L.slice(0,10).map(c=>c.id),nombre:'Cayeron en el examen'})}},
    cocodrilo(){const v='Muerde lo que se te escapa';if(!cartas)return {vigila:v,consejo:'No he podido leer tus tarjetas. Prueba a abrir Monkey.',boton:'Abrir Monkey',ir:'tarjetas'};
      const L=mezcla(cartas.filter(c=>c.l>0)).sort((x,y)=>y.l-x.l),n=Math.min(10,L.length);return n?{vigila:v,cifra:L[0].l,que:pl(L[0].l,'vez','veces')+' has olvidado tu tarjeta más rebelde',consejo:'Te saco las que más veces se te han ido. Verlas no cambia tu calendario.',boton:pl(n,'Verla','Ver las '+n),cartas:L.slice(0,10).map(c=>c.id),nombre:'Las que más olvidas'}:{vigila:v,consejo:'Todavía no has olvidado ninguna tarjeta.'}},
    buho(){const ya=new Set(vistasErr),n=erratas.filter(e=>!ya.has(claveErrata(e))).length,t=erratas.length;
      return {vigila:'Ve las erratas en la oscuridad',cifra:n,que:pl(n,'errata nueva','erratas nuevas')+(vistasErr.length?' desde la última vez':' en los manuales'),consejo:n?'Que no te aprendas algo que el manual dice mal.':'Nada nuevo. Hay '+t+' apuntadas.',...(t&&{boton:'Verlas en Repaso',ir:'repaso'})}},
    gorila(){const v='Cuida tus físicas',m=marcas,L=m?PRUEBAS.filter(p=>m.t[p[0]]>0).map(p=>({p,s:m.t[p[0]],n:nota(p,m.sexo,m.t[p[0]])})):[];
      if(!L.length)return {vigila:v,consejo:'Apunta tus marcas y te digo tu nota con el baremo de las bases.',boton:'Apuntar mis marcas',marcas:true};
      const f=[...L].sort((x,y)=>x.n-y.n||y.s/limites(y.p,m.sexo)[0]-x.s/limites(x.p,m.sexo)[0])[0],[a,b]=limites(f.p,m.sexo),sig=f.n?Math.min(10,Math.floor(f.n+1e-9)+1):5,falta=coma(Math.max(.1,f.s-(a-(a-b)*(sig-5)/5)));
      const media=coma(L.reduce((s,x)=>s+x.n,0)/L.length),resto=L.some(x=>!x.n)?'':' Media de '+L.length+' '+pl(L.length,'prueba','pruebas')+': '+media+'.';
      return {vigila:v,cifra:f.n?coma(f.n):'No apto',que:f.p[1]+', tu prueba más floja',consejo:(f.n>=10?'Estás al máximo en todo lo apuntado.':'Baja '+falta+' s y tienes un '+sig+'.')+resto,boton:'Cambiar mis marcas',marcas:true}},
    dragon(){const v='Elige qué estudiar hoy';
      for(const [animal,por] of [['rana','Empieza por tus fallos.'],['mamut','Hoy, las que repites mal.'],['murcielago','Repasa lo último que fallaste.']]){const f=F[animal]();if(f.ids)return {...f,vigila:v,consejo:por}}
      const t=flojo();if(t&&t.ok<t.n)return {...F.sable(),vigila:v,consejo:'Hoy, tu tema más flojo.'};
      return {...F.tejon(),vigila:v,consejo:sinTocar().length?'Hoy, un tema nuevo: '+sinTocar()[0]+'.':'Vas al día. Haz un test.',boton:'Ir a Test',ir:'test'}}
  };
  return F[a]();
}
