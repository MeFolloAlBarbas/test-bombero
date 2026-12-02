<!-- Extracted verbatim from the master specification, lines 772-875. -->

## 14. Buscador y explorador de tarjetas

Buscador accesible con icono de lupa, con el estilo de la web. Puede inspirarse en el explorador de Anki, pero solo implementa la sintaxis definida aquí.

### 14.1. Arquitectura del parser

Tokenizador → parser → AST → validador semántico → evaluador sobre índices locales, cada pieza con pruebas propias. Sin `eval`, sin expresiones regulares del usuario y sin interpretar toda la sintaxis con expresiones regulares improvisadas. La gramática formal (EBNF) se entrega en la fase de diseño.

### 14.2. Sintaxis y precedencia

Texto, frases entre comillas, AND implícito y explícito, OR, negación con `-` o `NOT`, paréntesis, comodines `*` (cero o más caracteres) y `_` (exactamente uno), y `w:` para palabra completa.

Precedencia: paréntesis > NOT > AND > OR. Ejemplo: `agua OR vapor combustion` = `agua OR (vapor AND combustion)`.

**Casos límite definidos:**

- Comillas sin cerrar, paréntesis desequilibrados, OR o AND sin operandos u operadores consecutivos: error claro con la posición. Nunca resultados silenciosamente incorrectos.
- Comillas dentro de un valor: escapar con `\"`. Dos puntos dentro de un valor: ponerlo entre comillas.
- Nombre de campo con espacios o caracteres especiales: `field["Texto de la pregunta"]:"agua potable"`; `]` y `"` dentro del nombre se escapan con `\`.
- Los comodines se admiten en valores de campo, etiquetas y mazos, no en nombres de campo.

### 14.3. Normalización

Insensible a mayúsculas y a tildes en vocales; sensible a la diferencia entre `n` y `ñ` (`combustion` encuentra `combustión`; `ano` no encuentra `año`). Solo en el índice, nunca en el contenido mostrado. Sin stemming ni equivalencias lingüísticas.

### 14.4. Texto general y palabras

- `agua`: el término en cualquier campo indexado.
- `"agua caliente"`: secuencia contigua.
- `w:agua` y `w:"combustion interna"`: palabra o frase completa, delimitada por límites de palabra.

### 14.5. Búsqueda por campos

| Consulta | Significado |
| --- | --- |
| `Front:agua` | El campo contiene el término |
| `Front:"agua potable"` | El campo contiene la frase contigua |
| `Front:agua*`, `Front:*combustion*`, `Front:agua_` | Coincidencia con comodines sobre el valor completo del campo |
| `Front:=agua`, `Front:="agua potable"` | El valor completo del campo coincide |
| `Front:=""` | Campo vacío |
| `Front:*` | Campo no vacío |

El nombre debe existir en la nota. Si es ambiguo (nombres duplicados), error o identificación inequívoca.

### 14.6. Organización, estado y propiedades

- **Organización:** `tag:combustion`, `tag:"calderas/biomasa"` (incluye subetiquetas), `deck:"Instalaciones::Calderas"` (incluye submazos), `note:Basic`, `card:Reverse`; admiten comillas y comodines.
- **Estado:** `is:new`, `is:learn`, `is:relearning`, `is:review`, `is:due`, `is:suspended`, `is:conflict`, `is:orphan`. `is:due` = aprendizaje, reaprendizaje o revisión con vencimiento alcanzado (pasos cortos por instante real; intervalos de días por fecha de la cuenta), sin nuevas ni suspendidas. `is:conflict` funciona en cualquier estado.
- **Propiedades:** `ivl`, `due` (`due:today`, `due:overdue`, `due:<=2026-12-01`), `reps`, `lapses`, `nid`, `cid`; comparadores `=`, `!=`, `<`, `<=`, `>`, `>=` cuando tengan sentido; fechas ISO `YYYY-MM-DD` en la zona de la cuenta.

### 14.7. Fuera de alcance

Banderas, fechas de adición o edición, filtros históricos por valoración, expresiones regulares y operadores avanzados de Anki. No dedicar tiempo a ellos.

### 14.8. Pruebas del buscador

AND implícito y explícito, OR, NOT, paréntesis anidados, frases, comillas escapadas, comodines, campos con espacios, `=` y campos vacíos o no vacíos, etiquetas anidadas, mazos con espacios, tildes, n/ñ, fechas, comparadores, `w:` combinado con negación y agrupación, y todas las consultas inválidas de 14.2.

### 14.9. Indexación

Índices locales de IndexedDB sobre texto normalizado, campos, etiquetas, mazos, tipos de nota y tarjeta, estado, intervalo, fechas y estadísticas. Nunca búsquedas en Firestore.

### 14.10. Interfaz del explorador

Número de resultados, tabla, vista previa, campos, etiquetas, mazo, tipo de nota y de tarjeta, estado, intervalo y próximo vencimiento. Selección múltiple con: editar, suspender, reactivar, eliminar, cambiar de mazo y modificar etiquetas. Las operaciones destructivas piden confirmación.

### 14.11. Suspensión, eliminación y purga

**Suspender:** conserva identidad, historial, intervalo y fecha teórica; la tarjeta sale de sesiones y planificador; es una operación sincronizable. **Reactivar:** no reinicia el aprendizaje ni cambia el intervalo; si su fecha teórica ya pasó, entra como atrasada; si no, conserva su programación.

**Eliminar:** crea un tombstone con entidad, `operationId`, revisión de origen, fecha y dispositivo. Desaparece de la vista, pero historial y progreso se conservan y la eliminación se puede deshacer. Ninguna operación antigua de otro dispositivo puede resucitar la entidad (12.5). Los tombstones se incluyen en instantáneas y copias. Eliminar una nota elimina sus tarjetas, con la misma posibilidad de deshacer.

**Purgar:** solo mediante una acción explícita y confirmada, que borra definitivamente los datos recuperables de lo eliminado. Las generaciones antiguas, los datos locales de otra cuenta y los dispositivos desvinculados nunca se purgan automáticamente.

## 15. Interfaz de estudio y edición

### 15.1. Pantalla de estudio

Pregunta, botón para revelar y, solo tras revelar, Otra vez, Difícil y Bien. No existe una cuarta respuesta «Fácil».

La pregunta y la respuesta se muestran centradas en el área principal. La respuesta se revela debajo de la pregunta, separada por una línea horizontal fina, sin rótulo «Respuesta» y sin una pregunta auxiliar sobre cómo se recordó.

En la parte superior se muestra el nombre del mazo o submazo y, debajo de la barra superior y alineados a la izquierda, solo tres indicadores numéricos de las tarjetas que quedan pendientes en la lista del día: nuevas (azul), en aprendizaje/reaprendizaje (rojo) y en revisión (verde). Cada respuesta guardada retira la tarea atendida y reduce en una unidad el indicador de su categoría de origen, aunque la tarjeta conserve su fase. Los pasos cortos que vuelvan a vencer durante el mismo día pueden reintroducir la tarjeta en la lista cuando llegue su vencimiento. Estos indicadores no son totales de fase ni numeración de posición; no mostrar un formato «1/124». No llevan etiquetas ni leyenda. La biblioteca conserva por separado sus contadores de estado algorítmico definidos en 2.1.1.

En el primer paso de aprendizaje de una tarjeta nueva, los intervalos que aparecen dentro de los botones son: Otra vez = 15 min, Difícil = 12 h y Bien = 1 d. Los tres se obtienen del algoritmo definido en 8.2; no se sustituyen por valores de demostración ni por una fórmula diferente en la interfaz. La fila de botones usa el estilo compacto rectangular definido en 2.1.2. No mostrar un bloque de «Última acción», el rótulo «Respuesta», la pregunta «¿Cómo de bien la recordabas?» ni un botón «Fácil».

No se muestra numeración de posición en la sesión (por ejemplo, «Tarjeta 18 de la sesión»). Tras revelar, los tres botones de valoración se sitúan en una fila inferior equilibrada y muestran dentro de cada propio botón el intervalo calculado para esa respuesta, encima del texto «Otra vez», «Difícil» o «Bien». No colocar los intervalos fuera de los botones. Los valores visibles se calculan desde el estado real de la tarjeta y las reglas del apartado 8; nunca son textos fijos. Antes de revelar, la fila de valoraciones permanece oculta.

Se accede directamente al pulsar una fila de mazo en la biblioteca, sin pantalla intermedia de detalle. La pantalla de estudio es una vista contextual de la misma experiencia; incluye un retorno sencillo a la biblioteca, sin crear pestañas permanentes. La selección de un submazo inicia el estudio de ese submazo; la flecha de expansión/contracción es un control separado y no debe iniciar el estudio.

### 15.2. Atajos de teclado

Espacio para revelar u ocultar; `1` Otra vez, `2` Difícil, `3` Bien; en la fila numérica y en el teclado numérico. Nunca actúan si el foco está en un campo editable o en un control que necesita el teclado.

**Con el foco dentro del iframe:** los atajos deben seguir funcionando. La aplicación crea un `MessageChannel` y transfiere un puerto al iframe. Un script puente se inyecta **antes** que cualquier script de la plantilla, guarda el puerto en una closure inaccesible y escucha `keydown` en fase de captura. Solo reenvía pulsaciones con `event.isTrusted` y solo las acciones `reveal`, `hide`, `again`, `hard` y `good`. La aplicación ignora cualquier `postMessage` directo de esa ventana, valida estructura y acción, y comprueba que el estado de estudio la permite. No se permiten comandos arbitrarios.

**Respuesta escrita:** soportar `{{type:Campo}}` con un campo de entrada dentro del iframe y la comparación con el campo original. Mientras ese campo tenga el foco, ni el espacio ni los números actúan como atajos.

### 15.3. Edición durante el repaso

Editor integrado y expandible en la propia pantalla de estudio, sin cambiar de ruta. Permite editar texto, HTML, campos, cloze y multimedia. Actualiza la nota y sus tarjetas generadas, conservando el progreso cuando sea compatible (5.4). Incluye guardar, cancelar, deshacer cuando sea viable, protección contra cambios accidentales y aviso del número de tarjetas afectadas al editar plantillas. Editar no cuenta como respuesta ni altera las estadísticas de aprendizaje.

## 16. Firebase, seguridad y concurrencia
