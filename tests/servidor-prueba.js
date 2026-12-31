// Lo que necesita el servidor de verdad (servidor/src) para funcionar en una prueba: la base de datos, en memoria, y las sesiones firmadas. Una sola vez para todas.
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const PROYECTO = 'test-bombero-7268b', num = (s, a) => Object.fromEntries([...new Set([...s.matchAll(/\?(\d+)/g)].map(m => m[1]))].map(n => [`?${n}`, a[n - 1]]));
export const ESQUEMA = fs.readFileSync(new URL('../servidor/schema.sql', import.meta.url), 'utf8');
/** sq: SQLite, para sembrar y mirar. DB: lo que el servidor recibe como env.DB, con lo que usa de Cloudflare D1. */
export function baseDatos() {
  const sq = new DatabaseSync(':memory:'); sq.exec(ESQUEMA);
  const prep = s => ({ s, a: [], bind(...a) { return { ...this, a }; }, async all() { return { results: sq.prepare(this.s).all(num(this.s, this.a)) }; }, async first() { return sq.prepare(this.s).get(num(this.s, this.a)) ?? null; },
    async run() { const r = sq.prepare(this.s).run(num(this.s, this.a)); return { ...r, meta: { changes: Number(r.changes) } }; } });
  return { sq, DB: { prepare: prep, async batch(L) { sq.exec('BEGIN'); try { const R = []; for (const x of L) R.push(await x.run()); sq.exec('COMMIT'); return R; } catch (e) { sq.exec('ROLLBACK'); throw e; } } } };
}

const RSA = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, par = await crypto.subtle.generateKey(RSA, true, ['sign', 'verify']);
const b64 = x => Buffer.from(x).toString('base64url');
/** La clave pública con la que el servidor comprueba las sesiones de firma(). */
export const jwk = { ...await crypto.subtle.exportKey('jwk', par.publicKey), kid: 'k1' };
/** Una sesión de Firebase de ese dispositivo o cuenta, válida una hora desde «ahora». */
export async function firma(uid, ahora) {
  const t = b64(JSON.stringify({ alg: 'RS256', kid: 'k1' })) + '.' + b64(JSON.stringify({ aud: PROYECTO, iss: 'https://securetoken.google.com/' + PROYECTO, sub: uid, iat: ahora / 1000 - 10, exp: ahora / 1000 + 3600 }));
  return t + '.' + b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', par.privateKey, new TextEncoder().encode(t))));
}
