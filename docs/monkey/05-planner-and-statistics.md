<!-- Extracted verbatim from the master specification, lines 479-638. -->

## 10. Planificador de repasos

El planificador asigna cada tarjeta pendiente a un día efectivo sin superar la capacidad, atiende primero lo más antiguo y muestra una previsión de 16 días. Este apartado es la especificación cerrada: el desarrollador la implementa y la valida con las simulaciones de 10.11, sin añadir criterios propios.

### 10.0. Unidad de capacidad

La capacidad se mide en **respuestas** (cada pulsación de Otra vez, Difícil o Bien). Para asignar tarjetas, el planificador usa el coste estimado de cada una:

| Tipo | Coste estimado |
| --- | --- |
| Revisión o paso de aprendizaje de 24 h o más | Media móvil observada de respuestas por tarjeta de ese tipo en un día; inicial 1,15 |
| Tarjeta nueva | Media móvil observada de respuestas el día de su introducción; inicial 3 |

Mantener contadores diarios separados: respuestas, tarjetas distintas estudiadas, tarjetas nuevas introducidas y tarjetas pendientes.

### 10.1. Capacidad adaptativa

- `capacityTarget`: objetivo del usuario, inicial 1.000 respuestas.
- `capacityAdaptive`: actividad habitual observada (no una capacidad máxima demostrada), inicial 1.000.

**Jornada válida**, si se cumplen las tres condiciones:

1. Es un día efectivo (factor mayor que 0).
2. La carga pendiente según la **fecha teórica** (vencidas, atrasadas y las que corresponden a ese día, aunque el planificador las haya desplazado), medida en coste estimado, es al menos el 80 % de `capacityTarget × factor del día`.
3. No hubo una incidencia técnica registrada automáticamente por la aplicación (fallo de guardado, importación o migración que bloqueó el estudio, aplicación no disponible). El usuario no puede marcar incidencias a mano.

**Valor observado** = respuestas completadas / factor del día. No se exige terminar la carga: 900 disponibles y 400 completadas es una jornada válida con valor 400.

El usuario puede seguir estudiando más allá de lo asignado mientras haya carga teóricamente vencida; esas respuestas cuentan. La actividad nunca queda limitada a lo asignado por el planificador.

**Actualización:** cada 7 días naturales, con los últimos 14 días efectivos. Si hay al menos 5 jornadas válidas:

```latex
\text{capacityAdaptive} = \mathrm{round}\left(\mathrm{clamp}\left(\mathrm{mediana},\ 0{,}90\,A,\ 1{,}10\,A\right)\right),\quad \le \text{capacityTarget}
```

siendo A el valor vigente. Con menos de 5 jornadas válidas, se conserva A.

**Capacidad operativa del día** = floor(min(capacityTarget, capacityAdaptive) × factor del día).

### 10.2. Separación de conceptos

Tres decisiones distintas: a qué día pertenece cada tarjeta (asignación, 10.3), en qué orden se presenta dentro del día (10.7) y cuál es su estado algorítmico (8.1). `is:learn` sigue identificando todas las tarjetas en aprendizaje, sea cual sea su categoría de presentación.

### 10.3. Asignación diaria

Al inicio de cada día local (primera apertura después de las 00:00), el planificador fija la **lista del día**:

1. Reservar el coste de los pasos de aprendizaje y reaprendizaje menores de 24 h que vencen hoy o ya vencieron.
2. Asignar las tarjetas con fecha teórica anterior o igual a hoy (revisiones y pasos de 24 h o más), en orden estricto por fecha teórica más antigua y, a igualdad, por identificador estable, hasta agotar la capacidad operativa.
3. Si queda capacidad y algún día de la previsión está sobrecargado, adelantar tarjetas según 10.4.
4. Con la capacidad sobrante, introducir tarjetas nuevas según 10.8.
5. Las tarjetas vencidas que no caben quedan con fecha planificada en el siguiente día efectivo y vuelven a entrar en el paso 2 al día siguiente, por su fecha teórica.

Ninguna tarjeta desaparece por falta de capacidad. La fecha teórica nunca cambia por planificar.

**Previsión de 16 días:** se simula aplicando los pasos 2 a 5 día a día con las fechas teóricas actuales. No intenta predecir respuestas futuras; es orientativa y solo la lista del día queda comprometida.

### 10.4. Adelanto

Se pueden adelantar revisiones normales y pasos de aprendizaje o reaprendizaje de 24 h o más. Nunca tarjetas nuevas ni pasos menores de 24 h.

```latex
\text{Adelanto máximo (días efectivos)} = \min\left(2,\ \lfloor 0{,}20 \times I \rfloor\right)
```

Con I = intervalo nominal en días. Intervalos menores de 5 días: sin adelanto. Nunca superar la capacidad del día receptor.

| I | 4 | 5 | 6 | 8 | 10 | 12 | 16 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Adelanto máximo | 0 | 1 | 1 | 1 | 2 | 2 | 2 |

El adelanto cambia la fecha planificada, no el intervalo nominal ni la fecha teórica. Si una tarjeta adelantada no se estudia, al día siguiente su fecha planificada se anula y vuelve al proceso de 10.3 con su fecha teórica intacta: no se considera atrasada hasta que esta pase.

### 10.5. Estabilidad

- La lista del día no se reorganiza durante el día.
- Una respuesta solo recalcula la tarjeta respondida: su nueva fecha teórica entra en la previsión sin mover las demás.
- **Indicador de tarjetas pendientes:** en la pantalla de estudio, los contadores azul, rojo y verde representan las tarjetas que siguen pendientes en la lista comprometida del día, agrupadas por la fase que tienen al entrar en esa tarea. Al confirmar una respuesta, se elimina la tarea atendida y baja en una unidad el indicador de su categoría de origen, aunque la tarjeta permanezca en la misma fase. Un paso corto de aprendizaje/reaprendizaje que venza más tarde ese mismo día puede volver a entrar en la lista al llegar su vencimiento y aumentar entonces el indicador de su categoría. No se altera por ello la lista de las demás tarjetas. La biblioteca mantiene sus contadores independientes de estado algorítmico (2.1.1).
- El indicador se reconstruye desde la lista diaria y el estado persistido; no se mantiene como un número aislado. Solo cambia tras un commit confirmado. Una respuesta fallida no reduce el indicador, y una misma tarea identificada por `operationId` nunca se descuenta dos veces.
- La previsión completa se recalcula solo al cambiar el día local, al cambiar el calendario o la capacidad, al importar, restaurar o recibir cambios masivos, o a petición del usuario.
- Si se modifica la fecha planificada de una tarjeta ya comprometida, registrar la anterior y la nueva.

### 10.6. Atraso y déficit

El orden estricto por fecha teórica de 10.3 impide que las tarjetas recién vencidas desplacen a las antiguas. Con atraso, las tarjetas nuevas solo reciben la capacidad sobrante, salvo el mínimo diario de 10.8.

Calcular cada día: atraso pendiente, vencimientos del día, capacidad operativa y evolución prevista del atraso en 16 días. Si el atraso no baja en la previsión, mostrar el déficit con cifras (entrada media diaria frente a capacidad). Mostrar una fecha de recuperación solo si la simulación la alcanza; nunca una previsión ficticia.

### 10.7. Orden de presentación

| Categoría | Incluye | Orden |
| --- | --- | --- |
| 1. Pasos cortos | Aprendizaje y reaprendizaje con paso menor de 24 h ya vencido | Instante real de vencimiento, del más antiguo al más reciente |
| 2. Atrasadas | Revisiones y pasos de 24 h o más con fecha teórica anterior a hoy | Antigüedad; a igualdad, mayor dominio; después identificador estable |
| 3. De hoy | Revisiones y pasos de 24 h o más con fecha teórica de hoy, y adelantadas | Mayor dominio; después fecha teórica; después identificador estable |
| 4. Nuevas | Introducidas hoy según 10.8 | Prioridad de mazo y posición de origen, salvo otro orden elegido por el usuario |

Las tarjetas de la categoría 1 se intercalan en cuanto vencen durante la sesión. El índice de dominio nunca pospone indefinidamente una tarjeta atrasada.

### 10.8. Tarjetas nuevas

- Límite global inicial: 20 al día. Cada mazo hereda el límite, define uno propio o lo fija en 0. Ningún límite de mazo permite superar el global.
- **Reparto entre mazos:** rotación, una tarjeta por turno, siguiendo la prioridad de mazos del usuario (por defecto, el orden del árbol de mazos), respetando el límite de cada mazo, el global y la capacidad sobrante. Dentro de cada mazo, por posición de origen.
- **Mínimo diario con atraso:** configurable, por defecto 0. Si es mayor que 0, esas tarjetas se reservan antes del paso 2 de 10.3.
- La introducción cuenta al presentar la tarjeta por primera vez, no por sus respuestas. Guardar la fecha de introducción en la zona horaria de la cuenta y una operación de introducción con identificador único.
- Con dos dispositivos sin conexión puede superarse temporalmente el límite. Al sincronizar: unificar por identificador, no revertir tarjetas ya presentadas, informar del exceso y descontarlo de las siguientes introducciones.

### 10.9. Sesiones parciales

Las tarjetas no respondidas siguen pendientes, sin duplicarse, sin considerarse respondidas y sin cambiar su intervalo nominal. Al día siguiente entran por su fecha teórica, como atrasadas. Las tarjetas ya respondidas conservan su nuevo estado y paso. Las sesiones parciales cuentan para la actividad observada.

### 10.10. Función objetivo

Prioridades, por orden: no perder ni duplicar tarjetas; no superar la capacidad operativa; no adelantar fuera de límites; reducir el atraso; atender primero lo más antiguo; no mover fechas teóricas; evitar sobrecargas futuras; respetar los límites de tarjetas nuevas.

### 10.11. Validación obligatoria antes de implementar

Entregar pseudocódigo y simulaciones reproducibles, con semilla fija, de al menos 60 días, que cubran:

- 500, 1.000 y 1.500 tarjetas atrasadas con capacidades de 500, 1.000 y 1.500 respuestas.
- Carga inferior, igual y superior a la capacidad.
- Varios días de descanso seguidos, sábados y domingos reducidos.
- Sesiones incompletas y estudio extra por encima de lo asignado.
- Decremento del indicador de pendientes tras cada respuesta confirmada, incluidas respuestas que mantienen la misma fase; reentrada de pasos cortos al vencer durante el mismo día; cero al completar la lista; recuperación correcta tras recargar.
- Tarjetas nuevas en varios mazos con límites distintos y mínimo diario.
- Pasos de aprendizaje pendientes al cambiar de día.
- Actualización semanal de la capacidad adaptativa: subida tras una bajada, límite del 10 %, jornadas reducidas y jornadas excluidas.

Comprobar en cada simulación que ninguna tarjeta se pierde ni se duplica, que nunca se supera la capacidad y que ninguna tarjeta atrasada se pospone indefinidamente.

## 11. Dominio y estadísticas

### 11.1. Índice de dominio

Valor de cada respuesta: Otra vez = 0; Difícil = 0,5; Bien = 1.

- **R (reciente):** media ponderada de las últimas 10 respuestas, con pesos 1; 0,9; 0,8; …; 0,1 desde la más reciente. Con menos de 10, se divide por la suma de los pesos usados.
- **H (histórico):** suma de valores / total de respuestas, a partir de los acumuladores de 11.2.
- **C (confianza):** min(1, total de respuestas / 10).

```latex
D = \mathrm{round}\left(50 + C \times \left(100 \times (0{,}65\,R + 0{,}35\,H) - 50\right)\right)
```

Sin respuestas, D = 50. D siempre está entre 0 y 100; con un solo Bien vale 55. Tendencia (R − H) y regularidad se muestran como estadísticas aparte y no alteran D.

El índice de dominio es independiente del algoritmo: no modifica intervalos ni vencimientos. Solo ordena dentro de las categorías 2 y 3 de 10.7.

### 11.2. Conservación de estadísticas

Por tarjeta:

- Acumuladores permanentes: total de respuestas, total de Otra vez, Difícil y Bien, suma de valores, fallos en revisión normal (distintos del total de Otra vez), fecha de primera respuesta, fecha y tipo de la última respuesta.
- Historial de las últimas 10 respuestas, con su `operationId`, dispositivo e instante.

Los acumuladores nunca se reconstruyen solo a partir del historial de 10. Se actualizan en la misma transacción que la respuesta (6.5), y el `operationId` impide contar dos veces una operación repetida o recibida de otro dispositivo.

Estadísticas generales: respuestas, tarjetas distintas, nuevas introducidas y aciertos por día; previsión de 16 días; atraso; distribución de intervalos y de dominio.
