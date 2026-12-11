// Progreso: fusión del progreso de Madrid entre dispositivos (11/12/2026).
// Regla de oro: al juntar lo de este navegador (local) con lo de la cuenta (remoto) nunca se pierde nada.
// Función pura: no toca ni local ni remoto; devuelve los campos fusionados.
// Se carga en index.html como script normal (deja globalThis.Progreso) y en las pruebas con import.
(function (root) {
  'use strict';
  // Espera para agrupar escrituras y lecturas en la nube (guardado, ranking y lectura del perfil).
  const ESPERA_NUBE = 120000;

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
    // Días: por cada día, las horas de los dos lados; si una hora está en los dos, gana la local.
    const daily = Object.assign({}, L.daily);
    for (const k in R.daily || {}) daily[k] = Object.assign({}, R.daily[k], (L.daily || {})[k] || {});
    // Primer día: el más antiguo.
    const start = R.start && (!L.start || R.start < L.start) ? R.start : L.start;
    // Guardadas: gana la marca más reciente (en valor absoluto: negativa = quitada).
    const guard = Object.assign({}, L.guard);
    for (const id in R.guard || {}) { const t = R.guard[id]; if (!(id in guard) || Math.abs(t) > Math.abs(guard[id])) guard[id] = t; }
    // Desempates: gana el terminado, y si no, el que empezó antes.
    const des = Object.assign({}, L.des);
    for (const m in R.des || {}) { const a = des[m], b = R.des[m]; if (!a || (b.fin && !a.fin) || (b.ini < a.ini)) des[m] = b; }
    // Tirada, gastos y tachones: la unión; si una clave está en los dos, gana la local.
    const tir = Object.assign({}, R.tir, L.tir);
    const gasto = Object.assign({}, R.gasto, L.gasto);
    const tach = Object.assign({}, R.tach, L.tach);
    // Resúmenes semanales ya vistos (en cualquier dispositivo): la unión.
    const rs = Object.assign({}, R.rs, L.rs);
    return { stats, fallos, daily, start, guard, des, tir, gasto, tach, rs };
  }

  root.Progreso = { ESPERA_NUBE, fusionar };
})(typeof window !== 'undefined' ? window : globalThis);
