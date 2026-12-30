// Cartas de prestigio (17/12/2026): reglas puras. Cuántos puntos tiene una persona, en qué nivel y prestigio está y qué carta enseña
// en el ranking. Los puntos no se guardan: salen siempre del progreso (S), así no hay nada que sincronizar. Se carga en index.html como script normal (deja globalThis.Cartas) y en las pruebas con import.
(function (root) {
  'use strict';
  const NOMBRES = ['', 'Duna', 'Marea', 'Cumbre', 'Tormenta', 'Ciudad', 'Aurora', 'Eclipse', 'Nebulosa', 'Oro', 'Prisma', 'Navidad', 'Grafiti', 'Origen', 'Espartano'];   // de la 11 en adelante, de evento: las da el servidor (servidor/src/cartas.js)
  const MAX = 10, NIVELES = 20;

  const DESDE = '2026-12-14';   // se estrenaron el 17/12 contando esa semana entera (Pedro). Adelantar la fecha regala más; retrasarla quitaría cartas.

  // De las preguntas del día desde DESDE: +10 por acertarla, +5 si se acierta después de haberla fallado o dejado en blanco, +20 por día
  // completo. Repetir una ya acertada no suma y fallar nunca resta. De la Comunidad (S.com = {p: semanas en que publicó, a: ids acertadas, m: ids con su corazón},
  // Pedro, 17/12): +10 por acertar una pregunta +30 por publicar la suya, una por semana, y +1 por dar un corazón (quitarlo no resta). Estos números tampoco pueden bajar.
  function puntos(S, byId, diaHecho) {
    let t = 0;
    for (const k in S.daily) {
      if (k < DESDE) continue;
      if (diaHecho(k)) t += 20;
      for (const e of Object.values(S.daily[k])) {
        const q = byId(e.id), s = (S.stats || {})[e.id] || {};
        if (q ? e.a === q.c : s.ok && !s.ko) t += 10; else if (s.ok) t += 5;   // pregunta retirada del banco: vale lo que digan las estadísticas
      }
    }
    // Pestaña Test (S.test = {tanda: [día, aciertos que puntúan, respondidas]}, lo da el servidor): por día, 10 por acierto hasta 40 y 2 desde ahí, y +40 por llegar a 30 respondidas.
    const dias = {}; for (const [d, ok, n] of Object.values(S.test || {})) { const x = dias[d] ||= [0, 0]; x[0] += ok; x[1] += n; }
    for (const [ok, n] of Object.values(dias)) t += deTest(ok, n);
    const com = S.com || {};
    return t + 10 * Object.keys(com.a || {}).length + 30 * Object.keys(com.p || {}).length + Object.keys(com.m || {}).length;
  }
  const deTest = (ok, n) => 10 * Math.min(ok, 40) + 2 * Math.max(0, ok - 40) + (n >= 30 ? 40 : 0);   // también la usa el servidor (servidor/src/nivel.js)
  const aciertos = S => Object.values(S.stats || {}).filter(s => s.ok).length;

  // Cuánto cuesta cada carta (Pedro, 17/12): que cueste con solo las 50 gratuitas a la semana y vaya bien a quien responde a diario con la
  // suscripción, con el examen en julio o agosto de 2027. La 1.ª, 620 puntos: una semana
  // de las de ahora (72 preguntas, 70 % de aciertos). Cada una, 925 más que la anterior (unas 107 preguntas). El ritmo de cada perfil está en tests/cartas.test.js.
  // Ya publicado, estos números solo pueden bajar: subirlos quitaría cartas ganadas.
  const total = p => 620 + 925 * p;
  const hasta = (p, k) => Math.round(total(p) * (0.4 * k + 0.6 * k * (k - 1) / (NIVELES - 1)) / NIVELES);
  // Aciertos que hacen falta desde cero para la carta p, a 10 puntos cada uno y redondeado a decenas: los días completos y la Comunidad rebajan algo la cifra.
  const preguntas = p => { let x = 0; for (let i = 0; i < p; i++) x += total(i); return Math.round(x / 100) * 10; };
  // Nivel (Pedro, 23/12): uno solo, sin tope, que nunca vuelve a empezar y va aparte de las cartas; con verlo se sabe más o menos cuántas ha acertado.
  // desde(n): puntos para llegar al nivel n; cada uno cuesta más que el anterior. Endurecido el mismo 23/12, a la hora de estrenarse (Pedro: el 99, solo quien
  // haga preguntas todos los días sin parar unos 5 meses). El 10, unos 100 aciertos; el 20, unos 400; el 50, 2.240; el 99, 7.910. Desde ahora solo pueden bajar: subirlos quitaría niveles.
  const desde = n => Math.round(18.8 * (n - 1) ** 1.82);
  // p: cartas ganadas (0-10) · z: piezas destapadas de la siguiente (0-19) · n: nivel · de y a: puntos hechos y necesarios en este nivel
  function nivel(x) {
    let n = 1; while (x >= desde(n + 1)) n++;
    const r = { n, de: x - desde(n), a: desde(n + 1) - desde(n) };
    let p = 0; while (p < MAX && x >= total(p)) x -= total(p++);
    let z = 0; if (p < MAX) while (x >= hasta(p, z + 1)) z++;
    return { ...r, p, z };
  }

  // Lo que viaja en la fila del ranking: «carta puesta.aciertos.racha.cartas conseguidas.nivel». Lo escribe cada persona: lo que no tenga esa forma se ignora.
  const escribir = (p, ok, r, g, n) => `${p}.${ok}.${r}.${g}.${n}`, FORMA = /^(\d|1[0-4])\.(\d{1,6})\.(\d{1,4})(?:\.(\d|10)(?:\.(\d{1,3}))?)?$/;
  function leer(c) { const m = FORMA.exec(c || ''); return m && +m[1] ? { p: +m[1], ok: +m[2], r: +m[3] } : null; }
  // Se ganan siempre en el mismo orden: quien tiene 3 tiene la 1, la 2 y la 3. Las filas de antes del 17/12 por la tarde no llevan el número: cuenta la puesta.
  function ganadas(c) { const m = FORMA.exec(c || ''); return m ? Math.max(+m[1] > MAX ? 0 : +m[1], +(m[4] || 0)) : 0; }

  const nivelDe = c => +(FORMA.exec(c || '') || [])[5] || 0;   // 0: fila de antes del 23/12, aún sin nivel

  root.Cartas = { NOMBRES, MAX, NIVELES, puntos, deTest, aciertos, nivel, preguntas, escribir, leer, ganadas, nivelDe };
})(typeof window !== 'undefined' ? window : globalThis);
