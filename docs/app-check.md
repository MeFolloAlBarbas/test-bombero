# App Check: que Firebase solo atienda a esta web

La web y el servidor ya están preparados, pero apagados: `FIREBASE_APPCHECK` está vacía en `firebase-config.js`.

1. Google Cloud, proyecto `test-bombero-7268b`, reCAPTCHA Enterprise: crear una clave de tipo web para `mefolloalbarbas.github.io`, sin casilla (por puntuación).
2. Firebase → App Check → Aplicaciones: registrar la web con esa clave. Duración del permiso: 7 días (gasta menos: hay 10.000 comprobaciones gratis al mes).
3. Poner la clave en `firebase-config.js` (es pública) y subir. Añadir reCAPTCHA de Google a `privacidad.html`.
4. Esperar una o dos semanas y mirar en App Check → Firestore cuántas peticiones llegan sin verificar. Son personas con versiones antiguas abiertas o con bloqueadores.
5. Solo si casi no quedan, pulsar «Aplicar» en Firestore. Si alguien se queda fuera, se quita desde el mismo sitio.

Los avisos (`scripts/avisos.mjs`) usan la cuenta de servicio y no les afecta. El servidor de Cloudflare reenvía el permiso de cada persona (`x-firebase-appcheck`).
