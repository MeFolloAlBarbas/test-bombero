// El texto que se toca viaja hasta ser el título de lo que se abre (Pedro, 22/12), también entre páginas. Los dos llevan el mismo data-viaja.
// A mano y no con @view-transition: probado, dejaba la pantalla en negro 0,3 s una de cada ocho veces.
addEventListener('click',e=>{const L=e.target.closest?.('a,.inv')?.querySelectorAll('[data-viaja]');if(!L?.length||e.ctrlKey||e.metaKey||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const v={};for(const x of L){const r=x.getBoundingClientRect();v[x.dataset.viaja]=[r.left,r.top+r.height/2,parseFloat(getComputedStyle(x).fontSize)]}
  try{sessionStorage.viaje=JSON.stringify({t:Date.now(),v})}catch(e){}});
// Se llama al pintar el destino. Si se repinta a mitad de camino, sigue por donde iba. resto: lo demás, que aparece poco a poco.
globalThis.llegaViaje=(donde,resto=[])=>{let j;try{j=JSON.parse(sessionStorage.viaje||'0')}catch(e){}if(!j)return;
  const T=340,ya=Date.now();j.ini||=ya;if(j.ini-j.t>2500||ya-j.ini>T){try{delete sessionStorage.viaje}catch(e){}return}try{sessionStorage.viaje=JSON.stringify(j)}catch(e){}
  const mueve=(x,k,o)=>{x.animate(k,{duration:T,easing:'cubic-bezier(.3,0,.1,1)',...o}).currentTime=ya-j.ini};
  for(const x of donde.querySelectorAll('[data-viaja]')){const a=j.v[x.dataset.viaja];if(!a)continue;const r=x.getBoundingClientRect(),e=a[2]/parseFloat(getComputedStyle(x).fontSize);
    mueve(x,[{transformOrigin:'0 50%',transform:`translate(${a[0]-r.left}px,${a[1]-r.top-r.height/2}px) scale(${e})`},{transformOrigin:'0 50%',transform:'none'}])}
  for(const x of resto)mueve(x,[{opacity:0},{opacity:1}],{easing:'ease-out'})};
