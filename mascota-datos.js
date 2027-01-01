// Lo que vigila cada animal (1/1). Sale de lo respondido en Hoy: S.daily guarda la pregunta, la respuesta y cuándo.
// Función pura: devuelve la ficha {vigila,cifra,que,consejo,boton} y qué hace el botón: ids (preguntas), ir (ruta) o entrena.
const DIA=864e5,PLAZO=/\b(d[ií]as?|mes(es)?|años?|horas?|plazo)\b|\b(19|20)\d\d\b/i,CIFRA=/^\W*\d/;
const pl=(n,uno,varios)=>n===1?uno:varios;
const practica=(ids,texto)=>ids.length?{boton:texto||pl(ids.length,'Practicarla','Practicar '+Math.min(5,ids.length)),ids:ids.slice(0,5)}:{};

export function datos(a,{S,byId,temas,porCazar,erratas,entrenos,hoy,ahora=Date.now(),azar=Math.random,proximoOpen}){
  const R=[];for(const k in S.daily)for(const h in S.daily[k]){const e=S.daily[k][h],q=byId(e.id);if(q&&q.c!=null)R.push({k,q,t:e.t||Date.parse(k),blanco:e.a==null,ok:e.a===q.c})}
  R.sort((x,y)=>x.t-y.t);
  const ultima=new Map(R.map(r=>[r.q.id,r])),vistas=[...ultima.values()].map(r=>r.q),st=id=>S.stats[id]||{ok:0,ko:0},mezcla=L=>L.map(x=>[azar(),x]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
  const peor=L=>mezcla(L).sort((x,y)=>(st(y.id).ko-st(y.id).ok)-(st(x.id).ko-st(x.id).ok)).map(q=>q.id);
  const porTema=new Map();for(const q of vistas){const s=st(q.id),t=porTema.get(q.t)||{t:q.t,ok:0,n:0,ult:0,qs:[]};t.ok+=s.ok;t.n+=s.ok+s.ko;t.ult=Math.max(t.ult,ultima.get(q.id).t);t.qs.push(q);porTema.set(q.t,t)}
  const flojo=()=>[...porTema.values()].filter(t=>t.n>=3).sort((x,y)=>x.ok/x.n-y.ok/y.n)[0];
  const repetidas=()=>peor(vistas.filter(q=>st(q.id).ko>=2));
  const deHoy=()=>{const d=R.at(-1)?.k;return {d,ids:peor([...new Set(R.filter(r=>r.k===d&&!r.ok).map(r=>r.q))])}};
  const sinTocar=()=>temas.filter(t=>!porTema.has(t));
  const F={
    rana(){const n=porCazar.length;return {vigila:'Vigila tus fallos',cifra:n,que:pl(n,'fallo de Hoy sin acertar','fallos de Hoy sin acertar'),consejo:n?'Son los puntos que tienes más cerca.':'Ninguno pendiente. Sigue así.',...(n&&{boton:n>5?'Cazar 5':pl(n,'Cazarlo','Cazarlos'),ids:mezcla(porCazar).slice(0,5).map(q=>q.id)})}},
    mamut(){const L=repetidas();return {vigila:'Carga con las que repites mal',cifra:L.length,que:pl(L.length,'pregunta fallada dos veces o más','preguntas falladas dos veces o más'),consejo:L.length?'Estas no se arreglan leyendo: vuelve a contestarlas.':'Ninguna se te ha atravesado.',...practica(L)}},
    fenix(){let L=vistas.filter(q=>S.fallos.includes(q.id)&&st(q.id).ok>0);const caidas=L.length;if(!caidas)L=vistas.filter(q=>ultima.get(q.id).ok&&ahora-ultima.get(q.id).t>21*DIA);
      return {vigila:'Recupera lo que sabías',cifra:L.length,que:caidas?pl(L.length,'pregunta que acertabas y ya fallas','preguntas que acertabas y ya fallas'):pl(L.length,'acierto de hace más de tres semanas','aciertos de hace más de tres semanas'),consejo:L.length?'Rescátalas antes de que se olviden del todo.':'Todavía no se te ha escapado nada.',...practica(mezcla(L).map(q=>q.id),L.length&&'Recuperar '+Math.min(5,L.length))}},
    sable(){const t=flojo();return t?{vigila:'Ataca tu tema más flojo',cifra:Math.round(100*t.ok/t.n)+' %',que:'de aciertos en '+t.t,consejo:'Es donde más puedes subir.',...practica(peor(t.qs),'Atacar '+Math.min(5,t.qs.length))}:{vigila:'Ataca tu tema más flojo',consejo:'Aún no hay respuestas suficientes. Contesta más en Hoy.'}},
    oso(){const t=[...porTema.values()].sort((x,y)=>x.ult-y.ult)[0];if(!t)return {vigila:'Despierta lo abandonado',consejo:'Contesta en Hoy y te diré qué vas dejando atrás.'};const d=Math.round((Date.parse(hoy)-Date.parse(ultima.get(t.qs.reduce((x,y)=>ultima.get(x.id).t>ultima.get(y.id).t?x:y).id).k))/DIA);   // días de calendario
      return {vigila:'Despierta lo abandonado',cifra:d,que:pl(d,'día','días')+' sin tocar '+t.t,consejo:'Un repaso corto basta para que no se pierda.',...practica(peor(t.qs),'Despertarlo')}},
    tejon(){const L=sinTocar();return {vigila:'Se mete donde no has entrado',cifra:L.length,que:pl(L.length,'tema sin ninguna respuesta en Hoy','temas sin ninguna respuesta en Hoy'),consejo:L.length?'Empieza por '+L[0]+'.':'Los has tocado todos.',...(L.length&&{boton:'Ir a Test',ir:'test'})}},
    cobra(){const L=vistas.filter(q=>q.o.every(o=>CIFRA.test(o)));return {vigila:'Muerde las cifras',cifra:L.length,que:pl(L.length,'pregunta de cifras que has visto','preguntas de cifras que has visto'),consejo:L.length?'Los números se parecen: repítelos hasta no dudar.':'Aún no te ha salido ninguna en Hoy.',...practica(peor(L))}},
    bisonte(){const L=vistas.filter(q=>q.o.filter(o=>PLAZO.test(o)).length>1);return {vigila:'Embiste plazos y fechas',cifra:L.length,que:pl(L.length,'pregunta de plazos que has visto','preguntas de plazos que has visto'),consejo:L.length?'Relaciona cada plazo con quién lo tiene que cumplir.':'Aún no te ha salido ninguna en Hoy.',...practica(peor(L))}},
    murcielago(){const {d,ids}=deHoy();return {vigila:'Repasa antes de dormir',cifra:ids.length,que:pl(ids.length,'fallo o blanco','fallos o blancos')+(d===hoy?' de hoy':' de tu último día'),consejo:ids.length?'Repásalos esta noche: mientras duermes se fijan.':'Nada que repasar. A dormir.',...practica(ids,'Repasar '+Math.min(5,ids.length))}},
    lobo(){const L=mezcla(vistas.filter(q=>q.rec&&S.fallos.includes(q.id))),q=L[0]||mezcla(vistas.filter(q=>q.rec))[0];return q?{vigila:'Trae un truco de su manada',consejo:q.rec.replace(/<[^>]+>/g,''),boton:'Ponme a prueba',ids:[q.id]}:{vigila:'Trae un truco de su manada',consejo:'Contesta en Hoy y guardaré trucos de lo que te salga.'}},
    ptero(){const b=R.filter(r=>r.blanco).length;return {vigila:'Vigila tus blancos',cifra:b,que:pl(b,'pregunta de Hoy dejada en blanco','preguntas de Hoy dejadas en blanco'),consejo:'Con 3 opciones y el fallo restando un tercio, contestar al azar suma de media. No dejes blancos.'}},
    raptor(){const L=mezcla(vistas).slice(0,5);return {vigila:'Mide tu velocidad',consejo:'En el examen tienes un minuto por pregunta. Al acabar te digo a qué ritmo vas.',...(L.length&&{boton:'Contrarreloj',ids:L.map(q=>q.id),crono:true})}},
    golem(){const n=porTema.size,total=temas.length,dias=R.length?Math.max(1,Math.ceil((ahora-R[0].t)/DIA)):0,faltan=total-n;
      return {vigila:'Mide si llegas a todo',cifra:n+' de '+total,que:'temas tocados en Hoy',consejo:!n?'Empieza hoy y calcularé tu ritmo.':!faltan?'Ya has pasado por todos. Ahora toca repetir.':dias<7?'Con una semana de respuestas calculo cuándo los habrás tocado todos.':'A tu ritmo, los habrás tocado todos en unas '+Math.ceil(faltan/(n/(dias/7)))+' semanas.'}},
    hercules(){const k=proximoOpen(hoy),d=Math.round((Date.parse(k)-Date.parse(hoy))/DIA);return {vigila:'Te entrena para el día grande',cifra:d,que:pl(d,'día para el próximo simulacro','días para el próximo simulacro'),consejo:'Mismo formato que el examen. Apúntate y mídete.',boton:'Ver el Open',ir:'open'}},
    cocodrilo(){return {vigila:'Acecha tus tarjetas',consejo:'Las que tocan hoy no esperan. Despáchalas antes que nada.',boton:'Abrir Monkey',ir:'tarjetas'}},
    buho(){const n=erratas.length;return {vigila:'Ve las erratas en la oscuridad',cifra:n,que:pl(n,'errata apuntada en los manuales','erratas apuntadas en los manuales'),consejo:'Que no te aprendas algo que el manual dice mal.',boton:'Verlas en Repaso',ir:'repaso'}},
    gorila(){const n=entrenos.filter(k=>ahora-Date.parse(k)<7*DIA).length;return {vigila:'Cuida tus físicas',cifra:n,que:pl(n,'día entrenado esta semana','días entrenados esta semana'),consejo:n>2?'Buen ritmo. Descansa también.':'El examen no acaba en el papel.',...(!entrenos.includes(hoy)&&{boton:'Hoy he entrenado',entrena:true})}},
    dragon(){const v='Elige qué estudiar hoy';
      for(const [animal,por] of [['rana','Empieza por tus fallos.'],['mamut','Hoy, las que repites mal.'],['murcielago','Repasa lo último que fallaste.']]){const f=F[animal]();if(f.ids)return {...f,vigila:v,consejo:por}}
      const t=flojo();if(t&&t.ok<t.n)return {...F.sable(),vigila:v,consejo:'Hoy, tu tema más flojo.'};
      return {...F.tejon(),vigila:v,consejo:sinTocar().length?'Hoy, un tema nuevo: '+sinTocar()[0]+'.':'Vas al día. Haz un test.',boton:'Ir a Test',ir:'test'}}
  };
  return F[a]();
}
