// Diagnóstico del dispositivo para el profesor IA.
// Decide qué motor local cabe (WebGPU, CPU por WebAssembly o solo «libro») y de qué
// tamaño puede ser el modelo. No descarga nada, no pide persistencia y no toca la red:
// solo pregunta al navegador. Todo es inyectable para poder probarlo en Node.

// Tamaños orientativos (descarga y memoria de GPU en MB, con cuantización de 4 bits).
// Son márgenes prudentes, no cifras de un modelo concreto: el motor elegirá el modelo.
export const TAMANOS = {
  grande:  {motor: 'webgpu', descargaMB: 2300, memoriaMB: 3000, parametros: '3B'},
  mediano: {motor: 'webgpu', descargaMB: 1200, memoriaMB: 1800, parametros: '1,5B'},
  pequeno: {motor: 'webgpu', descargaMB: 700,  memoriaMB: 1000, parametros: '0,5–1B'},
  mini:    {motor: 'wasm',   descargaMB: 450,  memoriaMB: 900,  parametros: '0,5B'},
};
const ORDEN_GPU = ['grande', 'mediano', 'pequeno'];
const MB = 1024 * 1024;
const MARGEN_DISCO = 1.25; // la caché necesita algo más que el tamaño de descarga

function conTiempo(promesa, ms) {
  let t;
  return Promise.race([
    Promise.resolve(promesa).finally(() => clearTimeout(t)),
    new Promise((_, rechazar) => { t = setTimeout(() => rechazar(new Error('tiempo agotado')), ms); }),
  ]);
}

export function esMovil(nav = {}) {
  if (nav.userAgentData && typeof nav.userAgentData.mobile === 'boolean') return nav.userAgentData.mobile;
  const ua = String(nav.userAgent || '');
  if (/iPhone|iPad|iPod|Android|Mobile/i.test(ua)) return true;
  // iPadOS se presenta como Mac: lo delata la pantalla táctil.
  return /Macintosh/.test(ua) && (nav.maxTouchPoints || 0) > 1;
}

export function esIOS(nav = {}) {
  const ua = String(nav.userAgent || '');
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (nav.maxTouchPoints || 0) > 1);
}

// Comprueba WebGPU: adaptador, dispositivo y límites. Destruye el dispositivo al acabar.
export async function probarWebGPU(nav = {}, {ms = 5000} = {}) {
  const r = {disponible: false, adaptador: false, dispositivo: false, f16: false, limites: null, motivo: ''};
  if (!nav.gpu || typeof nav.gpu.requestAdapter !== 'function') { r.motivo = 'El navegador no tiene WebGPU.'; return r; }
  let adaptador;
  try { adaptador = await conTiempo(nav.gpu.requestAdapter({powerPreference: 'high-performance'}), ms); }
  catch { r.motivo = 'WebGPU no responde.'; return r; }
  if (!adaptador) { r.motivo = 'WebGPU no ofrece ningún adaptador.'; return r; }
  r.adaptador = true;
  const lim = adaptador.limits || {};
  r.limites = {
    maxBufferSize: Number(lim.maxBufferSize) || 0,
    maxStorageBufferBindingSize: Number(lim.maxStorageBufferBindingSize) || 0,
    maxComputeWorkgroupStorageSize: Number(lim.maxComputeWorkgroupStorageSize) || 0,
  };
  r.f16 = !!(adaptador.features && typeof adaptador.features.has === 'function' && adaptador.features.has('shader-f16'));
  r.fallback = !!(adaptador.isFallbackAdapter || (adaptador.info && adaptador.info.isFallbackAdapter));
  const info = adaptador.info || {};
  r.info = {vendor: String(info.vendor || ''), architecture: String(info.architecture || '')};
  r.potencia = potenciaGPU(r.info);
  try {
    const disp = await conTiempo(adaptador.requestDevice(), ms);
    if (!disp) throw new Error('sin dispositivo');
    r.dispositivo = true;
    try { disp.destroy && disp.destroy(); } catch { /* da igual */ }
  } catch { r.motivo = 'WebGPU no puede crear un dispositivo.'; return r; }
  if (r.fallback) { r.motivo = 'WebGPU funciona por software (sin GPU real).'; return r; }
  r.disponible = true;
  return r;
}

// Cuota y uso del almacenamiento. Solo lee: persisted() no pide nada al usuario.
export async function leerAlmacenamiento(nav = {}) {
  const r = {cuotaMB: null, usoMB: null, libreMB: null, persistente: null};
  const s = nav.storage;
  if (!s) return r;
  try {
    if (typeof s.estimate === 'function') {
      const e = await s.estimate();
      if (e && Number.isFinite(e.quota)) {
        r.cuotaMB = Math.floor(e.quota / MB);
        r.usoMB = Math.ceil((Number(e.usage) || 0) / MB);
        r.libreMB = Math.max(0, r.cuotaMB - r.usoMB);
      }
    }
  } catch { /* sin estimación */ }
  try { if (typeof s.persisted === 'function') r.persistente = !!(await s.persisted()); } catch { /* sin dato */ }
  return r;
}

// Pide almacenamiento persistente. Llamar SOLO desde un gesto del usuario (un botón).
export async function pedirPersistencia(nav = globalThis.navigator) {
  try { return !!(nav && nav.storage && typeof nav.storage.persist === 'function' && await nav.storage.persist()); }
  catch { return false; }
}

// Gráficas integradas antiguas: con un modelo mediano o grande Windows reinicia la GPU
// (DXGI_ERROR_DEVICE_REMOVED) a la primera respuesta. Visto el 11/12 con una Intel «gen-9».
// 'baja' → como mucho pequeño; 'media' (Intel Xe integrada) → como mucho mediano.
export function potenciaGPU({vendor = '', architecture = ''} = {}) {
  const v = vendor.toLowerCase(), a = architecture.toLowerCase();
  if (v.includes('intel')) {
    if (/arc|xe-hpg|xe2|xe-lpg|lunarlake|battlemage|alchemist/.test(a)) return 'alta';
    if (/gen-12|xe/.test(a)) return 'media';
    return 'baja';
  }
  return 'alta';
}

export function hayWasm(g = globalThis) {
  return typeof g.WebAssembly === 'object' && typeof g.WebAssembly.instantiate === 'function';
}

// Decisión pura a partir de los datos medidos. Separada para poder probarla sin navegador.
export function decidir({gpu, almacenamiento = {}, memoriaGB = null, movil = false, ios = false, wasm = false, seguro = true}) {
  const motivos = [];
  const libre = almacenamiento.libreMB;
  const cabeEnDisco = t => libre == null || libre >= TAMANOS[t].descargaMB * MARGEN_DISCO;

  if (!seguro) {
    motivos.push('La página no se sirve por HTTPS: el modelo local no puede cargarse.');
    return {motor: 'libro', tamano: null, motivos};
  }

  if (gpu && gpu.disponible) {
    // Techo según la memoria del equipo (deviceMemory solo existe en Chrome y se queda en 8).
    let techo;
    if (ios) { techo = 'pequeno'; motivos.push('iPhone/iPad: solo modelos pequeños (Safari cierra la pestaña con modelos de varios GB).'); }
    else if (movil) { techo = memoriaGB != null && memoriaGB >= 8 ? 'mediano' : 'pequeno'; motivos.push('Móvil: se limita el tamaño del modelo.'); }
    else if (memoriaGB == null) { techo = 'mediano'; motivos.push('Memoria del equipo desconocida: se elige un tamaño prudente.'); }
    else if (memoriaGB >= 8) techo = 'grande';
    else if (memoriaGB >= 4) techo = 'mediano';
    else { techo = 'pequeno'; motivos.push(`Poca memoria (${memoriaGB} GB aprox.).`); }

    // Límites de la GPU: con búferes pequeños solo valen modelos «de pocos recursos».
    if (gpu.potencia === 'baja' && techo !== 'pequeno') { techo = 'pequeno'; motivos.push('Gráfica integrada antigua: solo el modelo pequeño (con uno mayor la GPU se reinicia).'); }
    else if (gpu.potencia === 'media' && techo === 'grande') { techo = 'mediano'; motivos.push('Gráfica integrada: como mucho el modelo mediano.'); }
    const lim = gpu.limites || {};
    if ((lim.maxStorageBufferBindingSize || 0) < 1024 * MB || (lim.maxBufferSize || 0) < 1024 * MB) {
      if (ORDEN_GPU.indexOf(techo) < ORDEN_GPU.indexOf('pequeno')) motivos.push('Los límites de la GPU solo admiten modelos pequeños.');
      techo = 'pequeno';
    }
    if (!gpu.f16) motivos.push('La GPU no tiene shader-f16: el modelo ocupará algo más.');

    for (const t of ORDEN_GPU.slice(ORDEN_GPU.indexOf(techo))) {
      if (cabeEnDisco(t)) {
        if (t !== techo) motivos.push('No hay espacio de almacenamiento para un modelo mayor.');
        return {motor: 'webgpu', tamano: t, f16: !!gpu.f16, motivos};
      }
    }
    motivos.push('No hay espacio de almacenamiento para ningún modelo de GPU.');
  } else if (gpu && gpu.motivo) {
    motivos.push(gpu.motivo);
  }

  if (wasm && !(memoriaGB != null && memoriaGB < 2)) {
    if (cabeEnDisco('mini')) {
      motivos.push('Se usará el respaldo por CPU (más lento).');
      return {motor: 'wasm', tamano: 'mini', f16: false, motivos};
    }
    motivos.push('No hay espacio de almacenamiento ni para el modelo de CPU.');
  } else if (!wasm) {
    motivos.push('El navegador no tiene WebAssembly.');
  } else {
    motivos.push('Memoria insuficiente para el respaldo por CPU.');
  }
  motivos.push('El profesor funcionará en modo libro (fichas sin modelo).');
  return {motor: 'libro', tamano: null, motivos};
}

// Diagnóstico completo. Nunca lanza: si algo falla, acaba en modo libro.
export async function diagnosticar({nav = globalThis.navigator || {}, g = globalThis, ms = 5000} = {}) {
  const seguro = g.isSecureContext !== false;
  const movil = esMovil(nav), ios = esIOS(nav);
  const memoriaGB = Number.isFinite(nav.deviceMemory) ? nav.deviceMemory : null;
  let gpu, almacenamiento;
  try { gpu = await probarWebGPU(nav, {ms}); } catch { gpu = {disponible: false, motivo: 'WebGPU falló.'}; }
  try { almacenamiento = await leerAlmacenamiento(nav); } catch { almacenamiento = {}; }
  const wasm = hayWasm(g);
  const decision = decidir({gpu, almacenamiento, memoriaGB, movil, ios, wasm, seguro});
  const t = decision.tamano ? TAMANOS[decision.tamano] : null;
  return {
    ...decision,
    descargaMB: t ? t.descargaMB : 0,
    datos: {seguro, movil, ios, memoriaGB, wasm, gpu, almacenamiento},
  };
}
