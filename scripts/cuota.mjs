// Cuánto se ha gastado hoy de cada límite gratuito (18/12/2026). Lo lanza .github/workflows/cuota.yml cada hora.
// Si algo pasa del AVISO, la tarea falla y GitHub manda un correo a Pedro. Necesita FIREBASE_SA, CLOUDFLARE_API_TOKEN y CLOUDFLARE_ACCOUNT_ID.
export const AVISO = 0.6;
const PROYECTO = 'test-bombero-7268b';
// Límites diarios gratuitos (comprobados el 11/12/2026). Cloudflare ya es de pago (22/12) y da mucho más; se deja el gratuito como alarma: un día normal no llega al 10 %.
// Firebase cuenta el día desde medianoche de California; Cloudflare, desde medianoche UTC.
export const LIMITES = {
  'Firestore lecturas': 50000, 'Firestore escrituras': 20000, 'Firestore borrados': 20000,
  'Cloudflare peticiones': 100000, 'D1 filas leídas': 5000000, 'D1 filas escritas': 100000,
};

// Medianoche de California de hoy, en ms (el horario de verano lo resuelve Intl).
export function inicioCalifornia(ahora = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ahora)).map(x => [x.type, x.value]));
  return ahora - ((+p.hour * 60 + +p.minute) * 60 + +p.second) * 1000 - (ahora % 1000);
}

export function informe(usos) {
  const filas = Object.entries(LIMITES).map(([k, lim]) => ({ k, n: usos[k], pct: usos[k] == null ? null : usos[k] / lim }));
  const texto = filas.map(f => `${f.k.padEnd(22)} ${f.n == null ? 'sin datos' : `${f.n} de ${LIMITES[f.k]} (${Math.round(f.pct * 100)} %)`}`).join('\n');
  return { texto, altos: filas.filter(f => f.pct != null && f.pct >= AVISO).map(f => f.k), sinDatos: filas.filter(f => f.n == null).map(f => f.k) };
}

async function firestore(token, desde, hasta) {
  const out = {};
  for (const [k, m] of [['Firestore lecturas', 'read_count'], ['Firestore escrituras', 'write_count'], ['Firestore borrados', 'delete_count']]) {
    const q = new URLSearchParams({ filter: `metric.type="firestore.googleapis.com/document/${m}"`, 'interval.startTime': new Date(desde).toISOString(), 'interval.endTime': new Date(hasta).toISOString(),
      'aggregation.alignmentPeriod': `${Math.max(60, Math.ceil((hasta - desde) / 1000))}s`, 'aggregation.perSeriesAligner': 'ALIGN_SUM', 'aggregation.crossSeriesReducer': 'REDUCE_SUM' });
    const r = await fetch(`https://monitoring.googleapis.com/v3/projects/${PROYECTO}/timeSeries?${q}`, { headers: { authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(`Firebase ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const s = (await r.json()).timeSeries || [];
    out[k] = s.reduce((t, x) => t + x.points.reduce((u, p) => u + Number(p.value.int64Value || 0), 0), 0);
  }
  return out;
}

async function cloudflare(token, cuenta, ahora) {
  const dia = new Date(ahora).toISOString().slice(0, 10);
  const query = `query($c: String!, $d: Date!) { viewer { accounts(filter: { accountTag: $c }) {
    w: workersInvocationsAdaptive(limit: 1000, filter: { date: $d }) { sum { requests } }
    d: d1AnalyticsAdaptiveGroups(limit: 1000, filter: { date: $d }) { sum { rowsRead rowsWritten } } } } }`;
  const r = await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ query, variables: { c: cuenta, d: dia } }) });
  const j = await r.json();
  if (!r.ok || j.errors?.length) throw new Error(`Cloudflare ${r.status}: ${JSON.stringify(j.errors || j).slice(0, 300)}`);
  const a = j.data.viewer.accounts[0], suma = (L, k) => L.reduce((t, x) => t + (x.sum[k] || 0), 0);
  return { 'Cloudflare peticiones': suma(a.w, 'requests'), 'D1 filas leídas': suma(a.d, 'rowsRead'), 'D1 filas escritas': suma(a.d, 'rowsWritten') };
}

// Detalle (18/12): qué consultas gastan las filas leídas de D1, para saber qué arreglar.
async function consultasD1(token, cuenta, ahora) {
  const dia = new Date(ahora).toISOString().slice(0, 10);
  const query = `query($c: String!, $d: Date!) { viewer { accounts(filter: { accountTag: $c }) {
    q: d1QueriesAdaptiveGroups(limit: 12, filter: { date: $d }, orderBy: [sum_rowsRead_DESC]) { count dimensions { query } sum { rowsRead rowsWritten } } } } }`;
  const r = await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ query, variables: { c: cuenta, d: dia } }) });
  const j = await r.json();
  if (!r.ok || j.errors?.length) throw new Error(JSON.stringify(j.errors || j).slice(0, 300));
  return j.data.viewer.accounts[0].q.map(x => `${String(x.sum.rowsRead).padStart(9)} filas · ${String(x.count).padStart(6)} veces · ${x.dimensions.query.replace(/\s+/g, ' ').slice(0, 160)}`).join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const ahora = Date.now(), usos = {}, fallos = [];
  try {
    const admin = (await import('firebase-admin')).default, cred = admin.credential.cert(JSON.parse(process.env.FIREBASE_SA));
    Object.assign(usos, await firestore((await cred.getAccessToken()).access_token, inicioCalifornia(ahora), ahora));
  } catch (e) { fallos.push(e.message); }
  try { Object.assign(usos, await cloudflare(process.env.CLOUDFLARE_API_TOKEN, process.env.CLOUDFLARE_ACCOUNT_ID, ahora)); } catch (e) { fallos.push(e.message); }
  const { texto, altos, sinDatos } = informe(usos);
  console.log(texto);
  try { console.log('\nD1, consultas que más filas leen hoy:\n' + await consultasD1(process.env.CLOUDFLARE_API_TOKEN, process.env.CLOUDFLARE_ACCOUNT_ID, ahora)); } catch (e) { console.log('Sin detalle de D1:', e.message); }
  for (const f of fallos) console.log('No se ha podido medir:', f);
  if (altos.length) { console.log(`::error::Por encima del ${AVISO * 100} %: ${altos.join(', ')}`); process.exit(1); }
  if (sinDatos.length) { console.log(`::error::Sin datos: ${sinDatos.join(', ')}`); process.exit(1); }
}
