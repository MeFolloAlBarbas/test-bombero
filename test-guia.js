// Cómo funciona Test, para quien lo acaba de pagar (Pedro, 1/1/2027). Sale sola la primera vez, sin enlace para volver (Pedro, 1/1). La pregunta de ejemplo es inventada y nada se guarda. bcm: la Comunidad de Madrid (1/1), con su examen.
const O=[['Echarle agua','El agua se hace vapor de golpe y lanza el aceite ardiendo.'],['Taparla y apagar el fuego',''],['Llevarla al fregadero','Al moverla derramas el aceite ardiendo.']];
const ej=()=>`<div class="tg-q"><p>Arde el aceite de una sartén. ¿Qué haces?</p>${O.map((o,i)=>`<button type="button" data-o="${i}"><b>${'ABC'[i]}</b><span>${o[0]}</span></button>`).join('')}</div>`;
const filas=L=>`<ul>${L.map(([a,b])=>`<li><b>${a}</b><span>${b}</span></li>`).join('')}</ul>`;
const P=bcm=>[
  [bcm?'Preguntas como las del examen':'Preguntas, no relleno',bcm?'Cortas y con cuatro respuestas, como las del último examen.':'No hemos engordado la batería preguntando cada número de cada tabla. Preguntar de más te hace estudiar de más y no te sube la nota.',filas([bcm?['Todo el temario','Los 35 temas']:['Lo que puede caer','Conceptos, qué se hace y las cifras que hay que saber'],['Escritas para entender','Cada una con su explicación'],['Con su fuente','Después de responder, «Ver en el temario»']])],
  ['Aquí cada fallo te enseña','Prueba con esta.',ej()],
  ['Tres formas de entrenar','Elige según el rato que tengas.',filas([['Simulacro',`${bcm?'140 preguntas en 140':'90 preguntas en 90'} minutos, como el examen. Cada fallo resta 0,33.`],['Por temas','Uno o varios. Con la respuesta al momento o al final.'],bcm?['Psicotécnico','La otra parte del examen: razonamiento, espacial y atención.']:['Rápidas','De una línea, una detrás de otra.']])],
  ['No repites por repetir','Primero salen preguntas nuevas. Lo que fallas no se pierde.',filas([['Fallas una','Queda apuntado ese apartado del temario'],['En Hoy','Lo comparas con la buena y otro día te cae una parecida'],['La aciertas','Fallo cerrado']])],
];
export function abrirGuia(bcm){const L=P(bcm);return new Promise(ok=>{
  const d=document.createElement('dialog');d.className='tg';d.dataset.noswipe='';d.setAttribute('aria-label','Cómo funciona Test');let i=0;
  const pinta=()=>{const [t,s,c]=L[i];d.innerHTML=`<header><button type="button" data-g="atras"${i?'':' hidden'}>Atrás</button><div aria-label="Paso ${i+1} de ${L.length}" role="img">${L.map((_,k)=>`<i${k<=i?' class="on"':''}></i>`).join('')}</div><button type="button" data-g="fin">Saltar</button></header><main><h3 tabindex="-1">${t}</h3><p>${s}</p>${c}</main><button type="button" class="tg-sig" data-g="${i<L.length-1?'sigue':'fin'}">${i<L.length-1?'Siguiente':'Empezar'}</button>`;d.querySelector('h3').focus()};
  d.addEventListener('click',e=>{const o=e.target.closest('[data-o]');
    if(o){const B=d.querySelectorAll('[data-o]');B.forEach((b,k)=>{b.disabled=true;if(k===1)b.className='ok';if(O[k][1])b.insertAdjacentHTML('beforeend',`<small>${O[k][1]}</small>`)});if(o.dataset.o!=='1')o.className='ko';d.querySelector('main>p').textContent='Ves la buena y por qué no valen las otras.';return}
    const a=e.target.closest('[data-g]')?.dataset.g;if(a==='sigue'){i++;pinta()}else if(a==='atras'){i--;pinta()}else if(a==='fin')d.close()});
  d.addEventListener('close',()=>{d.remove();ok()});document.body.append(d);d.showModal();pinta()})}
