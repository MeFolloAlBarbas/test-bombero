-- Base de datos del servidor (D1). Preguntas del día y su calendario.
CREATE TABLE IF NOT EXISTS preguntas (id INTEGER PRIMARY KEY, j TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS plan (fecha TEXT PRIMARY KEY, ids TEXT NOT NULL);
