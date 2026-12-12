-- Base de datos del servidor (D1). Preguntas del día y su calendario.
CREATE TABLE IF NOT EXISTS preguntas (id INTEGER PRIMARY KEY, j TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS plan (fecha TEXT PRIMARY KEY, ids TEXT NOT NULL);
-- Profesor IA (12/12/2026): manuales y fichas para buscar (los carga el despliegue con la clave del
-- temario, nunca en claro en el repositorio) y contadores diarios de uso.
CREATE VIRTUAL TABLE IF NOT EXISTS temario USING fts5(texto, fuente UNINDEXED, tokenize = 'unicode61 remove_diacritics 2');
CREATE TABLE IF NOT EXISTS uso (dia TEXT NOT NULL, clave TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (dia, clave));
-- Respuestas del profesor (12/12/2026): se reutilizan para la misma duda (no gastan cupo) y se valoran;
-- las mal valoradas dejan de reutilizarse y quedan para revisar. Un voto por dispositivo y respuesta.
CREATE TABLE IF NOT EXISTS respuestas (id TEXT PRIMARY KEY, clave TEXT, duda TEXT NOT NULL, texto TEXT NOT NULL, fuentes TEXT, modelo TEXT, dia TEXT, creada INTEGER, buenas INTEGER NOT NULL DEFAULT 0, malas INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS respuestas_clave ON respuestas (clave);
CREATE TABLE IF NOT EXISTS votos (id TEXT NOT NULL, dispositivo TEXT NOT NULL, voto INTEGER NOT NULL, PRIMARY KEY (id, dispositivo));
