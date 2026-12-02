<!-- Extracted verbatim from the master specification, lines 275-334. -->

## 6. Almacenamiento local, aislamiento, migraciones y offline

### 6.1. IndexedDB

IndexedDB es el almacenamiento principal (Dexie.js permitido). Guarda: mazos, notas, tarjetas, campos, plantillas, etiquetas, estados, intervalos, fechas, estadísticas y acumuladores, configuración, índices de búsqueda, migraciones, procedencia de importaciones, tombstones, conflictos y resoluciones.

**Preparado para V2 desde V1.** Aunque la sincronización automática llegue en V2, V1 implementa ya:

- `deviceId` (UUID persistente) y secuencia monotónica propia.
- Registro local de operaciones: cada cambio de aprendizaje o contenido genera una operación con `operationId`, `sequenceId`, tipo, entidad, revisión de origen, fecha UTC, versión de formato y payload.
- Revisión de programación por tarjeta y revisión de contenido por nota, tarjeta, plantilla y mazo.
- Tombstones y `collectionId` con manifiesto de identidades.

Así V2 no necesita migrar masivamente los datos.

### 6.2. OPFS

OPFS para multimedia grande cuando esté disponible; archivos pequeños en IndexedDB si es más eficiente. Fallback a IndexedDB si no hay OPFS. Los medios conservan identificadores y referencias.

### 6.3. Aislamiento por usuario

Una base por UID (`monkey_user_${uid}`) y directorios OPFS por UID. Al cambiar de cuenta: detener operaciones en memoria, cerrar la base anterior, limpiar estado de interfaz y cachés en memoria, abrir la del nuevo UID. Cerrar sesión no borra datos locales.

Ninguna cuenta puede ver datos de otra; el aislamiento se aplica en toda consulta. Es aislamiento lógico, no una barrera frente a quien tenga acceso técnico al navegador. Los datos remotos se protegen con reglas basadas en `request.auth.uid`.

### 6.4. Persistencia y cuota compartida

Solicitar `navigator.storage.persist()`. Mostrar espacio usado, cuota y estado de persistencia. No prometer conservación permanente: informar del riesgo y ofrecer copias `.monkey`. Nunca borrar datos del usuario para liberar cuota.

La cuota es del origen `https://mefolloalbarbas.github.io`, compartida con otras secciones, cachés del Service Worker y otras cuentas del mismo navegador. Presentar `estimate()` como cifra global del origen y mantener aparte un cálculo interno del espacio que usa Monkey. Antes de importar o migrar, comprobar la cuota global y el espacio adicional necesario; no asumir que seguirá disponible hasta el final.

### 6.5. Guardado atómico de respuestas

Cada respuesta es una operación lógica. Una única transacción de IndexedDB actualiza: estado de la tarjeta, fase, paso, intervalo nominal, fecha teórica, fecha planificada, revisión de programación, historial, acumuladores, contadores diarios y la operación en el registro local con su `operationId`. Todo o nada.

- Generar el `operationId` antes de empezar; descartar duplicados por doble clic, reintento o evento repetido.
- Deshabilitar los botones mientras se procesa.
- Confirmar en la interfaz solo tras el commit.
- Si falla: no cambiar el estado visible ni las estadísticas en memoria, no retirar la tarjeta de la sesión, informar y permitir reintentar sin duplicar.
- Tras un cierre posterior al commit, al reabrir se recupera el estado y la operación sigue registrada.
- El commit local basta: la sincronización nunca es requisito para considerar guardada una respuesta.

### 6.6. Migraciones de IndexedDB

Versionar desde el principio: esquema de IndexedDB, modelo de datos, algoritmo (si afecta a la estructura), índices y formato de operaciones. Migraciones numeradas, secuenciales, reproducibles y registradas.

**Estructurales pequeñas:** en `onupgradeneeded`, atómicas, sin transformaciones masivas.

**Grandes de datos:** nueva generación; registrar ID, versión de origen y destino; procesar por bloques en transacciones cortas; guardar progreso y permitir reanudar; validar conteos, referencias y hashes; comprobar lectura; cambiar `activeGeneration` en una transacción corta; conservar la anterior durante un periodo de seguridad y borrarla solo tras verificar la nueva. Usan los mismos estados persistentes que la importación (5.7.1).

Durante una migración grande: bloqueo exclusivo entre pestañas y modo de mantenimiento visible; se puede consultar, no modificar. Si falla o se cierra el navegador, sigue activa la generación anterior y se puede reanudar o revertir. Antes de una migración potencialmente destructiva, comprobar espacio para ambas generaciones y ofrecer una exportación de seguridad.

### 6.7. Compatibilidad de archivos `.monkey`

Cada archivo lleva su versión de formato. Al abrir uno antiguo: validar versión, comprobar migrador, migrar en zona temporal, verificar y restaurar solo después. Sin migrador: informar; nunca conversiones aproximadas.

### 6.8. Funcionamiento sin conexión

Tras un primer inicio de sesión online, Monkey permite sin conexión: abrir, consultar mazos, estudiar, responder, aplicar el algoritmo, ver estadísticas, usar el planificador, buscar, editar y añadir tarjetas, y acumular operaciones. No se permite el primer inicio de sesión sin conexión.
