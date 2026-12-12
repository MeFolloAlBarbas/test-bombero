// Profesor IA en el servidor (12/12/2026, decisión del usuario: «un modelo de verdad en el servidor,
// limitando las preguntas»). POST /profesor {duda, dispositivo, historial?}:
//   1. Límites diarios (por dispositivo, por IP y total) para no pasar de la asignación gratuita de
//      Workers AI (10.000 neuronas/día; al superarla, el plan gratuito da error, no cobra).
//   2. Busca en D1 (tabla FTS5 «temario», cargada con los manuales y las fichas del profesor) los
//      fragmentos que tratan la duda.
//   3. Un modelo de Workers AI explica con ese material, con sus páginas.
// El temario nunca sale entero: solo los fragmentos que van al modelo y las citas de la respuesta.

export const MODELO = '@cf/qwen/qwen3-30b-a3b-fp8';
// Si el primero falla o no devuelve texto, se prueba el siguiente (y se cuenta en el detalle del error).
export const MODELOS = [MODELO, '@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/google/gemma-3-12b-it'];
// Topes por día (hora de Madrid). Con ~2.000 tokens de entrada y ~500 de salida, cada duda gasta
// ~25 neuronas: 300 dudas ≈ 7.500 de las 10.000 gratuitas, con margen.
export const LIMITES = {dispositivo: 10, ip: 25, total: 300};
const MAX_DUDA = 600, MAX_HISTORIAL = 4, MAX_TURNO = 1200, K = 7, K_FICHAS = 3;

const VACIAS = new Set(('a al algo ante como con contra cual cuales cuando de del desde donde e el ella ellas ellos en entre era es esa ese eso esta este esto fue ha hay la las le les lo los mas me mi muy no nos o otra otro para pero por porque que quien se ser si sin sobre su sus te tiene tienen tu un una unas uno unos y ya yo ' +
  'entiendo entender explica explicame explicar significa sirve puedes podrias dime quiero saber duda dudas hola gracias bien mejor').split(' '));
const SINONIMOS = [
  'apagar extincion extinguir extintor', 'quemar arder combustion inflamar', 'calentar calor temperatura',
  'pesado ligero densidad', 'ahogar asfixia sofocacion', 'respirar respiratoria respiracion',
  'peligrosa peligroso peligro riesgo', 'derrumbe colapso hundimiento ruina', 'grieta fisura',
  'herido victima paciente', 'escalera autoescala', 'cuerda cordino', 'corriente intensidad', 'magnitud intensidad tension resistencia',
].map(l => l.split(' '));

const normal = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ]+/g, ' ').trim();

// Consulta FTS5: palabras con contenido, recortadas para que casen las terminaciones (prefijo*),
// más sinónimos; unidas con OR para que el orden lo decida bm25.
export function consultaFTS(duda) {
  const pal = normal(duda).split(' ').filter(w => w.length > 2 && !VACIAS.has(w));
  const extra = SINONIMOS.filter(g => g.some(x => pal.some(w => w.startsWith(x.slice(0, 5))))).flat();
  const raiz = w => /^\d+$/.test(w) ? w : w.length > 5 ? w.slice(0, Math.max(5, w.length - 2)) : w;
  const terminos = [...new Set([...pal, ...extra].map(raiz))].slice(0, 16);
  return terminos.map(t => `"${t}"*`).join(' OR ');
}

export const SISTEMA = `Eres el profesor de un asistente de estudio para la oposición de Bombero Especialista del Ayuntamiento de Madrid. Respondes dudas del temario a alumnos que pueden no saber nada del tema.
Reglas:
- Usa SOLO el MATERIAL que se te da (fragmentos de los manuales oficiales y fichas del profesor). No inventes datos, cifras ni normas. Si el material no permite responder, dilo con claridad y sugiere en qué tema mirar.
- Explica el porqué de las cosas con lenguaje sencillo: la causa, un ejemplo cotidiano o una analogía cuando ayude. Frases completas, sin relleno. Entre 80 y 250 palabras salvo que pidan más.
- Si el alumno pregunta por un dato concreto, empieza dándolo y luego explica por qué.
- Cita entre corchetes la fuente de lo que afirmas, tal como aparece en el material, p. ej. [Tema 18, pág. 13].
- Si el material avisa de que el manual difiere de la realidad, di qué pone el manual (es lo que cae en el examen) y cómo es en la realidad.
- Si el alumno pega una pregunta tipo test con opciones, no digas qué opción es la correcta: explica los conceptos que necesita para decidir él.
- Responde siempre en español de España.`;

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
  return String(t ?? '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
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

async function resumen(texto) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(h)].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
}

// Atiende POST /profesor. responder(obj, status) construye la respuesta con las cabeceras del servidor.
export async function atenderProfesor(req, env, {dia, responder, limites = LIMITES}) {
  let cuerpo;
  try { cuerpo = await req.json(); } catch { return responder({error: 'cuerpo no válido'}, 400); }
  const duda = String(cuerpo && cuerpo.duda || '').trim().slice(0, MAX_DUDA);
  const dispositivo = String(cuerpo && cuerpo.dispositivo || '');
  if (duda.length < 3) return responder({error: 'escribe tu duda'}, 400);
  if (!/^[a-zA-Z0-9-]{8,64}$/.test(dispositivo)) return responder({error: 'dispositivo no válido'}, 400);
  if (!env.AI) return responder({error: 'el profesor del servidor no está activado'}, 503);

  const ip = await resumen(req.headers.get('cf-connecting-ip') || 'sin-ip');
  const n = await contar(env.DB, dia, {dispositivo: `d:${dispositivo}`, ip: `ip:${ip}`, total: 'total'});
  const quedan = Math.max(0, limites.dispositivo - n.dispositivo);
  if (n.dispositivo > limites.dispositivo || n.ip > limites.ip) return responder({error: `Has llegado al límite de ${limites.dispositivo} dudas por día. Mañana puedes seguir.`, quedan: 0, limite: true}, 429);
  if (n.total > limites.total) return responder({error: 'El profesor ha llegado hoy a su límite de dudas. Vuelve mañana.', quedan, limite: true}, 429);

  const q = consultaFTS(duda);
  let fragmentos = [];
  if (q) {
    // Las fichas (con su porqué y sus dudas frecuentes) compiten mal en bm25 por ser largas: van aparte.
    const buscar = async (filtro, k) => ((await env.DB.prepare(`SELECT texto, fuente FROM temario WHERE temario MATCH ?1 AND fuente ${filtro} 'Ficha del profesor%' ORDER BY bm25(temario) LIMIT ?2`).bind(q, k).all()) || {}).results || [];
    fragmentos = [...await buscar('LIKE', K_FICHAS), ...await buscar('NOT LIKE', K)];
  }
  const mensajes = construirMensajes(duda, fragmentos, cuerpo.historial || []);
  let texto = '', modelo = null; const fallos = [];
  for (const m of MODELOS) {
    try {
      texto = textoModelo(await env.AI.run(m, {messages: mensajes, max_tokens: 900, temperature: 0.3}));
      if (texto) { modelo = m; break; }
      fallos.push(`${m.split('/').pop()}: sin texto`);
    } catch (e) {
      fallos.push(`${m.split('/').pop()}: ${String((e && e.message) || e).slice(0, 160)}`);
    }
  }
  if (!texto) return responder({error: 'El profesor no ha podido responder ahora. Inténtalo en un rato.', detalle: fallos.join(' | '), quedan}, 502);
  const fuentes = [...new Set(fragmentos.map(f => f.fuente))];
  return responder({texto, fuentes, quedan, modelo});
}
