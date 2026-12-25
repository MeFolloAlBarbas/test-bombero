# Guía de diseño de En plaza

Esta guía es **viva**. El diseño no está cerrado. Cuando encontramos una mejora visual y se aprueba:

1. se aplica en **toda** la web, no solo en la pantalla donde se vio (nunca conviven dos estilos);
2. se apunta aquí, en el apartado que toque y en el «Registro de cambios», con la fecha;
3. a partir de ese momento, todo lo nuevo se hace con ella.

Antes de subir un cambio de interfaz, el administrador ve capturas de antes y después.

## El mundo visual

**Papel técnico con tinta verde azulada.** Los neutros no son grises: están teñidos del verde azulado de la marca. El texto de lectura va en Barlow y los rótulos en Barlow Condensed, como los de un parque de bomberos.

**Gesto propio: la barra oblicua.** Es una barra corta, inclinada −25°, en `--nvac`. Marca lo importante o lo activo: la pestaña actual, el saludo de inicio y los títulos de tarjeta (ENTRAR). No se usa como adorno en ningún otro sitio.

Es una aplicación de trabajo, así que el diseño se nota en la precisión: alineación, ritmo, sombras suaves y detalles cuidados. No va en decoración.

**Brasa y cristal (v4).** Detrás de la cabecera de cada pantalla hay un resplandor difuminado de brasa y verde azulado que se mueve muy despacio (26 s) y se funde con el fondo hacia abajo (`body::before`). Lo que flota encima es de cristal (`--gl`, desenfoque 16 px, borde `--gl-b` y brillo interior `--gl-hi`): los selectores de secciones y apartados (también Practicar · Explorar · Esquemas), las cifras de Inicio. Nada más lleva cristal. El único **metal** (degradado `--mt` que se desplaza en 14 s) es la cuenta atrás de Inicio. Con `prefers-reduced-motion` todo se queda quieto.

## Principios

- **La pregunta es la protagonista.** Todo lo demás acompaña y no compite con las opciones.
- **Un solo color de acción: el verde azulado (`--nvac`).** El rojo solo significa fallo o corte. El verde solo significa acierto.
- **Profundidad con sombras suaves**, que siempre tienen desplazamiento y difuminado. Nunca sombras duras de bloque (`0 3px 0`).
- **Nunca una barra de color en un solo lado de una caja.** Para destacar se usa un tinte de fondo, un borde completo o un icono.
- **Iconos dibujados** (SVG de trazo 2 px, todos del mismo juego). Nada de emojis ni caracteres sueltos (▾, 🔔) como iconos.
- **Nada de rótulos pequeños encima de un titular.** El titular se sostiene solo, y la información de apoyo va debajo. La etiqueta de tema de la pregunta es una píldora de metadatos, no un rótulo.
- **Nada de texto que se sobreentiende** (decisión del usuario, 10/12). Si ya lo dicen el color, un icono, los cuadrados o el propio botón, no se escribe. Se mantiene solo lo que el usuario no puede deducir: instrucciones necesarias (avisos bloqueados, iPhone), errores y garantías que no se ven (por ejemplo, «La tarjeta conserva su progreso»).
- **Móvil primero.** Una columna de hasta 720 px. Todo lo que se toca mide al menos 44 × 44 px.
- **Claro y oscuro con el mismo peso.** Cada color tiene su pareja, y se comprueban los dos.

## Colores

| Variable | Claro | Oscuro | Uso |
|---|---|---|---|
| `--bg` | #f4f7f6 | #0f1515 | Fondo (papel) |
| `--surf` | #ffffff | #162021 | Superficies elevadas: opciones, tarjetas, píldora, pestaña activa |
| `--card` | #e9efee | #1b2627 | Rellenos hundidos: selector de pestañas, letra de la opción |
| `--line` | #d6e0de | #283536 | Bordes y separadores |
| `--ink` | #132223 | #e6eeee | Texto |
| `--mut` | #566768 | #97a8a8 | Texto secundario y rótulos |
| `--nvac` | #2f6f73 | #8fc9cb | **Acción y marca** |
| `--nvacb` | 10 % de `--nvac` | 12 % | Tintes de marca: tu fila, píldora de tema, anillo de foco |
| `--okb / --okt / --okl` | verdes | verdes (fondo #10281b) | Acierto y «Por qué» |
| `--kob / --kot / --kol` | rojos | rojos (fondo #3a1719) | Fallo y «Ojo» |
| `--inb / --int / --inl` | azules | azules (fondo #14263a) | «Qué es» |
| `--wab / --wat / --wal` | ámbar | ámbar (fondo #2d2110) | «Para recordar» y avisos |
| `--hl` | #fdeeb0 | #5a4a12 | `<mark>` de datos clave |
| `--cut` | #c62f2e | #ef6261 | Línea del corte del ranking |
| `--sel` | 22 % de `--nvac` | 28 % | Texto seleccionado |

Sombras: `--sh1`, de reposo (1–2 px), y `--sh2`, elevada (tarjeta de Entrar). Radio general: `--r` = 14 px. Las tarjetas de modo usan 18 px y los botones 12 px.

## Tipografía

- `--bt` = Barlow (400, 500, 600, 700): todo el texto de lectura.
- `--bc` = Barlow Condensed (700, 800): rótulos, botones, titulares y números del ranking.
- **Titular de pantalla** (Hola, Pedro; nunca el nombre de la sección en la que ya se está): `--bc` 800, 34–44 px, con la barra oblicua debajo.
- **Título de tarjeta** (ENTRAR): `--bc` 800, 28 px, mayúsculas, con la barra oblicua.
- **Rótulo** (cabecera de la pregunta y títulos de bloque): `--bc` 700–800, 14–15 px, mayúsculas, espaciado .07–.09em.
- **Enunciado**: `--bt` 500, 19 px, interlineado 1.45, `text-wrap: pretty`.
- **Opciones**: `--bt` 16,5 px. **Texto de lectura**: 15–16,5 px, interlineado 1.55–1.6.
- **Arte ASCII** (tirada, Chulito, escudo y 50/50): los iconos de `PX.icons` dibujados con signos por `ascii.js`, siempre sobre un cuadro oscuro (`.asc`), también en el tema claro. Solo ahí.
- **Avisos de comodines** (`.av`, función `avCom`): superficie neutra con borde completo, el dibujo a la izquierda, qué ha pasado y debajo qué supone. Sin fondos de color.
- **Comodines guardados** (`.pila` y `.carta`): cartas que asoman una debajo de otra; con el cursor (o el primer toque) se despliegan hacia abajo. Sin números.
- **Brasas** (`brasas.js`, 17/12): al ganar puntos, vuelan de la respuesta buena al anillo de Perfil, que avanza con cada una. Más puntos, más brasas (6 con 1, 28 con 10, 76 con 30). Duran algo más de un segundo, no reciben toques y con «reducir movimiento» no salen. Solo para experiencia.
- Los números que se comparan llevan `tabular-nums`.

## Botones

| Nivel | Clase | Aspecto | Ejemplos |
|---|---|---|---|
| Héroe | `.go` | `--nvac` lleno, `--bc` 30 px, sombra suave teñida | COMENZAR |
| Principal | `.btn` | `--nvac` lleno, texto `--bg`, `--bc` 18 px, mayúsculas | ENTRAR, SIGUIENTE PREGUNTA |
| Secundario | `.btn.sec` | Transparente, borde de 1,5 px y texto en `--nvac` | Acciones alternativas |
| Terciario | `#blank` | Borde `--line`, texto `--mut` | DEJAR EN BLANCO |

Como mucho hay un botón principal por pantalla.

## Componentes

- **Cabecera**: mascota y nombre de la oposición como título (`--bc` 800, mayúsculas, sin fondo; con chevron SVG si se puede cambiar). Debajo, el selector de secciones: carril hundido `--card`, pestaña activa en `--surf` con sombra `--sh1` y la barra oblicua.
- **Inicio con preguntas pendientes**: titular «Hola, Nombre» con la barra oblicua. Debajo, «Tienes **N preguntas** pendientes», con la misma letra y tamaño que la frase, y después COMENZAR.
- **Inicio sin pendientes**: «Próxima pregunta en» y la cuenta atrás en metal (`--bc` 800, 72 px; 60 px si pasa de una hora), que se actualiza cada segundo y abre la pregunta al llegar a cero. Debajo, la tira de las horas del día (`.tira`): verde acierto, rojo fallo, gris en blanco y la siguiente con borde `--nvac` que late. Encima de la cuenta atrás, la noticia en una línea sin caja (punto rojo, titular y chevron que abre la lista). Bajo la tira, tu nota de la semana: barra fina en `--nvac` con la marca del corte en `--cut` al 70 %, con la misma cuenta que el ranking. Después, el aviso de notificaciones en una fila (campana, «Activa los avisos» y ACTIVAR). El pie solo lleva Cambiar PIN · Cambiar nombre · Salir y «+ − × ÷».
- **Pregunta**: fila de metadatos (píldora de tema y marcador) → enunciado → opciones → DEJAR EN BLANCO. En las preguntas del día no hay rótulo de hora ni fecha, ni barra de progreso (decisión del usuario, 9/12): la pregunta va sola. En simulacros y repasos, el rótulo dice «Pregunta N de M» y lleva barra.
- **Opción**: superficie `--surf`, borde `--line`, radio 14 px, letra en una casilla de 30 px. Al pasar el dedo o el ratón, el borde se tiñe de `--nvac`. Correcta: tinte verde con la casilla `--okt`. Errónea elegida: tinte rojo con la casilla `--kot`. El porcentaje de votos va a la derecha con `tabular-nums`.
- **Explicación**: cuatro tarjetas teñidas con borde completo del mismo tono, icono y título en rótulo: Qué es (círculo de información), Por qué (bombilla), Ojo (triángulo), Para recordar (chincheta). Entran escalonadas al corregir; este es el único movimiento de la pantalla.
- **Tarjeta de modo** (Entrar, cambiar PIN o nombre): `--surf`, radio 18 px, sombra `--sh2`, título de tarjeta con barra oblicua. Los campos llevan foco con borde `--nvac` y anillo `--nvacb`.
- **Avisos**: tinte ámbar, borde completo suave e icono de campana SVG.
- **Mensajes del ranking** (`charla.js`, `.ch`, 17/12): se abren al tocar el nombre, sin título ni ventana; desde 1280 px de ancho, al lado de la fila, y por debajo, dentro de ella. Los tuyos a la derecha en `--nvac`, los del otro a la izquierda en `--card`. Junto al nombre, un bocadillo solo si hay algo: lleno (nuevo), en línea (sin contestar) o gris (esperas respuesta). Punto en la pestaña Ranking si hay algo nuevo. Una campana para silenciar.
- **Hoy con un poco de Test** (18/12): enunciado más grande y fino, letras A/B/C sin caja, botones en píldora con letra normal (también «Comenzar»), y Fallos, Parecidos, Erratas y Normas con líneas finas en vez de cajas. Ranking y Comunidad vuelven a los iconos de línea.
- **Acierto y fallo: esmeralda y coral** (Pedro, 18/12, 00:16). Claro: verde #18a058, rojo #e5484d. Oscuro: #2fbf71 y #f2555a. Sustituyen al verde oliva #639922 y al rojo #e24b4a.
- **Laboratorio**: selector de apartados igual que el de secciones (pestaña activa con barra oblicua). Las tarjetas de Fallos son `--surf` con radio 18 px y sombra `--sh2`.
- **Monkey**: la misma voz. Título y cabeceras en `--bc` mayúsculas, botones de icono de 44 px sobre `--surf`, botones principales en `--nvac` y estado vacío en tarjeta.
- **Días anteriores** (`#historial`): titular con barra oblicua y media de netas por día. Los días se agrupan por semanas, con el total de cada semana. Cada día es una casilla con el día, sus netas y 12 puntos, uno por hora (verde acierto, rojo fallo, gris en blanco, apagado sin responder). Sin leyenda: los colores se entienden solos.
- **Un día** (`#dia-AAAA-MM-DD`): flechas para pasar al día anterior y al siguiente (también con ← y → del teclado), una tarjeta con las netas y la tira de horas, filtro Todas · Fallos · En blanco y las horas como tarjetas con el tema y una ficha de resultado (+1, −0,33, En blanco, Sin responder, Pendiente o un candado si aún no se ha abierto).
- **Panel**: titular «PANEL» con barra oblicua; cifras en tarjetas; actividad de hoy con iniciales, barra de progreso y ficha de estado; «Herramientas» como lista agrupada en una sola tarjeta, con chevron SVG que gira al abrir.
- **Cambio de oposición**: dos barras oblicuas de `--nvac` barren la pantalla con el nombre de la oposición nueva. El cambio ocurre debajo, cuando la barra tapa la pantalla. Con `prefers-reduced-motion` el cambio es directo. El menú de oposición se despliega con `menuIn`.
- **Ventanas emergentes** (`.vbox`): superficie `--surf` con borde, radio 20 px, sombra profunda y entrada `menuIn`.
- **Monkey · barra**: marca a la izquierda y un solo botón «Herramientas» (icono de cuadrícula, chevron y punto de estado de la sincronización). Despliega un menú: Buscar, Revisar ortografía, Tu plan, Añadir (importar o crear mazo, crear tarjeta), Reglas mnemotécnicas y, tras un separador, Sincronización y copias y Configuración. Cada opción lleva icono en una casilla y nombre. El menú se abre con escala y desvanecimiento desde la esquina y sus opciones aparecen escalonadas. Se cierra al tocar fuera o con Esc, y se recorre con ↑ y ↓.
- **Monkey · ortografía**: sin corrector propio (Pedro, 23/12); al escribir, subraya el del navegador.
- **Ficha** (tarjetas de los mazos α, `monkey/ficha.js`, 17/12): se aplica solo al pintarlas; lo guardado no cambia. Todo a la izquierda, en Barlow. Tema y apartado arriba, pregunta en 500, respuesta corta grande y fina (52 px), listas con punto o número, la foto al lado de la respuesta (debajo en el móvil) y las notas en filas con línea fina; solo «Ojo» y «Dudosa» en rojo. Amarillo, azul y morado significan lo mismo, más suaves y con su pareja de día.
- **Tarjetas de Monkey** (marcos `iframe`): `color-scheme: normal` siempre. Si heredaran el modo oscuro, el navegador les pondría un fondo blanco opaco y las tarjetas de texto claro no se leerían (incidencia del 9/12).
- **Monkey · crear y editar tarjetas**: se escribe directamente sobre la tarjeta, que se ve igual que al estudiarla (mismo marco, mismos estilos); no hay vista previa aparte. Arriba, una frase: «En [mazo ▾] de tipo [tipo ▾]», con los dos controles a 40 px de alto y el mismo estilo; el tipo despliega un panel con los 9 tipos bajo la frase. Debajo, Pregunta · Respuesta a la izquierda y las fichas de las tarjetas que genera la nota a la derecha. Las herramientas del tipo (ocultar, [...] y [...]+) van pegadas bajo la tarjeta, tras una línea discontinua. Pie: etiquetas como campo discreto con #, y a la derecha Cancelar y Guardar. Los campos vacíos muestran su ayuda en `--mut`; los huecos llevan su número volado. Tras guardar, el creador sigue abierto con el mismo tipo y mazo.
  - Pregunta anidada: texto libre. [...] oculta en la misma tarjeta; [...]+ en otra. Al estudiar, lo anterior se ve resuelto (subrayado verde) y lo siguiente como [...] apagado.
  - Oclusión de imagen: zonas dibujadas sobre la imagen en seis colores de grupo (`.io-g0`…`.io-g5`); la imagen nunca baja de 320 px de ancho (o del 80 % de la pantalla en móvil).
  - Respuesta tecleada: el reverso compara letra a letra, en verde lo acertado y en rojo lo que sobra o falta. La tolerancia (mayúsculas, tildes, signos) se elige en Ajustes.
- **Territorio (CPEIS Toledo)** (rehecho el 25/12): una pantalla fija, sin desplazar la página. Arriba la pregunta, en medio el mapa y abajo los botones, siempre en el mismo sitio y con el mismo alto; en ordenador, la pregunta y el panel van a la derecha (372 px). Lo largo se desplaza dentro de su panel.
  - **Se contesta y se sigue en el mapa.** El resultado sale en un aviso sobre él (`.terr-chip2`); otro toque sigue con la nota ya señalada. Al fallar dice a cuántos kilómetros y hacia dónde queda lo bueno. Los recorridos se tocan en orden (`.terr-pasos`).
  - Con el dedo, un municipio de menos de 22 px se acerca al primer toque y se contesta al segundo. Sin + ni − en pantallas táctiles.
  - La cámara viaja (`volar`, 0,42 s); con «reducir movimiento», va directa. El grosor de los trazos es fijo con `vector-effect`.
  - Rótulos: `rotular()` los coloca por importancia y no deja que se pisen; al acercarse salen más. En Practicar solo hay nombres tras responder.
  - Diez colores de comarca bien distintos, con su pareja de noche. Al presentar comarcas no se tiñen: se apaga el resto. Ríos en azul, embalses como gotas sobre su río (no hay contorno), sierras en ocre, carreteras por tipo.
  - Verde, acierto; rojo, fallo; ámbar (`casi`), lo que se enseña; `--nvac`, lo señalado.
  - Marcas del bloque junto a su nombre; punto azul, rojo o verde ante la pregunta (nueva, fallada, repaso). Los botones de nota enseñan su plazo.
  - «Señalar en el mapa» (Esquemas) y «Señalar sus municipios» (ficha de comarca): series que no cuentan para los repasos.
  - Las respuestas se estudian en bloques (recorridos por comarca, tablas, cifra grande, fichas), nunca como nombres seguidos; un recorrido largo se parte en tramos de 7 como mucho.
- **Monkey · Sincronización y copias** (19/12, Pedro: «profesional y visualmente sencillo»): arriba, el estado en una tarjeta (punto de color, «Sincronizado», una línea con tarjetas, envío y recepción, y un solo botón «Sincronizar» en píldora). Debajo, las acciones como filas del menú de Herramientas (icono en casilla, nombre y, si hace falta, una línea), agrupadas en tarjetas `--surf` con separadores finos. Fila con chevron si abre algo; con la palabra («Desconectar») si actúa al tocarla. Sin títulos de apartado ni párrafos.
- **Monkey · Tu plan** (17/12): una sola ventana para nuevas al día, fecha, semana, máximo entre repasos, techo y mazos. Nuevas y fecha son el mismo mando: al mover uno cambia el otro. Gráfico por semanas hasta que la carga se estabiliza, con los colores de los contadores (nuevas `--mk-blue`, repasos `--mk-green`). Se abre desde Herramientas, desde Configuración y, la primera vez, al importar.
- **Monkey · cuántas tarjetas al día** (16/12): una fila por respuesta, con el número en grande, cuándo acabas y cada cuánto vuelve una tarjeta como mucho. En ámbar, lo que no da tiempo o llega después de julio.
- **Monkey · al acabar un mazo** (24/12): sin caja; título, las cifras del día en una línea (grandes y finas, separadas por líneas) y, si quedan tarjetas de hoy por salir, una fila entre dos líneas que dice cuántas, para cuándo y por qué, con su botón en píldora (`.mk-fin`, `.mk-quedan`).
- **Monkey · previsión**: 16 columnas apiladas con los colores de los contadores (azul nuevas, rojo rojas, verde verdes), cifra encima y día debajo; los descansos, rayados. Las cifras de Estadísticas van en fichas.
- **Ranking**: tu fila con tinte `--nvacb` y borde completo de `--nvac` al 45 %. El líder solo lleva la medalla de oro. Los favoritos llevan el nombre en `--nvac`. `--cut` se usa solo en el corte.

## Detalles del navegador (también son diseño)

- Selección de texto con `--sel`, cursor de escritura en `--nvac` y `accent-color` en `--nvac`.
- Barra de desplazamiento en `--line`. `color-scheme` claro u oscuro según el tema.
- Foco visible con `:focus-visible`: contorno de 2 px en `--nvac`.

## Accesibilidad mínima

- Contraste del texto ≥ 4,5:1, o ≥ 3:1 en texto grande. Se comprueba en claro y en oscuro con el arnés de capturas.
- Zonas táctiles ≥ 44 × 44 px.
- Las animaciones respetan `prefers-reduced-motion`.

## Pendiente

- Ninguno de diseño conocido. Revisar en un móvil real el menú de Monkey, la transición de oposición y los días anteriores.

## Registro de cambios

- **24/12/2026 · Sin cuenta** (`.iv*`): la portada es la primera pregunta; al acabar, la cifra grande, la tira y el botón de Google relleno con `--ink` (el único así: es lo que se pide). Arriba a la derecha, «Entrar» en texto en vez de la foto. El PIN, plegado.
- **24/12/2026 · El duelo** (`.du-*`, en `test-pantalla.css`): los fallos de Test, partidos por la barra oblicua. Lo marcado arriba a la izquierda, apagado; lo correcto abajo a la derecha. Letra fina y grande que baja según el largo (`talla()`); sin cajas ni rótulo. Resuelto, lo malo se tacha en `--kol` (Pedro: «me gusta el duelo»). Desde ese día sale también en Hoy, en el hueco de la carta de Repaso, y al terminarlo vuelve la carta.
- **24/12/2026 · El duelo, con menos texto** (Pedro: «demasiada información de repente»): al comparar, lo único grande es la correcta. El enunciado y lo marcado, pequeños y apagados, con la frase de por qué falla; el truco y el temario, plegados en «Ver por qué» (abierto si se dejó en blanco o no hay frase). Sin barra oblicua en esa pantalla; sigue en la portada y en el resultado.
- **23/12/2026 · Repaso, cada ficha en su bloque** (`.rp-i`): fondo `--surf` y borde, como la carta de la portada (Pedro: «está todo muy poco diferenciado»). La pregunta, en 18 px y 600; lo marcado (✗ coral) en línea con la buena (✓ esmeralda); la explicación, sin caja dentro de la caja; el tema, a 20 px. Las líneas solo separan temas.
- **23/12/2026 · «Sugerencias y errores»** (`.hoy-s`): al pie de la portada, texto gris con bocadillo; abre una hoja (`hoja()`) con un solo campo.
- **23/12/2026 · selector de temas de Test** (Por temas y Rápidas): anillo fino con un tramo igual por bloque (`.tt-an`), cuántas preguntas en el centro (`.tt-ce`) y dos modos encima, «Un poco de todo» y «Lo que peor llevas» (`.tt-mt`). El primer toque deja solo ese bloque y los siguientes suman; debajo salen sus temas (`.tt-tm`), solo palabras, con la barra oblicua en lo elegido: nada de casillas, píldoras ni rectángulos (Pedro). El tramo se llena según los temas elegidos o, en «Lo que peor llevas», según los aciertos. Los bloques pasan de seis a siete. Empezar va pegado al anillo en el ordenador (los temas del bloque, debajo) y al fondo en el móvil, solo el botón: lo elegido ya se ve en el anillo y no se repite en texto. Simulacro, Por temas y Rápidas van como los apartados de Monkey: en el menú lateral bajo Test (`.mk-lat`) o en una fila con raya en el móvil (Pedro). Nada salta entre las dos pestañas ni al abrir un bloque. En Por temas, Empezar cambia el anillo y la barra por «Práctica» y «Simulacro», en letra grande, sin caja y con lo que es cada una; arriba a la izquierda, una flecha para volver. Las pestañas y el menú se quedan (`ELI`, `.tt-cv`) (Pedro).
- **22/12/2026 · Perfil en una sola lista** (Pedro: «no quiero abrumar a nadie»): debajo del nivel, `.pf-lista` con filas `.pf-f` (nombre a la izquierda, cómo está a la derecha y ›) que abren sus opciones en una hoja (`hoja()`, `dialog.sus-d`: centrada en el ordenador, desde abajo en el móvil). Legal y Cerrar sesión, en el pie (`.pf-pie`). Suscripción con las medidas de Día/Noche (14/11 px); Desistir se mantiene pulsado 1,5 s (`mantener()`).
- **23/12/2026 · nivel sin tope** (sustituye a la barra de 20 tramos): en Perfil, «Nivel 44», los aciertos que faltan para el siguiente y una barra lisa. En el ranking, el nivel de cada uno en la esquina de su foto (`.lv`), igual que el propio en el icono de Perfil.
- **22/12/2026 · «¿Qué cambia?» y el Open, delante** (`.hoy-n`): dos tarjetas con fondo del color de la web, por encima de la carta de Repaso (Pedro: en la lista fina perdían protagonismo).
- **22/12/2026 · Hoy sin pestañas** (sustituye a la entrada siguiente): Hoy es la portada. `#repaso` junta fallos, erratas, parecidos y normas por temas, con la misma forma: se ve la pregunta y, al tocarla, la respuesta (`repasoLista`, `.rp`). En la portada, una carta de Repaso (`.rp-k`) y la lista fina `.hoy-l`. Fuera la tarjeta que giraba y las tarjetas grandes de «¿Qué cambia?» y el Open.
- **22/12/2026 · pestañas de Hoy** (`.seg[aria-label=Hoy]`): letra más grande, cada una con su ancho y marca de 26 px. Lo de debajo entra por el lado de la pestaña tocada (`bajoSeg`), con el dedo se pasa de una a otra y, en las listas largas, se quedan arriba. Fuera «Repasar N» de Fallos (Pedro: volverá en la versión de pago, junto a Test). Con una pregunta abierta, tocar «Hoy» vuelve a la portada.
- **22/12/2026:** pantalla de estudio de Monkey: la pregunta va suelta y la respuesta en un panel; cada tarjeta α se coloca (arriba, al lado o en columnas) con la letra más grande con la que cabe entera, y nada se mueve al destaparla (`monkey/estudio.js`). El tiempo, debajo del nombre de cada botón. Lo que no es estudiar va en «···». En el ordenador, el menú se queda en iconos.
- **22/12/2026 · «Estudiar» avisa** (Pedro): al tocarlo pone «Abriendo…» y late hasta que sale la tarjeta, también sobre la copia que se ve mientras Monkey carga. La sincronización espera a que se abra.
- **22/12/2026 · Monkey por apartados** (Pedro): fuera el menú «Herramientas». Mazos, Buscar, Tarjetas, Tu plan, Cómo vas y Ajustes, siempre a la vista: en el móvil, una fila bajo el título (`.mk-secs`); en el ordenador, bajo Monkey en el menú lateral (`.mk-lat`, `ponLateral`). «Tarjetas» junta crear, importar y reglas mnemotécnicas; «Tu plan» es una página y no una ventana; Sincronización está en Ajustes: sin nube arriba, con un punto ámbar en Ajustes si algo falla o faltan mazos por subir a Drive (`puntoAjustes`). La raya se desliza, el contenido entra 18 px por el lado al que se va y el nombre del mazo viaja a la cabecera del estudio.
- **22/12/2026 · v6.5 · el texto viaja** (Pedro): lo que se toca sube hasta ser el título de lo que se abre. `viaje.js`: el origen y el destino llevan el mismo `data-viaja`, también entre páginas. En Hoy, la línea azul de Preguntas · Fallos… viaja de una a otra (`paintTabs`). Fallos: botón «Repasar N» cuando toca (`Progreso.vence`).
- **22/12/2026 · fuera el glosario** (Pedro): ni palabras que se tocan en las explicaciones ni su página. Y la fila «‹ Hoy ›», hasta que se pueda ir a otros días.
- **22/12/2026 · fuera de Configuración**: elegir método (v13: uno solo), vibrar, fondo de las tarjetas y «Quitar tarjetas antiguas» (Pedro). Las tarjetas siguen el tema de la web.
- **22/12/2026 · lápiz de notas** (`.nt-lapiz`, `notas.js`): solo lo ve el dueño, junto a la pregunta y al nombre del mazo; relleno si ya hay nota.
- **22/12/2026 · v6.4 · menos cosas**: el buscador de Monkey, vacío, enseña las últimas búsquedas y no los mazos; las tarjetas de un mazo se ven desde su menú «···». «Estadísticas» sale de Configuración, pasa a «Cómo vas» en Herramientas y se queda en lo que se entiende (4 cifras, 16 días por delante, aciertos por mazo, las que más fallas y los días estudiados). Fuera de Configuración, «Mínimo de nuevas con atraso» (no cambiaba nada) y la zona horaria. En Sincronización, las herramientas de emergencia van plegadas en «Si algo va mal».
- **22/12/2026:** al responder (Hoy y práctica de Test), `.xp`: «Para recordar» en grande y sin título, y lo demás plegado. Si se falla, la opción marcada dice por qué no era (`.mia`, campo `fallo`); sin esa frase, el «Por qué» sale abierto. Al repasar, la explicación sigue entera (`.sec2`).
- **23/12/2026 · «Protege tu perfil»**: deja de ocupar una franja en Hoy. Es una ventana (`hoja`) al llegar a la portada, antes que la Tirada; «Ahora no» la aparta 2 días. En Perfil › Cuenta se puede proteger siempre.
- **23/12/2026 · «Invita y gana»**: tarjeta en brasa (`--re`) y regalo que tiembla, se abre y suelta chispas: cinco veces (cada 5 s) para quien no lo ha abierto nunca y una al entrar para los demás. Al tocarlo se abre y su texto viaja, palabra a palabra, hasta el título de la hoja (`viaje.js`). Es una excepción a los 0,35 s de abajo, pedida por Pedro para llamar la atención; no repetirla en otras tarjetas. Quieto con `prefers-reduced-motion`.
- **24/12/2026 · apartados del menú lateral** (Monkey y Test, `mueveLateral`): se despliegan en 0,34 s; lo de debajo se desliza y ellos entran en cascada. Al cambiar de sección o cerrarlos, se funden y el menú se recoge.
- **25/12/2026 · viajar por la barra** (Pedro): en el móvil, con el dedo puesto en la barra, la marca va pegada al dedo, un poco más grande, y vibra (15 ms) al pasar a cada pestaña. Al soltar encaja en su sitio y se abre esa; las de en medio no se cargan. Volver a la suya no hace nada.
- **24/12/2026 · movimiento en toda la web** (Pedro): `entra(el, x, y)` es la única entrada: por la derecha lo que se abre dentro, por la izquierda al volver, y solo fundido donde hay botones fijos (responder un test, estudiar). Entre Por temas, Simulacro y Rápidas se desliza la raya. Al estudiar, el menú lateral se estrecha. Las ventanas (`.sus-d`, `.tt-d`, `.nt`) suben al abrirse y bajan al cerrarse; cerradas siguen 0,2 s en la página, así que para saber si hay una abierta se mira `dialog[open]`, nunca `dialog`. Los `details` crecen en alto (excepción a «solo transform y opacity»; en navegadores sin `interpolate-size`, como antes), menos «Ver por qué», que mide para bajar sola. **Entre tarjeta y tarjeta de Monkey y entre pregunta y pregunta, nada.** Sustituye a «El menú de Monkey… sin animación añadida».
- **22/12/2026 · v6.3 · movimiento**: solo `transform` y `opacity`, menos de 0,35 s y apagado con `prefers-reduced-motion`. La sección activa lleva una marca que se desliza (`desliza(a, b, '::after')`, también en Día/Noche y avisos con `elige`), y el contenido entra por el lado al que se va. La hoja de una hora crece desde su cuadrado; la carta, desde su sitio en Perfil. Del esqueleto al contenido se funde solo si se ha visto más de 0,25 s; la Comunidad entra en cascada, **el ranking sale quieto**. Desplegables con la entrada de `v3in`. Botones que esperan al servidor: clase `va`. Al copiar, marca dibujada (`CHK`). Monkey: interruptor que se estira, buscador que se abre desde su botón, anillo en «Deshacer» y «Mantén pulsado para eliminar» en lo que no tiene vuelta atrás (Intro, o un segundo toque, para quien no puede mantener). El menú de Monkey y las tarjetas siguen **sin** animación añadida (Pedro). Avisos largos en varias líneas; «Deshacer» legible de noche.
- **17/12/2026 · Ficha:** aspecto nuevo de las tarjetas de los mazos α (Pedro, 22:54: «izquierda, me gusta mucho»).
- **17/12/2026 · oscuro de entrada:** sin elección guardada, la web sale en oscuro, diga lo que diga el sistema. Quien elige Día en Perfil lo conserva (`bm-tema`).
- **17/12/2026 · iconos del menú:** Hoy, la casa en línea fina con la puerta en `--nvac`; Test, disco blanco con el visto recortado sobre negro; Ranking, medalla de oro con el «1», cinta roja y sangre, en cómic crudo sobre negro (`img/menu-ranking.webp`; Pedro, 17/12, 23:33); Comunidad, dos bocadillos de neón. Monkey, Panel y Territorio, igual. Son de 30 px y no cambian al estar activos: lo dice el texto en negrita (Hoy sí se rellena).
- **17/12/2026 · cabecera y tachar:** la mascota y el título salen solo en Hoy (`body.sin-cab` los quita en las demás secciones). Descartar una opción es la letra de esa opción, tachada; una vez descartada, una flecha de deshacer. Sustituye a la × de dos barras (Pedro: «queda muy poco profesional»).
- **17/12/2026 · Test, segunda versión (Pedro, 20:54: «me gusta la de la nota sola»):** letra grande y fina, botones en píldora, líneas finas en vez de cajas y un solo color, `--nvac`. Portada: la última nota en Barlow 400 a 168 px (`.tt-num`, los números ruedan al abrir), cuánto cambia respecto al anterior, la línea de los simulacros (`.tt-li`) y los seis bloques en una lista (`.tt-bl`). Sin simulacros, «90 preguntas, 90 minutos» en su sitio. Por temas: casilla a la izquierda y, en el ordenador, la tanda a la derecha, siempre a la vista. Las opciones llevan la letra en una burbuja, como la hoja de respuestas. El simulacro se pausa con un botón al lado del tiempo, y en pausa no se ve la pregunta. En Test no hay brasa de fondo. Sustituye a la hoja de papel inclinada, el bloque verde y las tarjetas de modo. Solo en Test: el resto de la web sigue igual hasta que Pedro decida extenderlo.
- **17/12/2026 · Test (solo para quien tiene acceso):** la pieza propia es la **hoja de respuestas** del examen, con sus burbujas A, B y C. Sale de papel sobre un bloque verde oscuro (`.tt-hr`) en la portada, y como panel (`.tt-hj`) mientras se responde: burbuja llena, contestada; raya, en blanco; punto ámbar, dudosa. En el ordenador va a la derecha desde 1.180 px; en el móvil se abre con el botón del centro. Los seis bloques de temas van sin iconos, con el nombre en `--bc` (Pedro: «se nota que están hechos con ia»). Mientras se responde no hay cabecera, barra ni brasa de fondo. Las brasas de experiencia salen al acabar, no en cada acierto. Al acabar, la nota va en una sola línea, sin bloque, y debajo se repasan los fallos de uno en uno, con la hoja corregida a la derecha para abrir cualquier pregunta (Pedro, 19:26). Con Test en la barra del móvil, Perfil es la foto de arriba a la derecha; en el ordenador sigue abajo en el menú.
- **17/12/2026 · nivel y aviso de cada hora:** en Perfil, nivel a la izquierda, lo que falta a la derecha y una barra de 20 tramos, uno por pieza (`.kn-b.tr`; con las diez cartas, lisa). En la notificación, `img/aviso-llama.png` (blanca sobre transparente: Android solo usa la silueta) y la cara de la mascota de cerca sobre `#1c4649` (`img/aviso.png`); sin emoji y sin frases que se repiten cada hora.
- **17/12/2026 · Perfil sin desplazamiento:** todo en una pantalla. Sin mascota ni título arriba. Foto y nombre en una fila, cartas con el alto que sobra (`--al`, de 128 a 340 px), aspecto, y los ajustes juntos en `.pf-acc` (3 en fila, o 2 × 2 si está «Activar avisos»). Si se añade una fila, subir `--pf`.
- **17/12/2026 · cartas de prestigio:** el único sitio con ilustración a todo color. Carta de 15 × 21 em con dibujo, número, foto, nombre y tres cifras; se inclina hacia el dedo y la luz lo sigue. En el ranking, el dibujo es el fondo de la fila de quien la lleva (54 px, radio 13 px, velo oscuro para que se lea el texto blanco); las demás filas no cambian. El favorito, sobre carta, en `#9fe6e8`. En Perfil, un carrusel: a la izquierda las ganadas, en el centro la que se está destapando (20 piezas) y a la derecha el mazo boca abajo de las que quedan; debajo, el nivel y su barra. Nunca casillas vacías (Pedro: «no me gusta la presentacion de los 10 huecos»). En la barra, un anillo fino alrededor de la foto de Perfil con el número de nivel, que se rellena si hay una carta por descubrir. Al subir de nivel solo avanza el anillo: las piezas nuevas se ven en Perfil, nunca en las preguntas (Pedro, 17/12, 19:43 y 19:47).
- **17/12/2026:** la foto del ranking ya no estira su fila (medía 44 px de alto en vez de 30).
- **17/12/2026:** el desempate pasa de cuentas a preguntas rápidas con las mismas piezas que la pregunta del día (tema, enunciado y opciones A, B y C). Sin emojis ni minijuegos dibujados. Con ratón, cada opción enseña su tecla (1, 2, 3). El enunciado reserva su altura: las opciones no se mueven.
- **16/12/2026:** Monkey, Comunidad, Ranking y Perfil ya no llevan su nombre en grande: lo dice el menú. Queda un `h2.sr` para lectores de pantalla. En Comunidad, la onda y «Publicar» comparten fila.
- **16/12/2026:** tarjetas de Monkey: cambio en seco y al instante, sin fundido (se probó el 16/12 y Pedro prefirió la velocidad de Anki); la imagen llega ya decodificada, sin salto de altura.
- **17/12/2026:** la × de descartar son dos barras oblicuas cortadas en plano, como la barra de la marca; la de atrás, atenuada. Al descartar, las dos en `--nvac`. El corazón de la Comunidad va sin óvalo ni fondo: solo el dibujo y su número. La opción correcta y la fallada, solo con su color, sin tic ni ×. La explicación usa el panel de Hoy (`.sec2`) y el menú de los tres puntos es una lista de filas sobre ese mismo fondo.
- **16/12/2026:** cada opción sin responder lleva una × a la derecha (Hoy y Comunidad). La tacha y la atenúa; otro toque lo quita. La opción tachada se puede elegir igual, y al responder desaparecen las × y los tachados.
- **16/12/2026:** en la Comunidad, al responder, cada opción enseña qué porcentaje de la gente la eligió, con su barra, como en las preguntas del día (sustituye a «Acierta el N %»).
- **16/12/2026:** la píldora de la oposición pasa a título sin fondo (Pedro: la píldora «no pega con la estética»).
- **16/12/2026 · v6.2**: al cargar no sale «Cargando…», sino la silueta de la pantalla que llega (`esq(texto, tipo)` en `index.html`: Comunidad, Ranking, Monkey, Hoy y lista), con su título de verdad desde el principio. Late despacio; con `prefers-reduced-motion`, quieta. A los 8 s avisa: «Está tardando más de lo normal». El texto de carga queda solo para lectores de pantalla.
- **24/12/2026:** las tres puertas de Monkey pasan de ASCII a la mascota nítida, en dos posturas y apaisada: hacha (Bomberil), juez con mazo (Legislación) y muro con puntal (Edificaciones). Cambio rápido con rebote al pasar el ratón o al tocar; sustituye a lo del 23/12 (Pedro).
- **23/12/2026:** las tres puertas de Monkey, redibujadas: más letras y cada una elegida por su forma (6 zonas), no solo por la luz. Colores apagados (brasa, latón, hormigón); sin antenas ni luna con halo (Pedro).
- **16/12/2026 · v6.1**: al estudiar en el ordenador se queda el menú lateral (solo lo tapa la pantalla completa; en el móvil la barra se sigue escondiendo). «Añadir» pasa a ser el «+» de la cabecera de Monkey. La foto del ranking crece al pasar el cursor (30 → 90 px, hacia fuera de la lista). El hueco de la barra de desplazamiento está siempre reservado: la cabecera no se mueve entre secciones. Las tres puertas de Monkey llevan dibujos ASCII (`Ascii.puertas`): paisaje de fondo desde 640 px y dibujo suelto en el móvil; se mueven con el cursor encima.
- **16/12/2026:** tirada y comodines en arte ASCII (antes, pixel art con `Press Start 2P`); escudo nuevo en lugar de la mancuerna; avisos rehechos; comodines como cartas. Elegido por Pedro sobre maquetas, con la conductora de siempre.
- **16/12/2026 · v6**: las secciones salen de la cabecera. Hasta 999 px, barra abajo con icono y nombre (`--barra`); desde 1000 px, menú lateral de 232 px. Iconos de contorno en `--ink`, rellenos en la sección activa; Monkey conserva su dibujo y Perfil enseña la foto o la inicial. Se esconde al estudiar y al escribir. Página **Perfil** (alias, foto, Día/Noche (desde el 17/12 sin «Automático»: sin elegir, sigue al dispositivo), PIN, privacidad, cerrar sesión), que sustituye al pie de Hoy. Monkey: tres puertas (Bomberil, Legislación, Edificaciones) y dentro los temas numerados; Repartir la carga y Buscar, en la cabecera.
- **12/12/2026 · v5**: secciones **Hoy · Monkey · Ranking** (Monkey sustituye a Laboratorio; Fallos, Parecidos, Erratas y Normas se abren desde la fila «Repasar» al final de Hoy, en `#repaso-<tj|par|err|nor>`, con subpestañas de texto sin caja). **Barlow Condensed en mayúsculas solo en tamaño grande** (botón principal, títulos); botones secundarios y etiquetas pequeñas en Barlow 600, tipo frase. **Explicación tras responder en un solo panel neutro**: solo «Ojo» lleva color; los datos marcados, en negrita con subrayado amarillo suave. Monkey sin fila de marca; al estudiar se esconden las barras de la web; un solo botón «Añadir»; Drive pendiente como punto ámbar en la nube.

- **10/12/2026 · v4.2**: **racha incandescente** arriba a la derecha de la cabecera: solo el número de días, pequeño (24 px), como metal al rojo, con un halo que respira; el color sube con la temperatura: rojo apagado 1-5, naranja 6-11, amarillo 12-23, blanco 24-47 y blanco azulado 48+ (sustituye a la llama viva el mismo día). Fuera la racha antigua (pixel art y cuadraditos naranjas) y el botón «Revisar las de hoy». La **tira de horas** se toca: cada cuadrado abre su pregunta en una hoja sobre el fondo difuminado (resultado, opciones, «Por qué» abierto y Qué es · Ojo · Para recordar plegados; ‹ › o deslizando para pasar de pregunta y de día; se cierra tocando fuera, con la X, Esc o atrás). Con ‹ › sobre la tira, o deslizando/arrastrando encima, se va a días anteriores. El cambio de sección deslizando sigue al dedo. Tarjeta para compartir nueva (`img/og-v4.jpg`).

- **22/12/2026**: fuera el teletipo de noticias de Hoy y todo su código (Pedro, 17:16).
- **10/12/2026 · v4.1**: Inicio cabe en la pantalla sin barra de desplazamiento: si no cabe, se compacta con `--k` (de 1 a 0,45: cuenta atrás, tira, cifras, noticia y separaciones); los puntos de la noticia van dentro de la propia noticia. En el móvil, deslizar el dedo a izquierda o derecha cambia de sección (Hoy · Laboratorio · Ranking, o Territorio · Monkey), con una entrada lateral corta; no actúa sobre la noticia, el mapa, campos, tarjetas de Monkey ni durante una pregunta.

- **10/12/2026 · v4**: «brasa y cristal»: resplandor de brasa detrás de la cabecera, cristal en píldora, selectores, cifras y noticia, y cuenta atrás en metal en Inicio con la tira de horas. Fuera los textos que se sobreentienden en toda la web (pie de Inicio, explicación de avisos, rótulo «Última hora», «Día cerrado · solo revisión», leyenda de días anteriores, «Correcto/Incorrecto. La buena es la…», ayudas del menú de Monkey, explicaciones de Entrar, Laboratorio, Territorio y Ajustes). El temario (`temario.html`) pasa a los colores y letras de la web.

- **9/12/2026 · v3.5**: creador rediseñado (frase mazo/tipo, sin vista previa, pie con etiquetas discretas); pregunta anidada con [...] y [...]+; añadir mazos al reparto; previsión apilada; fichas de Estadísticas; cola de fallos en Territorio.
- **9/12/2026 · v3.4**: creador de tarjetas de Monkey sobre la propia tarjeta y 9 tipos de nota; tarjetas más fluidas (imágenes como Blob); Toledo sincroniza Monkey y Territorio en su propio espacio de la cuenta.
- **9/12/2026 · v3.3**: Territorio de CPEIS Toledo (mapa interactivo, prácticas con el motor de Monkey y vista Esquemas). Los colores y bloques se describen en Componentes.

- **9/12/2026 · v3.2**: menú «Herramientas» en Monkey (sustituye la fila de iconos); iconos SVG en Monkey (lupa, ortografía, más, +); el anillo original se conserva en «Repartir la carga»; ficha y botones de ortografía; campos del editor visibles en claro; días anteriores por semanas; vista de un día con navegación y filtros; Panel rediseñado; transición al cambiar de oposición; ventanas emergentes elevadas; arreglo del fondo blanco de las tarjetas en oscuro.
- **9/12/2026 · v3.1**: fuera el rótulo «Pregunta de las 9:00 · solo se puede responder hoy · fecha» en las preguntas del día; selector de Laboratorio, tarjetas de Fallos y Monkey con la voz de v3.
- **9/12/2026 · v3**: mundo «papel técnico»: neutros teñidos de verde azulado (`--bg`, `--surf`, `--card`, `--line`, `--ink`, `--mut`), Barlow para leer, gesto de la barra oblicua, opciones con casilla de letra, explicación en tarjetas teñidas con iconos SVG (fuera la barra lateral), sombras suaves (fuera las sombras duras), tarjeta de Entrar elevada, chevron y campana en SVG, detalles del navegador con la paleta, tintes oscuros menos saturados y entrada escalonada de la explicación.
- **9/12/2026 · v2**: botones en cuatro niveles; rótulos en Barlow Condensed; fuera la barra de progreso vacía de las preguntas del día; zonas táctiles de 44 px; rojo del corte con contraste suficiente.
- **28/11/2026 · v1**: estilo del ranking para todo (Barlow Condensed y verde azulado); cabecera compacta centrada.
