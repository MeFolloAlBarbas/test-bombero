// Cola de envíos (24/12/2026): lo que se hace en la web y tiene que llegar al servidor aunque ahora no haya conexión. La usan Test (tandas y Rápidas) y el
// duelo; antes cada uno tenía la suya, con reglas distintas. Pruebas en tests/cola.test.js.
//
// ver(): la lista guardada de quien la usa, en orden. guarda(): la escribe en el navegador. envia(x): lo manda; falla si no llega.
// hecho(x, r): ya está en el servidor, que ha contestado r.

// El servidor ha entendido el envío y ha dicho que no: repetirlo daría lo mismo. Lo demás (sin red, 401, 403, 429, 5xx) puede arreglarse solo y espera.
const esNo = e => [400, 404, 409, 413].includes(e?.estado);

export function crearCola({ ver, guarda, envia, hecho = () => {} }) {
  let va = null;
  // De uno en uno. La lista se vuelve a mirar tras cada envío: lo que se mete a medias sale en la misma pasada.
  const vacia = () => va ||= (async () => {
    while (ver().length) {
      const x = ver()[0]; let r, no = false;
      try { r = await envia(x); } catch (e) { if (!esNo(e)) return; no = true; }
      const i = ver().indexOf(x); if (i >= 0) ver().splice(i, 1); guarda();   // otra ventana puede haberlo quitado ya (ventanas.js)
      if (!no) hecho(x, r);
    }
  })().finally(() => { va = null; });
  // Se reintenta al volver la red y al volver a la web; con la lista vacía no se pide nada.
  globalThis.addEventListener?.('online', vacia);
  globalThis.document?.addEventListener('visibilitychange', () => { if (!document.hidden) vacia(); });
  return { vacia, mete(x) { ver().push(x); guarda(); return vacia(); } };
}
