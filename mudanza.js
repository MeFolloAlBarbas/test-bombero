// Mudanza a mefollolaviga.es (24/12/2026; la primera, de github.io a mefolloalbarbas.es, fue el 18/12). Cada dirección tiene su propio almacén en el navegador, así que lo guardado
// (progreso, sesión, Monkey con los mazos importados) pasa de la web vieja a la nueva ventana a ventana, con postMessage.
// No vale un iframe: el navegador le daría a la web vieja un almacén aparte, vacío. Lo que ya hay en la nueva no se pisa,
// salvo las tarjetas de Monkey con una respuesta más reciente en la vieja (ver juntarBase).
const Mudanza = (() => {
  const NUEVA = 'https://mefollolaviga.es', VIEJAS = ['https://mefolloalbarbas.es', 'https://www.mefolloalbarbas.es', 'https://mefolloalbarbas.github.io'];
  // La marca es otra que la del 18/12 ('bm-mudado'): esa pudo viajar a mefolloalbarbas.es y daría por mudado a quien no lo está.
  // Lo del navegador (avisos de instalar y activar cerrados, permiso de avisos) no viaja: en la dirección nueva hay que volver a ofrecerlo.
  const MARCA = 'bm-mudado-viga', LS = 'bm-test-v1-', NO_VIAJA = new Set([MARCA, 'bm-mudado', LS + 'inst-luego', LS + 'push-luego', LS + 'push']);
  const pide = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const nombres = async () => (await indexedDB.databases()).map(d => d.name).filter(Boolean);

  async function sacarBase(name) {
    const db = await pide(indexedDB.open(name)), almacenes = [];
    try {
      for (const n of db.objectStoreNames) {
        const st = db.transaction(n).objectStore(n);
        const indices = [...st.indexNames].map(i => { const x = st.index(i); return { name: i, keyPath: x.keyPath, unique: x.unique, multiEntry: x.multiEntry }; });
        const [claves, valores] = await Promise.all([pide(st.getAllKeys()), pide(st.getAll())]);   // las dos a la vez: la transacción sigue viva
        almacenes.push({ name: n, keyPath: st.keyPath, autoIncrement: st.autoIncrement, indices, claves, valores });
      }
      return { name, version: db.version, almacenes };
    } finally { db.close(); }
  }

  async function meterBase(b, vaciar) {
    const db = await new Promise((ok, no) => {
      const r = indexedDB.open(b.name, b.version);
      r.onupgradeneeded = () => { for (const a of b.almacenes) { const st = r.result.createObjectStore(a.name, { keyPath: a.keyPath, autoIncrement: a.autoIncrement }); for (const i of a.indices) st.createIndex(i.name, i.keyPath, { unique: i.unique, multiEntry: i.multiEntry }); } };
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('Cierra las otras pestañas de la web nueva y vuelve a probar.'));
    });
    try {
      if (!b.almacenes.length) return;
      const tx = db.transaction(b.almacenes.map(a => a.name), 'readwrite');
      for (const a of b.almacenes) { const st = tx.objectStore(a.name); if (vaciar) st.clear(); a.valores.forEach((v, j) => a.keyPath == null ? st.put(v, a.claves[j]) : st.put(v)); }
      await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error); });
    } finally { db.close(); }
  }

  // Monkey ya abierto en la web nueva (18/12, Pedro): antes no se traía nada y la persona se quedaba con lo de la nube, que
  // puede ir atrasado y no lleva el historial de repasos. Ahora se juntan: en cada tarjeta gana la respuesta más reciente
  // y de lo demás (repasos, días, mazos, notas…) se añade lo que falte, sin pisar lo que ya hay.
  // Qué versión gana: la misma regla que al sincronizar (monkey/gana.js). Una tarjeta sin responder en la vieja no pisa la nueva.
  const masNueva = (vieja, nueva) => (Number(vieja && vieja.lastAnsweredAt) || 0) > 0 && Gana.gana(nueva, vieja);
  const TARJETAS = new Set(['cards', 'generationCards']), NO_TOCAR = new Set(['settings', 'meta', 'sessions', 'tasks', 'imports']);
  async function juntarBase(b) {
    const db = await pide(indexedDB.open(b.name)); let n = 0;
    try {
      const sitios = b.almacenes.filter(a => db.objectStoreNames.contains(a.name) && !NO_TOCAR.has(a.name));
      if (!sitios.length) return 0;
      const tx = db.transaction(sitios.map(a => a.name), 'readwrite');
      for (const a of sitios) {
        const st = tx.objectStore(a.name);
        a.valores.forEach((v, j) => {
          const clave = a.claves[j];
          const r = st.get(clave);
          r.onsuccess = () => {
            const ya = r.result;
            if (ya !== undefined && !(TARJETAS.has(a.name) && masNueva(v, ya)) && !(a.name === 'daily' && (Number(v.responses) || 0) > (Number(ya.responses) || 0))) return;
            if (TARJETAS.has(a.name) && ya) v = { ...v, revision: Math.max(Number(v.revision) || 0, Number(ya.revision) || 0) + 1 };
            a.keyPath == null ? st.put(v, clave) : st.put(v); n++;
          };
        });
      }
      await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error); });
      return n;
    } finally { db.close(); }
  }

  // Sin pulsar nada (Pedro, 24/12): quien no ha usado Monkey solo tiene la sesión y las preguntas, y eso cabe en la dirección, detrás de la «#»,
  // que no sale del navegador. Con algo estudiado o mazos o tarjetas propias, o si no se puede saber, null: con el botón, como siempre.
  const SESION = 'firebaseLocalStorageDb', TOPE = 60000, COPIAS = /^mk-foto|^bm-test-v1-com-copia/;   // las copias se vuelven a bajar solas
  async function usaMonkey(name) {
    const db = await pide(indexedDB.open(name));
    try {
      const hay = n => db.objectStoreNames.contains(n), st = n => db.transaction(n).objectStore(n);
      for (const n of ['reviews', 'generationReviews', 'daily', 'cards', 'notes', 'operations']) if (hay(n) && await pide(st(n).count())) return true;
      if (!hay('generationDecks')) return false;
      const suyos = await pide(st('generationDecks').getAll()), puestos = (hay('settings') && await pide(st('settings').get('plataforma')) || {}).value || {};
      return suyos.some(d => !puestos[d.collectionId]);
    } finally { db.close(); }
  }
  const pasa = (datos, por) => new Response(new Blob([datos]).stream().pipeThrough(por));
  async function sacarCorto() {
    const L = await nombres(); for (const n of L) if (/^monkey_/.test(n) && await usaMonkey(n)) return null;
    const ls = guardadoLocal(); for (const k of Object.keys(ls)) if (COPIAS.test(k)) delete ls[k];
    const bases = L.includes(SESION) ? [await sacarBase(SESION)] : [];
    const b = new Uint8Array(await pasa(JSON.stringify({ ls, bases }), new CompressionStream('gzip')).arrayBuffer());
    let t = ''; for (const x of b) t += String.fromCharCode(x);
    t = btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return t.length > TOPE ? null : t;
  }
  const leerCorto = async t => pasa(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), new DecompressionStream('gzip')).json();

  // En la web vieja: todo lo guardado.
  function guardadoLocal() { const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!NO_VIAJA.has(k)) ls[k] = localStorage.getItem(k); } return ls; }
  async function sacar() {
    const ls = guardadoLocal();
    const bases = []; for (const n of await nombres()) bases.push(await sacarBase(n));
    return { ls, bases };
  }

  // ¿Hay algo que llevar? Los ajustes sueltos (tema, la invitación con la que entró) no cuentan: quien llega de nuevas pasa directo.
  async function hayAlgo() {
    if (localStorage.getItem(LS + 'pid') || localStorage.getItem('bm-test-v1')) return true;
    return (await nombres()).some(n => /^monkey_/.test(n));
  }

  // En la web nueva: solo lo que aún no tiene. Devuelve cuántas cosas ha metido.
  // Si allí nadie ha entrado con su cuenta (solo miró la web), manda la vieja: si no, se quedaba con la sesión anónima de la visita.
  async function meter({ ls = {}, bases = [] }) {
    let n = 0; const manda = !!ls[LS + 'pid'] && !localStorage.getItem(LS + 'pid');
    for (const [k, v] of Object.entries(ls)) if (typeof v === 'string' && (manda || localStorage.getItem(k) == null)) { localStorage.setItem(k, v); n++; }
    const hay = new Set(await nombres());
    for (const b of bases) if (!hay.has(b.name)) { await meterBase(b); n++; }
      else if (/^monkey_user_/.test(b.name)) n += await juntarBase(b);
      else if (manda && b.name === 'firebaseLocalStorageDb') { await meterBase(b, true); n++; }
    return n;
  }

  return { NUEVA, VIEJAS, MARCA, hayAlgo, sacar, sacarCorto, leerCorto, meter, masNueva };
})();
