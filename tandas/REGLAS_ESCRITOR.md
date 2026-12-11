# Reglas del escritor

Lo único que necesita quien escribe o revisa preguntas (resumen vivo de CRITERIOS.md; si algo choca con CRITERIOS.md o
con las notas del proyecto, mandan ellos).

**Cómo se mantiene (usuario, 10/12/2026): sin capas.** Lo que se aprenda cada noche se INTEGRA en la regla a la que
pertenece: se reescribe esa regla, se fusiona con otra parecida o se cambia el ejemplo por uno mejor. No hay lista de
lecciones ni fechas; los ejemplos llevan solo el id. Si una regla queda obsoleta, se borra. El fichero debe seguir
cabiendo en unas 100 líneas y leerse de corrido.

## 1. Formato
- Campos: `id, t, d (normal|difícil), q, o (3), c (0-2), o4, que, porque, ojo, rec, f, tq, ta, src`; según el tipo,
  `cifra:1`, `ex:1`, `int:1`, `apl:1`, `ded:1`, `dib:1`+`img` (SVG propio), `errata:true`. Tema 22: sin `img` ni `dib`.
- `src` = {"m": nombre exacto del manual en /tmp/temario sin .txt, "p": [páginas «=== Página N del PDF ===»]}.
  `t` y el formato de `f`, como en las preguntas ya hechas de ese manual (vienen en el encargo).
- Explicación: `que` (qué es) · `porque` (la causa real o el mecanismo, no la norma repetida; si no está en el manual, se
  cuenta comprobado y se dice en `ojo`) · `ojo` (la confusión típica de esta pregunta; si distingue una regla general de
  un caso particular, nombra las dos y cuándo vale cada una) · `rec` (truco para recordar). Nunca nombrar una opción
  por su letra.
- Que se entienda de un vistazo (usuario: «explicación demasiado larga, más simple o visual», 1595): cada bloque en 1-2
  frases cortas (≤ 35 palabras); los razonamientos, en pasos con flechas (anclaje en el suelo → más de 3 m de caída →
  llega al suelo) y no en párrafos; varios casos o excepciones, uno por línea con `<br>• ` (37). Si la regla tiene
  excepciones, se ponen TODAS, no solo algunas (37: faltaba la de 50 personas con evacuación ascendente > 2 m).
- Resaltado en dos colores: `<mark>` para la cifra o el dato y `<mark class="k">` (azul) para el caso o sujeto al que va
  unido (<mark>500</mark>: <mark class="k">edificio de viviendas</mark>), para memorizar la pareja.
- `tq`/`ta`: tarjeta mínima. Glosario del lote: términos nuevos (t, a, d, tema, f, solo).
- Validar: `python3 scripts/reglas.py <fichero>` → 0 errores (tarda ~2 min: timeout 600000).

## 2. Qué dato se pregunta
- Solo lo que entra en el tema según las bases y está en su página. Cada respuesta se comprueba en el manual.
- Cada dato concreto es una pregunta (definición, componente, cifra, rango, prohibición, porqué, función): de una página
  salen 10 o más, cada una de algo distinto. Nada de relleno ni obviedades.
- «Ya preguntado» = solo el dato objeto de una pregunta (`tq` → `ta`); lo de explicaciones y distractores sigue libre.
- El encargo trae, del grafo del temario, los conceptos de tus páginas que ninguna pregunta toca (empieza por ellos) y
  sus enlaces con otros temas: úsalos para preguntas que mezclen conceptos (escena de un tema, clave en otro), para
  distinguir los que se confunden (diferencial / PIA, ABC / ABCDE, captador solar / panel fotovoltaico) y para el `ojo`.
  El grafo orienta; el dato se saca siempre de la página.
- Sin números de artículo o anexo como respuesta (sí como contexto). Excepciones: Constitución y normas UNE/EN.
- Usar los verbos y términos exactos del manual («se desconectan los fusibles», no «saltan»: 1713).
- Buen filón de difíciles: notas al pie y excepciones de tablas (uso hospitalario en la tabla 4.1 del DB-SI, 1945);
  citar la nota en `ojo`.
- Las tablas y recuadros son datos de primera (el examen pregunta lecturas de tablas): el encargo trae cada página con
  tabla también «CON COLUMNAS», y las páginas que son imagen se miran con Read sobre el PDF. Úsalas para saber a qué fila
  y columna va cada valor (tabla 2.1 del DB-SI: el amoniaco, riesgo medio).
- No se pregunta: texto cortado o ilegible; un valor de tabla cuya columna no quede clara ni con la versión con columnas;
  etiquetas de esquema sin definición en el texto (1853); en qué fase o paso va un dato si la maquetación no lo deja
  claro (1739); contradicciones internas del manual; erratas con dos respuestas defendibles.
- Edificaciones I-III y Estabilización: cada dato se contrasta con fuentes fiables (WebSearch + leer la página); sin
  contraste, no hay pregunta. Errata del temario: correcta = dato real, `errata:true`, `ojo` empieza por «Errata del
  temario:» (qué pone, por qué está mal, el tribunal podría copiarlo) y ficha en `erratas` (`t`, `tema`, `m`, `dice`,
  `real`…; `dice` en una frase).

## 3. Enunciado
- Lenguaje humano, como lo preguntaría en voz alta un buen profesor: primero de qué se habla y luego la pregunta, con
  palabras corrientes y frases cortas («El cloro en forma de gas, ¿cuántas veces pesa más que el aire?», no «¿Cuántas veces
  más pesado que el aire es el cloro gaseoso?»: 1966). Sin faltas. Describe solo la escena o el síntoma: nunca narra la
  solución ni contiene la palabra o la sigla de la respuesta.
- Sin «según el manual» de relleno (usuario: «queda muy artificial»): el contexto lo da la escena o la norma con su
  nombre (NFPA 921, CTE DB-SI, UNE-EN…); en un cálculo, el enunciado da los datos. Se mantiene solo cuando hace falta
  saber de qué manual es, porque el dato cambia según la fuente (RCP 110-120 en el manual de SVB, 100-120 en el ERC): entonces
  se nombra el manual («según el manual de soporte vital básico»). Si el dato del manual es simplemente erróneo, no se
  pregunta (o va como errata).
- Si el dato cambia según vehículo, modelo, equipo o norma, dice cuál (cabestrante COBO 5.400 kg frente a BUP 6.800 kg: 223).
- Si la respuesta depende de una regla específica que contradice la general de otro tema, la escena deja claro el
  contexto (rescate de un animal en una terraza con barandilla, 246).
- No junta dos casos del manual que tienen respuestas distintas (sin red urbana / red separativa prevista: 1850).

## 4. Opciones: que solo acierte quien ha estudiado
- Tres opciones cortas, de una línea, con la misma forma y longitud (máximo ~30 % de diferencia).
- Cada falsa es un dato real cambiado de sitio (otra cifra, otro caso, otro órgano del mismo apartado; si el dato varía
  por vehículo o equipo, los valores reales de los otros) o media frase cierta + media falsa. Ninguna puede ser verdad
  según otro tema. Prueba: si quien no ha leído el tema descarta una por lógica, no vale.
- Lo que delata la correcta (prohibido):
  - opción absurda, peligrosa a la vista o de sentido común (taponar, provocar el vómito con lejía: 1725, 1735);
  - absolutos («solo», «siempre», «nunca») solo en las falsas;
  - correcta más larga, la única con porqué o la única con matiz («aunque…», «salvo que…»: 1767, 1833); o las tres o ninguna;
  - «¿Cuál NO es…?» con una inventada que suena rara: la que NO es, real en otra parte del temario;
  - pares opuestos que delatan el eje (sobre/bajo): tres valores de la misma escala;
  - término raro del manual solo en la correcta; si la descripción delata, opciones que sean solo nombres;
  - correcta que comparte elementos con las otras dos o que es siempre la intermedia (en longitud o, en las de cifras,
    en valor: que a veces sea la mayor y a veces la menor);
  - cultura general de colegio sin trampa del manual.
- La trampa buena: la opción que «suena» correcta por la palabra y la verdad está en otra (absorber calor al cambiar de
  estado → Compresión / Absorción / **Ambas**).
- Sin forzar: si el dato no da para más, queda fácil pero bien hecha; nunca rara ni con dos respuestas defendibles.
- AUTOCOMPROBACIÓN antes de entregar: tapar los enunciados y reescribir toda la que se adivine solo con las opciones;
  después, `python3 scripts/sesgos.py <fichero>` y corregir lo que señale (correcta intermedia ideal ~33 %).

## 5. Tipos y proporción (por cada 40)
- ~28 normales (mitad `cifra`, mitad concepto) · 5-6 `apl` (concepto reconocido en una escena, límite físico, «no se
  exige nada», escenario de un tema con respuesta en otro) · 3-4 difíciles · 2 `ex` · 2 `int` · 1 `dib`.
- `difícil` solo si obliga a razonar: concepto aplicado a un caso raro, supuesto con una tentadora que falla por un
  detalle, cálculo con trampa. Recordar un dato raro, definiciones intercambiadas o «Ambas» = `normal`.
- `ex`: cita la norma o el manual, opciones casi idénticas que cambian una palabra o cifra, supuestos con datos, tablas
  del CTE, ordenar pasos, «señale la incorrecta», designaciones UNE.

## 6. Deducir (`ded:1`, `apl:1`; solo las 6 de la tanda 1, de 6 temas técnicos distintos)
La respuesta no está escrita en el manual para ese caso: se deduce de un principio, límite o ámbito que sí está (`src`).
Para buscar el caso, usar el grafo del temario (`/tmp/temario/grafo.json`, ver `python3 scripts/grafo.py`): sus enlaces
entre manuales `principio_aplicado`, `riesgo_en_intervencion` y `se_confunde_con` dan escenas de un tema con la clave en
otro (`graphify explain "<concepto>"`, `graphify path "<A>" "<B>"`). El dato se comprueba siempre en la página del manual.
1. La tentadora es una medida «reforzada» o prudente que falla (dos bombas en serie, más filtros, más diámetro, agua
   «por precaución», una exigencia real de otro apartado), y un límite del manual la anula.
2. La correcta no es lo que haría cualquiera con sentido común: suena menos protectora o menos obvia que la tentadora.
   Si al leer la escena se intuye la solución, la escena no vale.
3. Las falsas son lo que propondría quien sabe el tema a medias, con su porqué técnico plausible y la misma forma que
   la correcta; nunca absolutos, «no pasa nada» ni fallos de física evidente («ensanchar el pasillo» si el problema es
   la longitud).
4. Enunciado corto, solo la escena; si buscando en el manual las palabras del caso sale la respuesta, no vale.
5. Explicación corta: qué dice el manual → pasos con flechas → por qué falla la tentadora (una línea cada cosa).
- Aceptadas por el usuario (así sí): colector con 16 % de O₂ (filtros no, ERA) · 22 plantas a 6 bar (grupo de presión,
  no más diámetro) · X423 con lluvia (cubrir) · caldera de carbón sobrecalentada (mantener la bomba) · 250 ppm de CO
  (ABEK no retiene CO) · red mallada (cerrar el otro lado) · 1593 paneles FV en tensión aunque se corte todo · 1594 vaso
  de expansión sin gas · 1595 cabo de sujeción con anclaje a ras de suelo · 1596 aproximación lateral a cisterna de
  GLP · 1597 orejeras con comunicación · 1598 generador del airbag con gas · 1749 plasma en inoxidable · 1750 K1 con
  amoníaco (la clase solo da duración) · 1751 y 1752 (válidas, pero por el límite de lo obvio).
- Rechazadas (así no): la solución obvia que haría cualquiera (regleta quemada → rehacer la conexión; 1753 soltar solo
  el neutro; 1754 refrigerar la bombona) · «no se exigen BIE» en viviendas · diferencial frente a PIA · comparar
  factores de caída.
