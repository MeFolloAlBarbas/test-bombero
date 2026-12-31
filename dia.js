// Día: reglas puras de las preguntas del día (11/12/2026).
// Un solo sitio para: qué horas tiene un día, cuándo abre cada una, qué pregunta le toca,
// cuánto vale y cómo se clasifica una respuesta, el resultado de un día y la racha.
// No toca la pantalla, ni Firebase, ni la hora real: todo lo que necesita se le pasa.
// Se carga en index.html como script normal (deja globalThis.Dia) y en las pruebas con import.
(function (root) {
  'use strict';

  // ----- Plan de horas -----
  const HORAS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
  // Pregunta extra de deducir a las 20:00: si el día de plan.json trae 13 ids, el 13.º es la extra (hora interna 21).
  const HX = 21;
  const horas = ids => (ids && ids.length > 12 ? HORAS.concat([HX]) : HORAS);
  const abre = h => (h === HX ? 20 : h);
  const etiquetaHora = h => (h === HX ? '20:00 · extra' : h + ':00');
  const indiceHora = h => (h === HX ? 12 : h - 9);
  const idDeHora = (ids, h) => (ids ? ids[indiceHora(h)] : undefined);

  // ----- Resultado de una hora -----
  // Entrada guardada: {id, a, wa?, esc?, sab?}. a = opción elegida, o null si fue en blanco
  // o si el escudo la salvó (entonces wa guarda la opción que se eligió de verdad).
  const enBlanco = a => a === null || a === undefined;
  // Desde el 19/12 la solución solo llega al responder: una pregunta puede estar en el dispositivo sin ella. Entonces no se sabe si acertó
  // (22/12: se comparaba con «nada» y salía todo en rojo).
  const sinSolucion = q => enBlanco(q.c);
  const puntos = (a, q) => (enBlanco(a) || sinSolucion(q) ? 0 : a === q.c ? 1 : -0.33);

  // La entrada que se guarda al responder una hora (18/12: antes la armaba index.html). opcion: la elegida, o null en blanco.
  // Con escudo comprado (escudo: true), un fallo vale 0: se guarda a:null y la opción real en wa. sab: quién la saboteó.
  // Si la hora ya tiene entrada (en este dispositivo o en otro), no vale una segunda: se devuelve null.
  function responder(daily, dia, hora, { id, opcion, correcta, escudo = false, sab = null, ahora = Date.now() }) {
    if ((daily[dia] || {})[hora]) return null;
    const salva = escudo && !enBlanco(opcion) && opcion !== correcta;
    const e = { id, a: salva ? null : opcion, t: ahora };
    if (salva) e.wa = opcion;
    if (escudo) e.esc = 1;
    if (sab) e.sab = sab;
    return e;
  }

  // Devuelve todo lo que una pantalla necesita saber de una hora respondida (o no).
  //   clase: 'ok' acierto · 'ko' fallo · 'bl' en blanco o salvada por el escudo · 'pe' respondida, falta la solución · 'no' sin responder
  function resultado(e, q) {
    if (!e || !q) return { hecha: !!e, clase: 'no', puntos: 0, etiqueta: 'Sin responder', escudo: false, tu: undefined };
    const escudo = e.wa !== undefined;
    const blanco = enBlanco(e.a);
    const clase = escudo || blanco ? 'bl' : sinSolucion(q) ? 'pe' : e.a === q.c ? 'ok' : 'ko';
    return {
      hecha: true,
      clase,
      puntos: escudo ? 0 : puntos(e.a, q),
      etiqueta: escudo ? 'Escudo' : blanco ? 'En blanco' : clase === 'pe' ? 'Respondida' : clase === 'ok' ? '+1' : '−0,33',
      escudo,
      tu: escudo ? e.wa : e.a,
    };
  }
  // Código compacto de la respuesta para el ranking: 'b' en blanco, 'o' acierto, 'x'+opción fallo.
  function codigo(e, q) {
    const r = resultado(e, q);
    return r.clase === 'ok' ? 'o' : r.clase === 'ko' ? 'x' + e.a : 'b';
  }

  // ----- Resultado de un día -----
  // entradas: S.daily[k] (objeto hora → entrada) · ids: plan del día · byId: id → pregunta
  const clasesDia = (entradas, ids, byId) =>
    horas(ids).map(h => { const e = (entradas || {})[h]; return resultado(e, e && byId(e.id)).clase; });
  const netasDia = (entradas, byId) =>
    Object.values(entradas || {}).reduce((t, e) => { const q = byId(e.id); return t + (q ? resultado(e, q).puntos : 0); }, 0);
  const aciertosDia = (entradas, byId) =>
    Object.values(entradas || {}).filter(e => { const q = byId(e.id); return q && resultado(e, q).clase === 'ok'; }).length;
  const diaHecho = (entradas, ids) => !!ids && horas(ids).every(h => (entradas || {})[h]);
  const diaPerfecto = (entradas, ids, byId) =>
    horas(ids).every(h => { const e = (entradas || {})[h]; return resultado(e, e && byId(e.id)).clase === 'ok'; });

  // Cuántos días de 12 aciertos lleva. null si no se puede saber: alguno sería perfecto, pero falta la solución de una pregunta.
  // Va por las respuestas y no por el plan, que no trae los días antiguos.
  const diasPerfectos = (daily, byId) => {
    const dias = Object.values(daily || {}).filter(d => Object.keys(d || {}).length >= HORAS.length)
      .map(d => Object.values(d).map(e => resultado(e, byId(e.id)).clase)).filter(c => !c.includes('ko') && !c.includes('bl'));
    return dias.every(c => c.every(x => x === 'ok')) ? dias.length : null;
  };

  // ----- Fechas (claves AAAA-MM-DD en UTC) -----
  const parse = k => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const keyOf = t => new Date(t).toISOString().slice(0, 10);
  const dow = k => new Date(parse(k)).getUTCDay();
  // Una semana se nombra por su lunes; sus días de preguntas son de lunes a sábado.
  const lunes = k => keyOf(parse(k) - ((dow(k) + 6) % 7) * 864e5);
  const diasSemana = m => [0, 1, 2, 3, 4, 5].map(i => keyOf(parse(m) + i * 864e5));

  // ----- Racha -----
  // Días seguidos hechos hasta hoy. Hoy cuenta si ya está hecho; si no, la racha sigue viva.
  // Se saltan los domingos y los días que no cuentan (sin plan). Mira como mucho 400 días atrás.
  function racha(hoy, { cuenta, hecho }) {
    let n = 0, t = parse(hoy);
    if (hecho(hoy)) n++;
    t -= 864e5;
    for (let i = 0; i < 400; i++, t -= 864e5) {
      const k = keyOf(t);
      if (dow(k) === 0 || !cuenta(k)) continue;
      if (hecho(k)) n++; else break;
    }
    return n;
  }

  // ----- Open (18/12/2026): examen gratis el último sábado de cada mes, de 10:00 a 20:00; ranking a las 21:00 -----
  const OPEN = { abre: 10, cierra: 20, ranking: 21 };
  // El último sábado del mes de k.
  const sabadoOpen = k => { const [y, m] = k.split('-').map(Number), fin = Date.UTC(y, m, 0); return keyOf(fin - ((new Date(fin).getUTCDay() + 1) % 7) * 864e5); };
  // El de este mes si aún no ha pasado; si no, el del mes siguiente.
  // El primero es el de enero de 2027 (Pedro, 18/12/2026: «empezamos en enero, no en diciembre»).
  const PRIMER_OPEN = '2027-01-30';
  const esOpen = k => k >= PRIMER_OPEN && sabadoOpen(k) === k;
  const proximoOpen = k => { if (k < PRIMER_OPEN) return PRIMER_OPEN; const s = sabadoOpen(k); return s >= k ? s : sabadoOpen(keyOf(parse(k.slice(0, 8) + '01') + 32 * 864e5)); };

  // El viernes de antes del Open y el sábado del Open no hay preguntas del día (Pedro, 30/12/2026): se descansa como en domingo. La Comunidad de Madrid, sin Open, sí las tiene.
  const vispera = k => esOpen(keyOf(parse(k) + 864e5));
  const descanso = k => dow(k) === 0 || vispera(k) || esOpen(k);

  root.Dia = {
    HORAS, HX, horas, abre, etiquetaHora, indiceHora, idDeHora,
    puntos, sinSolucion, resultado, responder, codigo,
    clasesDia, netasDia, aciertosDia, diaHecho, diaPerfecto, diasPerfectos,
    parse, keyOf, dow, lunes, diasSemana, racha,
    OPEN, PRIMER_OPEN, sabadoOpen, esOpen, proximoOpen, vispera, descanso,
  };
})(typeof window !== 'undefined' ? window : globalThis);
