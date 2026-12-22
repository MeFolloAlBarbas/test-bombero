# Contexto del dominio · test-bombero

Glosario de los conceptos de la web y del módulo de código que manda en cada uno. Si un concepto tiene módulo, las pantallas le preguntan a él y no repiten la regla.

## Preguntas del día (Bombero Especialista Madrid)

- **Día**: una fecha `AAAA-MM-DD` con plan en `plan.json` (repo privado `test-bombero-datos`; la web lo recibe del servidor). Los domingos no hay preguntas. Módulo: `dia.js` (`Dia`).
- **Hora**: cada hueco del día, de 9:00 a 20:00. Si el día trae 13 ids, la 13.ª es la **extra de las 20:00** (hora interna 21, `Dia.HX`). Qué horas tiene un día, cuándo abre cada una y qué pregunta le toca: `Dia.horas`, `Dia.abre`, `Dia.idDeHora`.
- **Entrada**: lo que se guarda al responder una hora, en `S.daily[día][hora]`: `{id, a, wa?, esc?, sab?}`. `a` es la opción elegida, o `null` si fue en blanco o si el escudo la salvó. Se arma solo con `Dia.responder`, que también rechaza una segunda respuesta a la misma hora.
- **Escudo**: protección comprada en la tirada. Un fallo con escudo vale 0 y se guarda `a:null` con la opción real en `wa`.
- **Resultado de una hora**: clase (`ok` acierto, `ko` fallo, `bl` en blanco o escudo, `no` sin responder), puntos (+1, −0,33 o 0) y etiqueta. Solo se calcula con `Dia.resultado`.
- **Netas**: suma de puntos. Acierto +1, fallo −0,33, en blanco 0.
- **Día hecho**: todas sus horas respondidas. **Día perfecto**: todas acertadas.
- **Racha**: días hechos seguidos hasta hoy, sin contar domingos ni días sin plan; hoy sin acabar no la rompe. `Dia.racha`. Se muestra como el número incandescente de la cabecera.

- **Tema**: de qué parte del temario es una pregunta. La lista, en el orden de las bases y con su grupo de Fallos, está en `temas.js` (`Temas`); un tema nuevo se añade ahí y sale en Fallos y en la Comunidad. Los bloques de Monkey no salen de ella: van por el número de tema del mazo.
- **Semana**: se nombra por su lunes (`Dia.lunes`) y sus preguntas van de lunes a sábado. Se **cierra** el lunes siguiente a las 9:00; desde entonces no cambia.
- **Ranking**: la clasificación de la semana por netas, con su **corte** (70 % del máximo posible), el **desempate** (del sábado a las 20:00 al lunes a las 9:00), la **corona** (quien ganó la última semana cerrada) y las **rayas** (semanas ganadas). Todas las reglas, y qué semanas se mandan a la nube, en `ranking.js` (`Ranking.crear`).
- **Cartas de prestigio**: lo que se gana acertando. Los **puntos** salen del progreso desde el 14/12/2026 (no se guardan), también de la Comunidad: 10 por acertar una pregunta, 30 por publicar la de la semana y 1 por dar un corazón (`S.com`); 20 **niveles** son un **prestigio** y dan una **carta** (10 en total). Cada nivel destapa una de las 20 piezas de la siguiente. La carta puesta viste la fila del ranking y viaja en su campo `c`. Cuánto cuesta cada una y por qué, en `total` (`cartas.js`); `RITMO=1 node tests/cartas.test.js` enseña en cuántas semanas la gana cada perfil. Reglas en `cartas.js` (`Cartas`); lo que elige cada uno, en `S.carta`; dibujos en `img/cartas`.
- **Cartas de evento**: se ganan por entrar en unas fechas, no acertando. La 11 es **Navidad** (24 y 25/12/2026). La 12 es **Grafiti**, por publicar una pregunta en la Comunidad. Las da el servidor con su número por orden de llegada (`servidor/src/cartas.js`, `POST /cartas`); lo descubierto va en `S.cev`. `img/cartas/N.webp` es la carta entera y `fN.webp`, la tira de la fila del ranking; al cambiar un dibujo, subir `CARTA_V`. Al abrir una carta, `cartas-motor.js` la calcula en directo encima de la imagen.
- **Test**: la pestaña con el simulacro de 90 y las preguntas por temas. Solo la ve quien tiene acceso (tabla `test_acceso`; se da desde el Panel). Una **tanda** la elige y la corrige el servidor (`servidor/src/test.js`) con las reglas de `test-reglas.js` (bloques, reparto del examen, orden, nota); la pantalla es `test-pantalla.js` y `.css`, que se descargan al abrirla. La tanda a medias vive en el navegador (`bm-test-v1-test-<perfil>`); si al acabar no hay conexión, queda en cola. Sus puntos, en `S.test` = {tanda: [día, aciertos que puntúan, respondidas]}.
- **Reserva para Hoy**: las preguntas que Test no da nunca porque aún pueden salir en Hoy (`reservada` en `test-reglas.js`). `scripts/plan.py` del repo de datos solo planifica con ellas: la regla se cambia en los dos sitios a la vez.
- **Banco**: las preguntas y el plan que ve la web, con su origen (servidor o **copia guardada** en el navegador). Si el servidor no responde, se sigue con la copia (aunque le falten horas) y se reintenta cada minuto. `banco.js` (`Banco.crear`); la pantalla solo pone los adaptadores (servidor y copia) y reacciona a sus avisos (`inicio`, `actualizado`, `refresco`, `error`).

- **Texto**: cómo se mete un texto en el HTML. `Texto.esc` (escapar + número y unidad sin separar, «0,5 m») para todo lo que pinta la web, Monkey y Territorio; `Texto.escapar` (solo escapar) para el contenido de las tarjetas, que no cambia de aspecto. `texto.js`; nadie más define su propio `esc`.

## Progreso y nube

- **Cuenta**: con qué perfil se ha entrado en este dispositivo y dónde se guarda su progreso. Entrar, cambiar PIN o nombre, proteger con Google, restablecer un PIN, leer y guardar el perfil: todo en `cuenta.js` (`Cuenta.crear`); nadie más crea, mueve ni vincula perfiles. La pantalla pone los adaptadores y enseña el texto que devuelve cada acción.
- **Progreso de Madrid**: el estado `S` de cada persona (estadísticas, fallos, días, guardadas, desempates, tirada, gastos, tachones). Se guarda en el navegador y en Firestore.
- **Fusión**: al juntar el progreso de dos dispositivos nunca se pierde nada; si una hora está en los dos, gana la local. `progreso.js` (`Progreso.fusionar`).
- **Mudanza de perfil**: cambiar el PIN o el nombre (o restablecer el PIN desde el Panel) pasa el perfil a otra clave. La antigua queda marcada (`movido`) y no sirve para entrar; los dispositivos que la usaban piden entrar de nuevo, y lo respondido en ellos se junta al entrar. `mudar` en `cuenta.js`.
- **Espera de la nube**: las escrituras y lecturas se agrupan cada 2 minutos (`Progreso.ESPERA_NUBE`), para no gastar el plan gratuito de Firebase.

## CPEIS Toledo · Territorio

- **Estado de Territorio**: tarjetas respondidas, lecciones vistas, configuración y marca de reinicio. Funciones puras en `monkey/territorio-app.js` (`estadoVacio`, `responder`, `fusionarEstados`, `reiniciarEstado`, `compactar`, `expandir`).
- **Almacén de Territorio**: el módulo que guarda ese estado, lo persiste en el dispositivo y lo sincroniza con la nube (subida a los 8 s, lectura al volver, escucha en directo). `crearAlmacen` en `monkey/territorio-app.js`; la pantalla solo le pide cambios.
- **Encuadre del mapa**: qué parte del mapa de Toledo se ve (el viewBox): encajar una caja, no salirse del mapa, acercar y alejar, y que los rótulos visibles no salgan cortados. Cálculo puro en `monkey/encuadre.js`; la pantalla mide y aplica.
- **Reinicio**: borra el progreso y gana a lo antiguo que llegue de otros dispositivos.

## Monkey

- **Colección**: los mazos, tarjetas y notas de Monkey en memoria. Tras cambiar una fila de la biblioteca (mover, unir o separar una extensión, enchufarla) siempre va: memoria → recalcular rutas → pintar → guardar en el navegador → avisar a la sincronización. `coleccion.guardar` marca la fila como cambiada por la persona (sube la revisión): nadie tiene que acordarse. Los ajustes, con `coleccion.ajustar({lo que cambia})`: nadie más los guarda. Unos campos de una tarjeta, con `coleccion.cambiar`, y muchas a la vez (fechas del reparto, tope de días), con `coleccion.cambiarVarias`: llevan la hora del cambio (`updatedAt`), que usa Quién gana una tarjeta; una edición de notas con sus tarjetas (editor, corrector y deshacer), con `coleccion.editar`: se guarda entera o no se guarda, y no toca el progreso; la papelera, con `coleccion.borrar` y `coleccion.recuperar`. `monkey/coleccion.js` (`crearColeccion`, `marcarCambio`). La sesión de estudio va aparte (Sesión de estudio).
- **Sesión de estudio**: la lista de hoy de Monkey. Decide qué tarjeta toca, guarda cada respuesta, la deshace y mete o quita tarjetas de hoy (nuevas, extras, ampliar un descanso, reparto, cambios de otro dispositivo). Solo ella escribe en `tasks` y `sessions`. No pinta: `main.js` enseña lo que devuelve. Lo que depende de los ajustes le llega como «reglas» (junto a `const sesion=` en `main.js`). `monkey/sesion.js` (`crearSesion`); pruebas con sesiones enteras en `tests/sesion.test.js`. Si cambia el orden en `siguiente`, cambiar también `prevista`.
- **Quién gana una tarjeta**: la única regla para juntar dos versiones de una tarjeta, al sincronizar y en la mudanza. Como Anki: gana el cambio más reciente (la última respuesta y, si es la misma, la última modificación); además, lo estudiado no baja con la misma última respuesta. No hay conflictos que elegir: si se respondió en los dos dispositivos, el historial reciente guarda las dos. `monkey/gana.js` (`Gana.gana`). El servidor (`servidor/src/monkey.js`) solo guarda lo más nuevo: si guarda algo que pierde estudio, el dispositivo que lo tiene bien lo vuelve a enviar.
- **Plan de nuevas**: cuántas tarjetas nuevas salen cada día (`globalNewLimit`) y de qué mazos (`loadPlan`, v3). Es un ajuste: al sincronizar gana el plan más reciente y su número viaja con él. Cupo del día, ajustes del día y qué plan gana: `monkey/plan.js` (pruebas en `tests/plan.test.js`); la pantalla solo le pasa los ajustes, el día y lo estudiado hoy.
- **Tarea**: una tarjeta que toca estudiar en una sesión.
- **Tarea caducada**: la tarjeta se respondió después de crear la tarea (en otro dispositivo o por otra tarea) y ya no le toca hoy. `tareaCaducada` y `respondidaTrasTarea` en `monkey/core.js`.
