# Auditoría delta, riesgos y decisiones — 6 de diciembre de 2026

Commit auditado: `55a8c6f` (árbol limpio). Auditoría de **solo lectura**: no se ha
modificado código, configuración, reglas ni datos.

Este documento no repite el maestro ni los módulos `00`–`10`: recoge **qué dice la
documentación frente a lo que hace el código hoy**, el modelo de coste de Firestore
y las decisiones que necesitan aprobación antes de seguir.

---

## 1. Método y límites

**Inspeccionado**

- `monkey/*.js` (unos 450 KB de código propio), `index.html` (login, sesión,
  guardado, ranking), `firestore.rules`, `firebase-config.js`,
  `firebase-messaging-sw.js`, `manifest.webmanifest` y `tests/*.test.js`.
- `docs/monkey/`: `MASTER.md`, módulos `00`–`10`, `STATUS.md`, `AUDIT-REPORT.md`,
  `TEST-REPORT.md`, `DELIVERY.md`.
- Historial de Git desde el 2/12 (126 commits) y cuotas oficiales de Firestore
  consultadas el 6/12/2026.

**Ejecutado**

```bash
node scripts/check-inline.mjs      # 4 bloques inline correctos
node --test tests\*.test.js        # 169 pruebas, 0 fallos
```

**No verificado (falta acceso o dispositivo)**

- Consumo real y tamaño de datos en Firebase Console.
- Reglas realmente desplegadas en producción.
- Paquetes `.apkg`/`.colpkg` reales de varias generaciones.
- Chrome Android, notificaciones push y restauración real de una copia.

Por tanto, nada de lo que sigue sobre coste es una medición: son **fórmulas con
supuestos explícitos** y los umbrales donde haría falta medir.

---

## 2. Estado real por área

| Área | Estado | Evidencia / matiz |
| --- | --- | --- |
| Integración en Laboratorio | Completo | Sustituye a Glosario; no toca la navegación principal. |
| Estudio, algoritmo, calendario | Completo y probado | Tres botones, intervalos en el botón, domingo de descanso, sábado configurable, tope de 16 días. |
| Planificador y reparto de carga | Completo y probado | Sin tope diario de repasos: `capacityTarget: Infinity` (`monkey/core.js:21`, `monkey/main.js:36`). |
| Importación Anki | Parcial | ZIP64, CRC, Zstd local, staging y activación atómica; sin reanudación exacta y con el archivo entero en memoria (`MAX_TOTAL` 2 GiB, `monkey/anki-import.js:6`). |
| Editor | Parcial | Campos, etiquetas, plantillas, CSS y medios; no gestiona tipos de nota ni campos completos. |
| Búsqueda | Parcial | Gramática amplia; sin índices persistentes ni operaciones masivas. |
| Estadísticas | Parcial | Contadores, historial y previsión; faltan vistas históricas completas. |
| Copias `.monkey` | Completo y probado | Exportar, añadir como colección nueva y sustituir; **no** hay combinación con resolución de conflictos. |
| Offline | Parcial | App shell en Service Worker, IndexedDB/OPFS; sin prueba de ciclo completo offline en navegador real. |
| Sincronización | Implementada, diseño simplificado | `monkey/sync.js`: envíos cada 5 min, foto cada 14 días, conflicto resuelto por "respuesta más reciente". |
| Seguridad | Parcial | Iframe aislado con CSP y saneado correctos; la app principal no tiene CSP; PIN de 4 cifras. |
| Pruebas | 169 pruebas Node | Sin E2E de navegador automatizado; `site-integration.test.js` compara texto de archivos, no DOM real. |
| Documentación | Desactualizada | `STATUS.md` y `AUDIT-REPORT.md` hablan de 91 pruebas y de sync no implementada. |

---

## 3. Coste de Firestore

### 3.1. Límites oficiales (verificados el 6/12/2026)

Fuente: <https://firebase.google.com/docs/firestore/quotas> y
<https://firebase.google.com/docs/firestore/pricing>.

| Concepto | Cuota gratuita |
| --- | --- |
| Datos almacenados | 1 GiB |
| Lecturas de documento | 50.000 / día |
| Escrituras de documento | 20.000 / día |
| Borrados de documento | 20.000 / día |
| Transferencia de salida | 10 GiB / mes |

Notas que afectan a Monkey:

- La cuota es **por proyecto y día**, no por usuario. Compite con el resto de la web.
- Las lecturas hechas por las **reglas** (`get`/`exists`) también se cobran. La regla
  de Monkey hace `miPid()` en cada operación (`firestore.rules:124-128`), así que
  añade una lectura por petición.
- **Escuchar** una consulta cobra una lectura por documento añadido o modificado y
  reevalúa las reglas en cada actualización (`monkey/sync.js:152-154`).
- Si el proyecto está en plan Spark (sin facturación), superar la cuota **no genera
  cargo**: las operaciones fallan. Si algún día se activa facturación, sí hay coste.
- Las copias automáticas de Firestore, PITR y las operaciones de restauración **no
  están incluidas** en la cuota gratuita: no deben activarse sin aprobación.

### 3.2. Qué escribe y lee la web hoy

| Origen | Frecuencia | Coste |
| --- | --- | --- |
| Guardado del perfil (`perfiles/{key}`) | como mucho 1 cada 30 s mientras hay actividad (`index.html:582`) | 1 lectura + 1 escritura por guardado (`pull()` antes de `DB.set`) |
| Copia del progreso (`copias/{pid}`) | ligada al guardado, con cambio de actividad (`index.html:621`) | 1 escritura adicional |
| Ranking (`rk/todo`) | como mucho 1 cada 60 s (`index.html:544`) | 1 escritura; todo el ranking vive en **un solo documento** (`index.html:528-535`) |
| Monkey: envío | como mucho 1 cada 5 min mientras cambia algo (`monkey/sync.js:96-100`) | 1 escritura por envío (hasta 700 KB por documento) |
| Monkey: apertura | 1 vez por sesión | 1 lectura de base + 1 de reglas; si hay foto nueva, una lectura por fragmento |
| Monkey: escucha | mientras la pestaña está visible | 1 lectura por envío recibido + 1 de reglas por actualización |

### 3.3. Escenario de referencia

Supuesto: sesión de **20 minutos** con actividad, sin contar aperturas en varios
dispositivos.

- Perfil: 40 guardados → 40 lecturas + 40 escrituras.
- Copia: ~40 escrituras.
- Ranking: 20 escrituras.
- Monkey: 4 escrituras + ~10 lecturas.
- **Total aproximado: ~100 escrituras y ~50 lecturas por sesión de 20 min.**

Con 20.000 escrituras/día: **unas 190 sesiones diarias de 20 minutos** (unas 380 si
la sesión media es de 10 min). El límite que primero se agota son las **escrituras**,
no las lecturas.

> **Actualización 6/12 (Fase 1 aplicada):** el guardado del perfil y el ranking pasan a
> 2 min y la copia del PIN a un mínimo de 10 min. Con el mismo supuesto conservador, la
> sesión baja a ~26 escrituras, lo que da del orden de **750 sesiones de 20 min al día**
> antes de tocar la cuota. Sigue haciendo falta medir el consumo real.

Almacenamiento:

- Monkey guarda ~300 B por tarjeta estudiada; 12.000 tarjetas ≈ 3,6 MB por persona,
  más los envíos de 14 días (≈ 1–2 MB). Con 1 GiB caben del orden de **200 personas
  con 12.000 tarjetas**, o **2.000 con 1.000**.
- A eso se suman `perfiles/{key}` y `copias/{pid}`, que guardan el estado completo de
  la web. Su tamaño real hay que medirlo: si fueran 200 KB por persona, 500 personas
  ya ocupan 200 MB entre las dos colecciones.

### 3.4. Umbrales y qué medir

| Umbral | Acción |
| --- | --- |
| 50 % de escrituras diarias | Revisar frecuencia de guardado y ranking; avisar. |
| 70 % de almacenamiento | Revisar tamaño de `perfiles`, `copias` y fotos de Monkey. |
| Cualquier error `resource-exhausted` | Considerar modo local explícito y aviso al usuario. |

Para cerrar el presupuesto hacen falta tres capturas de Firebase Console
(**Firestore → Uso**, últimas 24 h y 30 días):

1. Lecturas, escrituras y borrados por día.
2. Tamaño de la base y de las colecciones `perfiles`, `copias`, `rk` y `monkey`.
3. Confirmar si el proyecto tiene facturación activada o está en Spark.

---

## 4. Riesgos priorizados

| # | Riesgo | Gravedad | Evidencia | Impacto | Acción propuesta |
| --- | --- | --- | --- | --- | --- |
| R1 | Cuota de escrituras compartida y sin margen | Alta | `index.html` (`save`, `COPY`, `pushRank`); `monkey/sync.js:96` | Al superar 20.000/día fallan guardados de toda la web, no solo Monkey | **Espaciado aplicado el 6/12** (perfil/ranking 2 min, copia 10 min); falta medir y añadir alerta/modo local |
| R2 | Código de administrador literal en las reglas del repo | Crítica si está desplegado | `firestore.rules:44` (`code == 'CODIGO_ADMIN'`) | Cualquiera podría hacerse administrador | Comprobar reglas desplegadas; rotar código; no publicar el real |
| R3 | PIN de 4 cifras y clave derivada de nombre+PIN | Alta (aceptada por ahora) | `index.html:602`, `:630`; `firestore.rules:10` | Un atacante con un nombre objetivo puede probar 10.000 PIN; no hay límite en reglas | Decisión aplazada por el usuario; documentar como riesgo aceptado |
| R4 | Sync resolvía conflictos con "gana la respuesta más reciente" | Alta (mitigada el 6/12) | `monkey/sync.js` (`conflictDetected`, `applyEntries`, `resolveConflict`) | Dos dispositivos respondiendo a la vez ya no pierden una respuesta: se conservan ambas, se marca `conflict` y se resuelve a mano (Opción B). Detalle en `SINCRONIZACION-CONFLICTOS.md` | Probar en dispositivos reales; las respuestas en conflicto no cuentan hasta resolverlas |
| R5 | No se impide estudiar la misma cuenta en dos dispositivos | Media-alta (mitigada el 6/12) | `withProfileLock` cubre pestañas locales y el lease remoto vive en `monkey/{pid}/sync/lease` (TTL 5 min) | Respuestas duplicadas y progreso incoherente | Ya hay aviso y bloqueo temporal; si un dispositivo trabaja sin red puede coincidir, y entonces se resuelve como conflicto (Opción B) |
| R6 | Importación sin reanudación y con el archivo en memoria | Media | `monkey/anki-import.js:6`; `STATUS.md` (histórico) | Un `.apkg` de 105 MB puede agotar memoria en Android; hay que repetir la importación | Probar con archivos reales; medir memoria; valorar lectura por bloques |
| R7 | La app principal no tiene CSP | Media | Solo el iframe tiene CSP (`monkey/main.js:157`); el maestro pide CSP en `index.html` (`08-security-and-service-worker.md:71`) | Menos defensa ante una inyección en la web | Añadir CSP con nonce/hash en una fase específica, sin romper los 4 bloques inline |
| R8 | `rk/todo` concentra todo el ranking en un documento | Media-alta si crece | `index.html:528-535` | Límite de 1 MiB y contención de escrituras (1/s por documento) | Medir tamaño; si crece, separar por semana o por filas |
| R9 | Documentación desactualizada | Media | `STATUS.md` histórico (91 pruebas; sync no implementada) | Decisiones futuras basadas en datos falsos | Este documento + actualizar `STATUS.md`; no crear 11 archivos duplicados |
| R10 | Sin E2E de navegador automatizado | Media | `tests/site-integration.test.js` compara texto, no DOM | Regresiones de interfaz no detectadas | Mantener pruebas Node; añadir smoke de navegador solo si se acepta el coste de mantenimiento |
| R11 | Contenido importado no viaja entre dispositivos | Media (de diseño) | `monkey/sync.js:3-6` | Si se pierde el dispositivo y no queda el `.apkg`, se pierde el contenido (el progreso sí está) | Recomendar Google Drive o copia `.monkey`; documentarlo en la interfaz |
| R12 | Copias automáticas de Firestore no son gratuitas | Informativa | Documentación oficial de cuotas | Activarlas generaría facturación | No activarlas; mantener exportación manual `.monkey` |
| R13 | Las rayitas de semanas ganadas cambiaban de persona o desaparecían | Alta (corregida el 7/12) | `index.html` (`useCol`, `rkSet`, `winsInfo`, `dspCerrado`) | La web podía pasar a la colección antigua con datos parciales y contar la semana del desempate todavía abierta | Fuente única y estable, semana anterior solo al cerrar el lunes a las 9:00 y netas cerradas congeladas; pruebas de regresión |

**Fortalezas verificadas:** iframe con `sandbox` sin `allow-same-origin` y CSP propia
(`monkey/main.js:157-158`), saneado que elimina scripts, formularios, `base`, `meta`
y URLs externas (`monkey/main.js:160`), límites de ZIP y CRC, importación por
generaciones con activación atómica, respuesta de estudio en una sola transacción,
bloqueo local para mantenimiento y 182 pruebas.

---

## 5. Decisiones que necesitan aprobación

1. **Sincronización:** ¿se acepta el diseño actual (estado compacto + "gana lo más
   reciente") y se documenta como decisión, o se implementa el modelo del maestro con
   conflictos que conservan ambas respuestas? Recomendación: aceptarlo ahora, añadir
   un aviso de no estudiar en dos dispositivos y dejar los conflictos para más adelante.
2. **Tope de repasos:** el maestro fija 1.000/día; el código lo eliminó el 2/12
   (`core.js:21`). ¿Se mantiene sin tope? Recomendación: mantenerlo y corregir el
   maestro, porque fue una decisión explícita.
3. **Coste:** ¿se autoriza espaciar el guardado del perfil y del ranking para bajar
   escrituras? Recomendación: sí, pero después de ver las capturas de consumo.
4. **PIN:** se mantiene la decisión de no tocarlo. Se registra como riesgo aceptado.
5. **Reglas de producción:** hace falta que confirmes el código de administrador y el
   estado de las reglas desplegadas; no se puede verificar desde el repositorio.
6. **CSP de la web:** ¿se aborda ahora o se deja para una fase de seguridad? Añadirla
   exige tocar los cuatro bloques inline y probar Firebase, fuentes y notificaciones.
7. **Pruebas de navegador:** ¿se añade Playwright o se mantiene el protocolo manual?
   Recomendación: mantener Node + pruebas manuales hasta que haya presupuesto de tiempo.

---

## 6. Siguiente fase propuesta (sin ejecutar)

Orden recomendado, cada una con pruebas y parada para aprobación:

1. **Medición y coste:** recoger capturas, calcular consumo real por sesión y fijar
   umbrales. Sin cambios de código.
2. **Seguridad operativa:** verificar reglas desplegadas y rotar el código de admin si
   procede. Cambio de consola, no de repositorio.
3. **Ahorro de escrituras:** espaciado de guardado y ranking, con pruebas de que no se
   pierde nada al cerrar la pestaña.
4. **Sync:** aviso/bloqueo de estudio simultáneo y documento de decisión sobre conflictos.
5. **Importación grande:** prueba con paquetes reales y medición de memoria/tiempo.
6. **Documentación:** actualizar `STATUS.md` y los módulos afectados; no duplicar.

---

## 7. Anexo: qué NO se ha tocado

- `index.html`, `monkey/*.js`, `firestore.rules`, `firebase-config.js`, Service Worker,
  `manifest.webmanifest` y datos de producción.
- No se ha iniciado sesión con datos reales ni se ha escrito en Firestore.
- No se ha publicado nada.

---

## 8. Arreglo de las rayitas de semanas ganadas (7/12/2026)

**Síntoma:** la raya de semanas ganadas aparecía en una persona, después en otra y a
veces desaparecía al recargar.

**Causa:** había dos fuentes de datos para el ranking, el documento único `rk/todo` y la
colección antigua `ranking/{pid}`. Cuando la lectura del documento único llegaba vacía
un instante (red lenta, primer arranque), la web se pasaba a la colección antigua y ya no
volvía. Esa colección guarda datos por dispositivo y estaba incompleta en la semana del
30/11: el documento único daba como ganadora a Lil isra y la colección antigua a Rocket.
Además, la semana anterior se contaba antes de que terminara su desempate del lunes a
las 9:00, y todavía podía reescribirse entera desde un móvil con datos viejos.

**Comprobación con datos reales (solo lectura, 7/12 a las 03:23):** con las semanas ya
cerradas (`11-16` y `11-23`) las dos fuentes coinciden y dan una raya a Marta Martin,
Samu Gil y Lil isra. La divergencia estaba solo en `11-30`, que aún no había cerrado.

**Arreglo aplicado en `index.html`:**

1. **Fuente estable:** una lectura vacía o un error ya no borran los datos buenos ni
   cambian a la colección antigua. El documento único manda; la colección antigua solo
   se usa si nunca se ha leído nada. Se guarda la última lista buena en `rkAll.last`.
2. **Semana anterior solo al cerrar:** `winsInfo(docs,cur,settled)` recibe `dspCerrado` y
   no cuenta una semana hasta que pasa su lunes a las 9:00, salvo que ya haya un ganador
   único por desempate.
3. **Historial congelado:** `rkSet` solo escribe la semana en curso. De la anterior solo
   admite el resultado del desempate (`des`) hasta el lunes a las 9:00; sus netas no se
   reescriben nunca. Así un móvil con datos incompletos no puede bajar el historial.
4. **Versión de caché:** `APPV` y `version.txt` suben a `1796522500` para que los
   móviles con la versión antigua recarguen la web.

**Pruebas de regresión:** `tests/ranking-wins.test.js` (semana anterior no contada
durante el desempate, solo se manda `des`, no se reescriben netas cerradas) y
`tests/site-integration.test.js` (fuente única, lectura vacía no borra, última lista
buena). Suite completa: **182 pruebas en verde**.

**Contrapartida asumida:** una respuesta dada el domingo por la noche que no llegara a
enviarse antes de las 00:00 no entra en la semana ya cerrada. El envío se fuerza cada
2 minutos y al ocultar o cerrar la pestaña, así que la ventana se limita a un cierre sin
conexión. Se prefiere perder ese caso raro a que el historial y las rayitas cambien de
persona. Si el documento único nunca se puede leer, el ranking se muestra con la
colección antigua pero **sin inventar rayitas**: mejor sin raya que con una raya falsa.
