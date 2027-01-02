// Dos ventanas abiertas a la vez (2/1/2027): lo que Test y el duelo guardan en el navegador es un solo texto, y cada ventana lo escribía entero con lo que leyó al
// abrirse, así que una borraba el simulacro a medias de la otra. Ahora, antes de escribir, se junta. Pruebas en tests/ventanas.test.js.

const J = JSON.stringify;

// De una lista: lo de las dos, menos lo que haya quitado cualquiera. Los objetos de aquí siguen siendo los mismos (cola.js los busca por identidad).
function lista(b = [], m = [], s = []) {
  const B = new Set(b.map(J)), S = new Set(s.map(J)), mios = new Map(m.map(x => [J(x), x]));
  return [...s.filter(x => mios.has(J(x)) || !B.has(J(x))).map(x => mios.get(J(x)) ?? x), ...m.filter(x => !B.has(J(x)) && !S.has(J(x)))];
}

/** Deja en M lo de las dos ventanas. base: lo último que esta leyó o escribió; suyo: lo que hay guardado; listas: las claves que son listas. */
export function junta(base, M, suyo, listas = []) {
  for (const k of new Set([...Object.keys(base), ...Object.keys(M), ...Object.keys(suyo)])) {
    const b = base[k], m = M[k], s = suyo[k];
    if (J(s) === J(b)) continue;   // la otra no lo ha tocado
    const misma = m?.id != null && m.id === s?.id;   // la misma tanda en las dos
    if (listas.includes(k)) M[k] = lista(b, m, s);
    else if (J(m) === J(b)) { if (misma) Object.assign(m, s); else if (s === undefined) delete M[k]; else M[k] = s; }
    else if (misma && Array.isArray(m.a)) m.a = m.a.map((x, i) => x ?? s.a[i]);   // respondida en las dos: lo que falte de una
    else if (s === undefined && m?.id != null && m.id === b?.id) delete M[k];   // acabada o descartada en la otra: no vuelve
  }
}

/** M: lo guardado, ya leído. crudo(): el texto tal como está; escribe(M): lo guarda. cambia(): ha llegado algo de otra ventana (nunca a mitad de un guarda). */
export function entreVentanas({ M, crudo, escribe, listas, cambia = () => {} }) {
  let ult = crudo();
  function mira() {
    const t = crudo(); if (!t || t === ult) return;
    let b, s; try { b = JSON.parse(ult || '{}'); s = JSON.parse(t); } catch { return; }
    ult = t; junta(b, M, s, listas); setTimeout(cambia);
  }
  globalThis.addEventListener?.('storage', mira);
  globalThis.document?.addEventListener('visibilitychange', () => { if (!document.hidden) mira(); });
  return () => { mira(); escribe(M); ult = crudo(); };
}
