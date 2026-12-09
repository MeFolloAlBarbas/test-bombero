# Guía de diseño de Test Bombero

Esta guía es **viva**. El diseño no está cerrado. Cuando encontramos una mejora visual y se aprueba:

1. se aplica en **toda** la web, no solo en la pantalla donde se vio (nunca conviven dos estilos);
2. se apunta aquí, en el apartado que toque y en el «Registro de cambios», con la fecha;
3. a partir de ese momento, todo lo nuevo se hace con ella.

Antes de subir un cambio de interfaz, el administrador ve capturas de antes y después.

## Principios

- **Una sola voz visual: la del ranking.** Rótulos, botones y etiquetas en Barlow Condensed, en mayúsculas y con espaciado. El texto de lectura (enunciados, opciones, explicaciones) va en la fuente del sistema.
- **La pregunta es la protagonista.** Todo lo demás acompaña: es más pequeño, va en gris o en verde azulado, y no compite con las opciones.
- **Un solo color de acción: el verde azulado (`--nvac`).** El rojo solo significa fallo o corte. El verde solo significa acierto.
- **Móvil primero.** Una columna de hasta 720 px. Todo lo que se toca mide al menos 44 × 44 px.
- **Claro y oscuro con el mismo peso.** Cada color tiene su pareja en los dos temas.

## Colores (variables de `index.html`)

| Variable | Claro | Oscuro | Uso |
|---|---|---|---|
| `--bg` | #ffffff | #1a1a1a | Fondo |
| `--ink` | #1f1f1f | #ececec | Texto |
| `--mut` | #6b6b6b | #a0a0a0 | Texto secundario, rótulos |
| `--line` | #d9d9d9 | #3a3a3a | Bordes |
| `--card` | #f3f3f3 | #262626 | Fondos de tarjeta, pestañas |
| `--nvac` | #2f6f73 | #8fc9cb | **Acción y marca**: botones, tu fila, etiquetas de tema |
| `--nvacb` | 10 % de `--nvac` | 12 % | Fondos suaves de marca |
| `--okb / --okt / --okl` | verdes | verdes | Acierto y bloque «Por qué» |
| `--kob / --kot / --kol` | rojos | rojos | Fallo y bloque «Ojo» |
| `--inb / --int / --inl` | azules | azules | Bloque «Qué es» |
| `--wab / --wat / --wal` | ámbar | ámbar | Bloque «Para recordar», avisos |
| `--hl` | #fff3a3 | #5c4d0a | `<mark>` de datos clave |
| `--cut` | #c62f2e | #ef6261 | Línea del corte del ranking (contraste ≥ 4,5) |

Glosario: #2f6f73 en claro y #8fc9cb en oscuro, los mismos que `--nvac`.

## Tipografía

- `--bc` = `"Barlow Condensed","Arial Narrow",sans-serif`.
- **Rótulos** (cabecera de la pregunta, títulos de bloque, cabeceras del ranking): `--bc`, 700–800, mayúsculas, espaciado .06–.1em, 14–15 px.
- **Etiqueta de tema** (encima del enunciado): `--bc` 800, mayúsculas, en `--nvac`.
- **Titulares grandes** (RANKING SEMANAL, COMENZAR): `--bc` 800, 26–30 px.
- **Enunciado**: fuente del sistema, 17 px, peso 500, `text-wrap: pretty`.
- **Texto de lectura**: fuente del sistema, 15–16 px, interlineado 1.6.
- **Pixel art** (tirada, Chulito): `Press Start 2P`, solo ahí.
- Los titulares llevan `text-wrap: balance` para que no quede una palabra sola.

## Botones

| Nivel | Clase | Aspecto | Ejemplos |
|---|---|---|---|
| Héroe | `.go` | `--nvac` lleno, `--bc` 30 px, mayúsculas | COMENZAR |
| Principal | `.btn` | `--nvac` lleno, texto `--bg`, `--bc` 18 px, mayúsculas, sombra de 2 px | ENTRAR, SIGUIENTE PREGUNTA |
| Secundario | `.btn.sec` | Transparente, borde de 2 px en `--nvac`, texto `--nvac` | Acciones alternativas |
| Terciario | `#blank` | Borde fino `--line`, texto `--mut` | DEJAR EN BLANCO |

Como mucho hay un botón principal por pantalla. Esquinas de 10 px.

## Componentes

- **Cabecera**: mascota de 44 px y píldora «Bombero Especialista · Madrid» (será el selector de oposición). Debajo, las pestañas como selector de ancho completo, con la sección actual resaltada.
- **Pregunta**: rótulo (hora y fecha) → etiqueta de tema y marcador → enunciado → opciones A/B/C → acción terciaria. En las preguntas del día no hay barra de progreso, porque siempre son 1 de 1.
- **Corrección**: la correcta en verde con ✓ y la elegida errónea en rojo con ✗. Después, la línea de resultado y los bloques Qué es (azul), Por qué (verde), Ojo (rojo) y Para recordar (ámbar): borde izquierdo de 3 px, esquinas derechas de 10 px y título en rótulo.
- **Ranking**: tu fila en `--nvacb` con filete de `--nvac`. El líder solo lleva la medalla de oro. Los favoritos llevan el nombre en `--nvac`. El rojo `--cut` se usa solo en el corte.
- **Ventanas emergentes**: se cierran con el botón atrás del móvil.

## Accesibilidad mínima

- Contraste del texto ≥ 4,5:1, o ≥ 3:1 en texto grande. Se comprueba en claro y en oscuro.
- Zonas táctiles ≥ 44 × 44 px.
- Foco visible (`:focus-visible`) en todo lo que se puede tocar.
- Las animaciones respetan `prefers-reduced-motion`.

## Pendiente

- Monkey (dentro de Laboratorio) tiene sus propios estilos en `monkey/monkey.css`. Sus pestañas y botones de icono miden 36–40 px y sus botones no usan aún los niveles de esta guía.

## Registro de cambios

- **9/12/2026 · v2**: botones unificados en cuatro niveles (`.btn` pasa a verde azulado y Barlow); cabecera de la pregunta y títulos de bloque en rótulo Barlow; etiqueta de tema en verde azulado; enunciado a 17 px; fuera la barra de progreso vacía en las preguntas del día; zonas táctiles de 44 px en pestañas, píldora, marcador y «Mostrar PIN»; rojo del corte con contraste suficiente (`--cut`); bloques con esquinas redondeadas; «Dejar en blanco» pasa a botón terciario.
- **28/11/2026 · v1**: estilo del ranking para todo (Barlow Condensed y verde azulado); cabecera compacta centrada; resumen semanal con filas del ranking.
