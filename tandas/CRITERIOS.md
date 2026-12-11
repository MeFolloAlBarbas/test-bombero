# Tandas nocturnas de preguntas: criterios y método

Este fichero es la referencia para las tareas programadas que generan preguntas cada noche
(y para cualquier conversación que haga una tanda). Copia de los criterios de las notas del
proyecto (`claude/entrenamiento-tests.md`); si hay contradicción, mandan las notas del proyecto.

**Desde el 11/12/2026 (usuario): una oleada de unas 500 preguntas por noche** (`por_noche`), en ~12 tandas de 40 en paralelo, hasta agotar el temario.
**Escritores y revisores leen solo `tandas/REGLAS_ESCRITOR.md`** (resumen de este fichero en ~90 líneas; usuario, 10/12/2026:
optimizar el uso sin bajar número ni calidad). Lo aprendido cada noche se integra allí, reescribiendo la regla que
toque (sin listas de lecciones ni capas); la sección «Lecciones aprendidas» de abajo ya no se amplía. Este fichero queda como
referencia completa e historia; la tarea nocturna no necesita leerlo entero.

## Regla de oro (usuario, 25/11/2026)
- **Una pregunta que ya le ha salido a alguien no vuelve a salir nunca.** No se borra (se guarda para un futuro
  apartado de repaso de pasadas), pero el calendario no la vuelve a usar. Tampoco se cambia nunca un día de hoy o
  anterior en plan.json. `scripts/sin_repetir.py` lo comprueba al ampliar el calendario.

## Una sola tarea por noche, ~200 preguntas (usuario, 9-10/12/2026)
- Desde el 9/12 hay UNA tarea nocturna (22:01) que hace lo que antes hacían las 5: donde este fichero diga «tarea 1»,
  «tarea 5», «las tareas 2 a 5» o «5 tareas», se refiere a ella. Objetivo: **unas 200 preguntas por noche**
  (`por_noche`; usuario, 10/12/2026), en 5 tandas de ~40 (`por_tarea`), cada tanda de un manual distinto, generadas a la vez por subagentes
  (cada una en su propio fichero; la tarea las junta en el lote).
- **Mejora continua (usuario, 9/12):** cada noche aplica todo lo aprendido a las preguntas NUEVAS. Las ya publicadas no se
  rehacen por una mejora de criterio (solo se corrige un error de verdad). Lo que se aprenda en una noche se apunta en
  «Lecciones aprendidas» (abajo) para que la siguiente lo haga bien a la primera.

## Lecciones aprendidas (se amplía cada noche; aplicarlas AL ESCRIBIR, no después)
- **9/12/2026 — el revisor acertó 31 de 102 mirando solo las opciones.** Fallos repetidos que hay que evitar al escribir:
  - En las de deducir, la correcta era la única con detalle técnico y las falsas eran absolutos o «no pasa nada» («sin red
    ni baterías ya no hay tensión», «ya no se puede activar»). Cada falsa debe ser una medida profesional real con su
    porqué técnico plausible, de la misma forma y longitud que la correcta (p. ej. «cambiar la válvula de seguridad porque
    su asiento ya no cierra» frente a «el vaso de expansión se ha quedado sin gas»).
  - Enunciados que narran la solución («se quita las orejeras para oír la emisora», «comprueba que la lubricación
    funciona», «se pavimentó hace poco, sin raíces rotas»): describir solo el síntoma o la escena.
  - Pares opuestos que delatan el eje («sobre la lesión / bajo la lesión»): las tres opciones en la misma escala (uno /
    dos / tres forjados; cuarto / tercio / mitad de la altura).
  - Término raro del manual solo en la correcta («hienda»): en ninguna o en todas.
  - Opción descartable por seguridad o sentido común («espadín hacia delante», «decide el compañero que vigila»).
  - Cuando la descripción delataría la respuesta, opciones que sean solo nombres (el codal / la aguja / el jabalcón).
- **10/12/2026 — enseñar, no liar (usuario: «queremos enseñar, no liar, mientras ayudamos a distinguir conceptos que
  pueden ir juntos»).** Caso: pregunta 246 (rescate de un animal en una terraza). Un opositor la discutió con la regla
  general de Trabajos en altura (la barandilla, protección colectiva, hace innecesario el anticaídas), mientras que el
  manual de rescate de animales manda ir siempre asegurado, aunque haya barandilla. La 246 NO se cambia (decisión del
  usuario), pero en las nuevas:
  - Si la respuesta depende de una regla específica que matiza o contradice la regla general de otro tema, el enunciado
    deja claro el contexto (la escena o «según el manual de…») para que la correcta no parezca falsa a quien sabe la
    regla general.
  - Ninguna opción falsa puede ser verdadera según otro tema del temario sin que el enunciado lo descarte.
  - Sí se buscan preguntas que ayuden a distinguir conceptos que van juntos (regla general frente a caso particular,
    términos parecidos), pero el «Ojo» nombra las dos reglas y dice cuándo vale cada una.
- **10/12/2026 — dato que cambia según el vehículo o el equipo: se nombra cuál (usuario, pregunta 223).** «El cabestrante
  eléctrico de los vehículos» da por hecho que todos tiran lo mismo, y no es así (COBO: 5.400 kg en la primera capa; BUP
  en propiedad: 6.800 kg). Cuando un dato varía entre vehículos, modelos, equipos o normas:
  - el enunciado dice a cuál se refiere (o al conjunto, si el dato es común a varios y se quiere preguntar así);
  - los distractores salen de los valores reales de los otros vehículos o equipos (6.800 kg de la BUP en propiedad),
    no de cifras inventadas (2.700, 9.000): así la pregunta enseña a distinguirlos y no deja dos respuestas defendibles.
- **10/12/2026 (noche) — el revisor adivinó 15 de 223 solo con las opciones** (mejor que el 9/12). Patrones nuevos:
  - Correcta con «aunque…» o «salvo que…» y falsas sin matiz (1767 apeo «auxiliar, aunque transmita cargas», 1868, 1833):
    si se usa el matiz, que lo lleven las tres opciones.
  - Supuestos sanitarios con falsas peligrosas a la vista (taponar o explorar la vagina, provocar el vómito con lejía: 1725,
    1735): las falsas, errores reales del temario (posición que comprime la cava, masaje uterino de otro cuadro).
  - Dato sacado de una tabla que sale aplanada en el texto (tabla 2.1 del DB-SI, 1933 amoniaco) o de una etiqueta de un
    esquema sin definición en el texto (1853 ventilación primaria): no se pregunta.
  - El manual da dos casos que encajan en el mismo supuesto (1850: sin red urbana → separativo, pero «red separativa
    prevista» → mixto): el enunciado no puede juntar las dos condiciones.
- **Autocomprobación de cada tanda antes de entregarla (obligatoria):** el autor tapa los enunciados, mira solo las tres
  opciones de cada pregunta y, si se adivina la correcta, la reescribe ya. Así el revisor Sonnet casi no encuentra nada y
  no hace falta una segunda vuelta.
- **Errata con dos respuestas defendibles → fuera** (1604, tabla 29 de Estabilización: el revisor siguió la tabla).
- **Texto del manual cortado o ilegible → ese dato no se pregunta**, aunque se sepa por fuera (1668, grafiosis).
- **Verbos precisos del manual**: «se desconectan los fusibles» al abrir la tapa, no «saltan» (1713).
- **Contradicción interna del manual** (Infraestructuras eléctricas, p. 31 del PDF frente a p. 5, potencia del
  transformador): no preguntar ese dato.
- **WebSearch puede devolver solo enlaces**: para contrastar Edificaciones/Estabilización abre las páginas con el agente
  web-fetch; si no se puede contrastar, no se hace la pregunta.
- **Al subir**, si `git pull --rebase` choca solo en ficheros de versión (index.html, monkey/*.js, version.txt): quedarse
  con los de origin, terminar el rebase, volver a ejecutar `scripts/version.sh` y hacer otro commit. Y tras el pull, si ha
  cambiado CRITERIOS.md o aprobar.py, releer lo cambiado: el usuario puede haber decidido algo esa misma noche (el 9/12 a
  las 22:28 decidió apartar deducir y erratas mientras la tarea ya corría; hubo que sacar las 6 de deducir de la web).

## Aprobación automática, salvo deducir y erratas (desde el 9/12/2026, noche)
- Usuario, 9/12/2026 (22:28): «quiero ver las preguntas de deducir y de erratas antes de que se suban, pero que se sigan
  haciendo preguntas mientras yo no las veo». Todas las demás entran solas cada noche, como siempre.
- **Se apartan solas** (`aprobar.py` lo hace sin opciones) en `tandas/revisar/AAAA-MM-DD.json`: las de deducir (`ded: 1`), las
  basadas en una errata del temario (**márcalas con `"errata": true`**) y cualquiera marcada `revisar` (úsalo solo si dudas
  de verdad; lo normal es corregirla o quitarla). Las fichas de la lista `"erratas"` del lote esperan con ellas.
- Mientras el usuario no las vea se siguen haciendo preguntas, también las 6 de deducir de cada noche: se acumulan en
  `tandas/revisar/`. No esperes ni pares por eso, y no cuentes las apartadas como «entradas» en el aviso: di cuántas hay
  esperando en total (`python3 scripts/revisar.py`, última línea).
- Las publica o descarta un chat con el usuario: `python3 scripts/revisar.py publicar 1401,1405` / `descartar 1402`
  (`publicar todas` para todas). Las tareas programadas NUNCA las publican ni las descartan.
- Lo demás se cuida igual que si nadie lo mirara: si dudas de un dato, de que se entienda o de que solo haya una respuesta
  defendible, corrígela o quítala; nunca se sube una pregunta dudosa.
- Pregunta basada en una errata: además de su bloque «Ojo» (ver «Temas delicados»), añade su ficha al lote en la lista
  `"erratas"` con el formato de `laboratorio.json` → `err` (`t`, `tema`, `m`, `dice`, `real`…; `dice` en una frase breve, sin
  copiar párrafos del manual). `aprobar.py` la pasa a laboratorio.json (sin repetir título).
- La tarea 5, al terminar, ejecuta `python3 scripts/aprobar.py <hoy>`, luego `scripts/version.sh`, commit y push, y avisa
  al usuario: cuántas han entrado y de qué temas.
- Si la aprobación falla (reglas.py con errores o sin_repetir.py), no se sube nada a la web: queda pendiente y se avisa.
- `esperando_visto_bueno` solo queda puesto si la aprobación automática falló; entonces la noche siguiente no genera.

## Temario oficial
- **Los manuales están en el repo, cifrados**, en `temario/` (nombres según las bases). Al empezar:
  `TEMARIO_CLAVE='<clave de las instrucciones de la tarea>' sh scripts/temario.sh texto /tmp/temario` y trabaja
  con esos .txt (grep para buscar datos, leer solo las páginas necesarias; marcas «=== Página N del PDF ===»).
  Es más barato que project_read. Si falta la clave o falla, usa el proyecto como antes. NUNCA subas al repo
  nada descifrado ni copies texto de los manuales en ficheros sin cifrar (el repo es público).
- `tandas/TEMARIO_BASES.md`: títulos y contenido exacto de cada tema según las bases, y qué archivo corresponde a cada uno. **Solo se pregunta lo que entra en el tema** (p. ej. en leyes, solo los artículos indicados).

## Mapa de cobertura (saber con seguridad qué está preguntado y qué falta)
- **Cada pregunta nueva lleva `src`**: `{"m": "<nombre exacto del manual en temario/, sin .txt.enc>", "p": [páginas del PDF]}`
  (las páginas son las marcas «=== Página N del PDF ===»). reglas.py da error si falta.
- `python3 scripts/mapa.py /tmp/temario` (con el temario descifrado) genera `tandas/mapa_preguntas.json` (id → manual,
  página, confianza) y `tandas/mapa_paginas.json` (por manual: páginas con preguntas y **páginas sin preguntas**).
  Las preguntas antiguas sin `src` se localizan buscando su dato en el manual (confianza alta/media/baja).
- **Qué cuenta como «ya preguntado»: SOLO el dato que es el objeto de una pregunta** (lo que se pregunta y su respuesta
  correcta, resumido en `tq` → `ta`). Lo que aparece en la explicación, en los distractores o en el contexto NO cuenta.
  Ejemplo (pregunta 75, art. 140 CE, alcaldes elegidos por concejales o vecinos): siguen libres el concejo abierto o la
  personalidad jurídica plena de los municipios, aunque salgan en su explicación.
- Por eso una página «con preguntas» **no está terminada**: casi siempre le quedan datos. Orden de trabajo: primero las
  páginas de `sin_preguntas`; después, las páginas con preguntas, leyendo sus `tq`/`ta` para saber qué dato está
  cogido y sacando pregunta de todos los demás datos de la página. Al terminar, volver a ejecutarlo
  y subir los dos mapas (solo contienen ids y números de página).

## Lo que pregunta el examen real (152 plazas, 2026: 90 + 5 de reserva; en temario/ como «Extra - Examen teórico…», cifrado)
Reparto aproximado de las 90 (para priorizar temas; nunca copiar sus preguntas):
- Bloque I: 17 (Constitución 2 · Régimen local 1 · Haciendas 3 · EBEP 4 · Ley 39/2015 2 · Igualdad, incl. Ley 4/2023, 3 · PRL 2).
- Teoría del fuego, incendios de interior/ventilación (VPP), hidráulica y meteorología: ~10 (manuales II.1-II.4 aún sin subir).
- **Edificaciones (II.11-13): 8** · APRAT: 7 · ANETVA/NTP trabajos verticales: 6 · Sanitario (SVB, politrauma, urgencias): 5 ·
  ACS/calefacción/climatización: 5 · CTE DB-SI: 4-5 · Electricidad + instalaciones eléctricas: 6 · Agua fría y saneamiento: 4 ·
  Gas: 3 · NRBQ: 3 · Arbolado (motosierra): 2 · Vehículos: 2 · EPI: 2 · Corte y soldadura: 2 · Incendios de vegetación: 2 ·
  Apícola + ascensores: 2 · Accesos forzados: 1 · Reglamento del Cuerpo: 1 · Protección civil: 1.
- Rasgos: enunciados que citan la ley y el artículo («Según el artículo 18 del RDL 5/2015…») pero preguntan el contenido, no el
  número; opciones casi idénticas que cambian una palabra o cifra; muchos **supuestos de intervención** con datos concretos
  (corte de suministro en un local, caldera que echa humo blanco, colector con atmósfera peligrosa, rescatado tras 35 s de
  electrización); **cálculos con tablas del CTE** (dotación de BIE, extintores, hospital, uso administrativo con m² y altura);
  lectura de tablas del manual (solubilidad NRBQ «tabla 9»); ordenación de pasos (Rautek); «señale la incorrecta / es falso que»;
  definiciones del glosario de la NTP o de la Ley 17/2015; designaciones normalizadas (GL 28 h, electrodos, UNE-EN 437, UNE-EN 1891).
- Consecuencia: dar prioridad a Edificaciones (hoy casi sin preguntas), instalaciones (ACS, agua, gas, electricidad), APRAT,
  trabajos verticales, sanitario y CTE con supuestos numéricos.

## Qué es un dato bueno (acordado con el usuario el 25/11/2026)
- **Cada dato concreto del manual es una pregunta**: cada definición, cada componente, cada cifra,
  cada rango, cada prohibición, cada «por qué», cada función. De una sola página salen 10 o más.
  El ejemplo de abajo (una página de ACS que propuso el usuario) es un **esqueleto de la idea, no una
  plantilla**: muestra el nivel de detalle y la variedad de enfoques (qué NO forma parte, rangos, dónde va,
  por qué, función de cada parte, permitido/prohibido, supuesto de intervención). No hay que copiar esas
  preguntas tal cual; cada tarea decide las suyas con ese espíritu y su propio criterio.
  Ejemplo, página de ACS (contadores, conducciones, depósito de expansión):
  - componentes del contador (medidor + indicador) → «¿cuál NO forma parte?» con uno inventado creíble;
  - contador de agua fría (< 30 °C) y de caliente (30-90 °C) → rangos;
  - todo contador lleva válvula de corte a la entrada; los de ACS, además, antirretorno → ¿cuál lleva
    antirretorno? / ¿cuáles llevan válvula de corte? / ¿dónde va la válvula de corte? (3 preguntas);
  - intervención: fuga sin apariencia → se detecta por el movimiento de la palomilla de la mariposa de registro;
  - depósito de expansión: sus dos zonas, la función de cada una, por qué la membrana es elástica e
    impermeable, gas = aire o nitrógeno (varias preguntas);
  - conducciones compatibles con el fluido (no alterar su composición ni reaccionar);
  - 50 °C trabajo normal / 70 °C tratamiento periódico (dos preguntas, cada una con su porqué);
  - galvanizado prohibido > 60 °C / qué materiales sí se permiten (dos preguntas);
  - cómo se comportan los termoplásticos con la temperatura;
  - presión en ACS (no en agua fría): mínimo 1 bar, máximo 5 bar.
- Un mismo párrafo puede dar varias preguntas siempre que cada una pregunte **algo distinto**.
- **Reglas mnemotécnicas** en «Para recordar» cuando haya una buena (al usuario le gustó «cuerdas A:
  la A es de Aguantan más»).
- Requisitos: está en un manual subido y se comprueba en su página; no se ha preguntado ya; tiene
  respuesta clara y distractores creíbles.
- No se rellena con relleno (introducciones, títulos de figuras, obviedades). Si de verdad no quedan
  datos, se para y se avisa (poner `parado`).

## Criterios de estilo
- Estilo del examen real de las 152 plazas (2026): 3 opciones, una correcta (+ `o4`, la 4.ª del Chulito).
- Respuestas CORTAS, de una línea; enunciado conciso; sin faltas ni palabras omitidas.
- Distractores verosímiles: un número o una palabra cambiada, cifras reales de otro apartado,
  absolutos («siempre», «nunca»), detalles técnicos inventados. Las 3 opciones con forma y longitud parecidas.
- **DISTRACTORES CON PARTE DE VERDAD (usuario, 2/12/2026, pregunta 287 de ascensores).** Prohibidas las opciones
  100 % falsas que se descartan sin saberse el tema (en la 287 las otras dos eran justo los casos en que el manual dice
  que SÍ se puede usar el ascensor: se descartaban por sentido común). Los distractores deben mezclar verdad y mentira:
  **intercambiar datos entre casos del mismo apartado** (el manual da 400 °C para cuartos con cuadros eléctricos y
  700 °C para la cara exterior de las puertas de piso o cuartos sin aparatos eléctricos → opciones como «700 °C en un
  cuarto de máquinas con cuadros eléctricos» o «400 °C en la cara exterior de las puertas de piso»), cambiar solo la
  cifra, la condición o el sujeto de una frase real, o juntar media frase verdadera con media falsa. Prueba: si alguien
  que NO se ha leído el tema puede descartar una opción por lógica, esa opción no vale.
  **Modelo del usuario (2/12/2026), pregunta hecha por él:** «¿Qué sistema aprovecha la capacidad de las sustancias de
  absorber calor al cambiar de estado líquido a gaseoso y de desprenderlo en sentido inverso?» → Compresión / Absorción /
  **Ambas** (correcta). Funciona porque el nombre «absorción» parece la respuesta obvia y la trampa es que lo hacen los dos
  sistemas: se aprende algo nuevo (el principio común) y solo la acierta quien sabe cómo funcionan. Buscar este tipo:
  una opción que «suena» correcta por la palabra y la verdad está en otra.
- **NADA DE PREGUNTAS QUE SE ACIERTAN SIN ESTUDIAR (usuario, 3/12/2026: «demasiado demasiado sencilla», pregunta 165).**
  En la 165 («¿cuál NO es una modalidad de excedencia?») las dos falsas eran modalidades reales y la correcta era
  «excedencia por estudios», que suena inventada: se acertaba sin saber nada. El 3/12 se revisaron los días 4-24 de diciembre y el lote del
  2/12: se reescribieron 42 preguntas con estos fallos y se descartaron 4. **Antes de dar por buena cada pregunta, pasar esta lista; si falla
  una sola, se reescribe:**
  1. **Opción absurda o de sentido común**: «para acabar antes», «cuando el herido diga que está cómodo», «0 °C» si no es
     un dato real del manual, «el Secretario» para un voto de calidad, «Proteger, Avisar, Sanear»… Cada distractor debe ser
     un dato **real del temario cambiado de sitio** (otra cifra, otro caso, otro órgano del mismo apartado) o una media
     verdad (media frase cierta + media falsa).
  2. **«Solo…», «siempre», «sin excepción», «nunca»** en las falsas y la correcta matizada: se elimina por el absoluto.
     Si se usa un absoluto, que aparezca también en alguna correcta, o que el matiz esté en una falsa.
  3. **La correcta es la más larga o la única con explicación** («No, porque…» frente a «Sí.»): igualar longitud y forma
     de las tres (diferencia máxima ~30 %). Si la correcta lleva un porqué, las falsas también, con un porqué plausible.
  4. **El enunciado regala la respuesta**: nombra la sigla que la contiene («según el protocolo P.A.S., ¿qué haces
     primero?» → Proteger), dice «excepto en X» y una opción repite la regla general («45 mm también»), o usa en la
     pregunta la palabra de la respuesta («¿quién decide los empates con voto de calidad en las sesiones que preside?»).
  5. **«¿Cuál NO es…?»**: la que NO es debe sonar tan real como las otras: una figura que existe en otra parte de la
     misma ley o en otra norma (comisión de servicios, excedencia forzosa de la ley antigua, jurado del art. 125 CE), nunca
     una inventada que suena rara. Las otras dos, del propio artículo.
  6. **Cultura general de colegio** (el electrón no está en el núcleo, el líquido tiene volumen fijo, Boyle con presión
     doble, el etanol se disuelve en agua, la forma política es la Monarquía parlamentaria con distractores «República» y
     «Estado federal»): o se le busca una trampa del manual o no se hace.
  Prueba final: tapar el enunciado y leer solo las tres opciones. Si se adivina cuál es la correcta, no vale.
  El revisor Sonnet de cada tarea comprueba también esta lista y señala las que se aciertan sin saber el tema.
  **Sin forzar (usuario, 3/12/2026):** cada pregunta que el revisor marque como adivinable o con pista se intenta de verdad
  hacer más difícil (otra trampa, distractores reales cambiados de sitio, otro enfoque del mismo dato). Pero si el dato no da
  para más (contenido básico, la clave del supuesto tiene que ir en el enunciado), **se sube como esté**: no se retuerce hasta
  hacerla imposible, rara o con dos respuestas defendibles. Lo que no se negocia es que haya habido ese intento. Una pregunta
  fácil y bien hecha vale más que una forzada; sí se quita si no enseña nada (cultura general sin trampa posible).
- Mezclar tipos: literal, en negativo («NO es…»), supuesto práctico, cálculo, ordenación.
- Comprobar siempre la respuesta en el manual. Nada de memoria.
- **No preguntar por números de anexo o de artículo** (regla del usuario, 25/11/2026): nada de «¿qué contiene el
  anexo II?» o «¿qué artículo regula…?». Saberse qué número tiene cada anexo o artículo no enseña nada. Se pregunta el
  contenido; la referencia puede ir en el enunciado como contexto («Según el art. 7.2…, ¿de qué depende…?»), nunca
  como respuesta. **Excepción: en la CONSTITUCIÓN sí se pregunta el número de artículo y apartado** (en los dos sentidos: ¿qué artículo dice X? / ¿qué dice el art. N.M?), pedido por el usuario el 25/11/2026.
  **Excepción: los números de las normas UNE / EN SÍ se preguntan** (el usuario dice que hace falta
  sabérselos), p. ej. «¿qué norma lleva el guante de protección química?» → UNE-EN 374-1.
- Cada pregunta enseña algo NUEVO.
- Explicación en bloques `que` / `porque` / `ojo` / `rec` (Qué es / Por qué / Ojo / Para recordar),
  lenguaje sencillo, `<mark>` en los datos clave.
- **Nunca nombrar una opción por su letra** (se barajan): referirse a su contenido.
- **El «Por qué» explica la CAUSA REAL, no repite la norma** (usuario, 28/11/2026, pregunta 118): si el manual da una
  prohibición o un límite («el CTE prohíbe el galvanizado a más de 60 °C»), la explicación cuenta el mecanismo que lo
  justifica (el galvanizado es acero con una capa de zinc; con agua a más de 60 °C el zinc se gasta y llega la
  corrosión). Si ese motivo no está en el manual, se puede contar igualmente (comprobado con fuentes fiables) y se dice
  en «Ojo» que el manual solo da la norma. Evitar también enunciados «¿por qué…?» cuya respuesta correcta sea
  «porque lo dice la norma»: mejor preguntar el dato (¿hasta qué temperatura…?) o el motivo técnico.
- **Cada bloque habla de la pregunta**: no rellenar «Ojo» con un dato de otro tema del mismo párrafo (en la 118 hablaba
  de los termoplásticos); si se cuenta un dato relacionado, que esté conectado con lo preguntado.
- **La explicación puede contar otros datos del temario** (contexto, datos relacionados): al usuario le parece bien
  (26/11, sustituye a la regla del 25/11). **Pero esos datos NO cuentan como ya preguntados**: siguen libres para
  futuras preguntas.
- **Preguntas de solo cifras** (campo `cifra: 1`): un tipo más entre las normales cortas, junto a las
  de concepto. Explicación sencilla: un truco para recordar la cifra o la comparación con el dato con
  el que se suele confundir.
- Cada pregunta lleva `tq` y `ta` (tarjeta, lo más cortas posible) y añade sus términos al glosario
  (en el lote, campo `glosario`, formato de glosario.json: t, a, d, tema, f, solo).
- Campos: `id, t, d (normal|difícil), q, o (3), c (0-2), o4, que, porque, ojo, rec, f, tq, ta`
  y, según el tipo, `cifra`, `ex`, `int`, `dib` + `img` (SVG propio, nunca imágenes de los manuales).
  **Tema 22 (Agua fría): sin `img` y sin `dib`.** No se hacen dibujos de componentes, partes, esquemas ni simbología de ese tema (usuario, 9/12; la web además los oculta).
- Ids: a partir del mayor id de preguntas.json y del lote pendiente.

- **Nada de texto que se sobreentiende (usuario, 11/12/2026).** Ni en enunciados ni en explicaciones («Por qué», «Ojo», «Para recordar»): nada de avisos sobre el formato como «(una por línea)», «(ver lista)», «a continuación» o «son las siguientes». Si hay una lista, se escribe la lista; el lector ya ve que es una lista. Ejemplo: «Excepciones:» y no «Excepciones (una por línea):».

## Preguntas de APLICACIÓN (campo `apl: 1`) — PRIORIDAD (usuario, 27/11/2026: «son las que más tenemos que trabajar»)
Patrón del examen real (preguntas 20, 21, 26, 77 y 88): no preguntan un dato, sino **aplicar un concepto a una situación
concreta**, y la opción que suena bien es la equivocada. Variantes:
- **Concepto descrito en un caso**: no se pide la definición, sino reconocerla en una escena (p. ej. qué pasa con el flujo
  de gases en una ventilación defensiva).
- **Límite físico**: el caso choca con una ley física y la opción «reforzada» es la trampa (p. ej. aspirar agua de un pozo
  de 20 m: ninguna bomba en superficie aspira más de ~10 m, tampoco dos en serie; la correcta es la bomba sumergida).
- **Principio + trampa de unidades**: aplicar una ley con datos en unidades mezcladas (p. ej. empuje = peso del barco
  que flota, con N, kg·m/s² y kg).
- **Escenario de un tema, respuesta en otro**: intervención (colector con gases) cuya respuesta está en la instalación
  (cierres hidráulicos del saneamiento); a menudo doble («¿qué… y qué…?»).
- **«No se exige nada»**: la correcta es que la norma no pide nada en ese caso; los distractores son exigencias reales de
  otros apartados (EI 60, EI2 30-C5…).
**LAS FAVORITAS DEL USUARIO: las que hay que DEDUCIR** (como la del pozo y la de las paredes entre habitaciones). La
respuesta **no aparece tal cual en el temario**: se deduce en el momento a partir de lo que sí dice. En la del pozo, el
manual explica la aspiración y su límite (presión atmosférica, ~10 m) pero no habla de un pozo de 20 m; en la de las paredes,
el CTE dice qué elementos deben compartimentar (sectores, locales de riesgo…) y, como entre habitaciones de una vivienda no
pide nada, la respuesta es «no se exige». Al hacerlas: partir de un principio, límite o ámbito de aplicación que SÍ está en el
manual (citarlo en `src` y en la explicación) y construir un caso que el temario no menciona literalmente. La explicación
muestra el razonamiento paso a paso: qué dice el manual → por qué de ahí se deduce la correcta → por qué falla la tentadora.
Dar prioridad a este tipo dentro de las de aplicación. Llevan además el campo `ded: 1`.

**CRITERIO ENDURECIDO (usuario, 28/11/2026).** Las 6 primeras de la tarea 1 (910-915) se rechazaron: «no se parecen a las que
te comenté». Eran preguntas de aplicar un dato a una escena, con pistas en el enunciado o con la respuesta casi literal en el
manual. **Cada una se hace con el mismo cuidado que si fuera la única de la noche.** Modelos: pregunta 21 del examen (pozo de
20 m) y 77 (paredes entre habitaciones). Una pregunta de deducir tiene que cumplir TODO esto; si no, se descarta y se hace otra:
1. **La opción tentadora es una medida «reforzada» o prudente que falla**: dos bombas en serie, más filtros, más diámetro, un
   magnetotérmico más sensible, agua pulverizada «por precaución», o una exigencia real de otro apartado de la norma (EI 60,
   BIE de 25 mm) cuando la norma no pide nada en ese caso. Si ninguna opción parece «hacer más», no es de este tipo.
2. **Hay un principio, límite o ámbito que lo impide** y está en el manual (límite de aspiración, filtro que no aporta oxígeno,
   presión de la red, factor de caída, tabla del CTE que no incluye ese uso). La correcta es lo que respeta ese límite y suele
   sonar menos obvia o menos protectora.
3. **Enunciado corto y sin pistas**: describe la situación o pregunta como lo haría el tribunal, sin nombrar el principio ni
   copiar la frase del manual que da la clave (mal: «Como la ley no le deja cobrar tasa…», «cubierta no prevista para la
   evacuación»). Puede dar por supuesto que hay una exigencia o una solución (como la 77).
4. **La respuesta no está escrita en el manual para ese caso.** Prueba: si buscando en el manual las palabras del caso sale la
   respuesta, no vale (la 911 de GLP en el sótano estaba casi literal). La 913 (aparato más en paralelo) se aceptó, pero como
   pregunta normal, no de deducir.
5. **Las tres opciones son acciones o exigencias reales y profesionales**, ninguna absurda («en ningún sitio», «no hacer nada»)
   salvo que sea la correcta «no se exige». Ninguna es defendible además de la correcta.
6. Explicación: «Qué dice el manual» → «Paso a paso» (el razonamiento) → «Ojo» (por qué la reforzada falla).
7. Antes de entregarlas, el revisor Sonnet comprueba también los puntos 3 y 4 (pistas y respuesta literal); si señala alguno, se corrige.
Resultado de la prueba del 28/11 (seguimos buscando la fórmula):
- **ACEPTADAS** (así sí): 1069 (colector con 16 % de O₂: dos filtros de clase 3 no sirven, solo ERA), 1073 (22 plantas
  desde la acometida a 6 bar: más diámetro no da presión, grupo de presión) y 1074 (derrame X423 bajo la lluvia: ni agua
  pulverizada, cubrirlo). Rasgos comunes: **supuesto de intervención real**, la tentadora es una **medida física «reforzada»**
  (más filtros, tubería más gruesa, agua «suave») y un **límite físico o químico** que la anula, como el pozo.
- **RECHAZADAS**: 1070 (CTE, «no se exigen BIE» en viviendas), 1071 (diferencial frente a PIA de 10 A) y 1072 (comparar
  factores de caída). Hasta que el usuario diga otra cosa, dar prioridad al patrón de las aceptadas.
- **3/12/2026, lote del 2/12: aceptadas 1357** (caldera de carbón sobrecalentada: mantener la bomba, no cortar corriente ni
  aislar), **1358** (dos anclajes: cinta larga, V cerrada), **1359** (gasolina en garaje: extraer a ras de suelo), **1361**
  (250 ppm de CO: ERA, el ABEK no retiene CO) y **1362** (red mallada: cerrar también el otro lado) — «me gustan bastante
  bastante». **Rechazada 1360** (regleta quemada por borne flojo → rehacer la conexión): «se deduce», la correcta es el
  arreglo obvio que haría cualquiera; la trampa tiene que hacer dudar al que sabe, no solo al que no sabe.
**Desde el 9/12/2026 (noche) las de deducir vuelven a esperar a que el usuario las vea**: `aprobar.py` las aparta solas en `tandas/revisar/` (ver «Aprobación automática»). **Las hace SOLO
la tarea 1 (20:37): exactamente 6 en total cada noche**, una por día de calendario (lunes a sábado), muy cuidadas y de temas
distintos, aplicando lo aprendido de las aceptadas y rechazadas de arriba. **Las tareas 2 a 5 NO hacen ninguna pregunta de deducir.**
**DESTINO ACTUAL (usuario, 3/12/2026): «de momento no va a haber pregunta extra de las 20, así que vete metiéndolas según
veas de forma homogénea en los días».** Las `ded` aceptadas entran DENTRO de las 12 del día (de 9:00 a 19:00), como mucho una
por día y repartidas por igual entre los días futuros: `scripts/deduccion.py` (dentro de calendario.sh) pone cada una en el
día libre más alejado de los que ya tienen otra, en el hueco de una pregunta normal de su mismo tema si la hay (nunca la
difícil de las 20:00 ni una de intervención, examen o dibujo). El 3/12 se colocaron las 9 aceptadas entre el 4 y el 23 de
diciembre. Lo de abajo (extra de las 20:00) queda como estaba por si el usuario la activa algún día.
**Destino (decidido por el usuario el 27/11): una pregunta EXTRA de deducir cada día a las 20:00**, además de la difícil
(13 preguntas al día). **DESACTIVADA hasta que el usuario lo diga (28/11): `"extra_20h": false` en tandas/estado.json; no cambiarlo sin su orden expresa.** Las `ded` se siguen haciendo y revisando, y esperan en el banco. Cuando se active: `scripts/deduccion.py` (dentro de calendario.sh) pone una `ded: 1` aceptada como 13.º id
de cada día futuro; la web la enseña como «20:00 · extra» y el aviso push de las 20:00 es uno solo para las dos. Mientras no
haya `ded` en el banco, los días se quedan con 12.
Reglas: enunciado con un caso concreto y verosímil; el dato o principio tiene que estar en el temario (con `src`); los
distractores son errores de razonamiento típicos, no datos inventados; la explicación dice qué principio se aplica y por
qué la opción tentadora falla. Pueden ser normales o difíciles (las de las 20:00 de este estilo son ideales).
**Cantidad: 10-15 por lote**, priorizando hidráulica (cuando haya manual), ventilación, electricidad, instalaciones (ACS,
agua, gas, saneamiento), CTE DB-SI, edificaciones, APRAT y trabajos verticales. Si una sale rara o con formato nuevo,
revísala dos veces o quítala (ya no se aparta para el usuario).

## Proporción orientativa por lote de 100
- ~70 normales cortas (mitad cifras, mitad concepto) · **10-15 de aplicación (`apl: 1`)** · ~9 difíciles (las de las 20:00) ·
  ~5 estilo examen · ~4 intervención · ~2 dibujo. Temas variados; priorizar los menos usados.

## Difíciles (las de las 20:00)
- **MÁXIMA DIFICULTAD DE VERDAD (usuario, 28/11/2026: «la de hoy de las 20 no ha sido de máxima dificultad, para nada»,
  era la 43, riesgo/peligro con las definiciones intercambiadas).** `d: difícil` es SOLO para preguntas que obligan a
  RAZONAR: concepto aplicado a un caso raro (la del diferencial, id 48), supuesto práctico con una opción tentadora que
  falla por un detalle (45 pulsioxímetro y CO, 87 pretensores, 88 límite de inflamabilidad, 453 reventón), aplicación o
  deducción, cálculo con trampa. **NO son difíciles** (van como `normal`): recordar un dato o una cifra aunque sea rara,
  definiciones intercambiadas, «Ambas», doble dato literal, una regla de tres evidente (25 mm en 5 s → 50 mm en 10 s),
  qué artículo/órgano/plazo dice la ley. Prueba: si quien se ha leído el tema una vez la acierta sin pensar, no es difícil.
  Se reetiquetaron 62 «difíciles» flojas como normales y se cambiaron 6 de las 20:00 futuras. Hacen falta MUCHAS más
  difíciles de verdad: el 28/11 quedaban 25 sin usar (menos de un mes). Unas 9-10 por noche, sobre todo de temas técnicos.
- Saberse un dato NO es difícil: la opción tentadora debe ser la equivocada. Tipos: supuesto doble, **concepto en
  un caso raro** (el favorito del usuario: la del diferencial que no salta en un contacto fase-neutro), aplicación y
  deducción. (El «al revés» con «Ambas», el doble dato y las definiciones intercambiadas ya NO cuentan como difíciles.)
  Siempre con la frase del manual que lo respalde.

## Temas delicados
- **Edificaciones I, II, III y Técnicas de estabilización tienen datos mal.** Contrastar cada dato con
  fuentes fiables; la explicación dice cómo es realmente y cómo lo pone el temario. Entran como las
  demás (desde el 9/12 el usuario ya no las revisa una a una): ante la duda sobre el dato real, se quita.
- **Preguntas sobre una errata** (aprobado por el usuario, 26/11/2026, preguntas 703, 717 y 723): la respuesta correcta
  es el dato real; el valor del manual puede ir como opción incorrecta, y el bloque «Ojo» empieza por «Errata del temario:»,
  dice qué pone el manual, por qué está mal y avisa de que el tribunal podría copiar la frase literal. Si poner el valor del
  manual como opción deja dos respuestas defendibles, se deja fuera (como en la 717).

## Ahorro de uso (25/11/2026, pedido del usuario)
- **No leer enteras las notas del proyecto**: este fichero basta. Solo `project_search` en las notas si hay
  una duda concreta.
- **`tandas/cobertura.json`**: qué páginas de cada manual ya se han convertido en preguntas. Cada tarea
  sigue donde lo dejó la anterior y, al terminar, actualiza `hechas` (solo números de página, nunca texto).
- **5 tandas por noche** dentro de una sola tarea (desde el 9/12/2026; antes, del 25/11, eran 5 tareas), para tener pronto preguntas de TODOS los temas.
- **Un manual por tarea** (dos si son cortos), leído de corrido. Se elige con `python3 scripts/stock.py`: el tema con
  **menos preguntas sin usar** (no están en plan.json) sumando el lote de hoy; primero los manuales sin ninguna pregunta.
  Saltar los manuales que no se pueden leer como texto (escaneados) y apuntarlo en cobertura.json.
- **Manual terminado** (todas sus páginas convertidas en preguntas): poner en su nota de cobertura.json «TERMINADO (<fecha>)… El usuario puede quitarlo del proyecto» y decirlo en el aviso de la última tarea de la noche. El proyecto está lleno (límite de texto superado) y el usuario va quitando los manuales terminados para hacer sitio.
- Leer con `project_read` el manual y avanzar por páginas; `project_search` solo para comprobar datos sueltos.

## Calidad (cada tarea)
1. Comprobar cada respuesta en su página del manual mientras se escribe.
2. `python3 scripts/reglas.py tandas/pendientes/AAAA-MM-DD.json`: corregir todos los errores y mirar
   los avisos uno a uno.
3. Revisión independiente con un agente en **modelo Sonnet** (herramienta Agent, `model: "sonnet"`), que no
   ha escrito las preguntas: recibe enunciados y opciones barajadas, responde y da la página del dato.
   Revisa **todas** las difíciles, de concepto, estilo examen, intervención, dibujo y las de Edificaciones /
   Estabilización; de las de **cifras**, una de cada tres (al azar). Si falla una o no encuentra el dato,
   se corrige o se quita (y si falla una de cifras, se revisan todas las de cifras de esa tarea).
   **Además (3/12/2026)**, el revisor recibe TODAS las preguntas de la tarea solo con las tres opciones (sin enunciado) e
   intenta adivinar la correcta; y, con enunciado, señala cualquier opción que se descarte por lógica o sentido común
   (lista «NADA DE PREGUNTAS QUE SE ACIERTAN SIN ESTUDIAR»). Toda pregunta que adivine o señale se reescribe antes de guardar.

## Repaso de las explicaciones ya hechas (usuario, 28/11/2026) — tarea «Repaso de explicaciones»
Objetivo: que todas las preguntas del banco cumplan el criterio «El Por qué explica la CAUSA REAL, no repite la norma».
Cola y cambios con `scripts/repaso_explicaciones.py` (estado · ver N · aplicar cambios.json); registro antes/después en
`tandas/repaso_explicaciones/AAAA-MM-DD.json`. Primero los temas técnicos, los legales al final.
- **Marcar `ok`** si la explicación ya enseña el porqué, o si es un dato que no tiene porqué (una cifra de una tabla, un
  nombre) y la explicación es clara. No reescribir por reescribir: solo lo incompleto o flojo.
- **Reescribir** (`que`/`porque`/`ojo`/`rec`) cuando: el «Por qué» solo repite la norma o la respuesta; falta el
  mecanismo (qué pasa físicamente, qué riesgo evita, para qué sirve); «Ojo» habla de otra cosa sin relación; hay un
  error. Mismo formato y estilo de siempre: lenguaje sencillo, `<mark>` en los datos clave, sin nombrar letras de opción.
- El motivo real se comprueba en el temario (descifrado en /tmp/temario) y, si no está, en fuentes fiables (WebSearch);
  en ese caso «Ojo» dice que el manual solo da la norma o el dato. Nunca inventar mecanismos.
- **Temas legales** (Constitución, Igualdad, Régimen local, Haciendas, Procedimiento, EBEP, Estatuto, Reglamento,
  Protección civil): el «porqué» es la finalidad de la norma (qué protege, qué evita), solo cuando sea claro y no
  especulativo; si no, `ok`.
- **Enunciado y opciones**: solo se pueden cambiar si la pregunta no ha salido nunca (`ya_salio: false`), p. ej. un
  «¿por qué…?» cuya respuesta correcta es «porque lo dice la norma» → preguntar el motivo técnico o el dato. Si ya salió,
  solo la explicación.
- **Apartar con `revisar`** (no se toca) si hay una errata del temario o una discrepancia en Edificaciones/Estabilización
  que cambiaría la explicación, o si dudas.
- Lote: unas 100 preguntas por ejecución. El usuario no aprueba cada cambio (son explicaciones), pero recibe el resumen.
