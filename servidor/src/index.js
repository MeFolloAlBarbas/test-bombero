// Servidor de test-bombero en Cloudflare (11/12/2026). De momento solo comprueba que el despliegue funciona.
export default {
  async fetch(req){
    const url=new URL(req.url);
    const cab={'content-type':'application/json; charset=utf-8','access-control-allow-origin':'https://mefolloalbarbas.github.io'};
    if(url.pathname==='/salud')return new Response(JSON.stringify({ok:true,servicio:'test-bombero-api',hora:new Date().toISOString()}),{headers:cab});
    return new Response(JSON.stringify({error:'no encontrado'}),{status:404,headers:cab});
  }
};
