// «Ver en el temario»: qué texto o página tiene cada tarjeta. Al publicar, monkey/temario.json se parte por mazos (scripts/temario-por-mazos.mjs), para bajar
// solo la lista del que se estudia (entre 1 y 15 KB, y no 310). Si no hay lista para ese mazo (una tarjeta pasada a otro, la web sin publicar), vale la entera.
export function crearEnlaces(trae){
  const listas={},piden={};
  // demo: de qué mazo salió cada tarjeta de la demo. La Comunidad va entera en una lista.
  const lista=(c,{bcm,demo})=>{const [,sk,id]=/^anki-deck:([^:]+):(\d+)$/.exec(c.deckId)||[];return bcm?'bcm':demo?.[c.sourceCardId]||(sk&&c.id.split(':')[1]===sk?id:'');};
  const pide=n=>piden[n]??=(n?trae(`./temario/${n}.json`).catch(()=>pide('').then(()=>listas[''])):trae('./temario.json').catch(()=>({}))).then(j=>{listas[n]=j;});
  return {de:(c,o)=>listas[lista(c,o)]?.[c.sourceCardId],falta:(c,o)=>!listas[lista(c,o)],trae:(c,o)=>pide(lista(c,o))};
}
