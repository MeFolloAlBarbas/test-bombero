// Progreso: fusión del progreso de Madrid entre dispositivos (11/12/2026).
// Regla de oro: al juntar lo de este navegador (local) con lo de la cuenta (remoto) nunca se pierde nada.
// Función pura: no toca ni local ni remoto; devuelve los campos fusionados.
// Se carga en index.html como script normal (deja globalThis.Progreso) y en las pruebas con import.
(function (root) {
  'use strict';
  // Espera para agrupar escrituras y lecturas en la nube (guardado, ranking y lectura del perfil).
  const ESPERA_NUBE = 120000;

  // De dos respuestas a la misma hora, la que se dio primero.
  function primera(l, r) {
    const tl = l && l.t, tr = r && r.t;
    if (tl && tr) return tr < tl ? r : l;
    if (tl && !tr) return r;
    return l;
  }

  // Fallos que vuelven (22/12): una pregunta fallada se pregunta otra vez a los 3 días y, si se acierta, a los 10. Con dos aciertos
  // seguidos sale de Fallos; si se falla, empieza de nuevo. r: {n: aciertos seguidos, t: último repaso}; fallo: cuándo se falló.
  const DIA = 864e5, PLAZOS = [3, 10];
  const repaso = (r, fallo) => r && r.t > fallo ? r : { n: 0, t: fallo };
  const aprendida = (r, fallo) => repaso(r, fallo).n >= PLAZOS.length;
  const vence = (r, fallo) => { const x = repaso(r, fallo); return aprendida(r, fallo) ? Infinity : x.t + PLAZOS[x.n] * DIA - DIA / 2; };   // medio día de margen: no depende de la hora
  const repasada = (r, fallo, bien, ahora) => ({ n: bien ? repaso(r, fallo).n + 1 : 0, t: ahora });

  function fusionar(L, R) {
    L = L || {}; R = R || {};
    // Estadísticas por pregunta: se queda el máximo de aciertos y de fallos de cada lado.
    const stats = Object.assign({}, L.stats);
    for (const id in R.stats || {}) {
      const a = stats[id], b = R.stats[id];
      stats[id] = !a ? b : { ok: Math.max(a.ok, b.ok), ko: Math.max(a.ko, b.ko) };
    }
    // Fallos: la unión.
    const fallos = [...new Set([...(R.fallos || []), ...(L.fallos || [])])];
    // Días: por cada día, las horas de los dos lados. Si una hora está en los dos (respondida en dos dispositivos),
    // gana la que se respondió PRIMERO (12/12: cada pregunta del día se responde una sola vez; antes ganaba la local y
    // una segunda respuesta desde otro dispositivo podía tapar la primera, p. ej. un fallo salvado por el escudo).
    // Las respuestas llevan t (hora); una sin t es de antes del 12/12, así que es la más antigua. Sin t en ninguna, la local.
    const daily = Object.assign({}, L.daily);
    for (const k in R.daily || {}) {
      const l = (L.daily || {})[k] || {}, r = R.daily[k], d = Object.assign({}, r, l);
      for (const h in r) if (h in l) d[h] = primera(l[h], r[h]);
      daily[k] = d;
    }
    // Primer día: el más antiguo.
    const start = R.start && (!L.start || R.start < L.start) ? R.start : L.start;
    // Guardadas: gana la marca más reciente (en valor absoluto: negativa = quitada).
    const guard = Object.assign({}, L.guard);
    for (const id in R.guard || {}) { const t = R.guard[id]; if (!(id in guard) || Math.abs(t) > Math.abs(guard[id])) guard[id] = t; }
    // Repasos de Fallos: gana el último hecho.
    const rep = Object.assign({}, L.rep);
    for (const id in R.rep || {}) if (!rep[id] || R.rep[id].t > rep[id].t) rep[id] = R.rep[id];
    // Desempates: gana el terminado, y si no, el que empezó antes.
    const des = Object.assign({}, L.des);
    for (const m in R.des || {}) { const a = des[m], b = R.des[m]; if (!a || (b.fin && !a.fin) || (b.ini < a.ini)) des[m] = b; }
    // Tirada, gastos y tachones: la unión; si una clave está en los dos, gana la local.
    const tir = Object.assign({}, R.tir, L.tir);
    const gasto = Object.assign({}, R.gasto, L.gasto);
    const tach = Object.assign({}, R.tach, L.tach);
    // Resúmenes semanales ya vistos (en cualquier dispositivo): la unión.
    const rs = Object.assign({}, R.rs, L.rs);
    // Cartas de prestigio: {p: la puesta, t: cuándo se puso, v: la última descubierta}. Gana la puesta más reciente; lo descubierto no se pierde.
    const a = L.carta, b = R.carta, carta = a && b ? { ...((b.t || 0) > (a.t || 0) ? b : a), v: Math.max(a.v || 0, b.v || 0) } : a || b;
    // Cartas de evento ya descubiertas: la unión.
    const cev = L.cev || R.cev ? { ...L.cev, ...R.cev } : null;
    // Comunidad: semanas en que publicó, preguntas acertadas y corazones dados. La unión: aunque la pregunta se borre, sus puntos se quedan.
    const com = L.com || R.com ? { p: { ...L.com?.p, ...R.com?.p }, a: { ...L.com?.a, ...R.com?.a }, m: { ...L.com?.m, ...R.com?.m } } : null;
    // Tandas de la pestaña Test: la unión; cada una la corrige el servidor una sola vez.
    const test = L.test || R.test ? { ...L.test, ...R.test } : null;
    // Mensajes del ranking leídos, por persona: hasta el más reciente que se ha visto en cualquier dispositivo.
    const msj = L.msj || R.msj ? { ...L.msj } : null;
    for (const o in R.msj || {}) msj[o] = Math.max(msj[o] || 0, R.msj[o]);
    return { stats, fallos, daily, start, guard, rep, des, tir, gasto, tach, rs, ...(carta ? { carta } : {}), ...(cev ? { cev } : {}), ...(com ? { com } : {}), ...(test ? { test } : {}), ...(msj ? { msj } : {}) };
  }

  root.Progreso = { ESPERA_NUBE, PLAZOS, aprendida, vence, repasada, fusionar };
})(typeof window !== 'undefined' ? window : globalThis);
