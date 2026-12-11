// Empaqueta un módulo de profesor/ y sus dependencias en un solo bloque de código sin imports,
// para páginas que deben funcionar también abiertas como archivo local (donde no hay módulos).
import {readFileSync} from 'node:fs';

const dir = new URL('../profesor/', import.meta.url);

export function empaquetar(entrada) {
  const vistos = new Set(), orden = [];
  // Recorre las dependencias (imports relativos) y las ordena para que cada módulo vaya después de las suyas.
  const visitar = nombre => {
    if (vistos.has(nombre)) return;
    vistos.add(nombre);
    const src = readFileSync(new URL(`${nombre}.js`, dir), 'utf8');
    for (const m of src.matchAll(/^import\s*\{[^}]+\}\s*from\s*'\.\/([\w-]+)\.js';/gm)) visitar(m[1]);
    orden.push({nombre, src});
  };
  visitar(entrada);
  return {modulos: orden.map(o => o.nombre), codigo: orden.map(envolver).join('\n\n')};
}

// Convierte un módulo en una función que devuelve sus exportaciones.
export function envolver({nombre, src}) {
  const exportados = [];
  let cuerpo = src.replace(/^import\s*\{([^}]+)\}\s*from\s*'\.\/([\w-]+)\.js';/gm,
    (_, nombres, mod) => `const {${nombres.trim()}} = __m[${JSON.stringify(mod)}];`);
  if (/^import\s/m.test(cuerpo)) throw new Error(`${nombre}: import no admitido`);
  // Nombres con letras de cualquier idioma (p. ej. «añadirMensaje»).
  cuerpo = cuerpo.replace(/^export\s+((?:async\s+)?function\*?|class|const|let)\s+([\p{L}_$][\p{L}\p{N}_$]*)/gmu, (_, tipo, id) => { exportados.push(id); return `${tipo} ${id}`; });
  if (/^export\s/m.test(cuerpo)) throw new Error(`${nombre}: export no admitido`);
  return `__m[${JSON.stringify(nombre)}] = (() => {\n${cuerpo}\nreturn {${exportados.join(', ')}};\n})();`;
}

export const CSS = `
:root{color-scheme:light dark;--bg:light-dark(#f4f7f6,#0f1515);--surf:light-dark(#fff,#162021);--card:light-dark(#e9efee,#1b2627);--line:light-dark(#d6e0de,#283536);--ink:light-dark(#132223,#e6eeee);--mut:light-dark(#566768,#97a8a8);--nvac:light-dark(#2f6f73,#8fc9cb);--ok:light-dark(#2e7d32,#8bd48f);--ko:light-dark(#c62f2e,#ef6261);--r:14px}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Barlow,system-ui,sans-serif}
main{max-width:980px;margin:0 auto;padding:24px 16px 64px}
h1{font:800 clamp(30px,5vw,42px)/1.05 'Barlow Condensed',Barlow,sans-serif;text-transform:uppercase;margin:8px 0 4px}
h1+i{display:block;width:44px;height:6px;background:var(--nvac);transform:skewX(-25deg);margin-bottom:16px}
h2{font:800 15px/1.2 'Barlow Condensed',Barlow,sans-serif;text-transform:uppercase;letter-spacing:.08em;color:var(--mut);margin:28px 0 10px}
p{max-width:70ch}
.panel{background:var(--surf);border:1px solid var(--line);border-radius:var(--r);padding:16px;display:grid;gap:14px}
label{display:grid;gap:6px;font-weight:600}
input,select{font:inherit;font-size:16px;padding:10px 12px;border-radius:12px;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);min-height:44px}
input:focus-visible,select:focus-visible,button:focus-visible{outline:3px solid color-mix(in srgb,var(--nvac) 40%,transparent);outline-offset:2px}
.fila{display:flex;flex-wrap:wrap;gap:10px}
button{font:700 18px/1 'Barlow Condensed',Barlow,sans-serif;text-transform:uppercase;letter-spacing:.04em;min-height:44px;padding:0 18px;border-radius:12px;border:1.5px solid var(--nvac);background:var(--nvac);color:var(--bg);cursor:pointer}
button.sec{background:transparent;color:var(--nvac)}
button:disabled{opacity:.45;cursor:default}
progress{width:100%;height:10px;accent-color:var(--nvac)}
#estado{color:var(--mut);margin:0}
#resumen{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}
#resumen div{background:var(--card);border-radius:12px;padding:10px 12px;display:grid}
#resumen span{font-size:13px;color:var(--mut)}#resumen b{font:800 26px/1.1 'Barlow Condensed',Barlow,sans-serif}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line)}th{color:var(--mut);font-weight:600}
td.ok{color:var(--ok);font-weight:700}td.ko{color:var(--ko);font-weight:700}
small{color:var(--mut)}
pre{white-space:pre-wrap;font-size:13px;background:var(--card);padding:10px;border-radius:12px;max-height:320px;overflow:auto}
`;
