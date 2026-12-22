// Banco: las preguntas y el plan que ve la web (12/12/2026).
// Manda en: de dónde salen las preguntas (servidor o copia guardada), cuándo se guarda la copia,
// qué se hace si el servidor no responde (seguir con la copia y reintentar cada minuto) y cuándo hay que avisar a la pantalla.
// La pantalla solo pone los adaptadores y reacciona a los avisos; no repite estas reglas.
// Se carga en index.html como script normal (deja globalThis.Banco) y en las pruebas con import. Usa globalThis.Dia.
(function (root) {
  'use strict';
  // Mientras se usa la copia, se vuelve a probar el servidor cada minuto.
  const REINTENTO = 60000;

  const valida = c => !!(c && c.hoy && Array.isArray(c.d));
  const firma = (d, p, c) => d.length + ':' + (c || 0) + ':' + JSON.stringify(p);   // c: la última corrección recibida

  // Junta lo guardado con lo que manda el servidor: las preguntas nuevas sustituyen a las de igual id; el plan, el del servidor.
  function fusionar(prev, x) {
    const m = new Map((valida(prev) ? prev.d : []).map(q => [q.id, q]));
    // /datos manda las de hoy sin solución: si aquí ya se tenía (porque se respondió), se queda.
    for (const q of (x && x.banco) || []) { const a = m.get(q.id); m.set(q.id, a && a.c != null && q.c == null ? { ...a, ...q } : q); }
    const d = [...m.values()], p = (x && x.plan) || {};
    return { d, p, hoy: x.hoy, c: x.c, g: firma(d, p, x.c) };
  }

  // ¿La copia trae todas las horas ya abiertas de hoy? Si no, hay que esperar al servidor antes de pintar.
  function cubre(c, ahora) {
    if (!valida(c)) return false;
    const ids = (c.p || {})[ahora.dia];
    if (!ids) return false;
    const have = new Set(c.d.map(q => q.id)), H = root.Dia.horas(ids);
    return H.every((h, i) => root.Dia.abre(h) > ahora.hora || ids[i] == null || have.has(ids[i]));
  }

  // servidor.traer(desde) → {hoy, plan, banco}; copia.leer() → lo guardado; copia.guardar(c);
  // ahora() → {dia:'AAAA-MM-DD', hora}; avisar(datos, motivo):
  //   'inicio'      la primera vez que hay algo que pintar;
  //   'actualizado' llegan datos nuevos del servidor justo después de arrancar o al volver tras un fallo (conviene repintar);
  //   'refresco'    cambio de hora con datos nuevos (la pantalla ya repasa pendientes por su cuenta);
  //   'error'       no hay ni servidor ni copia (datos = null).
  function crear({ servidor, copia, ahora, avisar, reloj = { esperar: (fn, ms) => setTimeout(fn, ms), cancelar: t => clearTimeout(t) } }) {
    let actual = null, origen = null, mostrado = false, t = null;
    const reintentar = () => { reloj.cancelar(t); t = reloj.esperar(() => { t = null; refrescar(); }, REINTENTO); };
    // Solo lo nuevo y lo corregido desde la copia. Una copia de antes del 17/12 no sabe qué correcciones tiene (sin `c`): se pide entera una vez.
    const pedir = c => valida(c) && c.c != null ? servidor.traer(c.hoy, c.c) : servidor.traer(null);
    const guardar = c => Promise.resolve().then(() => copia.guardar(c)).catch(() => {});

    async function arrancar() {
      let c = null;
      try { c = await copia.leer(); } catch { c = null; }
      if (!valida(c)) c = null;
      if (c && cubre(c, ahora())) { actual = c; origen = 'copia'; mostrado = true; avisar(c, 'inicio'); }
      try {
        const x = await pedir(c), n = fusionar(actual || c, x);   // actual: mientras tanto puede haber llegado algo por «anadir»
        const cambia = !actual || n.g !== actual.g;
        actual = n; origen = 'servidor';
        if (cambia) guardar(n);
        if (!mostrado) { mostrado = true; avisar(n, 'inicio'); } else if (cambia) avisar(n, 'actualizado');
      } catch {
        if (c) {
          if (!mostrado) { actual = c; mostrado = true; avisar(c, 'inicio'); }
          origen = 'copia'; reintentar();
        } else if (!mostrado) avisar(null, 'error');
      }
    }

    async function refrescar() {
      try {
        const x = await pedir(actual), n = fusionar(actual, x);   // «actual» después de esperar: mientras tanto puede haber llegado algo por «anadir»
        const cambia = !actual || n.g !== actual.g, venia = origen === 'copia';
        actual = n; origen = 'servidor'; reloj.cancelar(t); t = null;
        if (cambia) { guardar(n); avisar(n, venia ? 'actualizado' : 'refresco'); }
      } catch { reintentar(); }
    }

    // Preguntas que llegan por otro camino (20/12: las pasadas que respondió esta persona, /dia/mias): se juntan con la copia igual.
    function anadir(banco) {
      if (!actual) return false;
      if (!banco || !banco.length) return true;
      actual = fusionar(actual, { banco, plan: actual.p, hoy: actual.hoy, c: actual.c });
      guardar(actual); avisar(actual, 'actualizado'); return true;
    }

    // Soluciones que da el servidor al responder: {id: {c, que, porque…}}. Se quedan en la copia, también para mañana.
    function resolver(sol) {
      if (!actual || !sol) return;
      let algo = false; for (const q of actual.d) if (sol[q.id]) { Object.assign(q, sol[q.id]); algo = true; }
      if (algo) guardar(actual);
    }

    return { arrancar, refrescar, anadir, resolver, estado: () => ({ datos: actual, origen, reintentando: t !== null }) };
  }

  root.Banco = { REINTENTO, fusionar, cubre, crear };
})(typeof window !== 'undefined' ? window : globalThis);
