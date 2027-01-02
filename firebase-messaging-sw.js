// Service Worker único de En plaza: notificaciones + app shell offline.
// Vale en las dos direcciones (mefolloalbarbas.es y la vieja de GitHub): el ámbito es la carpeta donde se registró. No cachea datos privados ni Firebase.
const URL_APP = self.registration.scope + '#inicio';
const APP_CACHE = 'tbm-app-shell-v15';
// Solo la carcasa de la app y Monkey. Sin decoder.wasm (2,5 MB: se descarga solo al importar un Anki moderno)
// ni imágenes pesadas, para no cargar a todos los usuarios.
const APP_FILES = [
  'hoy-bcm.js','version.txt','manifest.webmanifest','firebase-config.js',
  'monkey/main.js','monkey/core.js','monkey/storage.js','monkey/planner.js','monkey/note-editor.js',
  'monkey/search.js','monkey/enlaces.js','monkey/anki-import.js','monkey/anki-worker.js','monkey/empaqueta-worker.js','monkey/sqlite-reader.js',
  'monkey/zip-reader.js','monkey/backup.js','monkey/media-utils.js','monkey/zstd-decoder.js',
  'monkey/sync.js','monkey/gana.js','monkey/plan.js','monkey/arbol.js','monkey/hoy.js','monkey/comprobar.js','monkey/plataforma.js','monkey/aldia.js','monkey/tablas.js','monkey/apartadas.js','monkey/drive.js','monkey/reparto.js','monkey/mnemo.js','monkey/anki-export.js','monkey/sqlite-writer.js','monkey/territorio.js','monkey/territorio-app.js','monkey/territorio-app.css',
  'monkey/coleccion.js','monkey/sesion.js','monkey/rondas.js','monkey/guia.js','monkey/abiertos.js','monkey/elige-tema.js','monkey/teatro.js','monkey/colores.js','monkey/ficha.js','monkey/larga.js','monkey/animaciones.json','monkey/estudio.js','monkey/note-types.js','monkey/encuadre.js','monkey/ola.js',
  'texto.js','dia.js','progreso.js','viaje.js','cartas.js','brasas.js','banco.js','soluciones.js','temas.js','cuenta.js','ranking.js','charla.js','quikchat.js','ascii.js','test-pantalla.js','cola.js','ventanas.js','tanda.js','duelo-pantalla.js','intervencion.js','desempate-bcm.js','psico-facil.js','cubo3d.js','psico-mueve.js','test-pantalla.css','test-reglas.js',
  'monkey/vendor/zstd/wasm_exec.js','monkey/monkey.css',
  'fuentes/fuentes.css','fuentes/barlow-condensed-latin-400.woff2','fuentes/barlow-condensed-latin-600-italic.woff2','fuentes/barlow-condensed-latin-700.woff2','fuentes/barlow-condensed-latin-800.woff2','fuentes/barlow-latin-300.woff2','fuentes/barlow-latin-400.woff2','fuentes/barlow-latin-500.woff2','fuentes/barlow-latin-600.woff2','fuentes/barlow-latin-700.woff2',
  'img/favicon.png','img/icon-192.png','img/icon-512.png','img/menu-test.svg'
];
// Lo que pesa y solo usa Monkey, 300 KB: se guarda al abrirlo por primera vez (31/12), no a todo el que entra en la web.
const MONKEY_FILES = [
  'monkey/mnemo-palabras.json','monkey/animacion.js','monkey/anim-bcm.js','monkey/anim-nube.js','monkey/anim-polipasto.js','monkey/anim-zanja.js','monkey/anim-dosuno.js','monkey/anim-eddy.js',
  'monkey/anim-rebufo.js','monkey/anim-venturib.js','monkey/anim-venturi.js','monkey/anim-entiba.js','monkey/anim-absorcion.js','monkey/anim-libera.js','monkey/anim-comba.js','monkey/anim-acometida.js',
  'monkey/anim-dosleyes.js','monkey/anim-gorjas.js','monkey/anim-ascenso.js','monkey/anim-cilindro.js','monkey/anim-descenso.js','monkey/anim-bomba.js','monkey/anim-cruce.js','monkey/anim-equilibrio.js',
  'monkey/anim-nudo.js','monkey/anim-anticaidas.js','monkey/anim-fraccio.js','monkey/anim-flecha.js','monkey/anim-silla.js','monkey/anim-pivotar.js','monkey/anim-porton.js','monkey/anim-rautek.js',
  'monkey/anim-cuchara.js','monkey/anim-traccion.js','monkey/anim-acunado.js','monkey/anim-patin.js','monkey/anim-hidraulico.js','monkey/anim-pulmo.js','monkey/anim-cerrado.js','monkey/anim-diafragma.js',
  'monkey/anim-guedel.js','monkey/anim-tabla.js','monkey/anim-generador.js','monkey/anim-sensor.js','monkey/anim-dostiempos.js','monkey/anim-fuste.js','monkey/anim-tala.js','monkey/anim-cisterna.js',
  'monkey/anim-palanca.js','monkey/anim-pretensor.js','monkey/anim-mixta.js','monkey/anim-solar.js','monkey/anim-arco.js','monkey/anim-tiro.js','monkey/anim-sifon.js','monkey/anim-flashover.js',
  'monkey/anim-enfria.js','monkey/anim-convect.js','monkey/anim-paso.js','monkey/anim-ariete.js','monkey/anim-cerrojo.js','monkey/anim-cerrojob.js','monkey/anim-apunta.js','monkey/anim-grietas.js',
  'monkey/anim-colmena.js','monkey/anim-enjambre.js','monkey/anim-depura.js','monkey/anim-zonas.js','monkey/anim-volcado.js','monkey/anim-vertical.js','monkey/anim-altura.js','monkey/anim-satelite.js','monkey/anim-rastreo.js',
  'monkey/anim-cuadrobt.js','monkey/anim-decalogo.js'
];
const scopeURL = new URL('./', self.registration.scope);
let colgadaHasta = 0;
const scoped = path => new URL(path, scopeURL).toString();

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    // Uno a uno: si falta algún archivo, el Service Worker se instala igual (los avisos no pueden depender de la caché).
    // Lo de Monkey, solo si ya lo tenía: así no se le queda en la versión anterior.
    const conMonkey = await cache.match(scoped(MONKEY_FILES[0]), {ignoreSearch: true});
    await Promise.all([...APP_FILES, ...(conMonkey ? MONKEY_FILES : [])].map(f => cache.add(scoped(f)).catch(() => {})));
    // La portada se pide como «/»: index.html llega redirigida (cleanUrls) y el navegador no abre una página redirigida sin conexión (2/1/2027).
    await fetch(scopeURL).then(r => r.ok && !r.redirected && cache.put(scoped('index.html'), r)).catch(() => {});
    // No skipWaiting: una versión nueva espera a que se cierre la versión en uso.
  })());
});

// Monkey avisa al abrirse (mount, en monkey/main.js). Solo se pide lo que falta.
self.addEventListener('message', event => {
  if (event.data !== 'monkey-abierto') return;
  event.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    await Promise.all(MONKEY_FILES.map(async f => { if (!(await cache.match(scoped(f), {ignoreSearch: true}))) await cache.add(scoped(f)).catch(() => {}); }));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('tbm-app-shell-') && k !== APP_CACHE).map(k => caches.delete(k)));
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('.enc') || url.pathname.includes('/firestore') || url.pathname.startsWith('/api/')) return;   // /api: el servidor, nunca de la caché
  const isNavigation = request.mode === 'navigate' || request.destination === 'document';
  const isAppStatic = /\.(?:js|mjs|css|json|webmanifest|png|webp|avif|svg|ico|woff2?)$/i.test(url.pathname) || url.pathname.endsWith('/');
  if (!isNavigation && !isAppStatic) return;
  event.respondWith((async () => {
    const cache = await caches.open(APP_CACHE);
    // Cada página en su sitio: si no, Privacidad o el temario sustituían a la web y salían en su lugar sin conexión (17/12).
    const clave = url.pathname.endsWith('/') ? scoped('index.html') : url.origin + url.pathname;
    // 22/12: lo que lleva ?v= y las fuentes no cambian nunca con la misma dirección: directos de la caché, sin esperar a la red.
    // Al llegar otra versión sustituye a la anterior. Lo demás, de la red primero (así nunca se mezclan versiones); la caché, solo sin conexión.
    const fijo = !isNavigation && (url.searchParams.has('v') || url.pathname.endsWith('.woff2'));
    if (fijo) { const ya = await cache.match(request.url); if (ya) return ya; }
    const guarda = async r => {
      if (!fijo) return cache.put(clave, r);
      await cache.delete(request, {ignoreSearch: true}); return cache.put(request.url, r);
    };
    {
      try {
        // 10/12: la página se pide siempre sin la caché HTTP del navegador (GitHub Pages la guarda 10 minutos), para que una
        // versión recién publicada se vea al abrir la web y no tras esperar o pulsar Ctrl+F5. Los módulos llevan ?v= y no lo necesitan.
        const red = isNavigation ? fetch(request.url, {cache: 'no-cache', credentials: 'same-origin'}) : fetch(request);
        // 19/12: los días de fútbol LaLiga bloquea IPs y la red se queda colgada sin fallar: a los 6 s, lo guardado (si lo hay).
        // shortcut: lo guardado puede ser de otra versión que lo que ya bajó; si se ve mezclado, recargar al volver la red lo arregla.
        const guardado = isNavigation ? await cache.match(clave) : await cache.match(request, {ignoreSearch: true});
        // Tras una espera así, durante un minuto lo guardado va directo: si no, cada archivo esperaría sus 6 s.
        const response = guardado ? await Promise.race([red, new Promise(r => setTimeout(r, Date.now() < colgadaHasta ? 0 : 6000))]) : await red;
        if (!response) {
          colgadaHasta = Date.now() + 60000;
          event.waitUntil(red.then(r => r.ok && r.type === 'basic' && !r.redirected && guarda(r.clone())).catch(() => {}));
          return guardado;
        }
        // 18/12: Cloudflare manda /pagina.html a /pagina. Una navegación no admite una respuesta redirigida (Chrome da ERR_FAILED):
        // se le devuelve la redirección para que el navegador la siga él.
        if (isNavigation && response.redirected) return Response.redirect(response.url, 302);
        // Sin esperar a que acabe de guardarse: si no, la página no empezaba a pintarse hasta tenerla entera (22/12).
        if (response.ok && response.type === 'basic') event.waitUntil(guarda(response.clone()).catch(() => {}));
        return response;
      } catch {
        if (!isNavigation) return (await cache.match(request, {ignoreSearch: true})) || Response.error();
        return (await cache.match(clave)) || (await cache.match(scoped('index.html')));
      }
    }
  })());
});

self.addEventListener('notificationclick', e => {
  e.stopImmediatePropagation();
  e.notification.close();
  const d = e.notification.data || {};
  // Siempre en la dirección de este dispositivo: quien aún no ha pasado a la nueva tiene su sesión en la vieja (24/12/2026).
  const pide = d.link || (d.FCM_MSG && d.FCM_MSG.data && d.FCM_MSG.data.link) || URL_APP, link = new URL(new URL(pide, URL_APP).hash || '#inicio', self.registration.scope).href;
  e.waitUntil((async () => {
    const ws = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of ws) {
      if (w.url.startsWith(self.registration.scope)) {
        try { await w.focus(); } catch (x) {}
        try { if (w.navigate) await w.navigate(link); } catch (x) {}
        return;
      }
    }
    await clients.openWindow(link);
  })());
});

// 19/12: si Firebase no se puede bajar (sin red o bloqueado), el Service Worker se instala igual: lo importante es abrir la web sin conexión.
try {
  importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');
  importScripts('firebase-config.js');
  firebase.initializeApp(self.FIREBASE_CONFIG);
  const messaging = firebase.messaging();
  messaging.onBackgroundMessage(p => {
    if (p.notification) return;
    const d = p.data || {};
    // 11/12: un aviso que llega con más de 20 minutos de retraso ya no sirve (la pregunta lleva rato abierta): no se enseña
    if (d.t && Date.now() - Number(d.t) > 20 * 60 * 1000) return;
    return self.registration.showNotification(d.title || 'Nueva pregunta', { icon: 'img/aviso.png?v=2', badge: 'img/aviso-llama.png',
      body: d.body || '', tag: d.tag || 'pregunta', renotify: true, data: { link: d.link || URL_APP, k: d.k }
    });
  });
} catch (e) {}
