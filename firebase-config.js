// Configuración del proyecto de Firebase "test-bombero" (no es secreta: es normal que esté en la web).
self.FIREBASE_CONFIG = {
  apiKey: "AIzaSyCem2ajTMgsxbusuG4hX8MHe7HnL-s3zGE",
  // En mefolloalbarbas.es, Google enseña ese nombre al entrar: el Worker de la web pasa /__/ a firebaseapp.com (web/src/index.js).
  authDomain: self.location && self.location.hostname === "mefolloalbarbas.es" ? "mefolloalbarbas.es" : "test-bombero-7268b.firebaseapp.com",
  projectId: "test-bombero-7268b",
  storageBucket: "test-bombero-7268b.firebasestorage.app",
  messagingSenderId: "546272558520",
  appId: "1:546272558520:web:a25e2bbfd7d52d38d5634d"
};
// Clave pública para las notificaciones push (Cloud Messaging → Certificados push web).
self.FIREBASE_VAPID = "BMT_RAuze0uOJ9LFLA6IUPbO7rl7ZsTpBsAvY-8YnjyuST1u4X1nWkQBZNDny1GzJ-LGiztcfuOPY8r3NibBA6g";
// Clave pública de reCAPTCHA Enterprise para App Check. Vacía = apagado. Pasos en docs/app-check.md.
self.FIREBASE_APPCHECK = "";   // 19/12: apagado de urgencia (nadie podía entrar). La clave era 6Lf8zUouAAAAAKNtDJ4a9IrobqZtwegObn-Dv35Z
if (typeof window !== 'undefined') { window.FIREBASE_CONFIG = self.FIREBASE_CONFIG; window.FIREBASE_VAPID = self.FIREBASE_VAPID; }
