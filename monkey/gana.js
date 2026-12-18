// Quién gana una tarjeta (18/12/2026): la única regla para juntar dos versiones de una tarjeta, al sincronizar (monkey/sync.js)
// y en la mudanza de dirección (mudanza.js).
// Como Anki: gana el cambio más reciente: primero la última respuesta y, si es la misma, la última modificación.
// Además (Anki no lo tiene), lo estudiado no baja: con la misma última respuesta, la versión con menos estudio (sin fase o con
// menos respuestas) no gana nunca. Así un dispositivo que deja una tarjeta «nueva» sin responderla (al traer o reimportar un
// mazo) no borra lo estudiado en los demás (incidente del 18/12). Deshacer o «Volver a como estaba» sí bajan: cambian la última respuesta.
// Si los dos han cambiado y la otra trae una respuesta más antigua, es que la otra deshizo: gana si la respuesta de aquí ya se había
// sincronizado (sincronizada: la última respuesta de esta tarjeta que ya se intercambió). Si no, aquí hay una respuesta que la otra no conoce.
// Script normal (deja globalThis.Gana) para mudanza.html y traer.html; en los módulos y en las pruebas, con import.
(function (root) {
  const n = x => Number(x) || 0, estudiada = c => (c.phase || 'new') === 'new' ? 0 : 1, estudio = c => n(c.totalResponses) + n(c.monkeyReviewCount);
  // Menos estudio: primero sin fase, después menos respuestas. Es un orden total: de dos versiones distintas solo una puede perder
  // (si no, dos dispositivos se rechazarían la suya para siempre).
  const menos = (x, y) => (estudiada(x) - estudiada(y) || estudio(x) - estudio(y)) < 0;
  /** ¿Debe «otra» sustituir a «esta»? Las dos son tarjetas enteras. cambiada:false = «esta» no ha cambiado desde que se sincronizó. */
  function gana(esta, otra, { cambiada = true, sincronizada = 0 } = {}) {
    if (!esta) return true;
    const a = n(esta.lastAnsweredAt), b = n(otra.lastAnsweredAt);
    if (a && a === b && menos(otra, esta)) return false;
    if (!cambiada) return true;
    if (a !== b) return b > a || (a <= n(sincronizada) && n(otra.updatedAt) > n(esta.updatedAt));
    return n(otra.updatedAt) > n(esta.updatedAt);
  }
  root.Gana = { gana };
})(typeof window !== 'undefined' ? window : globalThis);
