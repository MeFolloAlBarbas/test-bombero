// Soluciones: qué respuestas de la pregunta del día tienen ya su solución en este dispositivo (23/12/2026; antes, en index.html).
// La corrige el servidor: la solución de una pregunta llega al responderla, desde otro dispositivo (/dia) o, si es de un día pasado, por /dia/mias.
// Manda en: guardar las de hoy, saber cuáles faltan, cuándo volver a pedirlas y corregir lo que se apuntó sin saberlas.
// La pantalla pone los adaptadores y se entera por `avisar`; no repite estas reglas.
// Se carga en index.html como script normal (deja globalThis.Soluciones) y en las pruebas con import. Usa globalThis.Dia.
(function (root) {
  'use strict';
  const ESPERA = 6e5;   // lo pasado no se vuelve a pedir en 10 min: lo que llega avisa a la pantalla, que vuelve a preguntar
  const DESDE = '2026-12-20';   // desde el 19/12 una pregunta puede estar aquí sin su solución

  // banco: el de banco.js · pregunta(id) → la pregunta que se está usando · progreso() → S · persona() → pid o '' · hoy() → 'AAAA-MM-DD'
  // caja: {leer, guardar} de las soluciones de hoy (texto) · marca: {leer, guardar} de lo último pedido (texto) · api(ruta) → /dia
  // nuevo(d): las 12 del primer día de una cuenta nueva ({dia, ids, banco}, o undefined); devuelve true si cambian lo que se ve
  // guardar(): S ha cambiado · avisar(): hay soluciones o respuestas nuevas que pintar y mandar al ranking
  function crear({ banco, pregunta, progreso, persona, hoy, caja, marca, api, guardar, avisar, nuevo = () => false, ahora = Date.now }) {
    const Dia = root.Dia;
    let pedido = { p: '', t: 0 };

    // Días de las respuestas a las que les falta la solución (o la pregunta entera, si son de esta semana o la pasada), del más antiguo al último.
    function faltan() {
      const L = [], daily = progreso().daily, pasada = Dia.keyOf(Dia.parse(Dia.lunes(hoy())) - 7 * 864e5);
      for (const k in daily) for (const h in daily[k]) { const q = pregunta(daily[k][h].id); if (q ? Dia.sinSolucion(q) : k >= pasada) L.push(k); }
      return L.sort();
    }

    // 20-22/12: con la pregunta sin solución delante, un acierto se apuntó como fallo. Se corrige cuando se sabe la buena.
    function corregir() {
      const S = progreso();
      for (const k in S.daily) if (k >= DESDE) for (const e of Object.values(S.daily[k])) {
        const q = pregunta(e.id), s = q && S.stats[q.id];
        if (s && !s.ok && !Dia.sinSolucion(q) && e.a === q.c) { S.stats[q.id] = { ok: 1, ko: Math.max(0, s.ko - 1) }; S.fallos = (S.fallos || []).filter(x => x !== q.id); }
      }
    }

    // Pone en las preguntas las soluciones de hoy: las guardadas y, si llegan, las nuevas ({id: {c, que, porque…}}). Sin nuevas, al recargarse el banco.
    function poner(nuevas) {
      let G = {}; try { G = JSON.parse(caja.leer() || '{}'); } catch { /* ilegible: se empieza de nuevo */ }
      if (G.dia !== hoy()) G = { dia: hoy(), s: {} };
      if (nuevas) { Object.assign(G.s, nuevas); caja.guardar(JSON.stringify(G)); }
      for (const id in G.s) { const q = pregunta(+id) || pregunta(id); if (q) Object.assign(q, G.s[id]); }
      if (nuevas) banco.resolver(nuevas);
      corregir();
    }

    // Lo de hoy que está en el servidor: las respuestas dadas en otros dispositivos, con su solución, y los 50/50 gastados.
    async function traerHoy() {
      if (!persona()) return;
      try {
        const d = await api(''); if (d.hoy !== hoy()) return;
        const otras = nuevo(d.nuevo);
        const antes = faltan().length; poner(d.sol); const mejor = faltan().length < antes, S = progreso();
        let cambia = false;
        for (const h in d.e) if (!(S.daily[d.hoy] || {})[h]) { S.daily[d.hoy] = Object.assign({}, S.daily[d.hoy], { [h]: d.e[h] }); cambia = true; }
        for (const k in d.tach) if (!(S.tach || {})[k]) { S.tach = Object.assign({}, S.tach, { [k]: d.tach[k] }); cambia = true; }
        if (cambia) guardar();
        if (cambia || mejor || otras) avisar();
      } catch { /* sin conexión: se vuelve a pedir al volver a la web */ }
    }

    // Las preguntas pasadas que respondiste, enteras. Se piden una vez al día, si hay correcciones nuevas (c) o si falta alguna; entonces, desde
    // su día y como mucho cada 10 min (22/12: con la fecha del móvil distinta de la del servidor, no acababa).
    async function traerPasadas() {
      const yo = persona(); if (!yo) return;
      const c = String(banco.estado().datos?.c ?? ''), [p, dia, cm] = marca.leer().split('|'), mio = p === yo, falta = faltan().find(k => k < hoy());
      if (mio && dia === hoy() && cm === c && !falta || pedido.p === yo && ahora() - pedido.t < ESPERA) return;
      pedido = { p: yo, t: ahora() };
      try {
        const antes = faltan().length, d = await api('/mias?desde=' + (mio ? (falta && falta < dia ? falta : dia) : '') + (mio && cm ? '&c=' + cm : ''));
        if (!banco.anadir(d.banco)) { pedido.t = 0; return; }
        marca.guardar(yo + '|' + d.hasta + '|' + d.c); if (faltan().length < antes) avisar();
      } catch { pedido.t = 0; }
    }

    return { poner, faltan, traer: () => { traerHoy(); traerPasadas(); }, traerHoy, traerPasadas };
  }

  root.Soluciones = { ESPERA, crear };
})(typeof window !== 'undefined' ? window : globalThis);
