# Reglas del escritor

Lo único que necesita quien escribe o revisa preguntas (resumen vivo de CRITERIOS.md; si algo choca con CRITERIOS.md o
con las notas del proyecto, mandan ellos).

**Cómo se mantiene (usuario, 10/12/2026): sin capas.** Lo aprendido cada noche se INTEGRA en su regla: se reescribe,
se fusiona con otra parecida o se cambia el ejemplo por uno mejor. Sin lista de lecciones ni fechas; los ejemplos llevan
solo el id. Lo obsoleto se borra. Debe caber en unas 100 líneas y leerse de corrido.

## 1. Formato
- Campos: `id, t, d (normal|difícil), q, o (3), c (0-2), o4, que, porque, ojo, rec, f, tq, ta, src`; según el tipo,
  `cifra:1`, `ex:1`, `int:1`, `apl:1`, `ded:1`, `dib:1`+`img` (SVG propio), `errata:true`. Tema 22: sin `img` ni `dib`.
- `src` = {"m": nombre exacto del manual en /tmp/temario sin .txt, "p": [páginas «=== Página N del PDF ===»]}; `t` y
  `f`, como en las ya hechas del manual (en el encargo). `tq`/`ta`: tarjeta mínima. Glosario del lote: términos nuevos
  (t, a, d, tema, f, solo). Validar: `python3 scripts/reglas.py <fichero>` → 0 errores (~2 min: timeout 600000).
- Explicación: `que` (qué es) · `porque` (causa real o mecanismo, no la norma repetida; si no está en el manual, se
  cuenta comprobado y se dice en `ojo`) · `ojo` (la confusión típica; si distingue regla general y caso particular,
  nombra las dos y cuándo vale cada una) · `rec` (truco para recordar). Nunca nombrar una opción por su letra.
- Cuanto más difícil, mejor explicación (usuario: «una pregunta difícil sin una buena explicación no sirve para nada»):
  paso a paso completo y por qué falla cada falsa, en palabras sencillas.
- De un vistazo (usuario: «explicación demasiado larga, más simple o visual», 1595): bloques de 1-2 frases (≤ 35
  palabras); pasos con flechas, no párrafos (anclaje en el suelo → más de 3 m de caída → llega al suelo); varios casos,
  uno por línea con `<br>• `; TODAS las excepciones (37: faltaba la de 50 personas con evacuación ascendente > 2 m).
- Cálculos (el opositor medio los ve como «algo científico»): receta en palabras y proporciones antes que fórmula
  («cada gramo de aluminio pide 0,214 cal por grado → 2.000 g → 428 cal/grado → 50 grados → unas 21.400 cal»), números
  redondos y truco en `rec` para descartar estimando (1982). Fórmula para aplicar, no memorizar: en el enunciado.
  Solo cuentas de una o dos operaciones sencillas: si hace falta una fórmula de varios pasos (Kawagoe, ecuación de línea
  con desnivel), se pregunta el concepto sin números (2105: «más hueco = más fuego») o no se hace (2107).
- Resaltado: `<mark>` la cifra o dato, `<mark class="k">` (azul) el caso o sujeto al que va unido, para memorizar la
  pareja (<mark>500</mark>: <mark class="k">edificio de viviendas</mark>).

## 2. Qué dato se pregunta
- Solo lo que entra en el tema según las bases y está en su página, comprobado en el manual. Cada dato concreto
  (definición, componente, cifra, rango, prohibición, porqué, función) es una pregunta: 10 o más por página, cada una
  de algo distinto; sin relleno ni obviedades. Artículo o anexo nunca como respuesta (sí como contexto), salvo
  Constitución y UNE/EN. Verbos y términos exactos del manual («se desconectan los fusibles», no «saltan»: 1713).
- «Ya preguntado» = solo el dato objeto de una pregunta (`tq` → `ta`); lo de explicaciones y distractores sigue libre.
- El encargo trae del grafo los conceptos de tus páginas sin pregunta (empieza por ellos) y sus enlaces con otros temas:
  para mezclar conceptos (escena de un tema, clave en otro), distinguir los que se confunden (diferencial / PIA,
  ABC / ABCDE, captador solar / panel fotovoltaico) y para el `ojo`. El grafo orienta; el dato sale de la página.
- Tablas y recuadros, datos de primera (el examen pregunta lecturas de tablas): vienen también «CON COLUMNAS» y las
  páginas-imagen se miran con Read sobre el PDF, para ubicar fila y columna (tabla 2.1 DB-SI: amoniaco, riesgo medio).
  Filón de difíciles: notas al pie y excepciones (uso hospitalario, tabla 4.1 DB-SI, 1945), citando la nota en `ojo`.
- Tablas largas de valores (pendientes por tipo de teja, rangos de inflamabilidad, temperaturas de inflamación…): nadie se
  las aprende enteras y preguntar fila a fila es engordar el banco con basura (usuario). Solo las 2 primeras filas, las
  sustancias o casos más famosos (gasolina) y los que un tribunal de bomberos preguntaría (gas natural, butano, propano,
  CO). La explicación compara esos valores entre sí («la gasolina arde con mucho menos que el gas natural: 1,5 % frente
  a 5 %»), no solo da la cifra.
- No se pregunta: texto cortado o ilegible; columna de tabla dudosa aun «CON COLUMNAS»; etiquetas de esquema sin definir
  (1853); fase o paso dudoso por maquetación (1739); contradicciones internas; erratas con dos respuestas defendibles.
- Edificaciones I-III y Estabilización: cada dato, contrastado con fuentes fiables (WebSearch + leer la página), o
  fuera. Errata del temario: correcta = dato real, `errata:true`, `ojo` empieza por «Errata del temario:» (qué pone,
  por qué está mal, el tribunal podría copiarlo); ficha en `erratas` (`t`, `tema`, `m`, `dice` en una frase, `real`…).

## 3. Enunciado
- Como lo diría en voz alta un buen profesor: primero de qué se habla, luego la pregunta, palabras corrientes y frases
  cortas («El cloro en forma de gas, ¿cuántas veces pesa más que el aire?», no «¿Cuántas veces más pesado que el aire
  es el cloro gaseoso?»: 1966). Sin faltas. Solo escena o síntoma: ni narra la solución ni lleva su palabra o sigla.
- Sin «según el manual» de relleno (usuario: «queda muy artificial»): contexto por la escena o la norma con su nombre
  (NFPA 921, CTE DB-SI, UNE-EN…); en un cálculo, los datos. El manual se nombra solo si el dato cambia según la fuente
  (RCP 110-120 en SVB, 100-120 en ERC: «según el manual de soporte vital básico»); si es erróneo, fuera o errata.
- Dato que cambia según vehículo, modelo, equipo o norma: dice cuál (cabestrante COBO 5.400 kg / BUP 6.800 kg: 223).
  Regla específica que contradice la general de otro tema: la escena deja claro el contexto (animal en una terraza con
  barandilla, 246). No junta dos casos con respuestas distintas (sin red urbana / red separativa prevista: 1850).
- Cada dato de la escena se entiende para qué está, sin cifras inventadas que parezcan del temario: si una medida no
  sale del manual, la escena la hace evidente y la explicación dice cómo se usa (1595: «a 3 m de la acera» y «anclaje
  a ras de suelo» liaban; mejor «el único anclaje está a la altura de tus pies y debajo hay poca altura»).

- Se entiende sin saber ya el tema (usuario: «si a mí me parece liosa, a los demás aún más»): nada de jerga de oficio
  sin explicar en el enunciado («hoja exterior», «canto del forjado», «arranque de la fábrica», «junta estanca»). Si
  hace falta el término, va con su explicación corta («el borde del forjado, la cara que se ve en fachada»).
- Se pregunta lo que significa algo o para qué sirve, no la maquetación de una tabla («¿qué subparámetro no aparece
  nunca?», «¿con qué subíndice aparece la clase E?») ni detalles de obra que no enseñan nada al bombero, ni
  nomenclaturas antiguas ya sustituidas (clases EF/PF/RF frente a R/E/I: 2121).
- Temas ya difíciles (Edificaciones, Estabilización): solo lo esencial y útil en una intervención, en lenguaje llano.

## 4. Opciones: que solo acierte quien ha estudiado
- Tres, cortas, de una línea, misma forma y longitud (≤ ~30 % de diferencia). Cada falsa, un dato real cambiado de sitio
  (otra cifra, caso u órgano del mismo apartado; si varía por vehículo o equipo, los reales de los otros) o media frase
  cierta + media falsa; ninguna verdad según otro tema. Si sin leer el tema se descarta una por lógica, no vale.
- Con varios nombres o poco conocido: el más común (o los dos: «interruptor crepuscular o fotoeléctrico»), nunca el
  más raro como trampa; la explicación da los otros nombres y dice qué es cada falsa.
- Prohibido (delata la correcta): opción absurda, peligrosa a la vista o de sentido común (taponar, provocar el vómito
  con lejía: 1725, 1735) · absolutos («solo», «siempre», «nunca») solo en las falsas · correcta más larga o única con
  porqué o matiz («aunque…», «salvo que…»: 1767, 1833; o las tres o ninguna) · correcta que comparte elementos con las
  otras dos o siempre intermedia en longitud o valor (a veces la mayor, a veces la menor) · «¿Cuál NO es…?» con una
  inventada rara (la que NO es, real en otro tema) · pares opuestos que delatan el eje (sobre/bajo: tres de la escala; dos falsas con el mismo arranque y la correcta
  con otro, «permanente / permanente / reversible»: 2797, mejor 2-1 con la correcta en el par) ·
  término raro del manual solo en la correcta (si la descripción delata, solo nombres) · cultura de colegio sin trampa.
- Trampa buena: la que «suena» bien por la palabra, con la verdad en otra (absorber calor al cambiar de estado →
  Compresión / Absorción / **Ambas**). Sin forzar: si no da más, fácil y bien hecha; nunca rara ni con dos defendibles.
- AUTOCOMPROBACIÓN antes de entregar: tapar los enunciados y reescribir la que se adivine solo con las opciones; luego
  `python3 scripts/sesgos.py <fichero>` y corregir lo que señale (correcta intermedia ideal ~33 %).

## 5. Tipos y proporción (por cada 40)
- ~28 normales (mitad `cifra`, mitad concepto) · 5-6 `apl` (concepto reconocido en una escena, límite físico, «no se
  exige nada», escenario de un tema con respuesta en otro) · 3-4 difíciles · 2 `ex` · 2 `int` · 1 `dib`.
- `difícil` solo si obliga a razonar: concepto aplicado a un caso raro, supuesto con una tentadora que falla por un
  detalle, cálculo con trampa. Recordar un dato raro, definiciones intercambiadas o «Ambas» = `normal`.
- `ex`: cita la norma o el manual, opciones casi idénticas que cambian una palabra o cifra, supuestos con datos,
  tablas del CTE, ordenar pasos, «señale la incorrecta», designaciones UNE.

## 6. Deducir (`ded:1`, `apl:1`; solo las 6 de la tanda 1, de 6 temas técnicos distintos)
La respuesta no está escrita para ese caso: se deduce de un principio, límite o ámbito del manual (`src`). El caso sale
del grafo (`/tmp/temario/grafo.json`, `python3 scripts/grafo.py`): `principio_aplicado`, `riesgo_en_intervencion` y
`se_confunde_con` = escena de un tema, clave en otro (`graphify explain "<concepto>"`, `graphify path "<A>" "<B>"`).
1. Tentadora: medida «reforzada» o prudente (dos bombas en serie, más filtros, más diámetro, agua «por precaución»,
   una exigencia real de otro apartado) que un límite del manual anula.
2. La correcta no es la de sentido común: suena menos protectora u obvia que la tentadora. Si se intuye, no vale.
3. Falsas: lo que propondría quien sabe el tema a medias, con porqué técnico plausible y la forma de la correcta;
   nunca absolutos, «no pasa nada» ni física evidente («ensanchar el pasillo» si el problema es la longitud).
4. Enunciado corto, solo la escena; si buscando en el manual las palabras del caso sale la respuesta, no vale.
5. Explicación corta: qué dice el manual → pasos con flechas → por qué falla la tentadora (una línea cada cosa).
- Así sí (usuario): colector con 16 % de O₂ (filtros no, ERA) · 22 plantas a 6 bar (grupo de presión, no más diámetro) ·
  X423 con lluvia (cubrir) · caldera de carbón sobrecalentada (mantener la bomba) · 250 ppm de CO (ABEK no lo retiene) ·
  red mallada (cerrar el otro lado) · 1593 paneles FV en tensión aunque se corte todo · 1594 vaso de expansión sin gas ·
  1595 cabo de sujeción con anclaje a ras de suelo · 1596 aproximación lateral a cisterna de GLP · 1597 orejeras con
  comunicación · 1598 generador del airbag con gas · 1749 plasma en inoxidable · 1750 K1 con amoníaco (la clase solo da
  duración) · 1751 y 1752 (válidas, pero por el límite de lo obvio).
- Así no: la solución obvia (regleta quemada → rehacer la conexión; 1753 soltar solo el neutro; 1754 refrigerar
  la bombona) · «no se exigen BIE» en viviendas · diferencial frente a PIA · comparar factores de caída.
