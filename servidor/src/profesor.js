// Profesor IA en el servidor (12/12/2026, decisión del usuario: «un modelo de verdad en el servidor,
// limitando las preguntas»). POST /profesor {duda, dispositivo, historial?}:
//   1. Si la misma duda (sin conversación previa) ya tiene una respuesta guardada y nadie la ha
//      valorado mal, la devuelve sin gastar cupo ni modelo.
//   2. Límites diarios (por dispositivo, por IP y total) para no pasar de la asignación gratuita de
//      Workers AI (10.000 neuronas/día; al superarla, el plan gratuito da error, no cobra).
//   3. Busca en D1 (tabla FTS5 «temario», con los manuales y las fichas del profesor) candidatos por
//      palabras y los reordena por significado con embeddings multilingües (bge-m3), para que una duda
//      dicha con otras palabras encuentre su página.
//   4. Un modelo de Workers AI explica con ese material, con sus páginas. La respuesta se guarda (para
//      reutilizarla y para revisar las mal valoradas) y se puede valorar con POST /profesor/valorar.
// El temario nunca sale entero: solo los fragmentos que van al modelo y las citas de la respuesta.

export const MODELO = '@cf/qwen/qwen3-30b-a3b-fp8';
// Si el primero falla o no devuelve texto, se prueba el siguiente (y se cuenta en el detalle del error).
// Ojo: los de respaldo gastan ~5 veces más neuronas por duda que Qwen3.
export const MODELOS = [MODELO, '@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/google/gemma-3-12b-it'];
export const EMBEDDINGS = '@cf/baai/bge-m3';
// Nombre corto que ve el alumno.
export const nombreModelo = m => ({[MODELOS[0]]: 'Qwen3 30B', [MODELOS[1]]: 'Llama 3.3 70B', [MODELOS[2]]: 'Gemma 3 12B'})[m] || String(m || '').split('/').pop();
// Topes por día (hora de Madrid). Con Qwen3, cada duda gasta ~35 neuronas (≈ 3.500 tokens de entrada,
// ≈ 500 de salida y ≈ 5 de embeddings): 250 dudas ≈ 8.750 de las 10.000 gratuitas. Las respuestas
// guardadas no cuentan.
export const LIMITES = {dispositivo: 10, ip: 25, total: 250};
// Sube al cambiar el material o las reglas: las respuestas guardadas con otra versión no se reutilizan.
export const VERSION = 2;
const MAX_DUDA = 600, MAX_HISTORIAL = 6, MAX_TURNO = 1500, K = 6, K_FICHAS = 3, CAND = 24, CAND_FICHAS = 8, MAX_EMB = 700;

const VACIAS = new Set(('a al algo ante como con contra cual cuales cuando de del desde donde e el ella ellas ellos en entre era es esa ese eso esta este esto fue ha hay la las le les lo los mas me mi muy no nos o otra otro para pero por porque que quien se ser si sin sobre su sus te tiene tienen tu un una unas uno unos y ya yo ' +
  'entiendo entender explica explicame explicar significa sirve puedes podrias dime quiero saber duda dudas hola gracias bien mejor facil ejemplo pon ponme vale sigue mas otra vez examen nada tema supiera entendido todo practico intervencion bombero bomberos suelen preguntar pregunta trampas trampa').split(' '));
const SINONIMOS = [
  'apagar extincion extinguir extintor', 'quemar arder combustion inflamar', 'calentar calor temperatura',
  'pesado ligero densidad', 'ahogar asfixia sofocacion', 'respirar respiratoria respiracion',
  'peligrosa peligroso peligro riesgo', 'derrumbe colapso hundimiento ruina', 'grieta fisura',
  'herido victima paciente', 'escalera autoescala', 'cuerda cordino', 'corriente intensidad', 'magnitud intensidad tension resistencia',
  'humo gases', 'explosion deflagracion detonacion', 'agua hidraulica caudal', 'coche vehiculo turismo', 'casa vivienda edificio',
  'altura caida anticaidas', 'ascensor elevador', 'quemadura quemado', 'corazon cardiaco', 'oxigeno comburente',
].map(l => l.split(' '));

export const normal = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ]+/g, ' ').trim();

// Consulta FTS5: palabras con contenido, recortadas para que casen las terminaciones (prefijo*),
// más sinónimos; unidas con OR para que el orden lo decida bm25.
export function consultaFTS(duda) {
  const pal = normal(duda).split(' ').filter(w => w.length > 2 && !VACIAS.has(w));
  const extra = SINONIMOS.filter(g => g.some(x => pal.some(w => w.startsWith(x.slice(0, 5))))).flat();
  const raiz = w => /^\d+$/.test(w) ? w : w.length > 5 ? w.slice(0, Math.max(5, w.length - 2)) : w;
  const terminos = [...new Set([...pal, ...extra].map(raiz))].slice(0, 18);
  return terminos.map(t => `"${t}"*`).join(' OR ');
}

// Lo que se busca: la duda y, si es una continuación («¿y eso por qué?», «ponme un ejemplo»), también
// la duda anterior del alumno, para no quedarse sin material en la conversación.
export function textoBusqueda(duda, historial = []) {
  const previa = [...historial].reverse().find(m => m && m.role === 'user' && typeof m.content === 'string');
  const propias = normal(duda).split(' ').filter(w => w.length > 2 && !VACIAS.has(w)).length;
  return previa && propias < 3 ? `${duda} ${previa.content.slice(0, 300)}` : duda;
}

export const SISTEMA = `Eres el profesor de un asistente de estudio para la oposición de Bombero Especialista del Ayuntamiento de Madrid. Resuelves dudas del temario a alumnos que pueden no saber nada del tema. Tu objetivo es que lo ENTIENDAN y lo recuerden en el examen, no solo darles el dato.

Cómo responder:
1. Empieza contestando directamente en una o dos frases (el dato o la idea clave).
2. Después explica el PORQUÉ paso a paso, con lenguaje sencillo: la causa física, química, legal o práctica. Saca las consecuencias prácticas para un bombero en una intervención (qué pasa, qué hay que hacer y por qué).
3. Si ayuda a entenderlo, añade un ejemplo cotidiano o una analogía, y di en qué falla si puede confundir.
4. Termina con una línea «**Para el examen:**» con el dato exacto del manual, la cifra o la trampa típica, si el material la da.

Reglas:
- Basa los datos en el MATERIAL (fragmentos de los manuales oficiales y fichas del profesor). Cita entre corchetes la fuente justo después de lo que afirmas, tal como aparece en el material, p. ej. [Tema 18, pág. 17]. Nunca inventes cifras, artículos, normas ni páginas.
- Si el material no trata la duda, dilo claramente al principio («Esto no viene en el material que tengo del temario») y, si puedes, da una explicación general breve sin citas, avisando de que no es del manual. Sugiere en qué tema mirar si lo sabes.
- Si el material avisa de que el manual difiere de la realidad, di qué pone el manual (es lo que cuenta en el examen) y cómo es en la realidad.
- Si el alumno pega una pregunta tipo test con opciones, no digas qué opción es la correcta ni descartes opciones: explica los conceptos que necesita para decidir él.
- Si el alumno dice que no lo entiende o pide otra explicación, cambia de enfoque: más sencillo, otra analogía o un esquema por pasos; no repitas lo mismo.
- Formato: párrafos cortos; negrita solo para 2-5 términos clave; listas con guiones cuando haya pasos, causas o comparaciones. Sin títulos. Entre 120 y 300 palabras salvo que pidan más o menos.
- Responde siempre en español de España, de tú.`;

export function construirMensajes(duda, fragmentos, historial = []) {
  const material = fragmentos.map((f, i) => `[${i + 1}] (${f.fuente})\n${f.texto}`).join('\n\n') || '(no se ha encontrado nada en el temario)';
  const previos = historial.slice(-MAX_HISTORIAL).filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map(m => ({role: m.role, content: m.content.slice(0, MAX_TURNO)}));
  return [
    {role: 'system', content: SISTEMA},
    ...previos,
    {role: 'user', content: `MATERIAL:\n${material}\n\nDUDA DEL ALUMNO: ${duda}\n\n/no_think`},
  ];
}

// Texto de la respuesta del modelo, sea cual sea el formato de Workers AI; sin el razonamiento interno.
export function textoModelo(r) {
  let t = typeof r === 'string' ? r : r && (r.response ?? (r.choices && r.choices[0] && (r.choices[0].message?.content ?? r.choices[0].text)) ?? r.result?.response);
  if (t && typeof t === 'object') t = t.content ?? t.text ?? JSON.stringify(t);
  return String(t ?? '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/^[\s\S]*?<\/think>/, '').trim();
}

const coseno = (a, b) => { let p = 0, na = 0, nb = 0; for (let i = 0; i < a.length; i++) { p += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return p / (Math.sqrt(na * nb) || 1); };

// Reordena los candidatos de bm25 por significado (fusión de rangos: pesa el doble el de embeddings).
// Si los embeddings fallan, se queda el orden de bm25.
export async function reordenar(ai, consulta, candidatos) {
  if (!ai || candidatos.length < 2) return candidatos;
  try {
    const r = await ai.run(EMBEDDINGS, {text: [consulta, ...candidatos.map(c => c.texto.slice(0, MAX_EMB))]});
    const v = r && r.data;
    if (!Array.isArray(v) || v.length !== candidatos.length + 1) return candidatos;
    const sim = candidatos.map((c, i) => ({c, i, s: coseno(v[0], v[i + 1])}));
    const rangoSem = new Map([...sim].sort((a, b) => b.s - a.s).map((x, r) => [x.i, r]));
    return sim.map(x => ({c: x.c, f: 1 / (60 + x.i) + 2 / (60 + rangoSem.get(x.i))})).sort((a, b) => b.f - a.f).map(x => x.c);
  } catch { return candidatos; }
}

// Suma una consulta a cada contador del día y dice si alguno se ha pasado.
export async function contar(db, dia, claves) {
  const r = {};
  for (const [nombre, clave] of Object.entries(claves)) {
    const fila = await db.prepare('INSERT INTO uso (dia, clave, n) VALUES (?1, ?2, 1) ON CONFLICT(dia, clave) DO UPDATE SET n = n + 1 RETURNING n')
      .bind(dia, clave).first();
    r[nombre] = fila ? fila.n : 1;
  }
  return r;
}

export async function resumen(texto) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(h)].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
}
// Clave de la memoria de respuestas: la duda normalizada (sin tildes, signos ni mayúsculas) y la versión.
export const claveDuda = duda => resumen(`v${VERSION}|${normal(duda)}`);

// Atiende POST /profesor. responder(obj, status) construye la respuesta con las cabeceras del servidor.
export async function atenderProfesor(req, env, {dia, responder, limites = LIMITES}) {
  let cuerpo;
  try { cuerpo = await req.json(); } catch { return responder({error: 'cuerpo no válido'}, 400); }
  const duda = String(cuerpo && cuerpo.duda || '').trim().slice(0, MAX_DUDA);
  const dispositivo = String(cuerpo && cuerpo.dispositivo || '');
  const historial = Array.isArray(cuerpo && cuerpo.historial) ? cuerpo.historial : [];
  if (duda.length < 3) return responder({error: 'Escribe tu duda.'}, 400);
  if (!/^[a-zA-Z0-9-]{8,64}$/.test(dispositivo)) return responder({error: 'dispositivo no válido'}, 400);
  if (!env.AI) return responder({error: 'El profesor del servidor no está activado.'}, 503);

  // 1. Respuesta guardada (solo dudas sueltas, sin conversación: con conversación depende del contexto).
  const clave = historial.length ? null : await claveDuda(duda);
  if (clave) {
    const g = await env.DB.prepare('SELECT id, texto, fuentes, modelo FROM respuestas WHERE clave = ?1 AND malas = 0 ORDER BY buenas DESC, creada DESC LIMIT 1').bind(clave).first();
    if (g) return responder({id: g.id, texto: g.texto, fuentes: JSON.parse(g.fuentes || '[]'), modelo: nombreModelo(g.modelo), guardada: true, quedan: null});
  }

  // 2. Límites.
  const ip = await resumen(req.headers.get('cf-connecting-ip') || 'sin-ip');
  const n = await contar(env.DB, dia, {dispositivo: `d:${dispositivo}`, ip: `ip:${ip}`, total: 'total'});
  const quedan = Math.max(0, limites.dispositivo - n.dispositivo);
  if (n.dispositivo > limites.dispositivo || n.ip > limites.ip) return responder({error: `Hoy ya has usado tus ${limites.dispositivo} dudas. Mañana puedes seguir.`, quedan: 0, limite: true}, 429);
  if (n.total > limites.total) return responder({error: 'El profesor ha llegado hoy a su límite de dudas para todos. Vuelve mañana.', quedan, limite: true}, 429);

  // 3. Material: candidatos por palabras (fichas aparte: compiten mal en bm25 por ser largas) y orden por significado.
  const busqueda = textoBusqueda(duda, historial);
  const q = consultaFTS(busqueda);
  let fragmentos = [];
  if (q) {
    const buscar = async (filtro, k) => ((await env.DB.prepare(`SELECT texto, fuente FROM temario WHERE temario MATCH ?1 AND fuente ${filtro} 'Ficha del profesor%' ORDER BY bm25(temario) LIMIT ?2`).bind(q, k).all()) || {}).results || [];
    const [fichas, trozos] = await Promise.all([buscar('LIKE', CAND_FICHAS), buscar('NOT LIKE', CAND)]);
    const vistos = new Set();
    const unicos = l => l.filter(f => { const k = f.fuente + '|' + f.texto.slice(0, 80); if (vistos.has(k)) return false; vistos.add(k); return true; });
    const orden = await reordenar(env.AI, busqueda, unicos([...fichas, ...trozos]));
    const esFicha = f => f.fuente.startsWith('Ficha del profesor');
    fragmentos = [...orden.filter(esFicha).slice(0, K_FICHAS), ...orden.filter(f => !esFicha(f)).slice(0, K)];
  }

  // 4. Modelo.
  const mensajes = construirMensajes(duda, fragmentos, historial);
  let texto = '', modelo = null; const fallos = [];
  for (const m of MODELOS) {
    try {
      texto = textoModelo(await env.AI.run(m, {messages: mensajes, max_tokens: 1000, temperature: 0.3}));
      if (texto) { modelo = m; break; }
      fallos.push(`${m.split('/').pop()}: sin texto`);
    } catch (e) {
      fallos.push(`${m.split('/').pop()}: ${String((e && e.message) || e).slice(0, 160)}`);
    }
  }
  if (!texto) return responder({error: 'El profesor no ha podido responder ahora. Inténtalo en un rato.', detalle: fallos.join(' | '), quedan}, 502);
  // Fuentes: las que cita la respuesta, en el orden del material; si no cita ninguna, todo lo consultado.
  const consultadas = [...new Set(fragmentos.map(f => f.fuente))];
  const citadas = consultadas.filter(f => texto.includes(f.replace(/^Ficha del profesor: [^·]*· /, '').split(';')[0].trim()));
  const fuentes = citadas.length ? citadas : consultadas;
  const id = crypto.randomUUID();
  try {
    await env.DB.prepare('INSERT INTO respuestas (id, clave, duda, texto, fuentes, modelo, dia, creada) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)')
      .bind(id, clave, duda, texto, JSON.stringify(fuentes), modelo, dia, Date.now()).run();
  } catch { /* sin tabla todavía: se responde igual */ }
  return responder({id, texto, fuentes, quedan, modelo: nombreModelo(modelo)});
}

// POST /profesor/valorar {id, voto: 1 | -1, dispositivo}: un voto por dispositivo y respuesta.
// Una respuesta con un voto malo deja de reutilizarse (la siguiente vez se pregunta de nuevo al modelo)
// y queda para revisar qué falló.
export async function valorarRespuesta(req, env, {responder}) {
  let c;
  try { c = await req.json(); } catch { return responder({error: 'cuerpo no válido'}, 400); }
  const id = String(c && c.id || ''), dispositivo = String(c && c.dispositivo || ''), voto = Number(c && c.voto);
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^[a-zA-Z0-9-]{8,64}$/.test(dispositivo) || (voto !== 1 && voto !== -1)) return responder({error: 'valoración no válida'}, 400);
  const nuevo = await env.DB.prepare('INSERT OR IGNORE INTO votos (id, dispositivo, voto) VALUES (?1, ?2, ?3) RETURNING id').bind(id, dispositivo, voto).first();
  if (nuevo) await env.DB.prepare(`UPDATE respuestas SET ${voto > 0 ? 'buenas = buenas + 1' : 'malas = malas + 1'} WHERE id = ?1`).bind(id).run();
  return responder({ok: true});
}
