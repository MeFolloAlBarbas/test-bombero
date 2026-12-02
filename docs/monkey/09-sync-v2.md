<!-- Extracted verbatim from the master specification, lines 639-756. -->

## 12. Sincronización entre dispositivos (V2)

Local-first: cada dispositivo trabaja con su IndexedDB y publica su registro de operaciones. Firestore es un medio de intercambio, no el almacenamiento de la colección. La conservación de paquetes depende de una sola condición: estar incorporados en una instantánea activa y validada. No hay destinatarios ni confirmaciones por receptor.

### 12.0. Estructura remota

```
users/{uid}/devices/{deviceId}
users/{uid}/streams/{deviceId}/batches/{batchId}
users/{uid}/sync/control
users/{uid}/snapshots/{snapshotId}
users/{uid}/snapshots/{snapshotId}/chunks/{chunkId}
```

`sync/control` guarda: instantánea activa, revisión remota, lease de compactación y token de fencing.

### 12.1. Operaciones y paquetes

Cada operación incluye: UID, `deviceId`, `sequenceId`, `operationId`, tipo de entidad, identificador de entidad, tipo de operación, revisión de origen, fecha UTC, versión de formato y payload. El `sequenceId` y la operación se crean en la misma transacción de IndexedDB que el cambio (6.5).

Tipos de operación: respuesta, introducción de tarjeta nueva, cambio de contenido, suspensión o reactivación, eliminación (tombstone), cambio de configuración y resolución de conflicto.

Un paquete agrupa operaciones consecutivas de un dispositivo e incluye: UID, `deviceId`, secuencia inicial y final, número de operaciones, versión de formato, marca temporal, hash SHA-256 y payload. Su `batchId` es determinista: `deviceId` + secuencia inicial.

**Límites:** máximo 100 operaciones; objetivo 200 KiB y nunca más de 400 KiB, medidos sobre la representación serializada real que se enviará, metadatos incluidos, comprobados antes de escribir. Una operación individual que supere el límite (por ejemplo, un cambio de plantilla grande) se divide en partes con identificador común, índice y total, y solo se aplica cuando están todas.

El paquete se forma y se guarda en local antes de enviarse: sus operaciones y su rango no cambian en los reintentos. Los paquetes publicados son inmutables.

### 12.2. Envío

Enviar al alcanzar 100 operaciones o 200 KiB, tras 60 s de inactividad con operaciones pendientes, al recuperar la conexión, al abrir Monkey y, como intento sin garantía, al pasar a segundo plano. Reintentos con backoff exponencial y jitter. Nunca bloquear el estudio.

Escribir con creación exclusiva (`create`), que falla si el documento ya existe. Si ya existe con el mismo hash, darlo por publicado; si existe con otro hash, error grave: detener la sincronización de ese flujo y avisar.

Cuando Firestore confirma la escritura, las operaciones del paquete se marcan como publicadas y pueden salir de la cola de envío. Siguen en el registro local hasta que una instantánea activa las incluya.

### 12.3. Recepción y cursores

Cada dispositivo guarda en IndexedDB un cursor `lastAppliedSeq` por cada dispositivo emisor: la última secuencia contigua recibida, validada y aplicada. Consulta solo los paquetes posteriores a su cursor. Aplica en orden; el cursor avanza solo tras el commit local. Si hay un hueco (por ejemplo, se reciben 1, 2, 4 y 5), el cursor se queda en 2 y las operaciones 4 y 5 esperan a la 3. Si los paquetes del hueco ya se compactaron, cargar la instantánea (12.9). Procesar dos veces un paquete no tiene efecto (idempotencia por `operationId`).

### 12.4. Conflictos de aprendizaje

Cada respuesta lleva la revisión de programación sobre la que se calculó.

- Las operaciones encadenadas dentro de un mismo flujo se aplican en secuencia sin conflicto.
- Dos respuestas de dispositivos distintos sobre la misma revisión de origen son un conflicto de programación.

En conflicto: conservar ambas respuestas y contarlas una vez cada una en estadísticas; conservar los dos estados resultantes; no aplicar uno sobre otro; marcar solo esa tarjeta (`is:conflict`); excluirla de la planificación hasta resolverla; pedir al usuario el estado final; registrar la resolución como operación con las operaciones que resuelve, el dispositivo y el instante. Si llega después otra operación concurrente no incluida, se vuelve a detectar. Nunca «la última escritura gana». Un conflicto no bloquea el resto de la colección.

### 12.5. Cambios de contenido

Notas, tarjetas, plantillas y mazos tienen revisión de contenido propia. Cada modificación incluye entidad, revisión de origen, nueva revisión, campos modificados, payload y `operationId`. Contenido y aprendizaje se reconcilian por separado.

1. Cambio en un solo dispositivo: aplicar.
2. Dos dispositivos cambian campos distintos de la misma nota: fusionar.
3. Dos dispositivos cambian el mismo campo: conflicto de contenido.
4. Dos dispositivos cambian la misma plantilla: conflicto de plantilla.
5. Una modificación que llega antes que la creación de su entidad espera a que llegue la creación.
6. Una modificación de una entidad con tombstone se conserva como obsoleta o como conflicto, según su revisión; nunca resucita la entidad.

Conservar todas las versiones implicadas hasta resolver; la resolución es una operación. Los cambios de contenido nunca alteran historial ni acumuladores. Antes de aplicar un cambio de plantilla, calcular y mostrar las notas y tarjetas afectadas, y no regenerar tarjetas sin validar sus identidades (5.4).

### 12.6. Identidad de colección

Cada colección tiene `collectionId` y un manifiesto de identidades estables (notas, tarjetas, plantillas y relaciones). Antes de aplicar una instantánea o una primera sincronización:

1. Verificar el `collectionId`.
2. Comparar manifiestos e identidades.
3. Detectar tarjetas locales sin estado remoto, estados remotos sin tarjeta local y versiones de contenido incompatibles.

Aplicar solo las correspondencias inequívocas. Los estados no reconciliados quedan en una zona temporal; nunca se descartan ni se interpretan como eliminaciones. El progreso nunca se aplica sobre una colección incompatible.

### 12.7. Primera sincronización y multimedia

La colección y los medios se transfieren por medios locales: paquete exportable (principal) o WebRTC con señalización por Firestore cuando sea viable. Nunca Firebase Storage. Verificar con hashes. Una sincronización no se declara completa si faltan medios o no se ha validado la compatibilidad de contenido y progreso.

### 12.8. Dispositivos

Registrar en `devices/{deviceId}`: nombre, plataforma, alta, `lastSeenAt` con hora de servidor (solo tras sincronizaciones satisfactorias) y estado. Un dispositivo es inactivo si han pasado **más de 40 días naturales** desde su última sincronización satisfactoria; con 40 exactos sigue activo. La inactividad se muestra, pero no desvincula, no borra datos ni revoca el acceso, y no bloquea la compactación.

**Desvinculación manual:** avisar antes de las consecuencias y de las operaciones pendientes; impide nuevas publicaciones de ese dispositivo; no borra sus datos locales.

### 12.9. Instantáneas

Contienen solo lo necesario para reconstruir el estado sincronizado: estado de aprendizaje por tarjeta, revisiones de programación y contenido, acumuladores, configuración, tombstones, conflictos pendientes, `collectionId` y el **vector de corte**: para cada dispositivo emisor, la última secuencia contigua incorporada. Nunca la colección completa ni multimedia.

Un corte solo avanza si todas las operaciones hasta esa secuencia se han recibido, validado y aplicado, sin huecos, y ninguna está descartada por un conflicto sin resolver.

**Fragmentación:** fragmentos de 200 KiB como máximo, cada uno con UID, identificador de instantánea, índice, total, versión de esquema, payload, SHA-256 y marca temporal. Un manifiesto con identificadores y hashes de fragmentos, hash global, vector de corte y versión.

**Presupuesto:** estimar tamaño por tarjeta, total para 10.000 tarjetas, número de fragmentos y coexistencia de dos generaciones. Si no cabe en el presupuesto de 3.3, rediseñar antes de activar.

### 12.10. Compactación y activación

Sin Cloud Functions, compacta cualquier cliente conectado y autorizado:

1. Obtener el lease de `sync/control` en una transacción, incrementando el token de fencing.
2. Leer la instantánea activa y los paquetes posteriores a su vector.
3. Calcular la instantánea candidata fuera de la transacción.
4. Escribir los fragmentos con un `snapshotId` nuevo, releerlos y verificar hashes; escribir el manifiesto candidato.
5. Activar en una transacción breve que compruebe: lease vigente, token de fencing, revisión remota esperada, integridad de fragmentos y vector incluido. Cambia el puntero de instantánea activa y la revisión.
6. Tras activar y verificar, eliminar por lotes los paquetes cuyo rango completo esté cubierto por el vector, y después la instantánea anterior.
7. Liberar el lease.

Las funciones de transacción son puras e idempotentes: sin efectos locales ni cambios de interfaz dentro. Si cualquier comprobación falla, se conservan la instantánea anterior y todos los paquetes. El proceso es reanudable tras un cierre. No se exige que todos los dispositivos hayan descargado los paquetes, y nunca se usa TTL.

### 12.11. Reactivación de un dispositivo inactivo

1. Conservar íntegras las operaciones locales.
2. Descargar la instantánea activa y verificar hashes, `collectionId` y vector.
3. Reconstruir el estado remoto en una generación local temporal.
4. Descartar las operaciones locales ya incluidas en el vector.
5. Reproducir las posteriores, comprobando su revisión de origen y detectando conflictos.
6. Aplicar los paquetes remotos posteriores al vector.
7. Validar y activar la generación temporal; después, publicar las operaciones locales pendientes y actualizar `lastSeenAt`.

Una operación local no publicada nunca se pierde por recibir una instantánea más reciente. Si la reconciliación falla, se mantienen la base anterior y las operaciones pendientes. Nunca sobrescribir el estado remoto con una base local antigua.
