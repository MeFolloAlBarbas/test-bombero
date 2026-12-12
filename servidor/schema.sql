-- Base de datos del servidor (D1). Preguntas del día y su calendario.
CREATE TABLE IF NOT EXISTS preguntas (id INTEGER PRIMARY KEY, j TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS plan (fecha TEXT PRIMARY KEY, ids TEXT NOT NULL);
-- Profesor IA (12/12/2026): manuales y fichas para buscar (los carga el despliegue con la clave del
-- temario, nunca en claro en el repositorio) y contadores diarios de uso.
CREATE VIRTUAL TABLE IF NOT EXISTS temario USING fts5(texto, fuente UNINDEXED, tokenize = 'unicode61 remove_diacritics 2');
CREATE TABLE IF NOT EXISTS uso (dia TEXT NOT NULL, clave TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (dia, clave));
