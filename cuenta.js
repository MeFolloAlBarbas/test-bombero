// Cuenta: con qué perfil se ha entrado y dónde se guarda su progreso (16/12/2026).
// Manda en: entrar (nombre + PIN o Google), cambiar PIN o nombre, proteger con Google, restablecer un PIN desde el Panel, vincular el
// dispositivo, y leer y guardar el perfil en la nube. Es lo único que crea, mueve o vincula perfiles. La pantalla pone los adaptadores
// y enseña el texto que devuelve cada acción ('' = hecho); no repite estas reglas.
// Se carga en index.html como script normal (deja globalThis.Cuenta) y en las pruebas con import. Usa globalThis.Progreso.
(function (root) {
  'use strict';
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', DIA = 864e5;
  const aleatorio = n => [...crypto.getRandomValues(new Uint32Array(n))].map(x => ABC[x % ABC.length]).join('');
  const norm = n => n.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const foto = v => JSON.parse(JSON.stringify(v));
  // JSON con las claves ordenadas: para comparar estados sin que influya el orden.
  const estable = v => v && typeof v === 'object' ? (Array.isArray(v) ? '[' + v.map(estable).join(',') + ']' : '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + estable(v[k])).join(',') + '}') : JSON.stringify(v);
  async function claveDe(nombre, pin) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(norm(nombre) + '|' + pin + '|test-bombero'));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }

  const SOLO_GOOGLE = 'No hay ningún perfil con ese nombre y ese PIN. Para crear uno, pulsa «Entrar con Google».';
  const SIN_NUBE = 'Conectando con la base de datos… espera unos segundos y vuelve a probar.';
  const OCUPADO = 'Ese nombre ya lo usa otra persona. Prueba añadiendo tu segundo apellido.';

  // nube() → {fs, db, uid, auth, A, google, prot, bound} o null mientras conecta (la sesión de Firebase; Cuenta actualiza uid, google, prot y bound);
  // local: {leer(clave), guardar(clave, valor)} del navegador; progreso: {ver() → estado, juntar(remoto)};
  // avisos a la pantalla: vinculada({key, pid, nombre}) al abrir un perfil o renombrarlo; cambiada() cuando conviene guardar y subir el
  // ranking; soltar(pid) al dejar el perfil anterior de este dispositivo; fuera() cuando hay que volver a la pantalla de entrar.
  function crear({ nube, local, progreso, vinculada, cambiada, soltar, fuera, sesiones = () => {} }) {
    let yo = { key: '', pid: '', nombre: '' }, leido = 0, servidor, echado = false;
    const doc = (c, id) => nube().fs.doc(nube().db, c, id), perfil = () => doc('perfiles', yo.key);
    const leerDoc = async r => { const s = await nube().fs.getDoc(r); return s.exists() ? s.data() : null; };
    const olvidar = () => ['key', 'pid', 'nombre', 'dev-ok', 'relevo'].forEach(k => local.guardar(k, ''));

    // Este navegador apunta a un perfil protegido con Google ('1') o cuyo PIN o nombre ha cambiado ('pin'): se sale y se pide entrar.
    // Lo respondido se queda en el navegador y se junta al entrar.
    function echar(motivo) { if (echado) return; echado = true; olvidar(); local.guardar('aviso-google', motivo); fuera(); }

    // Leer el perfil: como mucho cada 2 min salvo que se fuerce. Los datos se fusionan sumando, así que nada se pierde.
    // Devuelve true si ha traído algo nuevo. servidor: lo último leído; null = el perfil no existe; undefined = no se ha podido leer.
    async function leer(forzar) {
      if (!yo.key) return false;
      if (!forzar && leido && Date.now() - leido < root.Progreso.ESPERA_NUBE) return false;
      try {
        const d = await leerDoc(perfil());
        if (!d) { servidor = null; return false; }
        if (d.movido) { servidor = undefined; leido = 0; echar('pin'); return false; }
        const antes = JSON.stringify(progreso.ver());
        leido = Date.now(); servidor = d.estado || {}; progreso.juntar(servidor);
        return JSON.stringify(progreso.ver()) !== antes;
      } catch (e) {
        servidor = undefined; leido = 0;
        if (e && e.code === 'permission-denied' && nube() && !nube().prot) echar('1');
        return false;
      }
    }

    // Leer, juntar y escribir, en una sola operación (2/1/2027): si otro dispositivo guarda entre medias, Firebase la repite con lo suyo. Antes se
    // escribía sobre lo leído hasta 2 minutos antes y se tapaba. Si no se puede leer, tampoco se escribe.
    async function guardar() {
      const igual = e => !!e && estable(foto(progreso.ver())) === estable(e);
      if (!yo.key) throw new Error('cuenta sin leer');
      if (igual(servidor)) await leer();
      if (igual(servidor)) return;
      const r = perfil(), { pid, nombre } = yo;
      try {
        servidor = await nube().fs.runTransaction(nube().db, async tr => {
          const s = await tr.get(r), v = s.exists() ? s.data() : null;
          if (v && v.movido) throw Object.assign(new Error('movido'), { code: 'permission-denied' });
          if (v) progreso.juntar(v.estado || {});
          const estado = foto(progreso.ver()), d = { estado, pid, nombre, actualizado: Date.now() };
          if (!v) tr.set(r, d); else if (!igual(v.estado)) tr.update(r, d);   // update conserva la marca «movido»
          return estado;
        });
      } catch (e) { if (e && e.code === 'permission-denied') await leer(true); throw e; }   // ha cambiado el PIN en otro sitio: leerlo lo dice y pide entrar
      leido = Date.now(); copiar();
    }

    // Copia (sirve para restablecer el PIN y es de donde el Panel saca la «Actividad de hoy»): se escribe cuando cambia la actividad
    // (respuestas nuevas en los tests del día), como máximo cada 10 min, y como mínimo cada 12 h o al entrar con otro perfil.
    function copiar(forzar) {
      const { pid, nombre } = yo, d = progreso.ver().daily || {}, k = Object.keys(d).filter(x => Object.keys(d[x] || {}).length).sort().pop() || '';
      const act = k + ':' + (k ? Object.keys(d[k]).length : 0), hace = Date.now() - (+local.leer('copia-' + pid) || 0);
      if (!forzar && (hace < 10 * 6e4 || (local.leer('copia-act-' + pid) === act && hace < 12 * 36e5))) return;
      nube().fs.setDoc(doc('copias', pid), { estado: foto(progreso.ver()), nombre, actualizado: Date.now() })
        .then(() => { local.guardar('copia-' + pid, String(Date.now())); local.guardar('copia-act-' + pid, act); }).catch(() => {});
    }

    // Otro perfil u otro nombre: la copia va ya, porque el Panel restablece el PIN con el nombre que lee en ella.
    function copiaSiEsOtro() { const de = yo.pid + '|' + yo.nombre; copiar(local.leer('copia-de') !== de); local.guardar('copia-de', de); }

    // Ata este dispositivo al perfil y lo deja abierto. Solo escribe si ha cambiado o hace 7 días que no se comprueba.
    async function vincular(key, pid, nombre) {
      const n = nube(), { fs, uid } = n, marca = uid + '|' + key + '|' + pid, c = (local.leer('dev-ok') || '').split('#');
      let igual = c[0] === marca && Date.now() - (+c[1] || 0) < 7 * DIA;
      if (!igual) try {
        const dv = await leerDoc(doc('devices', uid)), old = dv && dv.pid;
        igual = !!dv && dv.key === key && old === pid;
        if (old && old !== pid) { await soltar(old); await fs.deleteDoc(doc('ranking', old)); }
      } catch (e) {}
      if (!local.leer('rkuid-limpio')) { try { await fs.deleteDoc(doc('ranking', uid)); local.guardar('rkuid-limpio', '1'); } catch (e) {} }   // limpieza antigua: una sola vez por dispositivo
      if (!igual) try { const [de, pase, suyo] = (local.leer('relevo') || '').split('|'); await fs.setDoc(doc('devices', uid), { key, pid, ...(suyo === pid && de !== uid ? { de, pase } : {}) }); }
      catch (e) {   // Firebase no deja: si es porque el PIN o el nombre cambiaron en otro sitio, hay que pedir entrar (no quedarse a medias)
        if (e && e.code === 'permission-denied') { const d = await leerDoc(doc('perfiles', key)).catch(() => null); if (d && d.movido) echar('pin');
          else { const o = await leerDoc(doc('duenos', pid)).catch(() => null); if (o && o.uid !== uid) echar('1'); } }   // es de una cuenta de Google y aquí ya no está esa sesión (26/12)
        throw e;
      }
      n.bound = true; local.guardar('dev-ok', marca + '#' + Date.now());
      yo = { key, pid, nombre };
      local.guardar('aviso-google', ''); local.guardar('key', key); local.guardar('pid', pid); local.guardar('nombre', nombre);
      vinculada({ ...yo });
      copiaSiEsOtro();
    }

    // Al abrir la web: el perfil que recuerda este navegador o, con sesión de Google, el de esa cuenta. Aún no lo vincula.
    async function recordar() {
      const n = nube(), key = local.leer('key'); let y = { key, pid: local.leer('pid'), nombre: key ? local.leer('nombre') : '' };
      if (n.google && !(y.key && y.pid && y.nombre)) {
        const c = await deGoogle();
        if (c) { y = { key: c.key, pid: c.pid, nombre: c.nombre || '' }; local.guardar('nombre', y.nombre); }
      }
      n.prot = n.google && !!y.pid && local.leer('prot') === y.pid;
      return y;
    }

    async function entrar(nombre, pin) {
      if (!nube()) return SIN_NUBE;
      const { fs } = nube(), key = await claveDe(nombre, pin), n = norm(nombre);
      try {
        const d = await leerDoc(doc('perfiles', key));
        if (d) {
          if (d.movido) return 'Ese nombre o ese PIN ya no valen porque se cambiaron. Entra con los nuevos.';
          await vincular(key, d.pid, d.nombre || nombre.trim()); progreso.juntar(d.estado || {});
        } else {
          if (await leerDoc(doc('nombres', n))) return 'Ese nombre ya está registrado y el PIN no coincide. Revisa el PIN.';
          return SOLO_GOOGLE;   // Pedro, 18/12: los perfiles nuevos, solo con Google; nombre y PIN solo abren los que ya existen
        }
        cambiada(); sesiones(); return '';
      } catch (e) { return e && e.code === 'permission-denied' ? 'Este perfil ya no se abre con PIN: entra con su cuenta de Google. Si nunca lo protegiste, escríbenos a hola@mefollolaviga.es con tu nombre de perfil y lo recuperamos.' : 'No se ha podido entrar. Comprueba la conexión e inténtalo de nuevo.'; }
    }

    // ===== Mudanza =====
    // Al cambiar PIN o nombre, el perfil pasa a otra clave y la antigua queda marcada (movido): ya no sirve para entrar, y los
    // dispositivos que la usaban piden entrar de nuevo (Pedro, 16/12). Va en un solo envío: o se hace entero o no cambia nada.
    async function mudar(viejos, key, datos, nombreNuevo) {
      const b = nube().fs.writeBatch(nube().db);
      if (nombreNuevo) b.set(doc('nombres', nombreNuevo), { creado: Date.now() });
      b.set(doc('perfiles', key), { ...datos, creado: Date.now() });
      for (const r of viejos) b.update(r, { estado: {}, nombre: datos.nombre, movido: true });
      await b.commit();
    }
    async function mudarme(key, nombre, nombreNuevo) {
      const { pid } = yo;
      await mudar([perfil()], key, { estado: foto(progreso.ver()), pid, nombre }, nombreNuevo);
      local.guardar('key', key); local.guardar('nombre', nombre);   // hecho: si se corta aquí, al recargar ya se abre el perfil nuevo
      await vincular(key, pid, nombre);
      await soltarDispositivos(pid, nube().uid);
    }
    // Los demás dispositivos del perfil pierden el acceso (Monkey, ranking, Comunidad) hasta que entren con los datos nuevos. Si falla no se
    // deshace el cambio: la clave antigua ya no sirve para volver a vincularse.
    async function soltarDispositivos(pid, menos) {
      const { fs, db } = nube();
      try {
        const ds = await fs.getDocs(fs.query(fs.collection(db, 'devices'), fs.where('pid', '==', pid)));
        await Promise.allSettled(ds.docs.filter(d => d.id !== menos).map(d => fs.deleteDoc(doc('devices', d.id))));
      } catch (e) {}
    }
    // Antes de mudarse hay que leer la cuenta: si no se puede, se cancela y todo queda como estaba.
    async function alDia() { await leer(true); if (!servidor) throw new Error('cuenta sin leer'); }

    async function cambiarPin(pin) {
      try {
        await alDia();
        const key = await claveDe(yo.nombre, pin);
        if (key === yo.key) return '';
        if (await leerDoc(doc('perfiles', key))) return 'Ese PIN no se puede usar. Elige otro.';
        await mudarme(key, yo.nombre); return '';
      } catch (e) { return 'No se ha podido cambiar el PIN. Inténtalo de nuevo.'; }
    }

    // El perfil va con nombre + PIN, así que se pide el PIN actual para moverlo. Protegido con Google no se mueve: solo cambia el nombre.
    async function cambiarNombre(nombre, pin) {
      const n = norm(nombre); nombre = nombre.trim();
      if (n === norm(yo.nombre)) return '';
      try {
        if (nube().prot) {
          const { fs, uid } = nube();
          if (await leerDoc(doc('nombres', n))) return OCUPADO;
          const b = fs.writeBatch(nube().db);   // todo o nada: si fallaba el perfil, el nombre nuevo quedaba ocupado
          b.set(doc('nombres', n), { creado: Date.now() }); b.update(perfil(), { nombre }); b.set(doc('cuentas', uid), { key: yo.key, pid: yo.pid, nombre });
          await b.commit();
          yo.nombre = nombre; local.guardar('nombre', nombre); vinculada({ ...yo }); copiaSiEsOtro();
        } else {
          await alDia();
          if (await claveDe(yo.nombre, pin) !== yo.key) return 'El PIN no es correcto.';
          if (await leerDoc(doc('nombres', n))) return OCUPADO;
          await mudarme(await claveDe(nombre, pin), nombre, n);
        }
        cambiada(); sesiones(); return '';
      } catch (e) { return 'No se ha podido cambiar el nombre. Inténtalo de nuevo.'; }
    }

    // PIN nuevo puesto desde el Panel. rescate: pasado el cierre del PIN (cierre() en firestore.rules), sirve 24 h y solo con sesión de Google
    // («Entrar con Google» → «Ya tenía perfil»), y al entrar queda protegido. Además, junta la copia con lo que haya en los perfiles que usan sus dispositivos, y esos dejan de valer.
    async function restablecer(pid, nombre, pin) {
      const { fs, db } = nube();
      try {
        const key = await claveDe(nombre, pin);
        if (await leerDoc(doc('duenos', pid))) return nombre + ' entra con Google: no usa PIN.';
        if (await leerDoc(doc('perfiles', key))) return 'Ese PIN no se puede usar para ' + nombre + '. Elige otro.';
        const copia = await leerDoc(doc('copias', pid)), viejos = [];
        let estado = (copia || {}).estado || {};
        const ds = await fs.getDocs(fs.query(fs.collection(db, 'devices'), fs.where('pid', '==', pid)));
        for (const k of new Set(ds.docs.map(d => d.data().key).filter(Boolean))) {
          const r = doc('perfiles', k), d = await leerDoc(r);
          if (!d || d.movido || d.pid !== pid) continue;
          estado = root.Progreso.fusionar(estado, d.estado); viejos.push(r);
        }
        await mudar(viejos, key, { estado: foto(estado), pid, nombre, restablecido: true, rescate: new Date(Date.now() + DIA) });
        await soltarDispositivos(pid, nube().uid);
        return '';
      } catch (e) { return 'No se ha podido restablecer. Inténtalo de nuevo.'; }
    }

    // ===== Cuenta protegida con Google (11/12) =====
    // Un perfil «protegido» tiene duenos/{pid} = {uid de Google}. Las reglas de Firestore solo dejan leer el perfil, los mazos
    // de Monkey y vincular dispositivos a quien entra con esa cuenta de Google: el nombre y el PIN dejan de valer para él.
    // cuentas/{uid} guarda a qué perfil lleva cada cuenta de Google, para entrar en un dispositivo nuevo sin nombre ni PIN.
    const proveedor = () => { const p = new (nube().A.GoogleAuthProvider)(); p.setCustomParameters({ prompt: 'select_account' }); return p; };
    async function deGoogle() { try { return await leerDoc(doc('cuentas', nube().uid)); } catch (e) { return null; } }
    function errorGoogle(e) {
      const c = (e && e.code) || '';
      if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request' || c === 'auth/user-cancelled') return 'cancel';
      if (c === 'auth/popup-blocked') return 'El navegador ha bloqueado la ventana de Google. Permite las ventanas emergentes de esta web y vuelve a probar.';
      if (c === 'auth/unauthorized-domain' || c === 'auth/operation-not-allowed') return 'La entrada con Google todavía no está activada.';
      if (c === 'auth/network-request-failed') return 'Sin conexión. Inténtalo de nuevo.';
      return 'No se ha podido conectar con Google. Inténtalo de nuevo.';
    }
    // Deja la sesión de Firebase con una cuenta de Google. Si este navegador estaba en anónimo, la convierte (conserva el uid,
    // y con él el administrador y el vínculo del dispositivo); si esa cuenta de Google ya existía, entra con ella.
    // Al entrar con una cuenta que ya existía cambia el uid y se pierde el vínculo de este dispositivo. Antes se deja en él un pase secreto que la
    // sesión nueva presenta al vincularse (relevo en firestore.rules): así se puede proteger también después del cierre del PIN.
    async function dejarRelevo() {
      const n = nube(); if (!yo.pid || !n.bound) return;
      const pase = aleatorio(32); await n.fs.updateDoc(doc('devices', n.uid), { pase }); local.guardar('relevo', n.uid + '|' + pase + '|' + yo.pid);
    }
    async function usarGoogle() {
      const n = nube(), { auth, A } = n;
      try {
        if (auth.currentUser && auth.currentUser.isAnonymous) {
          try { await A.linkWithPopup(auth.currentUser, proveedor()); }
          catch (e) { if (e.code !== 'auth/credential-already-in-use') throw e; const cr = A.GoogleAuthProvider.credentialFromError(e); if (!cr) throw e; await dejarRelevo(); await A.signInWithCredential(auth, cr); }
        } else if (!auth.currentUser) await A.signInWithPopup(auth, proveedor());
        await auth.currentUser.getIdToken(true);
        if (n.uid !== auth.currentUser.uid) { n.uid = auth.currentUser.uid; n.bound = false; local.guardar('dev-ok', ''); }
        n.google = true; return '';
      } catch (e) { return errorGoogle(e); }
    }
    // Vuelve a una sesión anónima nueva (cuando la cuenta de Google elegida no sirve para este perfil).
    async function volverAnonimo() {
      const n = nube(), { auth, A } = n;
      try {
        await A.signOut(auth); await A.signInAnonymously(auth);
        n.uid = auth.currentUser.uid; n.google = false; n.prot = false; n.bound = false; local.guardar('dev-ok', '');
        if (yo.key && yo.pid) await vincular(yo.key, yo.pid, yo.nombre);
      } catch (e) {}
    }
    // Ata el perfil con el que se ha entrado a la cuenta de Google de esta sesión.
    async function reclamar() {
      const n = nube(), { fs, uid } = n;
      try {
        await vincular(yo.key, yo.pid, yo.nombre);
        const d = await leerDoc(doc('duenos', yo.pid));
        if (d && d.uid !== uid) return 'Este perfil ya está protegido con otra cuenta de Google.';
        if (!d) await fs.setDoc(doc('duenos', yo.pid), { uid, t: Date.now() }); sesiones();
        await fs.setDoc(doc('cuentas', uid), { key: yo.key, pid: yo.pid, nombre: yo.nombre });
        local.guardar('prot', yo.pid); local.guardar('relevo', ''); n.prot = true; return '';
      } catch (e) { return 'No se ha podido proteger la cuenta. Inténtalo de nuevo.'; }
    }
    // Las acciones con Google pueden devolver además 'cancel' (se ha cerrado la ventana) y 'nuevo' (esa cuenta aún no lleva a ningún perfil).
    async function proteger() {
      if (!nube() || !yo.pid || !yo.key) return 'Conectando… inténtalo en unos segundos.';
      const r = await usarGoogle(); if (r) return r;
      const c = await deGoogle();
      if (c && c.pid && c.pid !== yo.pid) { await volverAnonimo(); return `Esa cuenta de Google ya protege el perfil de ${c.nombre || 'otra persona'}. Elige otra.`; }
      return reclamar();
    }
    async function entrarConGoogle() {
      if (!nube()) return SIN_NUBE;
      const r = await usarGoogle(); if (r) return r;
      const c = await deGoogle(); if (!c) return 'nuevo';
      try { await vincular(c.key, c.pid, c.nombre || ''); local.guardar('prot', c.pid); nube().prot = true; await leer(true); cambiada(); sesiones(); return ''; }
      catch (e) { return 'No se ha podido entrar. Inténtalo de nuevo.'; }
    }
    // Primera vez con esa cuenta de Google: con PIN, une el perfil que ya tenía; sin PIN, crea uno nuevo con clave aleatoria (nadie puede adivinarla).
    async function estrenarGoogle(nombre, pin) {
      if (pin) return (await entrar(nombre, pin)) || reclamar();
      const { fs, uid } = nube(), n = norm(nombre); nombre = nombre.trim();
      try {
        // Si se corta la red a medias, el nombre ya está reservado: se recuerda lo empezado y al volver a pulsar se sigue con ello. Antes decía que lo usaba otra persona.
        let [de, suyo, pid, key] = (local.leer('estreno-va') || '').split('|');
        if (de !== uid || suyo !== n) {
          if (await leerDoc(doc('nombres', n))) return 'Ese nombre ya lo usa alguien. Prueba con otro. Si es el tuyo, pulsa «Ya tenía perfil».';
          pid = aleatorio(16); key = 'g-' + aleatorio(32);
          const b = fs.writeBatch(nube().db);
          b.set(doc('nombres', n), { creado: Date.now() }); b.set(doc('perfiles', key), { estado: foto(progreso.ver()), pid, nombre, creado: Date.now() });
          local.guardar('estreno-va', [uid, n, pid, key].join('|'));   // antes de enviarlo: puede llegar y que se pierda la respuesta
          try { await b.commit(); } catch (e) { if (!await leerDoc(doc('perfiles', key)).catch(() => true)) local.guardar('estreno-va', ''); throw e; }
        } else if (!await leerDoc(doc('perfiles', key))) { local.guardar('estreno-va', ''); return estrenarGoogle(nombre, ''); }   // no llegó a guardarse nada: desde el principio
        await vincular(key, pid, nombre);
        if (await reclamar()) throw new Error('sin proteger');
        local.guardar('estreno-va', ''); cambiada(); sesiones(); return '';
      } catch (e) { return 'No se ha podido crear el perfil. Inténtalo de nuevo.'; }
    }

    async function salir() {
      olvidar(); local.guardar('prot', '');
      try { if (nube() && nube().google) await nube().A.signOut(nube().auth); } catch (e) {}
    }

    return { abierta: () => !!yo.key, recordar, vincular, leer, guardar, entrar, entrarConGoogle, estrenarGoogle, cambiarPin, cambiarNombre, proteger, restablecer, salir };
  }

  root.Cuenta = { crear, norm, claveDe };
})(typeof window !== 'undefined' ? window : globalThis);
