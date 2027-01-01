// Mazos al día (31/12/2026; antes, en main.js): cuándo se preguntan los mazos del temario, en qué orden se traen, el texto de las tarjetas por tandas, la reserva para
// estudiar sin conexión y qué se hace si el servidor falla. Cómo se pone cada mazo está en plataforma.js. No pinta: avisa a la pantalla. Pruebas en tests/aldia.test.js.
import { localDayKey } from './core.js?v=1';
import { getOne } from './storage.js?v=1';
import { topeDia } from './abiertos.js?v=1';
import { faltaTexto, mazosPuestos, ponerseAlDia, rellenar } from './plataforma.js?v=1';

const RESERVA = 30;   // cuentan para el tope del día (topeDia): con más, el primer día no quedaría sitio para el mazo que se estudia
const CADA = 6e5;   // al volver a la página o a la biblioteca se pregunta otra vez, como mucho cada 10 minutos
const FALLO = 'El servidor de los mazos no responde. Puedes seguir con las tarjetas que ya tienes; se volverá a intentar solo.';
const TOPES = { orden: 'Faltan por llegar tarjetas anteriores de este mazo. Vuelve a intentarlo.', tema: 'Este tema aún no toca. Los temas se abren poco a poco; en «Tu plan» puedes elegir cuál va después.', estudiar: 'Tienes muchas tarjetas nuevas sin estudiar. Cuando las estudies, llegarán más.' };

// base(): la base de datos abierta. servidor(): {mazos, lista, tarjetas, paquete} de la oposición abierta, o null si no hay. todas(): también las tarjetas apartadas.
// persona(): {id, puede, lista}: puede, si en este dispositivo se pueden traer mazos sin Monkey abierto; lista, si ya ha conectado. fuera(): no tiene mazos de esta oposición que pedir.
// marca(): {leer, poner} de a quién y qué día se le dijo que no los tiene, en esta oposición. turno(d, f): el cerrojo del perfil.
// pantalla: abierta() (la de ahora, o null) · libre() (no se está estudiando ni guardando) · estado(t) · paso(i, n) · acaba() · dice(t) · tope(t) · fotos(L) · textos(misma base).
// antes(deviceId): sin Monkey abierto, trae lo estudiado en otros dispositivos. asienta: {acceso(r), mazos(d, deviceId, r)}: pone en memoria lo que ha cambiado. enteros(si): si están todos.
export function crearMazosAlDia({ cache, deHoy, arbol, base, servidor, todas, persona, fuera, marca, turno, pantalla, antes, asienta, enteros }) {
  // ----- Si el servidor no responde (o ha llegado a su límite del día) se espera cada vez más, hasta 1 h, en vez de insistir con cada tarjeta -----
  let hasta = 0, veces = 0;
  const enPausa = () => Date.now() < hasta, sinPausa = () => { hasta = veces = 0; }, pausa = () => { hasta = Date.now() + Math.min(60, 2 ** veces++) * 6e4; };

  let estado = '';
  const avisa = t => { estado = t; pantalla.estado(t); };

  // ----- El texto de las tarjetas llega por tandas, un lote cada vez. Las próximas de la sesión van siempre delante de las de la reserva -----
  let trayendo = null, proximas = [];
  const sePide = L => !!servidor() && L.length > 0 && !enPausa();
  async function trae(L) {
    const d = base();
    let r; try { r = await rellenar(d, servidor(), L, new Map(cache.notes.map(n => [n.id, n])), f => { if (d === base()) pantalla.fotos(f); }); } catch (e) { pausa(); throw e; }
    sinPausa(); pantalla.textos(d === base());
    if (r.tope) pantalla.tope(TOPES[r.tope] || `Hoy ya has recibido ${topeDia(deHoy.hoy())} tarjetas nuevas. Mañana, más.`);
    return r;
  }
  function pideTexto(cartas) {
    if (trayendo) return trayendo;
    const L = [...new Set([...proximas.filter(faltaTexto), ...cartas])].slice(0, 60);
    return sePide(L) ? trayendo = trae(L).finally(() => { trayendo = null; }) : null;
  }
  // Para la sesión: se espera solo si falta el de la siguiente tarjeta; si a las que vienen detrás les queda poco, se adelanta sin esperar.
  async function traerTexto(tareas, porId) {
    const vienen = tareas.filter(t => t.status === 'pending').map(t => porId.get(t.cardId)).filter(c => c && !c.deletedAt && !c.suspended).slice(0, 80), i = vienen.findIndex(faltaTexto);
    proximas = vienen.filter(faltaTexto); if (i < 0 || i > 25) return;
    // Falta la que toca: se pide ya, con unas pocas de su mazo (una sola petición), sin esperar al lote que esté en marcha.
    const ya = i === 0 ? proximas.filter(c => c.collectionId === vienen[0].collectionId).slice(0, 5) : [], va = sePide(ya) ? trae(ya) : null;
    pideTexto(proximas.filter(c => !ya.includes(c)))?.catch(() => {});
    try { await va; } catch (e) { pantalla.dice(e.message || 'No se han podido traer las tarjetas.'); }
  }

  // ----- Reserva para poder estudiar sin conexión o con el servidor caído: los repasos de la próxima semana y unas 100 nuevas, repartidas entre los
  // mazos del plan (sin plan, entre todos, menos las extensiones desenchufadas). Pedro (`todo`) lo tiene todo, también para el buscador -----
  function porBajar(todo) {
    const hoy = deHoy.hoy(), semana = localDayKey(Date.now() + 7 * 864e5, cache.settings.timezone), L = cache.cards.filter(c => !c.deletedAt && (todo || !c.suspended) && cache.plataforma?.has(c.collectionId)), falta = L.filter(faltaTexto);
    if (!falta.length) return [];
    const rep = falta.filter(c => c.phase !== 'new' && (todo || (c.dueDay || hoy) <= semana)).sort((a, b) => (a.dueDay || hoy) < (b.dueDay || hoy) ? -1 : 1);
    if (todo) return [...rep, ...falta.filter(c => c.phase === 'new')];
    if (deHoy.porElegir()) return rep;   // quien estrena aún no ha dicho por dónde empieza: traerlas ya lo decidiría por él
    const plan = deHoy.mazosDelPlan() || new Set(), sueltas = arbol.sinEnchufar(), por = new Map(), si = deHoy.permite();
    for (const c of L) if (c.phase === 'new' && si(c)) { if (!por.has(c.deckId)) por.set(c.deckId, []); por.get(c.deckId).push(c); }
    // Con plan, las que van a salir antes: solo hay unos pocos temas abiertos (rondas.js).
    if (deHoy.cupo() != null) { const id = new Map(L.map(c => [c.id, c])); return [...rep, ...deHoy.repartirNuevas([...por].flatMap(([d, N]) => plan.has(d) ? N : []), hoy, []).slice(0, RESERVA).map(t => id.get(t.cardId)).filter(faltaTexto)]; }
    let van = [...por].filter(([id]) => plan.has(id)); if (!van.length) van = [...por].filter(([id]) => !sueltas.has(id));
    const toca = Math.ceil(RESERVA / Math.max(1, van.length));
    return [...rep, ...van.flatMap(([, N]) => N.sort((a, b) => (a.sourceOrder || 0) - (b.sourceOrder || 0)).slice(0, toca).filter(faltaTexto))];
  }
  let llenando = false;
  async function llenarReserva(todo, quedan = 0) {
    if (llenando) return; llenando = true; const d = base();
    try {
      for (let L; d === base() && !enPausa() && (L = porBajar(todo)).length;) {
        if (!quedan) avisa(`Mazos al día. Descargando ${L.length.toLocaleString('es-ES')} tarjetas para tenerlas sin conexión`);
        const r = await pideTexto(L); if (!r || r.tope || !r.hechas) break;
      }
      if (d === base() && !enPausa() && !quedan) avisa('Mazos al día');
    } catch (e) { if (d === base()) avisa(FALLO); console.warn('[Monkey] reserva:', e); } finally { llenando = false; }
  }

  // ----- Deja los mazos en la versión oficial: al abrir Monkey y, a quien ya lo usa, desde cualquier pestaña de la web (23/12). Dentro de Monkey, solo
  // en la biblioteca, para no cambiar nada bajo la tarjeta que se estudia. Al entrar o salir se para tras el mazo en marcha y sigue enseguida -----
  let reloj = 0, vez = 0, va = null, fondo = null;   // va: una sola a la vez; fondo: la que va sin Monkey abierto; vez: cuándo se preguntó (0: nunca)
  function alDia() {
    if (va) return va;
    const sin = !pantalla.abierta(), p = va = ponAlDia().finally(() => { va = fondo = null; if (!sin) pantalla.acaba(); });
    if (sin) fondo = p; return p;
  }
  const tocaMazos = () => { if (vez && Date.now() - vez > CADA) alDia().catch(e => console.warn('[Monkey] mazos de la plataforma:', e)); };
  async function ponAlDia() {
    clearTimeout(reloj); const r0 = pantalla.abierta(), d = base(), yo = persona(); let api = servidor();   // el de esta oposición, aunque se cambie a otra a mitad
    if (!d || !api || fuera()) return;
    const clave = deHoy.hoy() + '|' + yo.id, no = marca(); vez ||= Date.now(); if (no.leer() === clave) return;   // quien no tiene los mazos no gasta: se le pregunta una vez al día
    const luego = () => { reloj = setTimeout(() => alDia().catch(() => {}), pantalla.abierta() ? 60000 : 5000); };
    if (!r0) { if (!yo.puede) return; if (!yo.lista) return luego(); }
    if (!pantalla.libre() || enPausa()) return luego();
    vez = Date.now(); let r; const deviceId = (await getOne(d, 'meta', 'deviceId'))?.value || 'device';
    try {
      // Sin Monkey abierto no hay sincronización: antes de cambiar mazos se trae lo estudiado en otros dispositivos. Si no, lo de una tarjeta que cambia de mazo se perdería.
      if (!r0) { const m = await api.mazos(), P = await mazosPuestos(d); api = { ...api, mazos: async () => m }; if (m.mazos.some(x => P[x.sk]?.huella !== x.huella)) await antes(deviceId); }
      r = await ponerseAlDia(d, api, todas(), { deviceId, turno: f => turno(d, f), sigue: () => d === base() && pantalla.abierta() === r0 && pantalla.libre(), paso: (i, n) => { avisa(n > 1 ? `Actualizando mazos: ${i} de ${n}` : 'Actualizando mazos'); pantalla.paso(i, n); } });
    } catch (e) { pausa(); luego(); if (d === base()) avisa(FALLO); throw e; }
    if (d !== base()) return;
    const { hechos, quedan, acceso, todo, fallo } = r;
    if (!acceso) no.poner(clave);
    await asienta.acceso(r); if (d !== base()) return;
    // Si no ha llegado ninguno, es el servidor: se espera cada vez más. Si ha fallado uno suelto, se vuelve a probar al volver a la biblioteca o a la página.
    if (fallo) console.warn('[Monkey] mazos de la plataforma:', fallo);
    if (fallo && !hechos.length) pausa(); else sinPausa();
    if (quedan && (!fallo || enPausa())) luego();
    avisa(quedan ? `${quedan === 1 ? 'Queda 1 mazo' : `Quedan ${quedan} mazos`} por actualizar${fallo ? `: ${fallo.message || 'error'} Se volverá a intentar solo.` : ''}` : acceso ? 'Mazos al día' : '');
    await asienta.mazos(d, deviceId, r);
    enteros(!!acceso && !quedan);
    if (acceso && (!quedan || fallo)) llenarReserva(todo, quedan);
  }

  return { alDia, tocaMazos, trae, traerTexto, llenarReserva, porBajar, sinPausa,
    /** Preguntar otra vez en cuanto se vuelva a la biblioteca («Sincronizar ahora»), si ya se había preguntado. */
    pronto: () => { sinPausa(); if (vez) vez = 1; }, get estado() { return estado; }, get va() { return va; }, get fondo() { return fondo; } };
}
