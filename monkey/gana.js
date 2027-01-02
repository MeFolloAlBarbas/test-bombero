// Quién gana una tarjeta (18/12/2026): la única regla para juntar dos versiones de una tarjeta, al sincronizar (monkey/sync.js)
// y en la mudanza de dirección (mudanza.js).
// Como Anki: gana el cambio más reciente: primero la última respuesta y, si es la misma, la última modificación.
// Deshacer y «Volver a como estaba» también cuentan (2/1/2027): la tarjeta guarda hasta qué respuesta se deshizo (deshechaEn). Así, una
// respuesta más antigua solo gana si la otra deshizo la de aquí; si no lo dice, es que la otra no la conocía, y se queda la más reciente.
// Además (Anki no lo tiene), lo estudiado no baja: con la misma última respuesta, la versión con menos estudio (sin fase o con
// menos respuestas) no gana nunca. Así un dispositivo que deja una tarjeta «nueva» sin responderla (al traer o reimportar un
// mazo) no borra lo estudiado en los demás (incidente del 18/12).
// Script normal (deja globalThis.Gana) para mudanza.html y traer.html; en los módulos y en las pruebas, con import.
(function (root) {
  const n = x => Number(x) || 0, estudiada = c => (c.phase || 'new') === 'new' ? 0 : 1, estudio = c => n(c.totalResponses) + n(c.monkeyReviewCount);
  // Menos estudio: primero sin fase, después menos respuestas. Es un orden total: de dos versiones distintas solo una puede perder
  // (si no, dos dispositivos se rechazarían la suya para siempre).
  const menos = (x, y) => (estudiada(x) - estudiada(y) || estudio(x) - estudio(y)) < 0;
  const hasta = c => Math.max(n(c.lastAnsweredAt), n(c.deshechaEn));
  /** Cuál sabe más de las respuestas: > 0, «otra»; < 0, «esta»; 0, las dos lo mismo. Con la misma respuesta, respondida en una y deshecha en la otra, la deshecha. */
  const sabeMas = (esta, otra) => hasta(otra) - hasta(esta) || n(esta.lastAnsweredAt) - n(otra.lastAnsweredAt);
  /** ¿Debe «otra» sustituir a «esta»? Las dos son tarjetas enteras. cambiada:false = «esta» no ha cambiado desde que se sincronizó.
   *  manda:true = la persona ha elegido «otra» (bajar lo de la nube): gana aunque sea más antigua. */
  function gana(esta, otra, { cambiada = true, manda = false } = {}) {
    if (!esta) return true;
    const mas = sabeMas(esta, otra);
    if (mas && !manda) return mas > 0;
    if (n(esta.lastAnsweredAt) && n(esta.lastAnsweredAt) === n(otra.lastAnsweredAt) && menos(otra, esta)) return false;
    return manda || !cambiada || n(otra.updatedAt) > n(esta.updatedAt);
  }
  root.Gana = { gana, sabeMas };
})(typeof window !== 'undefined' ? window : globalThis);
