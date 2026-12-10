# Reglas del escritor (versión comprimida de CRITERIOS.md)

Lo único que necesita quien escribe o revisa preguntas. Si algo choca con CRITERIOS.md o con las notas del proyecto,
mandan ellos. Las lecciones nuevas de cada noche se apuntan AQUÍ (sección final), en una o dos líneas.

## Formato
- Campos: `id, t, d (normal|difícil), q, o (3), c (0-2), o4, que, porque, ojo, rec, f, tq, ta, src`; según el tipo,
  `cifra:1`, `ex:1`, `int:1`, `apl:1`, `ded:1`, `dib:1`+`img` (SVG propio), `errata:true`.
- `src` = {"m": nombre exacto del manual en /tmp/temario sin .txt, "p": [páginas «=== Página N del PDF ===»]}.
  `t` y el formato de `f`: copiar los de las preguntas ya hechas de ese manual (vienen en el encargo).
- Explicación en bloques: `que` (qué es) · `porque` (la CAUSA REAL, el mecanismo; no repetir la norma; si el motivo no
  está en el manual, contarlo comprobado y decirlo en `ojo`) · `ojo` (trampa o confusión típica, ligada a la pregunta) ·
  `rec` (truco para recordar). Lenguaje sencillo, `<mark>` en los datos clave. Nunca nombrar una opción por su letra.
- `tq`/`ta`: tarjeta, lo más corta posible. Glosario del lote: términos nuevos (t, a, d, tema, f, solo).
- Tema 22 (Agua fría): sin `img` ni `dib`.
- Validar: `python3 scripts/reglas.py <fichero>` → 0 errores (tarda ~2 min; lánzalo con timeout 600000).

## Qué se pregunta
- Solo lo que entra en el tema según las bases y está en su página del manual. Comprobar cada respuesta en el manual,
  nada de memoria.
- Cada dato concreto es una pregunta (definición, componente, cifra, rango, prohibición, porqué, función). De una página
  salen 10 o más. Un párrafo puede dar varias si cada una pregunta algo distinto. Nada de relleno ni obviedades.
- «Ya preguntado» = SOLO el dato objeto de una pregunta (su `tq` → `ta`). Lo que sale en explicaciones o distractores
  sigue libre.
- No preguntar números de artículo o anexo (sí como contexto en el enunciado). Excepciones: Constitución (sí el número),
  normas UNE/EN (sí el número).
- Si el manual ordena algo en fases o pasos y la maquetación no deja claro a qué fase pertenece un dato (decálogo
  prehospitalario, 1739), no preguntar «¿en qué fase…?».
- Las notas al pie y excepciones de las tablas (uso hospitalario en la tabla 4.1 del DB-SI, 1945) dan muy buenas
  difíciles: el revisor cayó en la regla general. Citar la nota en `ojo`.
- No preguntar: texto cortado o ilegible, tablas aplanadas cuya columna no sea segura, etiquetas de esquema sin
  definición en el texto, contradicciones internas del manual, erratas con dos respuestas defendibles.
- Edificaciones I-III y Estabilización (datos mal en el manual): contrastar cada dato con fuentes fiables (WebSearch +
  leer la página); si no se puede, no hay pregunta. Errata del temario: correcta = dato real, `errata:true`, `ojo` empieza
  por «Errata del temario:» (qué pone, por qué está mal, el tribunal podría copiarlo), y ficha en la lista `erratas`
  (`t`, `tema`, `m`, `dice`, `real`…; `dice` en una frase).
- Si un dato cambia según vehículo, modelo, equipo o norma: el enunciado dice cuál, y los distractores son los valores
  reales de los otros (no cifras inventadas).
- Si la respuesta depende de una regla específica que matiza la general de otro tema, el enunciado deja claro el
  contexto («según el manual de…» o la escena). Ninguna falsa puede ser verdadera según otro tema.

## Estilo: que solo la acierte quien ha estudiado
- 3 opciones cortas, de una línea, misma forma y longitud (máx. ~30 % de diferencia). Enunciado conciso, sin faltas.
- Distractores con parte de verdad: datos reales del temario cambiados de sitio (otra cifra, otro caso, otro órgano del
  mismo apartado), o media frase cierta + media falsa. Prueba: si quien NO ha leído el tema descarta una por lógica, no vale.
- Prohibido:
  1. opción absurda, peligrosa a la vista o de sentido común (taponar, «para acabar antes», «no hacer nada»);
  2. absolutos («solo», «siempre», «nunca») solo en las falsas;
  3. correcta más larga, la única con porqué o la única con matiz («aunque…», «salvo que…»): o las tres o ninguna;
  4. enunciado que regala la respuesta o narra la solución (sigla que la contiene, palabra de la respuesta, «comprueba
     que la lubricación funciona»): describir solo el síntoma o la escena;
  5. «¿Cuál NO es…?» con una inventada que suena rara: la que NO es, real en otra parte del temario;
  6. cultura general de colegio sin trampa del manual;
  7. pares opuestos que delatan el eje (sobre/bajo, izquierda/derecha): tres valores de la misma escala;
  8. término raro del manual solo en la correcta (en ninguna o en todas); si la descripción delata, opciones solo nombres;
  9. la correcta como la del medio o la que comparte elementos con las otras dos.
- Buscar la trampa buena: la opción que «suena» correcta por la palabra y la verdad está en otra (modelo: absorber calor
  al cambiar de estado → Compresión / Absorción / **Ambas**).
- Sin forzar: si el dato no da para más, se queda fácil pero bien hecha; nunca rara ni con dos respuestas defendibles.
- AUTOCOMPROBACIÓN antes de entregar (obligatoria): tapar los enunciados, mirar solo las tres opciones y reescribir toda
  la que se adivine. Después, `python3 scripts/sesgos.py <fichero>`: corrige lo que señale (correcta >30 % más larga,
  matiz solo en la correcta, cifra correcta = valor del medio) y vigila que la correcta no sea casi siempre la de longitud
  intermedia (ideal ~33 %).
- Cifras: que la correcta sea a veces la mayor y a veces la menor de las tres (no siempre la del medio), con distractores
  sacados de otras cifras reales del mismo apartado.

## Tipos y proporción (por cada 40)
- ~28 normales (mitad `cifra`, mitad concepto) · 5-6 de aplicación (`apl`: concepto reconocido en una escena, límite
  físico, «no se exige nada», escenario de un tema con respuesta en otro) · 3-4 difíciles · 2 `ex` · 2 `int` · 1 `dib`.
- `d: difícil` SOLO si obliga a razonar: concepto aplicado a un caso raro, supuesto con una opción tentadora que falla
  por un detalle, cálculo con trampa. Recordar un dato raro, definiciones intercambiadas o «Ambas» = `normal`.
- `ex` (estilo examen real): cita la norma o el manual en el enunciado, opciones casi idénticas que cambian una palabra o
  cifra, supuestos con datos concretos, tablas del CTE, ordenar pasos, «señale la incorrecta», designaciones UNE.

## Deducir (`ded:1`, `apl:1`; solo las 6 de la tanda 1, de 6 temas técnicos distintos)
La respuesta no está escrita en el manual para ese caso: se deduce de un principio, límite o ámbito que sí está (en `src`).
1. La tentadora es una medida «reforzada» o prudente que falla (dos bombas en serie, más filtros, más diámetro, un
   magnetotérmico más sensible, agua «por precaución», una exigencia real de otro apartado).
2. Un límite físico, químico o normativo del manual la anula; la correcta lo respeta y suele sonar menos protectora.
3. Enunciado corto, solo la escena, sin nombrar el principio ni copiar la frase clave.
4. Si buscando en el manual las palabras del caso sale la respuesta, no vale.
5. Las tres opciones son medidas profesionales reales con su porqué técnico plausible, misma forma y longitud.
6. Explicación: qué dice el manual → paso a paso → por qué falla la reforzada.
- Aceptadas por el usuario: colector con 16 % de O₂ (dos filtros clase 3 no sirven, ERA) · 22 plantas a 6 bar (más
  diámetro no da presión, grupo de presión) · derrame X423 con lluvia (cubrir, nada de agua) · caldera de carbón
  sobrecalentada (mantener la bomba) · 250 ppm de CO (el ABEK no retiene CO) · red mallada (cerrar también el otro lado).
- La correcta NO puede ser lo que haría cualquiera con sentido común (refrigerar una bombona que se calienta, un foco
  por alargadera): eso es el patrón rechazado de la regleta. La correcta debe sonar MENOS protectora o menos obvia que
  la tentadora; si al leer la escena ya se intuye la solución, la escena no vale (el 10/12 el revisor adivinó 3 de las 6).
- Las falsas no pueden fallar por física evidente («ensanchar el pasillo» para un problema de longitud, «una alargadera
  más larga disipa más»): deben ser la medida que propondría alguien que conoce el tema a medias.
- 10/12, usuario: aceptadas las 6 del 9/12 (paneles FV en tensión aunque se corte todo, vaso de expansión sin gas,
  cabo de sujeción con anclaje a ras de suelo, aproximación lateral a cisterna de GLP, orejeras con comunicación,
  generador del airbag con gas a presión), 1749 (plasma en inoxidable), 1750 (K1 con amoníaco), 1751 y 1752.
  Rechazadas por sencillas: 1753 (soltar solo el neutro) y 1754 (refrigerar la bombona).
- Rechazadas: «no se exigen BIE» en viviendas, diferencial frente a PIA, comparar factores de caída, regleta quemada →
  rehacer la conexión (el arreglo obvio que haría cualquiera: la trampa debe hacer dudar al que sabe).

## Lecciones aprendidas (la tarea añade aquí las nuevas, con fecha y id, en 1-2 líneas)
- 9/12: en las de deducir, falsas con detalle técnico como la correcta, nunca absolutos ni «no pasa nada».
- 10/12: caso 246 (animal en terraza: el manual de rescate manda ir asegurado aunque haya barandilla): contexto en el
  enunciado cuando una regla específica contradice la general; el «Ojo» nombra las dos reglas.
- 10/12: caso 223 (cabestrante: COBO 5.400 kg frente a BUP 6.800 kg): nombrar el vehículo; distractores = valores reales.
- 10/12: verbos precisos del manual («se desconectan los fusibles», no «saltan», 1713).
- 10/12 noche: el revisor adivinó 15 de 223. Matiz solo en la correcta (1767, 1833, 1868); falsas peligrosas en sanitario
  (1725, 1735); tabla 2.1 del DB-SI aplanada (1933); etiqueta de esquema sin definición (1853); supuesto que junta dos
  casos del manual con respuestas distintas (1850).
