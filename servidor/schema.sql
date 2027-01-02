-- Base de datos del servidor (D1). Preguntas del día y su calendario.
CREATE TABLE IF NOT EXISTS preguntas (id INTEGER PRIMARY KEY, j TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS plan (fecha TEXT PRIMARY KEY, ids TEXT NOT NULL);
-- Preguntas corregidas (17/12/2026): se apuntan solas al cambiar el texto, para que lleguen también a quien ya las tenía guardadas.
CREATE TABLE IF NOT EXISTS correcciones (n INTEGER PRIMARY KEY AUTOINCREMENT, id INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS correcciones_id ON correcciones (id);   -- /dia/mias
CREATE TRIGGER IF NOT EXISTS al_corregir AFTER UPDATE OF j ON preguntas WHEN old.j <> new.j BEGIN INSERT INTO correcciones (id) VALUES (new.id); END;
-- Desempate del ranking (17/12/2026): las 50 preguntas de cada semana (su lunes), en JSON.
CREATE TABLE IF NOT EXISTS desempate (semana TEXT PRIMARY KEY, j TEXT NOT NULL);
-- Comunidad (16/12/2026). com_gente recuerda unas horas a qué perfil pertenece cada sesión.
CREATE TABLE IF NOT EXISTS com_gente (uid TEXT PRIMARY KEY, pid TEXT NOT NULL, nombre TEXT NOT NULL, t INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS com_gente_pid ON com_gente (pid, t);
CREATE TABLE IF NOT EXISTS com_preguntas (id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT NOT NULL, sem TEXT NOT NULL, tema TEXT NOT NULL, q TEXT NOT NULL, o TEXT NOT NULL, c INTEGER NOT NULL, porque TEXT NOT NULL, ojo TEXT NOT NULL, t INTEGER NOT NULL,
  resp INTEGER NOT NULL DEFAULT 0, bien INTEGER NOT NULL DEFAULT 0, si INTEGER NOT NULL DEFAULT 0, no INTEGER NOT NULL DEFAULT 0, UNIQUE (pid, sem));
CREATE INDEX IF NOT EXISTS com_preguntas_sem ON com_preguntas (sem);
CREATE TABLE IF NOT EXISTS com_respuestas (id INTEGER NOT NULL, pid TEXT NOT NULL, o INTEGER NOT NULL, PRIMARY KEY (id, pid));
-- Cuántos han elegido cada opción.
CREATE TABLE IF NOT EXISTS com_conteo (id INTEGER PRIMARY KEY, o0 INTEGER NOT NULL, o1 INTEGER NOT NULL, o2 INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS com_votos (id INTEGER NOT NULL, pid TEXT NOT NULL, v INTEGER NOT NULL, PRIMARY KEY (id, pid));
CREATE TABLE IF NOT EXISTS com_denuncias (id INTEGER NOT NULL, pid TEXT NOT NULL, motivo TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (id, pid));
-- La Comunidad de la oposición de la Comunidad de Madrid (23/12/2026): igual, en sus propias tablas y con 4 respuestas. Las usa el mismo código (servidor/src/comunidad.js).
CREATE TABLE IF NOT EXISTS bcm_preguntas (id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT NOT NULL, sem TEXT NOT NULL, tema TEXT NOT NULL, q TEXT NOT NULL, o TEXT NOT NULL, c INTEGER NOT NULL, porque TEXT NOT NULL, ojo TEXT NOT NULL, t INTEGER NOT NULL,
  resp INTEGER NOT NULL DEFAULT 0, bien INTEGER NOT NULL DEFAULT 0, si INTEGER NOT NULL DEFAULT 0, UNIQUE (pid, sem));
CREATE INDEX IF NOT EXISTS bcm_preguntas_sem ON bcm_preguntas (sem);
CREATE TABLE IF NOT EXISTS bcm_respuestas (id INTEGER NOT NULL, pid TEXT NOT NULL, o INTEGER NOT NULL, PRIMARY KEY (id, pid));
CREATE TABLE IF NOT EXISTS bcm_conteo (id INTEGER PRIMARY KEY, o0 INTEGER NOT NULL, o1 INTEGER NOT NULL, o2 INTEGER NOT NULL, o3 INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS bcm_votos (id INTEGER NOT NULL, pid TEXT NOT NULL, v INTEGER NOT NULL, PRIMARY KEY (id, pid));
CREATE TABLE IF NOT EXISTS bcm_denuncias (id INTEGER NOT NULL, pid TEXT NOT NULL, motivo TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (id, pid));
-- Mazos de la plataforma (16/12/2026). El contenido va dentro del propio servidor (servidor/publico); aquí solo quién tiene acceso y qué tarjetas se le han dado.
CREATE TABLE IF NOT EXISTS maz_acceso (pid TEXT PRIMARY KEY, t INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS maz_entregas (pid TEXT NOT NULL, dia TEXT NOT NULL, mazo TEXT NOT NULL, ids TEXT NOT NULL, PRIMARY KEY (pid, dia, mazo));
-- Pedro, en todos sus dispositivos (no solo donde puso el código del Panel): siempre tiene los mazos y sin tope diario.
CREATE TABLE IF NOT EXISTS maz_duenos (pid TEXT PRIMARY KEY);
-- Firma de los enlaces de las imágenes: se inventa sola la primera vez y no sale de la base de datos.
CREATE TABLE IF NOT EXISTS maz_firma (id INTEGER PRIMARY KEY CHECK (id = 1), k TEXT NOT NULL);
INSERT OR IGNORE INTO maz_firma VALUES (1, hex(randomblob(32)));
-- Pestaña Test (17/12/2026): quién tiene acceso, sus tandas y, en una sola fila por persona, qué preguntas ha visto: {id: [acertó, día, último día acertada]}.
CREATE TABLE IF NOT EXISTS test_acceso (pid TEXT PRIMARY KEY, t INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS test_tandas (id INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT NOT NULL, dia TEXT NOT NULL, tipo TEXT NOT NULL, n INTEGER NOT NULL, ids TEXT NOT NULL, ok INTEGER, ko INTEGER, puntuan INTEGER, fin TEXT);
CREATE INDEX IF NOT EXISTS test_tandas_pid ON test_tandas (pid, dia);
-- Ranking de la Comunidad de Madrid: sus tandas acabadas, por fecha.
CREATE INDEX IF NOT EXISTS test_tandas_bcm ON test_tandas (fin) WHERE tipo GLOB 'bcm-*';
CREATE TABLE IF NOT EXISTS test_vistas (pid TEXT PRIMARY KEY, j TEXT NOT NULL);
-- El duelo (24/12/2026): los fallos de Test por aprender (servidor/src/duelo.js). apartados: grupos de preguntas del mismo apartado del temario, [[ids]…]; los carga el repo de datos.
CREATE TABLE IF NOT EXISTS test_duelo (pid TEXT NOT NULL, opo TEXT NOT NULL, j TEXT NOT NULL, PRIMARY KEY (pid, opo));
CREATE TABLE IF NOT EXISTS apartados (k TEXT PRIMARY KEY, j TEXT NOT NULL);
-- Niveles (25/12/2026): k, 'clave' o 'detalle'; j, sus números de pregunta. Los carga el repo de datos (niveles.json). test_conteo: cuántos marcaron cada opción en Test, la primera vez. Sin saber quién.
CREATE TABLE IF NOT EXISTS niveles (k TEXT PRIMARY KEY, j TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS test_conteo (id INTEGER PRIMARY KEY, o0 INTEGER NOT NULL DEFAULT 0, o1 INTEGER NOT NULL DEFAULT 0, o2 INTEGER NOT NULL DEFAULT 0, o3 INTEGER NOT NULL DEFAULT 0);
-- Accesos pagados (18/12/2026): los escribirá solo el aviso firmado de Stripe, nunca la web. producto: 'mazos' o 'test'; hasta: ms.
-- Rápidas (22/12/2026): id = la pregunta del banco de la que sale. Las carga el repo de datos. rap_vistas: {id: 1 si la última vez la acertó, 0 si no}.
CREATE TABLE IF NOT EXISTS rapidas (id INTEGER PRIMARY KEY, j TEXT NOT NULL);
-- Ver en el temario (23/12/2026): el párrafo de donde sale cada pregunta. Los carga el repo de datos. textos_vistos: de cada persona, el último día, cuál abrió y cuántos.
CREATE TABLE IF NOT EXISTS textos (id INTEGER PRIMARY KEY, j TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS textos_vistos (pid TEXT PRIMARY KEY, dia TEXT NOT NULL, id INTEGER NOT NULL, n INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rap_vistas (pid TEXT PRIMARY KEY, j TEXT NOT NULL, dia TEXT NOT NULL, n INTEGER NOT NULL);
-- Los accesos que da el administrador a mano (maz_acceso, test_acceso) siguen igual y no caducan.
CREATE TABLE IF NOT EXISTS licencias (pid TEXT NOT NULL, producto TEXT NOT NULL, hasta INTEGER NOT NULL, ref TEXT, PRIMARY KEY (pid, producto));
-- Open (18/12/2026): examen gratis el último sábado de cada mes. ids: las 95 en el orden del examen (90 y 5 de reserva); anuladas: posiciones (0-89).
CREATE TABLE IF NOT EXISTS open_examenes (fecha TEXT PRIMARY KEY, ids TEXT NOT NULL, anuladas TEXT NOT NULL DEFAULT '[]');
CREATE TABLE IF NOT EXISTS open_apuntados (fecha TEXT NOT NULL, pid TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (fecha, pid));
-- Un intento por persona y Open. a: sus respuestas (se guardan mientras hace el examen); ok/ko/bl: al corregirlo; fin: al entregarlo.
CREATE TABLE IF NOT EXISTS open_intentos (fecha TEXT NOT NULL, pid TEXT NOT NULL, nombre TEXT NOT NULL, inicio INTEGER NOT NULL, a TEXT, fin INTEGER, ok INTEGER, ko INTEGER, bl INTEGER, nota REAL, PRIMARY KEY (fecha, pid));
-- Sincronización de Monkey (18/12/2026, antes en Firestore). mk_envios: lo que manda cada dispositivo, con un número que solo sube (v).
-- mk_estado: la foto, una fila por clave (tarjeta, mazo, nota, ajustes…). mk_cuenta: por persona, hasta qué envío está en la foto (hasta),
-- cuántos envíos hay encima (n) y de cuándo es el más antiguo (t0), para saber cuándo juntar sin contar la tabla.
-- mk_bloqueo: qué dispositivo estudia ahora.
CREATE TABLE IF NOT EXISTS mk_envios (v INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT NOT NULL, dev TEXT NOT NULL, t INTEGER NOT NULL, e TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS mk_envios_pid ON mk_envios (pid, v);
CREATE TABLE IF NOT EXISTS mk_estado (pid TEXT NOT NULL, k TEXT NOT NULL, s TEXT, m INTEGER NOT NULL, PRIMARY KEY (pid, k));
DROP TABLE IF EXISTS mk_base;   -- la primera versión (18/12, sin usar)
CREATE TABLE IF NOT EXISTS mk_cuenta (pid TEXT PRIMARY KEY, hasta INTEGER NOT NULL, t INTEGER NOT NULL, n INTEGER NOT NULL DEFAULT 0, t0 INTEGER);
-- mk_tope: lo que ha guardado hoy cada persona (n envíos, claves y letras), para el tope diario (25/12/2026).
CREATE TABLE IF NOT EXISTS mk_tope (pid TEXT PRIMARY KEY, dia INTEGER NOT NULL, n INTEGER NOT NULL, claves INTEGER NOT NULL, letras INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS mk_bloqueo (pid TEXT PRIMARY KEY, dev TEXT NOT NULL, hasta INTEGER NOT NULL);
-- Pregunta del día en el servidor (19/12/2026). dia_resp: una respuesta por persona y hora (a: opción o null; wa: la elegida si la salvó el escudo).
-- dia_tir: el resultado de la tirada de cada día. dia_gasto: escudo o 50/50 por hora (k: AAAA-MM-DD-hora; x: lo tachado). dia_traspaso: quién ya pasó lo de antes.
CREATE TABLE IF NOT EXISTS dia_resp (pid TEXT NOT NULL, dia TEXT NOT NULL, hora INTEGER NOT NULL, id INTEGER NOT NULL, a INTEGER, wa INTEGER, esc INTEGER NOT NULL DEFAULT 0, sab TEXT, t INTEGER NOT NULL, PRIMARY KEY (pid, dia, hora));
CREATE INDEX IF NOT EXISTS dia_resp_dia ON dia_resp (dia);
CREATE INDEX IF NOT EXISTS dia_resp_pid ON dia_resp (pid, dia);   -- /dia/mias: solo las filas de esa persona
-- El ranking, contado por el servidor (2/1/2027): una fila por persona y semana, que suma sola al guardar cada respuesta. sab: la última hora respondida del sábado.
-- De momento no lo lee nadie: scripts/ranking-repara.mjs lo compara cada hora con las respuestas y corrige lo que no cuadre (una pregunta a la que se le cambia la buena).
CREATE TABLE IF NOT EXISTS rk_semana (sem TEXT NOT NULL, pid TEXT NOT NULL, resp INTEGER NOT NULL, ok INTEGER NOT NULL, ko INTEGER NOT NULL, sab INTEGER, PRIMARY KEY (sem, pid)) WITHOUT ROWID;
INSERT INTO rk_semana SELECT date(r.dia, '-6 days', 'weekday 1') AS sem, r.pid, COUNT(*), TOTAL(r.wa IS NULL AND r.a = json_extract(q.j, '$.c')), TOTAL(r.wa IS NULL AND r.a <> json_extract(q.j, '$.c')), MAX(CASE WHEN strftime('%w', r.dia) = '6' THEN r.hora END)
  FROM (SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM rk_semana)) CROSS JOIN dia_resp r LEFT JOIN preguntas q ON q.id = r.id GROUP BY 1, 2;
CREATE TRIGGER IF NOT EXISTS al_responder AFTER INSERT ON dia_resp BEGIN
  INSERT INTO rk_semana SELECT date(new.dia, '-6 days', 'weekday 1'), new.pid, 1, IFNULL(new.wa IS NULL AND new.a = c, 0), IFNULL(new.wa IS NULL AND new.a <> c, 0), CASE WHEN strftime('%w', new.dia) = '6' THEN new.hora END
    FROM (SELECT (SELECT json_extract(j, '$.c') FROM preguntas WHERE id = new.id) AS c) WHERE true
    ON CONFLICT (sem, pid) DO UPDATE SET resp = resp + 1, ok = ok + excluded.ok, ko = ko + excluded.ko, sab = MAX(IFNULL(sab, excluded.sab), IFNULL(excluded.sab, sab));
END;
-- El desempate del Ayuntamiento (2/1/2027): el intento de cada persona, con sus respuestas. Como bcm_des.
CREATE TABLE IF NOT EXISTS rk_des (sem TEXT NOT NULL, pid TEXT NOT NULL, ini INTEGER NOT NULL, a TEXT NOT NULL DEFAULT '[]', pts INTEGER NOT NULL DEFAULT 0, mejor INTEGER NOT NULL DEFAULT 0, aciertos INTEGER NOT NULL DEFAULT 0, fallos INTEGER NOT NULL DEFAULT 0, fin INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (sem, pid));
-- El buzón de cada persona (2/1/2027, servidor/src/buzon.js; antes en Firestore). chulitos: res, cómo le fue con él (ok, ko, bl, esc); visto: quien lo lanzó ya lo sabe.
-- charlas: una por pareja (id: los dos pid en orden), con el último turno: m, hasta 4 mensajes de `de`.
CREATE TABLE IF NOT EXISTS chulitos (id TEXT PRIMARY KEY, de TEXT NOT NULL, para TEXT NOT NULL, de_n TEXT, para_n TEXT, dia TEXT NOT NULL, t INTEGER NOT NULL, usado INTEGER NOT NULL DEFAULT 0, q TEXT, res TEXT, t2 INTEGER, visto INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS chulitos_para ON chulitos (para, dia);
CREATE INDEX IF NOT EXISTS chulitos_sin ON chulitos (para) WHERE usado = 0;
CREATE INDEX IF NOT EXISTS chulitos_de ON chulitos (de) WHERE usado = 1 AND visto = 0;
CREATE TABLE IF NOT EXISTS charlas (id TEXT PRIMARY KEY, de TEXT NOT NULL, para TEXT NOT NULL, m TEXT NOT NULL, t INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS charlas_de ON charlas (de);
CREATE INDEX IF NOT EXISTS charlas_para ON charlas (para);
-- Las cuentas de la semana ya hechas (1/1/2027, servidor/src/semana.js): se rehacen cada hora y se borran al día.
CREATE TABLE IF NOT EXISTS semana_hecha (k TEXT PRIMARY KEY, t INTEGER NOT NULL, j TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS dia_historia (pid TEXT PRIMARY KEY, t INTEGER NOT NULL);   -- /dia/historia, una vez por persona
-- Intervención de las 20:00 (24/12/2026): escenas, los dibujos y textos de cada una (los carga el repo de datos); dia_pasos, las decisiones de cada persona.
CREATE TABLE IF NOT EXISTS escenas (id INTEGER NOT NULL, n INTEGER NOT NULL, j TEXT NOT NULL, PRIMARY KEY (id, n));
CREATE TABLE IF NOT EXISTS dia_pasos (pid TEXT NOT NULL, dia TEXT NOT NULL, hora INTEGER NOT NULL, n INTEGER NOT NULL, a INTEGER NOT NULL, PRIMARY KEY (pid, dia, hora, n));
CREATE TABLE IF NOT EXISTS dia_tir (pid TEXT NOT NULL, dia TEXT NOT NULL, r TEXT NOT NULL, PRIMARY KEY (pid, dia));
CREATE TABLE IF NOT EXISTS dia_gasto (pid TEXT NOT NULL, k TEXT NOT NULL, t TEXT NOT NULL, x TEXT, PRIMARY KEY (pid, k));
-- Cuántos han marcado cada opción de cada pregunta de Hoy, sin saber quién (31/12/2026). Antes, en Firestore («votos»): allí queda lo contado hasta entonces y lo de quien no tiene cuenta, y se suma.
CREATE TABLE IF NOT EXISTS dia_conteo (id INTEGER PRIMARY KEY, o0 INTEGER NOT NULL DEFAULT 0, o1 INTEGER NOT NULL DEFAULT 0, o2 INTEGER NOT NULL DEFAULT 0, o3 INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS dia_traspaso (pid TEXT PRIMARY KEY, t INTEGER NOT NULL);
-- El widget de Android (25/12/2026, servidor/src/widget.js): cod, lo que se escribe en Perfil; h, la huella de su llave (NULL hasta que el widget se presenta).
CREATE TABLE IF NOT EXISTS widgets (cod TEXT PRIMARY KEY, pid TEXT NOT NULL, h TEXT, t INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS widgets_pid ON widgets (pid);
-- Primer día de cada cuenta nueva (23/12/2026): ese día le salen las 12 de BIENVENIDA (servidor/src/dia.js) en vez de las del calendario.
CREATE TABLE IF NOT EXISTS dia_nuevo (pid TEXT PRIMARY KEY, dia TEXT NOT NULL);
-- «Hoy» de la Comunidad de Madrid (24/12/2026, servidor/src/hoy-bcm.js): las 12 de cada día, las respuestas (ok: 1, 0 o null si fue en blanco) y el primer día de cada persona.
CREATE TABLE IF NOT EXISTS bcm_plan (fecha TEXT PRIMARY KEY, ids TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bcm_dia_resp (dia TEXT NOT NULL, pid TEXT NOT NULL, hora INTEGER NOT NULL, id INTEGER NOT NULL, a INTEGER, ok INTEGER, t INTEGER NOT NULL, PRIMARY KEY (dia, pid, hora));
CREATE TABLE IF NOT EXISTS bcm_dia_nuevo (pid TEXT PRIMARY KEY, dia TEXT NOT NULL);
-- Su tirada y sus comodines (25/12/2026), aparte de los del Ayuntamiento. x: las tachadas del 50/50 o, con escudo, la opción fallada que ha salvado.
CREATE TABLE IF NOT EXISTS bcm_tir (pid TEXT NOT NULL, dia TEXT NOT NULL, r TEXT NOT NULL, PRIMARY KEY (pid, dia));
CREATE TABLE IF NOT EXISTS bcm_gasto (pid TEXT NOT NULL, dia TEXT NOT NULL, hora INTEGER NOT NULL, t TEXT NOT NULL, x TEXT, PRIMARY KEY (pid, dia, hora));
-- Cuántos han marcado cada opción de cada pregunta de ese «Hoy», para los porcentajes. Sin saber quién.
CREATE TABLE IF NOT EXISTS bcm_dia_conteo (id INTEGER PRIMARY KEY, o0 INTEGER NOT NULL DEFAULT 0, o1 INTEGER NOT NULL DEFAULT 0, o2 INTEGER NOT NULL DEFAULT 0, o3 INTEGER NOT NULL DEFAULT 0);
-- Su desempate, con psicotécnico (25/12/2026, servidor/src/desempate-bcm.js): las preguntas de cada semana y el intento de cada persona.
CREATE TABLE IF NOT EXISTS bcm_desempate (sem TEXT PRIMARY KEY, j TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bcm_des (sem TEXT NOT NULL, pid TEXT NOT NULL, ini INTEGER NOT NULL, a TEXT NOT NULL DEFAULT '[]', pts INTEGER NOT NULL DEFAULT 0, mejor INTEGER NOT NULL DEFAULT 0, aciertos INTEGER NOT NULL DEFAULT 0, fallos INTEGER NOT NULL DEFAULT 0, fin INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (sem, pid));
-- Sus cartas (las gana el nivel): p, la puesta (0, ninguna); v, la última descubierta. Y las preguntas de Hoy que guarda cada uno, con lo que respondió.
CREATE TABLE IF NOT EXISTS bcm_carta (pid TEXT PRIMARY KEY, p INTEGER NOT NULL DEFAULT 0, v INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS bcm_guard (pid TEXT NOT NULL, id INTEGER NOT NULL, a INTEGER, t INTEGER NOT NULL, PRIMARY KEY (pid, id));
-- Puntos de cada persona en la Comunidad de Madrid, para su nivel (24/12/2026, servidor/src/nivel.js). sem: la última semana en que publicó.
-- bcm_puntos es la primera, que contaba el psicotécnico (Pedro, 24/12, 19:00: «que no den»): al estrenar bcm_exp se pasa todo menos eso, una sola vez.
CREATE TABLE IF NOT EXISTS bcm_puntos (pid TEXT PRIMARY KEY, x INTEGER NOT NULL, sem TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS bcm_exp (pid TEXT PRIMARY KEY, x INTEGER NOT NULL, sem TEXT NOT NULL DEFAULT '');
INSERT INTO bcm_exp SELECT p.pid, MAX(0, p.x - IFNULL((SELECT SUM(10 * (MIN(a, 40) - MIN(b, 40)) + 2 * (MAX(0, a - 40) - MAX(0, b - 40)) + 40 * ((n >= 30) - (m >= 30))) FROM (
  SELECT SUM(puntuan) AS a, SUM(ok + ko) AS n, SUM(CASE WHEN tipo GLOB 'bcm-*' THEN puntuan ELSE 0 END) AS b, SUM(CASE WHEN tipo GLOB 'bcm-*' THEN ok + ko ELSE 0 END) AS m
  FROM test_tandas t WHERE t.pid = p.pid AND ok IS NOT NULL AND (tipo GLOB 'bcm-*' OR tipo GLOB 'psi-*') GROUP BY fin)), 0)), p.sem
  FROM (SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM bcm_exp)) CROSS JOIN bcm_puntos p;
-- Cartas de evento (22/12/2026): quién ha ganado cada una y su número, por orden de llegada.
CREATE TABLE IF NOT EXISTS cartas_evento (carta INTEGER NOT NULL, pid TEXT NOT NULL, n INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (carta, pid), UNIQUE (carta, n));
-- Notas del dueño mientras estudia (22/12/2026). id: «q:123» (pregunta), «c:<id>» (tarjeta) o «w:<hora>» (la web); «s:<pid>:<hora>», sugerencia de otra persona. hecha: ya la ha resuelto Claude.
CREATE TABLE IF NOT EXISTS notas (id TEXT PRIMARY KEY, t INTEGER NOT NULL, ref TEXT NOT NULL, ctx TEXT NOT NULL, texto TEXT NOT NULL, hecha INTEGER NOT NULL DEFAULT 0);
-- Stripe (18/12/2026): a qué cliente de Stripe corresponde cada perfil (para «Gestionar suscripción»), la casilla de empezar ya
-- (prueba de que se aceptó perder el desistimiento) y quién ha pedido desistir (Pedro decide en Stripe si se devuelve el dinero).
CREATE TABLE IF NOT EXISTS clientes (pid TEXT PRIMARY KEY, cliente TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS consentimientos (pid TEXT NOT NULL, t INTEGER NOT NULL, producto TEXT NOT NULL, sesion TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS consentimientos_pid ON consentimientos (pid, t);
-- El último aviso atendido de cada suscripción (25/12/2026): t, su hora (s); fin: 1 si ya se dio de baja. Los que llegan repetidos o desordenados no cambian nada.
CREATE TABLE IF NOT EXISTS avisos_stripe (ref TEXT PRIMARY KEY, pid TEXT NOT NULL, t INTEGER NOT NULL, fin INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS desistimientos (pid TEXT NOT NULL, t INTEGER NOT NULL, subs TEXT NOT NULL);
-- Gastos del negocio para el 303 y el 130 (23/12/2026), en céntimos. Los apunta Pedro en el Panel; las comisiones de Stripe no van aquí: salen de Stripe.
CREATE TABLE IF NOT EXISTS gastos (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, concepto TEXT NOT NULL, base INTEGER NOT NULL, iva INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS gastos_fecha ON gastos (fecha);
-- Facturas de gasto con lo que piden los libros (24/12/2026). Sustituye a gastos: lo que hubiera pasa aquí y se quita de allí. tipo: 21, 10, 4, ue, fuera o no. fijo: el gasto repetido del que sale.
CREATE TABLE IF NOT EXISTS facturas (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, concepto TEXT NOT NULL, proveedor TEXT NOT NULL DEFAULT '', nif TEXT NOT NULL DEFAULT '', numero TEXT NOT NULL DEFAULT '', tipo TEXT NOT NULL, base INTEGER NOT NULL, iva INTEGER NOT NULL, fijo INTEGER, UNIQUE (fijo, fecha));
CREATE INDEX IF NOT EXISTS facturas_fecha ON facturas (fecha);
CREATE INDEX IF NOT EXISTS facturas_numero ON facturas (numero, nif);
INSERT INTO facturas (fecha, concepto, tipo, base, iva) SELECT fecha, concepto, CASE WHEN iva > 0 THEN '21' ELSE 'no' END, base, iva FROM gastos;
DELETE FROM gastos;
CREATE TABLE IF NOT EXISTS facturas_foto (id INTEGER PRIMARY KEY, tipo TEXT NOT NULL, datos TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS gastos_fijos (id INTEGER PRIMARY KEY AUTOINCREMENT, concepto TEXT NOT NULL, proveedor TEXT NOT NULL, nif TEXT NOT NULL, tipo TEXT NOT NULL, base INTEGER NOT NULL, iva INTEGER NOT NULL, dia INTEGER NOT NULL, ultimo TEXT NOT NULL);
-- Lo ya hecho en Hacienda: modelos presentados (con su resultado) y trámites. Claves en hacienda-reglas.js.
CREATE TABLE IF NOT EXISTS hac_hecho (clave TEXT PRIMARY KEY, valor TEXT NOT NULL, t INTEGER NOT NULL);
-- Lo de Stripe de cada trimestre cerrado, ya sumado: así no se vuelve a pedir.
CREATE TABLE IF NOT EXISTS hac_tri (clave TEXT PRIMARY KEY, datos TEXT NOT NULL);
-- Aparatos que se reparten en varios años (25/12/2026): la factura está en facturas.
CREATE TABLE IF NOT EXISTS facturas_bien (id INTEGER PRIMARY KEY);
-- Justificantes de lo presentado, en PDF. Misma clave que hac_hecho.
CREATE TABLE IF NOT EXISTS hac_doc (clave TEXT PRIMARY KEY, tipo TEXT NOT NULL, datos TEXT NOT NULL);
-- Renovaciones que no se han podido cobrar (23/12/2026): ref = suscripción de Stripe; desde = cuándo empezó el mes sin pagar (ms). Se borra al cobrarse o al darse de baja.
CREATE TABLE IF NOT EXISTS impagos (pid TEXT NOT NULL, ref TEXT NOT NULL, desde INTEGER NOT NULL, PRIMARY KEY (pid, ref));
-- Quién ha pedido que se le avise cuando se abra la venta (23/12/2026). Sin precio cerrado ni compromiso.
CREATE TABLE IF NOT EXISTS reservas (pid TEXT PRIMARY KEY, producto TEXT NOT NULL, t INTEGER NOT NULL);
-- Quién ha probado cada demo ('test' o 'monkey') y qué día la primera vez (23/12/2026), para el Panel: una fila por persona y demo.
-- La de Monkey se llena una vez con lo ya entregado de sus versiones 1.0 a 1.5 (cada versión tiene su clave); la de Test no dejaba rastro.
CREATE TABLE IF NOT EXISTS demos (pid TEXT NOT NULL, que TEXT NOT NULL, dia TEXT NOT NULL, PRIMARY KEY (pid, que));
INSERT INTO demos SELECT pid, 'monkey', MIN(dia) FROM (SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM demos WHERE que = 'monkey')) CROSS JOIN maz_entregas
  WHERE mazo IN ('4e7d9135327d2f65cc6c', '41e220b30f59b7e54f0e', '02b6f2bedde76392ac25', 'd6de98a2b3012d29779e', 'c255a85fe454bac9fc4d', '5eff042288b9e14233ee') AND pid NOT IN (SELECT pid FROM maz_duenos) GROUP BY pid;
-- RETIRADO el 30/12/2026 (Pedro): ya no se escribe ni se lee; se queda lo que hubiera. Invitaciones (23/12/2026): el código del enlace de cada uno y, por invitado, quién le trajo (de), cuándo creó la cuenta (t) y cuándo respondió su primera pregunta (ok).
CREATE TABLE IF NOT EXISTS inv_codigos (pid TEXT PRIMARY KEY, codigo TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS invitados (pid TEXT PRIMARY KEY, de TEXT NOT NULL, t INTEGER NOT NULL, ok INTEGER);
CREATE INDEX IF NOT EXISTS invitados_de ON invitados (de);
-- De qué canal llega la gente nueva y hasta dónde sigue (25/12/2026): un recuento por día de llegada, canal y paso, sin ningún dato de quién.
CREATE TABLE IF NOT EXISTS canales (dia TEXT NOT NULL, de TEXT NOT NULL, paso TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (dia, de, paso));
-- La lista propia de cada Open (30/12/2026), que carga el repo de datos: n de 1 a 95, las preguntas en su orden; n = 0, la que está mal a propósito
-- ({i: su posición, porque}), aparte para que no viaje con ellas antes del ranking. Y la que señala cada uno al terminar.
CREATE TABLE IF NOT EXISTS open_preguntas (fecha TEXT NOT NULL, n INTEGER NOT NULL, j TEXT NOT NULL, PRIMARY KEY (fecha, n));
CREATE TABLE IF NOT EXISTS open_senaladas (fecha TEXT NOT NULL, pid TEXT NOT NULL, i INTEGER NOT NULL, por TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (fecha, pid));
-- RETIRADA el 31/12/2026 (Pedro): ya no se escribe ni se lee. Votación del Open (25/12/2026): 0, todos contra todos; 1, en equipos de 3.
CREATE TABLE IF NOT EXISTS open_votos (pid TEXT PRIMARY KEY, v INTEGER NOT NULL, t INTEGER NOT NULL);
-- Equipos del Open: en cuál está cada uno. El equipo es su código, el del enlace; sin nadie dentro, no existe.
CREATE TABLE IF NOT EXISTS open_equipos (pid TEXT PRIMARY KEY, codigo TEXT NOT NULL, t INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS open_equipos_codigo ON open_equipos (codigo, t);
-- Cómo juega cada uno el Open: 1 solo, 2 en dúo, 3 en trío. El tope de un equipo es el modo de los suyos (los de antes de elegirlo, 3).
CREATE TABLE IF NOT EXISTS open_modo (pid TEXT PRIMARY KEY, n INTEGER NOT NULL, t INTEGER NOT NULL);
-- «Busco dúo» (26/12/2026): los equipos que buscan a alguien (activa = 1) o que se completaron así (0). Y quién no quiere volver a coincidir con quién, en los dos sentidos.
CREATE TABLE IF NOT EXISTS open_busca (codigo TEXT PRIMARY KEY, activa INTEGER NOT NULL, t INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS open_busca_activa ON open_busca (activa, t);
CREATE TABLE IF NOT EXISTS open_evita (a TEXT NOT NULL, b TEXT NOT NULL, PRIMARY KEY (a, b));
-- Con quién hizo cada uno cada Open. Se apunta el equipo entero cuando empieza el primero, y desde ahí está cerrado. '' es sin equipo.
CREATE TABLE IF NOT EXISTS open_alineacion (fecha TEXT NOT NULL, pid TEXT NOT NULL, codigo TEXT NOT NULL, PRIMARY KEY (fecha, pid));
CREATE INDEX IF NOT EXISTS open_alineacion_codigo ON open_alineacion (fecha, codigo);
-- Juego limpio (31/12/2026, servidor/src/limpio.js): ap, un número al azar de cada navegador, y con qué cuentas ha respondido. Y cuántas veces (n) y segundos (s) se
-- salió de la página con una pregunta delante: en Hoy, una fila solo si se salió; en el Open, una por persona, {posición: [veces, segundos]}.
CREATE TABLE IF NOT EXISTS aparatos (ap TEXT NOT NULL, pid TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (ap, pid));
CREATE TABLE IF NOT EXISTS dia_fuera (dia TEXT NOT NULL, pid TEXT NOT NULL, hora INTEGER NOT NULL, n INTEGER NOT NULL, s INTEGER NOT NULL, PRIMARY KEY (dia, pid, hora));
CREATE TABLE IF NOT EXISTS open_fuera (fecha TEXT NOT NULL, pid TEXT NOT NULL, j TEXT NOT NULL, PRIMARY KEY (fecha, pid));
-- Racha compartida (25/12/2026): a invitó, b entró con el enlace (NULL: aún nadie). n, los días seguidos hasta `dia`; ta y tb, el último día que cada uno dio un toque.
CREATE TABLE IF NOT EXISTS rachas (codigo TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT, n INTEGER NOT NULL DEFAULT 0, dia TEXT NOT NULL, ta TEXT, tb TEXT, t INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS rachas_a ON rachas (a);
CREATE INDEX IF NOT EXISTS rachas_b ON rachas (b);

-- Miniaturas de perfil (30/12): '' = la quitó.
CREATE TABLE IF NOT EXISTS fotos (pid TEXT PRIMARY KEY, f TEXT NOT NULL);
-- Índice del banco por tema (22/12): Test y el Open leen estas ~80 filas en vez de las 6.700 preguntas. Aquí solo se llena si está vacío;
-- lo rehace cada carga de preguntas (scripts/cargar_d1.py del repo de datos: las mismas órdenes, vaciándolo antes). esp: con int, ex, dib o ded (reservadas para Hoy).
CREATE TABLE IF NOT EXISTS indice (t TEXT NOT NULL, m TEXT NOT NULL, ids TEXT NOT NULL, esp TEXT NOT NULL, fuera TEXT NOT NULL, PRIMARY KEY (t, m));
INSERT INTO indice SELECT t, m, json_group_array(id), json_group_array(id) FILTER (WHERE e), json_group_array(id) FILTER (WHERE f) FROM (SELECT id, json_extract(j, '$.t') AS t, IFNULL(json_extract(j, '$.src.m'), '') AS m,
  COALESCE(json_extract(j, '$.int'), json_extract(j, '$.ex'), json_extract(j, '$.dib'), json_extract(j, '$.ded')) IS NOT NULL AS e, json_extract(j, '$.fuera') IS NOT NULL AS f FROM (SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM indice)) CROSS JOIN preguntas) WHERE t IS NOT NULL GROUP BY t, m;
-- Lo mismo para las rápidas: una fila por tema con sus números, en vez de leer las 5.000.
CREATE TABLE IF NOT EXISTS indice_rap (t TEXT PRIMARY KEY, ids TEXT NOT NULL);
INSERT INTO indice_rap SELECT json_extract(j, '$.t') AS t, json_group_array(id) FROM (SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM indice_rap)) CROSS JOIN rapidas GROUP BY t;
