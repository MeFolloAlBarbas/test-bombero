// El Service Worker de verdad con una red y una caché de mentira: el alojamiento redirige /index.html a / (cleanUrls).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

test('quien ha entrado una sola vez abre la web sin conexión: la portada guardada no es una redirección', async () => {
  const W = 'https://web.prueba/', hay = new Map(), oye = {}; let red = true;
  const url = x => String(x.url || x), pide = async x => { if (!red) throw new TypeError('sin red'); return { url: url(x), ok: true, type: 'basic', redirected: url(x) === W + 'index.html', clone() { return this; } }; };
  const cache = { match: async x => hay.get(url(x)), put: async (x, r) => { hay.set(url(x), r); }, add: async x => { hay.set(url(x), await pide(x)); }, delete: async () => {} };
  const self = { registration: { scope: W }, location: new URL(W + 'firebase-messaging-sw.js'), addEventListener: (n, f) => { oye[n] = f; } };
  vm.runInNewContext(readFileSync(new URL('../firebase-messaging-sw.js', import.meta.url), 'utf8'), { self, caches: { open: async () => cache, keys: async () => [], delete: async () => {} }, fetch: pide, URL, Response, setTimeout, Date, Promise, importScripts() { throw new Error('sin Firebase'); } });
  let p; oye.install({ waitUntil: x => { p = x; } }); await p;
  red = false;
  oye.fetch({ request: { method: 'GET', mode: 'navigate', url: W }, respondWith: x => { p = x; }, waitUntil() {} });
  const r = await p;
  assert.ok(r, 'hay portada guardada'); assert.equal(r.redirected, false);
});
