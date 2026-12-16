# Sincronización: conflictos y bloqueo entre dispositivos (6/12/2026)

Este documento sustituye a la regla antigua «gana la respuesta más reciente» para el caso
de dos dispositivos que estudian la misma tarjeta. La decisión acordada es la **Opción B**:
conservar todo, no pisar nada y pedir al usuario que elija.

## Qué pasa ahora

1. **Se detecta el conflicto de verdad.** Hay conflicto cuando, desde la última
   sincronización, este dispositivo ha cambiado la tarjeta **y** a la vez ha llegado un
   cambio nuevo del otro dispositivo, y los dos estados no son idénticos.
   (`conflictDetected()` en `monkey/sync.js`.)
2. **No se aplica uno sobre otro.** El estado local (programación, intervalo, vencimiento)
   se queda como está; el remoto no lo sobrescribe.
3. **Se conservan las dos respuestas.** El historial reciente de las dos se une sin
   duplicar (`mergeRecentHistories()`), y el resumen diario de cada dispositivo ya viaja
   por separado (`y:día:dispositivo`), así que cada respuesta cuenta una sola vez.
4. **La tarjeta se marca `conflict:true`** y queda excluida de la planificación, del
   estudio, de los contadores y de las estadísticas operativas hasta que se resuelva.
5. **Se guardan los dos estados** en el almacén local `conflicts` de IndexedDB, no solo el
   ganador.
6. **El usuario resuelve.** En Monkey → Sincronización y copias aparece la lista de
   tarjetas en conflicto con dos botones:
   - «Quedarme con este dispositivo».
   - «Quedarme con el otro».
   Al elegir, se aplica ese estado, se quita `conflict`, se borra el registro y se sube el
   resultado como cambio nuevo.

## El botón «Sincronizar ahora» (16/12/2026)

Antes era «Sincronizar todo de nuevo» y vaciaba `syncMeta`: daba por buena una foto antigua del servidor, devolvía atrás
ajustes, notas y mazos, y dejaba en conflicto lo estudiado después de la foto. Ahora `resync()` nunca olvida lo sincronizado:
lee los envíos y la foto, aplica solo lo más nuevo que lo ya sincronizado (primero las tarjetas, para detectar conflictos),
envía lo pendiente y avisa si no hay conexión. La `m` de cada envío siempre es mayor que la última conocida, aunque el reloj
de otro dispositivo vaya adelantado. Pruebas: `tests/resync.test.js`.

## Bloqueo entre dispositivos

- Al empezar a estudiar, el dispositivo pide un **lease** (alquiler) en
  `monkey/{pid}/sync/lease` dentro de una transacción.
- Si lo tiene otro dispositivo y no ha caducado, Monkey avisa y no deja empezar:
  «Esta cuenta está estudiando en otro dispositivo…».
- El lease se renueva cada 4 minutos y caduca a los 5, así que un cierre brusco no bloquea
  para siempre.
- Se libera al volver a la biblioteca y al cerrar Monkey.
- **Sin conexión no se bloquea el estudio.** El estudio nunca depende de Firestore; si los
  dos dispositivos estudian sin red, al volver la conexión se detectan los conflictos y no
  se pierde ninguna respuesta.

## Límites conocidos (para no prometer de más)

- Lo que viaja es una **foto compacta del estado de la tarjeta**, no un registro de
  operaciones por respuesta con revisión de origen. Por eso la detección es «los dos
  cambiaron desde la última sincronización»: es conservadora (puede marcar conflicto en
  algún cambio de contenido mezclado con estudio), pero nunca pierde una respuesta en
  silencio.
- El conflicto se marca en el dispositivo que lo detecta. Los demás verán el estado que
  se suba al resolverlo.
- La resolución es manual. No hay fusión automática de dos programaciones distintas
  (eso exigiría el modelo completo de operaciones del maestro).
- El lease no sustituye a las reglas de Firestore ni a la vinculación de dispositivos: solo
  evita el solape accidental.

## Pruebas

- `tests/sync.test.js`: detección de conflicto (solo uno cambió, remoto antiguo, estados
  idénticos), unión de historiales sin duplicar, caducidad del lease y mismo dispositivo.
- `tests/sync.test.js` mantiene las pruebas de empaquetado, FSRS, nombres cortos y reparto
  de carga.
- `node --test tests\*.test.js` debe seguir en verde antes de publicar.
