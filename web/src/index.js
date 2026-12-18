// Worker de mefolloalbarbas.es. Solo entra aquí /__/* (run_worker_first); el resto son archivos estáticos, gratis e ilimitados.
// /__/auth/ y /__/firebase/ son la entrada de Google de Firebase: se piden tal cual a firebaseapp.com para que al entrar se lea
// «mefolloalbarbas.es» y no «test-bombero-7268b.firebaseapp.com». Tiene que ser transparente (no vale una redirección).
const FIREBASE = 'test-bombero-7268b.firebaseapp.com';
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (!/^\/__\/(auth|firebase)\//.test(u.pathname)) return env.ASSETS.fetch(req);
    u.hostname = FIREBASE;
    return fetch(new Request(u, req));
  },
};
