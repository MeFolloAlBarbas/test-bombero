// Lo que dice la mascota. Habla solo cuando ha pasado algo: la primera vez, preguntas de Hoy contestadas o un cambio en lo que vigila.
// Por animal: tres nombres, cómo se presenta, qué añade cuando va bien y cuando va mal, y la pose con la que responde al tocarlo.
const A={
sable:[['Colmillo','Zarpa','Brasa'],'Busco tu tema más flojo.','Así se caza.','A por ese tema.',4],
raptor:[['Filo','Rayo','Garra'],'Yo cuento tus segundos.','Y sin perder tiempo.','Rápido, otra vez.',3],
ptero:[['Vela','Risco','Ala'],'Vigilo lo que dejas en blanco.','Así se vuela.','Desde arriba se ven.',6],
cocodrilo:[['Musgo','Tronco','Muela'],'Me quedo con lo que se te escapa.','Bien.','No se me escapa.',3],
cobra:[['Siseo','Daga','Lazo'],'Las cifras son mías.','Sssin un fallo.','Esssa la repetimos.',3],
bisonte:[['Toro','Trueno','Bruno'],'Embisto plazos y fechas.','Arrasado.','Volvemos a embestir.',6],
lobo:[['Bruma','Ceniza','Aullido'],'Traigo trucos de la manada.','La manada aprueba.','Tengo un truco para eso.',4],
oso:[['Nieve','Polo','Témpano'],'No dejo que abandones un tema.','Con calma, muy bien.','Con calma, se arregla.',3],
mamut:[['Roco','Tundra','Marfil'],'Cargo con lo que repites mal.','Peso que me quitas.','Me lo apunto en la trompa.',4],
tejon:[['Terco','Raya','Pico'],'Me meto donde no has entrado.','Ni un rasguño.','Escarbamos ahí.',6],
rana:[['Gota','Añil','Charco'],'Me como tus fallos.','Hoy no ceno.','Los guardo en la charca.',4],
buho:[['Sabio','Nox','Pluma'],'Veo las erratas a oscuras.','Lo he visto todo bien.','Lo he visto. Míralo.',6],
gorila:[['Kong','Roble','Puño'],'Cuido tus físicas.','Cabeza fuerte.','Cabeza también se entrena.',4],
murcielago:[['Sombra','Eco','Grieta'],'Repaso contigo antes de dormir.','Duerme tranquilo.','Esta noche lo repasamos.',3],
dragon:[['Tizón','Ascua','Fuego'],'Yo elijo qué estudias hoy.','Ardiendo.','Lo quemamos luego.',4],
fenix:[['Alba','Llama','Sol'],'Recupero lo que sabías.','Sigue vivo.','Vuelve de las cenizas.',6],
hercules:[['Atlas','Coraza','Cuerno'],'Cargo con lo que ya cayó.','Carga ligera.','Eso lo levanto yo.',6],
golem:[['Canto','Basalto','Peñón'],'Mido si llegas a todo.','Piedra sobre piedra.','Se reconstruye.',4]};
export const nombres=a=>A[a][0],toque=a=>A[a][4];
const pl=(n,uno,varios)=>n+' '+(n===1?uno:varios);
// visto: {t: la última respuesta ya comentada, f: lo último que dijo de lo suyo}. Devuelve {texto,boton,visto} o null si no hay novedad.
export function novedad(a,{visto,S,byId,nombre=t=>t,n,d}){
  const [,intro,bien,mal]=A[a],R=[];for(const k in S.daily)for(const h in S.daily[k]){const e=S.daily[k][h],q=byId(e.id);if(q&&q.c!=null&&e.t)R.push({q,t:e.t,ok:e.a===q.c})}
  const t=R.reduce((m,r)=>Math.max(m,r.t),visto?.t||0),f=d.cifra===undefined?'':d.cifra+'|'+d.que,sal=(texto,boton)=>({texto,boton,visto:{t,f}});
  if(!visto)return sal('Soy '+n+'. '+intro,!!d.boton);
  const nuevas=R.filter(r=>r.t>visto.t),fallos=nuevas.filter(r=>!r.ok);
  if(fallos.length){const temas={};for(const r of fallos){const x=nombre(r.q.t);temas[x]=(temas[x]||0)+1}const [tema]=Object.entries(temas).sort((x,y)=>y[1]-x[1])[0];
    return sal(pl(fallos.length,'fallo','fallos')+(Object.keys(temas).length>1?', sobre todo en ':' en ')+tema+'. '+mal,false)}
  if(nuevas.length)return sal((nuevas.length===1?'Esa, bien. ':nuevas.length+' de '+nuevas.length+'. ')+bien,false);
  if(!f||f===visto.f||d.cifra===0)return null;
  if(a==='gorila')return sal(d.que.split(',')[0]+' es lo más flojo. '+d.consejo.split('. ')[0].replace(/\.$/,'')+'.',!!d.boton);
  return sal(d.cifra+' '+d.que+'.',!!d.boton);
}
