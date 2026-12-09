# Plan de trabajo acordado — 6 de diciembre de 2026

Objetivo: llevar adelante **todo** lo pendiente del maestro, sin introducir costes
obligatorios y sin romper lo que ya funciona. Cada fase se implementa, se prueba y se
para antes de publicar.

Documentos de referencia: `RIESGOS-Y-DECISIONES.md` (auditoría del 6/12),
`PASSKEYS.md` (análisis específico) y los módulos `00`–`10`.

---

## Orden de fases

| Fase | Contenido | Por qué en este orden | Estado |
| --- | --- | --- | --- |
| 0 | Auditoría delta | Saber qué hay de verdad antes de tocar | Hecha (6/12) |
| 1 | Ahorro de escrituras en la web | Es el límite real de la cuota gratuita | Hecha (6/12) |
| 2 | Seguridad operativa | Reglas desplegadas y código de admin | Pendiente de consola |
| 3 | Sincronización robusta | Evitar estudio simultáneo y pérdida de respuestas | Hecha (6/12) |
| 4 | Importación grande | Paquetes reales, memoria y reanudación | Pendiente |
| 5 | Passkeys / desbloqueo local | Decisión de producto y coste | Pendiente de decisión |
| 6 | CSP de la web y accesibilidad fina | Endurecer sin romper | Pendiente |
| 7 | Pruebas de navegador y CI | Evitar regresiones | CI hecha (6/12) |
| 8 | Catálogo comercial (solo diseño) | Preparar venta futura sin cobrar | Pendiente |
| 9 | CPEIS Toledo y aislamiento | Segunda oposición sin romper Madrid | Hecha (7/12) |
| 10 | Territorio: datos y mapa | Solo tras validar el paquete y las tarjetas | Contrato hecho (7/12); resto pendiente |

No se avanza de fase si la anterior deja un fallo crítico abierto.

---

## Fase 1 — Ahorro de escrituras (hecha el 6/12)

**Problema:** una sesión de 20 minutos gasta ~100 escrituras. La cuota gratuita es de
20.000 al día para todo el proyecto.

**Cambio aplicado (mínimo y reversible):**

- Guardado del perfil: de 30 s a **120 s** (`index.html`, `save()`).
- Copia para restablecer PIN: mínimo **10 minutos** entre escrituras (`index.html`, `COPY`).
- Ranking: de 60 s a **120 s** (`index.html`, `pushRank`).
- Prueba nueva que fija los tres umbrales (`tests/site-integration.test.js`).

**Qué no cambia:** el guardado local sigue siendo inmediato; al ocultar la pestaña, al
cerrar y al abrir el ranking se fuerza el guardado en la nube. No se pierde nada
porque el estado local manda y la fusión es aditiva.

**Verificación:** `node --test tests/*.test.js` → **170 pruebas, 0 fallos**; los 4
bloques inline siguen correctos. Estimación conservadora con los nuevos tiempos: una
sesión de 20 minutos baja de ~100 a ~26 escrituras, sobre todo porque el perfil y la
copia dejan de escribir en cada cambio de actividad.

**Matiz técnico:** el guardado del perfil es un *debounce* (cada acción reinicia el
temporizador), así que en estudio continuo casi no escribe hasta que hay una pausa o
se oculta la pestaña; el ranking sí es un *throttle* real de 2 minutos.

**Riesgo:** hasta 2 minutos de retraso en la copia remota si el navegador se cierra de
golpe. Mitigado por el guardado local y el flush al ocultar/cerrar.

---

## Fase 2 — Seguridad operativa

- Confirmar en Firebase Console si las reglas desplegadas contienen el código de
  administrador real y no el marcador `CODIGO_ADMIN`.
- Revisar que `monkey/{pid}` solo es accesible por los dispositivos del perfil.
- Rotar el código si hay cualquier duda.
- No se cambia nada en el repositorio sin ver la consola.

**Aceptación:** captura de las reglas desplegadas y del estado de facturación.

---

## Fase 3 — Sincronización robusta (hecha el 6/12)

Implementado en `monkey/sync.js`, `monkey/main.js` y documentado en
`SINCRONIZACION-CONFLICTOS.md`:

1. **Bloqueo entre dispositivos:** lease en `monkey/{pid}/sync/lease` con transacción,
   renovación cada 4 min, caducidad a los 5 min y liberación al volver a la biblioteca.
   Sin conexión no bloquea el estudio (el estudio nunca depende de Firestore).
2. **Conflictos Opción B:** si los dos dispositivos han cambiado la misma tarjeta desde la
   última sincronización, no se pisa nada. Se conservan los dos estados y las dos
   respuestas, la tarjeta se marca `conflict:true`, se excluye de la planificación y se
   ofrece una resolución manual en «Sincronización y copias».
3. **Pruebas:** `tests/sync.test.js` cubre detección, historiales sin duplicar, lease
   caducado y mismo dispositivo; el resto de la suite sigue en verde.

**Aceptación:** ninguna respuesta se pierde en silencio; el usuario sabe qué pasa y elige.

**Límite honesto:** el estado que viaja es una foto compacta por tarjeta, no un registro de
operaciones con revisión de origen; la detección es conservadora y la resolución es manual.

---

## Fase 4 — Importación grande (aplicada el 6/12; medición real pendiente)

- **Leer por bloques: hecho.** `monkey/zip-reader.js` ya no hace `arrayBuffer()` de todo el
  archivo: lee el tramo final para localizar el directorio ZIP, luego solo el directorio
  central y cada entrada cuando se pide. Un `.apkg` grande ya no necesita estar entero en
  memoria para abrirse. Prueba nueva en `tests/zip.test.js` con 300 KB que verifica que
  ninguna lectura pide el archivo completo.
- **Análisis aislado y progreso: ya estaba.** El análisis corre en `anki-worker.js`, con
  porcentaje, mensaje de fase y botón de cancelar.
- **Falta de espacio: ya estaba.** Antes de escribir se compara el espacio libre con el
  tamaño estimado y se avisa sin cambiar nada.
- **Recuperación tras cierre: ya estaba.** Al arrancar se activa una generación preparada
  y verificada o se limpia un staging incompleto, sin tocar la colección anterior. No se
  reanuda el análisis exactamente por el bloque donde se quedó: se vuelve a empezar.
- **Medir memoria y tiempo con paquetes reales de ~105 MB: pendiente de entorno.** No hay
  paquetes reales ni Chrome Android en este entorno. Hace falta que el usuario pruebe con
  sus `.apkg` y diga qué pasa.

**Aceptación:** importar un paquete real en Chrome Android sin bloquear la interfaz ni
perder la colección anterior.

---

## Fase 5 — Passkeys

Ver `PASSKEYS.md`. Resumen: Firebase Auth no tiene passkey nativo; el login real con
passkey exige backend o servicio externo. La opción gratuita es un **desbloqueo local**
con WebAuthn que protege el acceso en un dispositivo compartido, no la cuenta en el
servidor. Requiere decisión antes de programar.

---

## Fase 6 — CSP y accesibilidad

- CSP en `index.html` con nonce/hash para los cuatro bloques inline.
- Probar Firebase, fuentes, notificaciones y Service Worker.
- Revisar foco, contraste y navegación por teclado.

**Aceptación:** la web funciona igual con CSP activa y sin errores en consola.

---

## Fase 7 — Pruebas y CI

- Mantener `node --test` como base.
- Añadir un smoke de navegador solo si se acepta su mantenimiento.
- GitHub Actions gratuito para ejecutar las pruebas en cada push.
  **Hecho (6/12):** `.github/workflows/pruebas.yml` ejecuta `check-inline` y
  `node --test` en cada push a `main` y en cada *pull request*.

---

## Fase 8 — Catálogo comercial

Solo documentación y modelo de datos: productos, licencias, muestras, versiones y
entrega protegida. Sin pasarela, sin checkout y sin archivos de pago en GitHub Pages.

---

## Fase 9 — CPEIS Toledo y aislamiento (hecha el 7/12)

- Selector de oposición en la cabecera, con la elección recordada en el dispositivo.
- Rutas `#toledo`, `#toledo/monkey`, `#toledo/territorio`. La ruta antigua
  `#toledo/laboratorio` sigue resolviendo a la portada de Toledo, pero su tarjeta y
  su pantalla ya no se muestran (8/12). Los enlaces y marcadores antiguos de Madrid
  siguen abriendo Madrid.
- Monkey reutilizado con `scope:'toledo'` y base local `monkey_user_toledo_<pid>`.
  Madrid conserva `monkey_user_<pid>`. Sin sync ni Firestore para Toledo.
- Pantalla de Territorio que valida el paquete de datos; no crea tarjetas ni simula mapa.
- Pruebas nuevas de aislamiento, rutas y validador. Detalle en `TOLEDO-Y-TERRITORIO.md`.

**Aceptación:** entrar en Toledo, usar Monkey y volver a Madrid sin mezclar mazos,
tarjetas ni repasos; los datos de Madrid no cambian.

**Pendiente:** sincronización de Toledo (requiere reglas y autorización), extracción del
temario con la clave, tarjetas de Territorio (Claude), mapa y pruebas en móvil real.

---

## Ajustes del 8 de diciembre (aplicados)

1. **Contador azul estable.** `dueCountsFor()` reparte el cupo diario con un «pozo»
   estable (nuevas restantes + introducidas hoy) y calcula las que quedan por mazo
   como `cuota del mazo − introducidas hoy`. Así el azul baja de una en una al estudiar
   una nueva y pasa a rojo sin quedarse clavado por el redondeo proporcional.
2. **Apariencia por dispositivo.** `renderFrame()` recibe la tarjeta y aplica una
   presentación común: en móvil todas se ven como las creadas en Monkey; en ordenador
   las manuales usan un estilo Anki y las importadas conservan su CSS propio.
3. **Laboratorio de CPEIS Toledo retirado.** Se quitan la pestaña, la tarjeta de la
   portada y su pantalla. No se borran datos, rutas internas ni el motor compartido.
4. **Fallos más cómodo.** La respuesta larga ya no muestra barra de desplazamiento;
   se mueve con el dedo (vertical) y con las flechas arriba/abajo del ordenador, y un
   gesto vertical no voltea la tarjeta.
5. **Difícil cuenta como fallo.** El % de aciertos del resumen solo suma «Bien»; las
   calificaciones «Difícil» y «Otra vez» quedan fuera del numerador.
6. **Autocorrector ortográfico (A+B+C).**
   - **A. Motor local:** `monkey/spell.js` con Hunspell español y Typo.js; solo corrige
     automáticamente lo inequívoco y protege cifras, siglas, nombres propios,
     tecnicismos y la lista blanca de los mazos.
   - **B. Editor:** botón **Corregir ortografía** y `Ctrl+7` en el editor y en la edición
     en línea; `Ctrl+Enter` solo guarda. Las correcciones se aplican al contenido real,
     se guardan con el flujo atómico de notas y se pueden deshacer sin reiniciar repasos.
   - **C. Revisión global:** **Revisar ortografía** desde Buscar, con filtro por mazo,
     flechas y deslizamiento, corrección individual, **corrección en bloque** con
     resumen previo, una sola transacción y deshacer del lote. Durante el estudio hay
     un aviso discreto con panel de sugerencias que nunca modifica la tarjeta solo.

**Verificación:** `node scripts/check-inline.mjs` correcto y `node --test tests\*.test.js`
→ **218 pruebas, 0 fallos**. Pendiente la prueba manual en móvil real.

---

## Fase 10 — Territorio: datos, mapa y tarjetas

1. Extraer el contenido de los documentos cifrados con la clave del usuario.
2. Validar los datos con el contrato de `monkey/territorio.js`.
3. Crear las tarjetas de Territorio (Claude) con identificadores estables.
4. Construir el mapa interactivo y las dos modalidades de respuesta.
5. Conectar los repasos al motor de Monkey y probar la cobertura del temario.

No se declara terminado hasta comprobar cobertura, precisión cartográfica y repasos.

---

## Reglas de trabajo

- Nada de servicios que exijan facturación sin aprobación expresa.
- No tocar datos reales ni reglas de producción desde el repositorio.
- Cada fase: cambios localizados, pruebas y posibilidad de revertir.
- No publicar sin autorización.
