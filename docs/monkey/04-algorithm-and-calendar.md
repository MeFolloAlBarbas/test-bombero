<!-- Extracted verbatim from the master specification, lines 359-478. -->

## 8. Algoritmo propio de repetición espaciada

Algoritmo propio; no implementar SM-2 ni FSRS. Tres respuestas: **Otra vez**, **Difícil**, **Bien**. Sin «Fácil» ni multiplicadores de facilidad. Intervalo máximo: 16 días.

### 8.1. Estados de la tarjeta

| Campo | Valores |
| --- | --- |
| `phase` | `new`, `learning`, `review`, `relearning` |
| `stepIndex` | Índice en la escalera de aprendizaje o reaprendizaje |
| `nominalInterval` | Días (revisión) o duración del paso |
| `frozenInterval` | Intervalo nominal congelado durante el reaprendizaje |
| `suspended`, `orphan` | Marcas independientes de la fase (14.11, 5.4) |

### 8.2. Fase inicial de aprendizaje

Escalera por defecto (índices 0 a 16): `15 min (0) → 12 h (1) → 1 d (2) → 2 d (3) → … → 15 d (16)`.

Una tarjeta `new` utiliza virtualmente el índice 0 al mostrarse por primera vez. Al guardar su primera respuesta, cambia a `phase = learning`, inicializa `stepIndex = 0` y aplica en la misma transacción la transición correspondiente: Otra vez mantiene el índice 0; Difícil pasa al índice 1; Bien pasa al índice 2.

- **Otra vez:** desde cualquier índice, volver a `stepIndex = 0` y programar 15 min.
- **Difícil:** si la tarjeta está en el índice 0, avanzar al índice 1 y programar 12 h. Si está en un índice k > 0, permanecer en k y repetir la duración de ese paso. Por tanto, en el primer paso, Difícil = 12 h; en los pasos siguientes, Difícil repite el paso actual.
- **Bien:** si la tarjeta está en el índice 0, avanzar directamente al índice 2 y programar 1 d, saltándose el paso de 12 h. Si está en un índice k ≥ 1, avanzar a k + 1. Desde el último paso (15 d, índice 16), graduar directamente a revisión con intervalo de 16 días; no existe un paso adicional de 16 días.

En el primer paso de una tarjeta nueva, las tres opciones quedan fijadas exactamente así: **Otra vez = 15 min; Difícil = 12 h; Bien = 1 d**. Los intervalos de cada botón deben derivarse de estas transiciones, no calcularse por una fórmula visual independiente.

### 8.3. Revisión normal

- **Otra vez:** pasa a `relearning` y congela el intervalo nominal anterior en `frozenInterval`.
- **Difícil:** intervalo − 1 día, mínimo 1.
- **Bien:** intervalo + 1 día, máximo 16.

### 8.4. Reaprendizaje

Un único paso por defecto, de 15 minutos, con configuración independiente de la fase inicial. El intervalo anterior permanece congelado.

- **Otra vez:** repetir el paso de 15 minutos.
- **Difícil:** volver a revisión con intervalo H.
- **Bien:** volver a revisión con intervalo G.

### 8.5. Fórmulas del reaprendizaje

Siendo I el intervalo congelado, y roundHalfUp el redondeo convencional con los medios hacia arriba:

```latex
H = \min\left(I,\ \max\left(\min(3, I),\ \mathrm{roundHalfUp}\left(\tfrac{3I}{16}\right)\right)\right)
```

```latex
G = \min\left(I,\ \max\left(\min(3, I),\ H + 1,\ \mathrm{roundHalfUp}\left(\tfrac{10I}{16}\right)\right)\right)
```

El nuevo intervalo nunca supera el anterior; si el anterior lo permite, el suelo es 3 días.

| I | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H | 1 | 2 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| G | 1 | 2 | 3 | 4 | 4 | 4 | 4 | 5 | 6 | 6 | 7 | 8 | 8 | 9 | 9 | 10 |

Pruebas unitarias obligatorias para todos los valores enteros de 1 a 16.

### 8.6. Configuración

Configuración global con modificaciones parciales por mazo; los submazos heredan salvo configuración propia. Cambiar la configuración no recalcula las tarjetas en revisión. Las tarjetas nuevas y las que empiezan una fase usan la configuración vigente.

Si la escalera cambia con una tarjeta en aprendizaje, conserva su `stepIndex` y su vencimiento actual; la siguiente respuesta usa la escalera vigente. Si el índice queda fuera de la nueva escalera, Bien la gradúa a 16 días.

### 8.7. Versionado del algoritmo por tarjeta

Cada tarjeta guarda: `schedulerAlgorithmVersion`, `calendarConfigVersion`, estado, intervalo nominal, fecha teórica, fecha planificada, instante de la última respuesta, revisión de programación y `operationId` que generó la programación.

Una actualización de Monkey nunca recalcula automáticamente las tarjetas: conservan su programación hasta la siguiente respuesta, que aplica la versión vigente. Al cambiar las transiciones de aprendizaje, incrementar `schedulerAlgorithmVersion`. Las tarjetas de versiones anteriores mantienen su vencimiento ya guardado; la siguiente respuesta se procesa con las reglas de la versión vigente. Si hace falta transformar programaciones antiguas, migración explícita: definir el cambio, identificar tarjetas afectadas, explicar consecuencias, copia de seguridad, migración temporal, verificación y posibilidad de revertir. Lo mismo para cambios de calendario.

## 9. Calendario, fechas e intervalos efectivos

### 9.1. Calendario semanal

| Día | Opciones | Factor |
| --- | --- | --- |
| Lunes a viernes | Completa | 1 |
| Sábado | Completa o reducida | 1 o 0,5 |
| Domingo | Completa, reducida o descanso | 1, 0,5 o 0 |

Los días reducidos son efectivos; los de descanso no. Estudiar voluntariamente en un día de descanso está permitido, pero no lo convierte en efectivo ni cambia la capacidad.

### 9.2. Cálculo desde la respuesta real

Los intervalos se cuentan desde la respuesta real, no desde el vencimiento teórico.

- **Pasos menores de 24 h:** instante de respuesta + duración del paso, en tiempo real (15 min y 12 h). Los días de descanso no los alteran.
- **Intervalos de 24 h o más:** en días efectivos. El día de la respuesta no cuenta; el primer día efectivo posterior es el día 1. Se saltan los días de descanso. El vencimiento es siempre a las **00:00 locales** de la fecha resultante; nunca se suman 24 h a la hora de respuesta.

| Respuesta | Intervalo | Configuración | Vencimiento |
| --- | --- | --- | --- |
| Viernes 23:55 | 1 día | Sábado efectivo | Sábado 00:00 |
| Viernes 14:30 | 1 día | Sábado efectivo | Sábado 00:00 |
| Viernes 23:55 | 2 días | Sábado efectivo, domingo descanso | Lunes 00:00 |
| Sábado 12:00 | 1 día | Domingo descanso | Lunes 00:00 |
| Domingo 16:00 | 1 día | Domingo y lunes efectivos | Lunes 00:00 |

El vencimiento a las 00:00 es deliberado. El intervalo nominal no se ajusta para compensarlo.

### 9.3. Fecha teórica, fecha planificada y retraso

- **Fecha teórica:** resultado del algoritmo; solo cambia con una respuesta.
- **Fecha planificada:** día operativo asignado por el planificador; puede moverse.
- **Retraso:** días efectivos transcurridos desde el día local de la fecha teórica hasta hoy.

Un paso de 12 h que vence el domingo de descanso a las 10:00 está disponible desde esa hora y se puede estudiar voluntariamente. Si no se estudia, su fecha teórica sigue siendo el domingo a las 10:00, su fecha planificada es el lunes y su retraso cuenta desde el domingo.

Si un cambio de calendario convierte una fecha teórica existente en descanso, la fecha teórica y el intervalo nominal no cambian: solo se desplaza la planificada al siguiente día efectivo.

### 9.4. Cambios de calendario

Se aplican a los intervalos que se calculen desde ese momento. No recalcular los vencimientos existentes. Registrar la versión de calendario de cada programación.

### 9.5. Zona horaria de la cuenta

Configuración estable de la cuenta, no del dispositivo. Por defecto `Europe/Madrid`, guardada como identificador IANA y usada por todos los dispositivos. Cambiarla es una acción explícita que no modifica el historial. Instantes en UTC; días de calendario interpretados en la zona de la cuenta. Usar una biblioteca fiable o Temporal si está disponible. Probar cambios de horario de verano e invierno y horas locales ambiguas o inexistentes.
