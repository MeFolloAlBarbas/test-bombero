// Ranking semanal: reglas puras (16/12/2026). Quién va en cada puesto, el corte, el desempate, cuándo se cierra una semana,
// la corona y las rayas, y qué se puede mandar a la nube. No toca la pantalla ni Firebase: la pantalla le pregunta y pinta.
// Se carga en index.html como script normal (deja globalThis.Ranking) y en las pruebas con import. Usa globalThis.Dia.
//
// docs: [{id, n: nombre, w: {lunes: semana}}] · semana: {neta, resp, ok, ans?, des?} · una semana se nombra por su lunes (AAAA-MM-DD).
// ans: {idPregunta: código de Dia.codigo}, solo en el dispositivo de cada uno · fin: ya ha respondido la última del sábado · des: el desempate {pts, mejor, fallos, aciertos, ini, fin}.
(function (root) {
  'use strict';
  const { parse, keyOf, dow, lunes, horas, abre, idDeHora } = root.Dia, DIA = 864e5;
  const CORTE = 0.7;                  // hay que superar el 70 % del máximo posible
  const PRIMER_DIA = '2026-11-20';    // antes no hubo ranking
  const suma = (k, n) => keyOf(parse(k) + n * DIA);

  // Una fila tal como llega de la nube, saneada (25/12). La escribe cada persona y las reglas de Firestore no miran qué hay dentro de weeks: con una semana mal
  // puesta, el ranking no se pintaba a nadie o se quedaba parado. Solo pasan lunes de verdad, desde que hay ranking, y los campos conocidos con su tipo.
  const TOPE = 100;   // por semana hay como mucho 78 preguntas
  const objeto = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const numero = (x, max) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(-max, Math.min(max, x)) : 0);
  const esLunes = k => /^20\d\d-\d\d-\d\d$/.test(k) && k >= lunes(PRIMER_DIA) && lunes(k) === k;
  function saneaSemana(s) {
    const o = { neta: numero(s.neta, TOPE), resp: Math.max(0, numero(s.resp, TOPE)) };
    if (typeof s.ok === 'number') o.ok = Math.max(0, numero(s.ok, TOPE));
    if (s.ans) o.ans = Object.fromEntries(Object.entries(objeto(s.ans)).filter(([, v]) => typeof v === 'string' && /^(o|b|x\d?)$/.test(v)));
    if (s.fin === true) o.fin = true;
    if (s.des) { const d = objeto(s.des); o.des = { fin: d.fin === true }; for (const k of ['pts', 'mejor', 'fallos', 'aciertos', 'ini']) o.des[k] = numero(d[k], 1e13); }
    return o;
  }
  function fila(id, v) {
    v = objeto(v); const t = (x, n) => (typeof x === 'string' ? x.slice(0, n) : ''), w = {};
    for (const [k, s] of Object.entries(objeto(v.weeks))) if (esLunes(k)) w[k] = saneaSemana(objeto(s));
    return { id, n: t(v.nombre, 30) || 'Participante', w, f: t(v.f, 40), c: t(v.c, 20) };
  }

  // Las semanas de una persona, a partir de su progreso (S): netas, respuestas, aciertos y desempate.
  function semanas(S, byId) {
    const w = {};
    for (const k in S.daily) {
      const m = lunes(k), d = S.daily[k], s = w[m] = w[m] || { neta: 0, resp: 0, ok: 0, ans: {} };
      for (const e of Object.values(d)) {
        const q = byId(e.id); if (q) s.ans[e.id] = root.Dia.codigo(e, q);
        if (e.a != null && (!q || root.Dia.sinSolucion(q))) s.falta = true;   // sin su solución no se sabe el resultado: esta semana aún no se puede mandar
      }
      s.ok += root.Dia.aciertosDia(d, byId);
      s.neta = Math.round((s.neta + root.Dia.netasDia(d, byId)) * 100) / 100;
      s.resp += Object.keys(d).length;
    }
    for (const m in S.des || {}) if (w[m]) w[m].des = S.des[m];
    return w;
  }

  // Aciertos de una fila; las antiguas no los guardaban y se deducen de las netas (acierto +1, fallo −0,33).
  function aciertos(r) {
    if (typeof r.ok === 'number') return r.ok;
    const N = Math.round(r.neta * 100);
    for (let w = 0; w <= r.resp; w++) { const t = N + 33 * w; if (t % 100 === 0) { const ok = t / 100; if (ok >= 0 && ok + w <= r.resp) return ok; } }
    return 0;
  }

  // ahora() → {key: 'AAAA-MM-DD', hour, min} en hora de Madrid; ids(día) → preguntas de ese día en el plan (undefined si no hay).
  function crear({ ahora, ids }) {
    const actual = () => lunes(ahora().key);
    const deSemana = (docs, m) => docs.filter(d => d.w[m] && d.w[m].resp > 0).map(d => ({ id: d.id, n: d.n, ...d.w[m] }));

    // Una semana queda cerrada el lunes siguiente a las 9:00: hasta entonces se puede jugar el desempate.
    function cerrada(m) { const n = ahora(), l = suma(m, 7); return n.key > l || (n.key === l && n.hour >= 9); }

    // Desempate: solo entre quienes tienen las mismas netas. Quien no lo ha jugado al cerrarse la semana pierde; antes, no decide nada (0).
    const jugado = (r, m) => r.des && r.des.fin ? r.des : cerrada(m) ? { pts: -1, mejor: -1, fallos: 1e9 } : null;
    function desempata(a, b, m) {
      if (a.neta !== b.neta) return 0;
      const x = jugado(a, m), y = jugado(b, m);
      return x && y ? y.pts - x.pts || y.mejor - x.mejor || x.fallos - y.fallos : 0;
    }

    // La clasificación de una semana, con su puesto (pos): netas, desempate y respuestas. Quien empata en todo comparte puesto.
    function filas(docs, m) {
      const L = deSemana(docs, m).sort((a, b) => b.neta - a.neta || desempata(a, b, m) || b.resp - a.resp);
      L.forEach((r, i) => { const p = L[i - 1]; r.pos = p && p.neta === r.neta && !desempata(p, r, m) && p.resp === r.resp ? p.pos : i + 1; });
      return L;
    }

    // Corona: quien ganó la última semana cerrada. Rayas: cuántas semanas cerradas ha ganado cada uno (Map id → n).
    function victorias(docs) {
      const cur = actual(), S = [...new Set(docs.flatMap(d => Object.keys(d.w || {}).filter(k => k < cur && d.w[k] && d.w[k].resp > 0)))].filter(cerrada).sort();
      const rayas = new Map(); let corona = new Set();
      for (const m of S) {
        corona = new Set(filas(docs, m).filter(r => r.pos === 1).map(r => r.id));
        for (const id of corona) rayas.set(id, (rayas.get(id) || 0) + 1);
      }
      return { corona, rayas };
    }

    // Preguntas abiertas hasta ahora en esa semana, y netas que hay que superar para pasar el corte.
    function maximo(m) {
      const n = ahora(); let t = 0;
      for (let i = 0; i < 6; i++) {
        const k = suma(m, i); if (k > n.key) break;
        if (k < PRIMER_DIA || !ids(k)) continue;
        const H = horas(ids(k)); t += k < n.key ? H.length : H.filter(h => abre(h) <= n.hour).length;
      }
      return t;
    }
    const corte = m => maximo(m) * CORTE;

    // Tu fila, con lo que acabas de responder aunque el envío aún no haya llegado; si la nube trae más respuestas tuyas (otro
    // dispositivo), manda la nube. Solo la semana en curso: las cerradas y las filas de otros no se tocan.
    function conMiFila(docs, m, { id, n, semana }) {
      if (m !== actual() || !semana || !semana.resp || semana.falta) return docs;
      const i = docs.findIndex(d => d.id === id);
      if (i < 0) return [...docs, { id, n, w: { [m]: semana } }];
      const nube = docs[i].w && docs[i].w[m];
      if (nube && (nube.resp || 0) > semana.resp) return docs;
      const out = docs.slice(); out[i] = { ...docs[i], n, w: { ...docs[i].w, [m]: semana } };
      return out;
    }

    // ----- Qué viaja a la nube -----
    // Historial: la semana actual y la anterior, con todo menos las respuestas.
    // Sin qué ha respondido en cada pregunta (26/12): con los fallos de los demás se sabía la buena de hoy.
    const sinAns = ({ ans, ...v }) => v;
    function recortar(w) {
      const desde = suma(actual(), -7), o = {};
      for (const k in w || {}) { const v = w[k]; if (v) o[k] = k >= desde ? sinAns(v) : { neta: v.neta, resp: v.resp, ok: v.ok, ...(v.des ? { des: v.des } : {}) }; }
      return o;
    }
    // Las netas de una semana quedan congeladas al terminar: así las rayas no saltan de una persona a otra cuando otro móvil sube
    // datos incompletos. Solo se manda la semana en curso y, el lunes hasta las 9:00, el desempate de la anterior.
    // campos: [[ruta, valor]] para actualizar el documento; nuevo: el documento entero, si aún no existe.
    function envio(id, nombre, w, c) {   // c: su carta de prestigio (cartas.js), si la hay
      const n = ahora(), cur = actual(), ant = suma(cur, -7), abiertas = {};
      for (const k in w || {}) if (k >= cur && w[k] && !w[k].falta) abiertas[k] = { ...sinAns(w[k]), ...(ultima(w[k], k) && { fin: true }) };
      const des = n.key === cur && n.hour < 9 && w && w[ant] && w[ant].des, vale = !!(des && des.fin);
      return {
        campos: [[['p', id, 'nombre'], nombre], ...(c ? [[['p', id, 'c'], c]] : []), ...Object.keys(abiertas).map(k => [['p', id, 'weeks', k], abiertas[k]]), ...(vale ? [[['p', id, 'weeks', ant, 'des'], des]] : [])],
        nuevo: { p: { [id]: { nombre, ...(c ? { c } : {}), weeks: { ...abiertas, ...(vale ? { [ant]: { des } } : {}) } } } },
      };
    }

    // ----- Desempate -----
    // Se juega del sábado a las 20:00 al lunes a las 9:00. abierto() → la semana que se desempata, o null.
    function abierto() {
      const n = ahora(), d = dow(n.key);
      if ((d === 6 && n.hour >= 20) || d === 0) return lunes(n.key);
      return d === 1 && n.hour < 9 ? suma(n.key, -7) : null;
    }
    // El lunes, desde las 8:58 ya no da tiempo a terminarlo.
    const daTiempo = () => { const n = ahora(); return !(dow(n.key) === 1 && n.hour === 8 && n.min >= 58); };
    // ¿Ha terminado su semana? Pasado el sábado, sí; el mismo sábado, cuando ha respondido la última pregunta.
    const terminada = (r, m) => ahora().key > suma(m, 5) || r.fin === true || ultima(r, m);
    function ultima(r, m) {   // por ans: la fila de este dispositivo y las que aún manda una web sin actualizar
      const L = ids(suma(m, 5)); if (!L) return false;
      const id = idDeHora(L, horas(L).at(-1));
      return id != null && !!r.ans && id in r.ans;
    }
    // Desempatan todos los grupos empatados que han pasado el corte (desde el 29/11), no solo el 1.º puesto.
    // El grupo de esa persona: {top: netas, pos: puesto en juego, E: filas}, o null.
    function empate(docs, m, id) {
      const R = deSemana(docs, m), yo = R.find(r => r.id === id);
      if (!yo || !(yo.neta > corte(m))) return null;
      const E = R.filter(r => r.neta === yo.neta);
      return E.length > 1 && E.every(r => terminada(r, m)) ? { top: yo.neta, pos: 1 + R.filter(r => r.neta > yo.neta).length, E } : null;
    }
    const ordenar = (E, m) => E.slice().sort((a, b) => desempata(a, b, m));
    // Quién gana el grupo, o null si falta alguien por jugar o siguen empatados.
    function ganador(E, m) {
      if (!E.every(r => jugado(r, m))) return null;
      const L = ordenar(E, m); return desempata(L[0], L[1], m) ? L[0] : null;
    }

    return { actual, filas, victorias, maximo, corte, conMiFila, recortar, envio, abierto, daTiempo, empate, ordenar, ganador };
  }

  // En la Comunidad de Madrid (25/12): quienes tienen las mismas netas, sin corte y aunque la semana no haya acabado, porque allí también cuenta Test.
  function empatados(docs, m, id) {
    const R = docs.filter(d => d.w[m] && d.w[m].resp > 0).map(d => ({ id: d.id, n: d.n, ...d.w[m] })), yo = R.find(r => r.id === id);
    if (!yo || !(yo.neta > 0)) return null;
    const E = R.filter(r => r.neta === yo.neta);
    return E.length > 1 ? { top: yo.neta, pos: 1 + R.filter(r => r.neta > yo.neta).length, E } : null;
  }

  // Quién ha subido o bajado desde la última visita (31/12). g: lo que devolvió la vez anterior. Hay visita nueva tras más de una hora sin mirar el ranking:
  // hasta entonces se compara con la misma, para que las flechas no se borren al salir y volver a entrar. Cada semana empieza sin flechas.
  function visita(g, filas, m, t) {
    const ahora = Object.fromEntries(filas.map(r => [r.id, r.pos]));
    if (g?.m !== m || !g.ult) return { m, t, base: ahora, ult: ahora };
    return { m, t, base: t - g.t > 36e5 ? g.ult : g.base, ult: ahora };
  }

  // El desempate del Ayuntamiento: cada tres aciertos seguidos, más puntos (×2 a ×5); un fallo, a ×1. a: lo marcado en cada pregunta, en orden.
  const multiplica = racha => Math.min(5, 1 + Math.floor(racha / 3));
  function puntuaDes(qs, a) {
    const r = { pts: 0, racha: 0, mejor: 0, aciertos: 0, fallos: 0 };
    a.forEach((o, i) => { if (o === qs[i].c) { r.racha++; r.aciertos++; r.mejor = Math.max(r.mejor, r.racha); r.pts += 10 * multiplica(r.racha); } else { r.racha = 0; r.fallos++; } });
    return r;
  }

  root.Ranking = { multiplica, puntuaDes, crear, visita, empatados, semanas, aciertos, fila };
})(typeof window !== 'undefined' ? window : globalThis);
