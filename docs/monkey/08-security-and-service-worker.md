<!-- Extracted verbatim from the master specification, lines 335-358. -->

## 7. Service Worker y caché de aplicación

### 7.1. Integración con el existente

Un Service Worker controla todas las páginas de su ámbito, no solo Monkey. **Prohibido registrar, sustituir o modificar un Service Worker hasta haber auditado el actual y aprobado la estrategia de integración.** Nunca dos Service Workers incompatibles en el mismo ámbito. Si ya existe uno, integrar Monkey en él o usar un ámbito más específico si la arquitectura lo permite. Ámbito máximo: `/test-bombero/`, con rutas relativas.

### 7.2. Precaché y estrategias

Precaché con manifiesto versionado: HTML principal, JS, CSS, fuentes, iconos, imágenes de interfaz, manifest y estáticos imprescindibles.

| Recurso | Estrategia |
| --- | --- |
| App shell y navegación | Red primero, fallback local |
| Estáticos versionados | Caché primero |
| Estáticos no versionados | Actualización controlada |
| Firebase y endpoints remotos | Sin caché |
| Tarjetas y progreso | IndexedDB, nunca Cache API |

Nunca en cachés generales: tokens, respuestas privadas de Firestore, datos personales ni operaciones de sincronización.

### 7.3. Versionado y actualización

Al activar una versión nueva, borrar solo cachés antiguas propias cuya retirada no afecte a otras secciones; nunca cachés ajenas. Si hay actualización mientras se estudia, importa o migra: no interrumpir, avisar, esperar a que terminen las operaciones críticas y permitir recargar de forma controlada.


<!-- Extracted verbatim from the master specification, lines 876-930. -->

### 16.1. Firestore

Reutilizar el proyecto Firebase y la base existentes; no crear otra. Las reglas garantizan que cada usuario solo accede a `users/{su uid}`.

| Validación | Dónde |
| --- | --- |
| UID, permisos y ruta | Reglas (obligatorio) |
| Tipos de campo, tamaño máximo, campos permitidos | Reglas |
| Paquetes inmutables (solo `create`, sin `update`) | Reglas |
| `deviceId` registrado y no desvinculado | Reglas |
| Coherencia de secuencias, hashes y contenido de operaciones | Cliente, solo para detectar errores |
| Legitimidad de las respuestas de estudio | No garantizable sin servidor de confianza |

No prometer protección frente a un usuario autenticado que manipule su propio cliente. Sin secretos ni credenciales privilegiadas en el cliente. No tratar contadores del cliente como prueba de actividad.

### 16.2. App Check

Opcional y nunca obligatorio. Antes de activar enforcement: proveedor elegido, configuración necesaria, cuota gratuita vigente, comportamiento al superarla o si el proveedor cae, impacto en el uso normal y configuración de desarrollo con token de depuración. Si no se garantiza coste cero, desactivado sin afectar a Monkey.

### 16.3. Persistencia y transacciones de Firestore

No usar la persistencia offline del SDK para el progreso: la fuente es el registro local de Monkey. Transacciones de Firestore solo para comprobar estado remoto antes de modificarlo (lease, activación): requieren conexión, pueden repetirse, deben ser idempotentes y sin efectos externos. Nunca para cada respuesta.

### 16.4. Concurrencia entre pestañas

Las pestañas del mismo perfil comparten base y `deviceId`. Usar `BroadcastChannel`, Web Locks para operaciones críticas, transacciones de IndexedDB, `operationId` y exclusión mutua para sincronización, importación, restauración y migración. Sin Web Locks: lease en IndexedDB con caducidad y token de fencing. Ante `versionchange`, cerrar conexiones y coordinar la actualización. Dos pestañas no pueden responder a la vez la misma tarjeta: la segunda falla con conflicto de revisión local y recarga el estado.

### 16.5. Identidad de dispositivo

Un dispositivo es una instalación de Monkey en un perfil de navegador: perfiles o navegadores distintos son dispositivos distintos. `deviceId` es un UUID persistente. Para dimensionar cuotas se asume un máximo de 5 vinculados por cuenta (configurable); al alcanzar el límite, pedir desvincular uno. Si un dispositivo pierde su base local, se registra como dispositivo nuevo y se recupera desde una instantánea o una copia; el antiguo queda inactivo. La gestión no requiere que todos estén conectados.

## 17. Aislamiento del contenido importado y CSP

El contenido de Anki es no confiable.

### 17.1. Iframe aislado

Iframe con `sandbox` sin `allow-same-origin`. Añadir `allow-scripts` solo si la plantilla necesita JavaScript. Nunca navegación superior, formularios, popups ni ventanas. El contenido no accede al DOM principal, cookies, IndexedDB, tokens ni APIs de Monkey. La única comunicación es el puente de 15.2.

### 17.2. CSP en GitHub Pages

GitHub Pages no permite cabeceras HTTP propias. La CSP de la aplicación va en `<meta http-equiv="Content-Security-Policy">` al principio de `<head>`, solo con directivas válidas por meta. No depender de `frame-ancestors`, `sandbox`, `report-uri` ni `report-to`. El aislamiento principal es el atributo `sandbox` del iframe. Un alojamiento con cabeceras propias es una opción futura, no una dependencia.

### 17.3. CSP del contenido importado

El documento del iframe tiene su propia CSP: bloquea conexiones de red, scripts externos, objetos, frames anidados, formularios, navegación y `eval`. Permite solo los scripts inline necesarios para el nivel de compatibilidad declarado y los medios locales autorizados mediante `data:`, o `blob:` creados dentro del propio iframe. El CSS importado no puede cargar recursos externos. Comprobar en navegadores reales que la política funciona; no asumirlo.

### 17.4. JavaScript de plantillas

Solo dentro del iframe, sin `allow-same-origin`, sin peticiones externas, sin código remoto y sin `unsafe-eval`. Si una plantilla necesita algo incompatible con el aislamiento, marcarla como parcial o no compatible en el informe (5.5); nunca relajar las protecciones.

### 17.5. Multimedia

Validar formato y tipo por contenido, no por extensión. No ejecutar archivos desconocidos. Mostrar los compatibles y ofrecer descarga del resto. SVG: sanear (scripts, atributos de evento, referencias externas) antes de previsualizar, o tratarlo solo como descarga.
