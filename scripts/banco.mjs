// Banco de preguntas para los scripts y pruebas del profesor IA.
// Desde el 11/12/2026 el banco vive en el repositorio privado test-bombero-datos y la web solo recibe
// del servidor las preguntas que ya han salido. Aquí nunca se guarda: se lee de una copia local
// (variable PREGUNTAS, o /tmp/preguntas.json) que no se sube al repositorio público.
import {existsSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const repo = fileURLToPath(new URL('../', import.meta.url));

export function rutaBanco() {
  for (const r of [process.env.PREGUNTAS, `${repo}preguntas.json`, '/tmp/preguntas.json']) if (r && existsSync(r)) return r;
  return null;
}

// Devuelve la lista de preguntas, o null si no hay copia local (con obligatorio, lanza un error claro).
export function leerBanco({obligatorio = false} = {}) {
  const r = rutaBanco();
  if (!r) {
    if (obligatorio) throw new Error('No hay copia local del banco de preguntas: pon su ruta en PREGUNTAS (el banco está en el repositorio privado test-bombero-datos).');
    return null;
  }
  return JSON.parse(readFileSync(r, 'utf8'));
}
