// Quién gana una tarjeta (18/12/2026): la única regla para juntar dos versiones de una tarjeta, al sincronizar (monkey/sync.js)
// y en la mudanza de dirección (mudanza.js).
// Como Anki: gana el cambio más reciente: primero la última respuesta y, si es la misma, la última modificación.
// Además (Anki no lo tiene), lo estudiado no baja: con la misma última respuesta, la versión con menos estudio (sin fase o con
// menos respuestas) no gana nunca. Así un dispositivo que deja una tarjeta «nueva» sin responderla (al traer o reimportar un
// mazo) no borra lo estudiado en los demás (incidente del 18/12). Deshacer o «Volver a como estaba» sí bajan: cambian la última respuesta.
// Script normal (deja globalThis.Gana) para mudanza.html y traer.html; en los módulos y en las pruebas, con import.
(function (root) {
  const n = x => Number(x) || 0, nueva = c => (c.phase || 'new') === 'new', estudio = c => n(c.totalResponses) + n(c.monkeyReviewCount);
  /** ¿Debe «otra» sustituir a «esta»? Las dos son tarjetas enteras. cambiada:false = «esta» no ha cambiado desde que se sincronizó. */
  function gana(esta, otra, { cambiada = true } = {}) {
    if (!esta) return true;
    const a = n(esta.lastAnsweredAt), b = n(otra.lastAnsweredAt);
    if (a && a === b && ((nueva(otra) && !nueva(esta)) || estudio(otra) < estudio(esta))) return false;
    if (!cambiada) return true;
    if (a !== b) return b > a;
    return n(otra.updatedAt) > n(esta.updatedAt);
  }
  root.Gana = { gana };
})(typeof window !== 'undefined' ? window : globalThis);
