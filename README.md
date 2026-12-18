# Test Bombero Madrid

App de entrenamiento tipo test para la oposición de Bombero Especialista del Ayuntamiento de Madrid.

- `index.html`: la app.
- Las preguntas y el calendario están en el repo privado `test-bombero-datos`; la web los recibe del servidor de Cloudflare (`servidor/`), que solo entrega cada pregunta cuando llega su hora.
- `firebase-config.js`: la configuración del proyecto de Firebase (no es secreta).
- `firestore.rules`: las reglas de seguridad que hay que pegar en Firestore.

## Cómo funciona

- Cada persona entra escribiendo su nombre. Por detrás, Firebase le asigna una sesión anónima en ese navegador.
- Preguntas de hoy: 12 al día (de 9:00 a 20:00, hora de Madrid), de lunes a sábado. Solo se pueden responder ese día; después quedan para revisar.
- Puntuación: acierto +1, fallo −0,33, en blanco 0.
- Ranking semanal: se publica el domingo. Nota máxima, 72 netas; el corte está en más del 70 %.

## Puesta en marcha (una sola vez)

1. Firebase → crear proyecto → añadir app web → copiar la configuración en `firebase-config.js`.
2. Authentication → Método de acceso → activar **Anónimo**. En Configuración → Dominios autorizados, añadir `mefolloalbarbas.es` y `mefolloalbarbas.github.io` (la dirección vieja, que hace de puente).
3. Firestore Database → crear base de datos (región europe-west) → pestaña Reglas → pegar `firestore.rules` → Publicar.
4. GitHub → Settings → Pages → Deploy from a branch → `main` / root.

Nota: el progreso está ligado al navegador en el que se entra. Si alguien cambia de móvil, empieza de cero (aunque su nombre en el ranking se mantiene en las semanas ya cerradas).

## Monkey (candidato integrado de V1)

Monkey aparece en el lugar del acceso Glosario dentro de Laboratorio. No reemplaza Laboratorio ni los apartados Fallos, Parecidos, Erratas y Normas. Se mantienen los datos y las funciones de glosario empleados por las preguntas.

El estado, la auditoría y los resultados de pruebas están documentados en [`docs/monkey/STATUS.md`](docs/monkey/STATUS.md), [`docs/monkey/AUDIT-REPORT.md`](docs/monkey/AUDIT-REPORT.md) y [`docs/monkey/TEST-REPORT.md`](docs/monkey/TEST-REPORT.md). La especificación original completa está incluida en [`docs/monkey/MASTER.md`](docs/monkey/MASTER.md).

Para validar con Node.js 22 o superior:

```bash
npm run check
npm test
```

Este paquete es un candidato integrado de V1, no una V1 certificada. Siguen pendientes el decodificador Zstandard empaquetado para navegador, el procesamiento completo en Web Workers, la reanudación de importaciones tras cierre, la validación con colecciones Anki reales, las pruebas en Chrome/Android y partes del editor, buscador, estadísticas y restauración descritas en el maestro. La sincronización automática entre dispositivos pertenece a V2 y no está implementada.
