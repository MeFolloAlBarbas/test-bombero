// Mudanza a mefolloalbarbas.es (18/12/2026). Cada dirección tiene su propio almacén en el navegador, así que lo guardado
// (progreso, sesión, Monkey con los mazos importados) pasa de la web vieja a la nueva ventana a ventana, con postMessage.
// No vale un iframe: el navegador le daría a la web vieja un almacén aparte, vacío. Lo que ya hay en la nueva no se pisa.
const Mudanza = (() => {
  const NUEVA = 'https://mefolloalbarbas.es', VIEJA = 'https://mefolloalbarbas.github.io';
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

  async function meterBase(b) {
    const db = await new Promise((ok, no) => {
      const r = indexedDB.open(b.name, b.version);
      r.onupgradeneeded = () => { for (const a of b.almacenes) { const st = r.result.createObjectStore(a.name, { keyPath: a.keyPath, autoIncrement: a.autoIncrement }); for (const i of a.indices) st.createIndex(i.name, i.keyPath, { unique: i.unique, multiEntry: i.multiEntry }); } };
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('Cierra las otras pestañas de la web nueva y vuelve a probar.'));
    });
    try {
      if (!b.almacenes.length) return;
      const tx = db.transaction(b.almacenes.map(a => a.name), 'readwrite');
      for (const a of b.almacenes) { const st = tx.objectStore(a.name); a.valores.forEach((v, j) => a.keyPath == null ? st.put(v, a.claves[j]) : st.put(v)); }
      await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error); });
    } finally { db.close(); }
  }

  // En la web vieja: todo lo guardado.
  async function sacar() {
    const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
    const bases = []; for (const n of await nombres()) bases.push(await sacarBase(n));
    return { ls, bases };
  }

  // En la web nueva: solo lo que aún no tiene. Devuelve cuántas cosas ha metido.
  async function meter({ ls = {}, bases = [] }) {
    let n = 0;
    for (const [k, v] of Object.entries(ls)) if (typeof v === 'string' && localStorage.getItem(k) == null) { localStorage.setItem(k, v); n++; }
    const hay = new Set(await nombres());
    for (const b of bases) if (!hay.has(b.name)) { await meterBase(b); n++; }
    return n;
  }

  return { NUEVA, VIEJA, sacar, meter };
})();
