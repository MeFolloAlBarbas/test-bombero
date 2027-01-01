// Freno de gasto (22/12/2026): una consulta multiplicaba filas y agotó las lecturas de Cloudflare. Se carga con --import en `npm test`:
// cada consulta que el servidor lanza en las pruebas se mira con EXPLAIN y falla si recorre entera una tabla que crece o si cruza dos por rango.
import { DatabaseSync } from 'node:sqlite';
const ENTERAS = ['plan', 'bcm_plan', 'indice', 'indice_rap', 'apartados', 'niveles', 'desempate', 'cartas_evento', 'com_preguntas', 'bcm_preguntas', 'maz_acceso', 'maz_firma', 'test_acceso', 'notas', 'reservas', 'invitados', 'demos', 'gastos_fijos', 'hac_hecho', 'hac_doc', 'licencias', 'semana_hecha', 'con_acceso', 'maz_duenos', 'aparatos'];   // tablas pequeñas: se pueden leer enteras

// plan: filas de EXPLAIN QUERY PLAN. Dentro de un mismo cruce, solo la primera tabla puede ir sin «=»: las demás se leen una vez por cada fila de la anterior.
export function derroche(sql, plan) {
  const nombre = a => new RegExp(`\\b(?:FROM|JOIN)\\s+(\\w+)\\s+(?:AS\\s+)?${a}\\b`, 'i').exec(sql)?.[1] || a, vistas = new Set(), malas = [];
  for (const { parent, detail } of plan) {
    const m = /^(SCAN|SEARCH) (\w+)/.exec(detail); if (!m || /VIRTUAL TABLE|CONSTANT ROW/.test(detail)) continue;
    if (m[1] === 'SCAN' && !ENTERAS.includes(nombre(m[2]))) malas.push(`lee entera ${nombre(m[2])}`);
    if (vistas.has(parent) && !/=\?/.test(detail)) malas.push(`multiplica por ${nombre(m[2])}`);
    vistas.add(parent);
  }
  return malas;
}

const prepare = DatabaseSync.prototype.prepare, miradas = new Set();
DatabaseSync.prototype.prepare = function (sql) {
  if (!miradas.has(sql)) {
    const antes = Error.stackTraceLimit; Error.stackTraceLimit = 50; const pila = new Error().stack; Error.stackTraceLimit = antes;
    if (/servidor\/src\//.test(pila)) {
      miradas.add(sql); const malas = derroche(sql, prepare.call(this, 'EXPLAIN QUERY PLAN ' + sql).all());
      if (malas.length) { process.exitCode = 1; const e = new Error(`Consulta que gasta de más (${malas.join('; ')}): ${sql}`); console.error(e.message); throw e; }
    }
  }
  return prepare.call(this, sql);
};
