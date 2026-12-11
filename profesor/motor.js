// Motor del modelo local del profesor IA.
//
// Interfaz común (LocalModelEngine) que cumplen todos los motores:
//   tipo                          'webgpu' | 'wasm' | 'libro'
//   modelo                        id del modelo o null
//   estado                        'sin-cargar' | 'cargando' | 'listo' | 'generando' | 'error' | 'libro'
//   async cargar(onProgreso)      descarga y prepara el modelo (onProgreso({fraccion, texto}))
//   async generar(mensajes, op)   mensajes [{role, content}]; op {onToken, maxTokens, temperatura}
//                                 devuelve el texto completo; con Detener devuelve lo generado hasta ahí
//   async detener()               corta la generación en curso
//   async liberar()               suelta el worker y la memoria de GPU
//
// La carga es perezosa: WebLLM se importa desde la CDN solo al llamar a cargar().
// Si nada carga, el profesor sigue en modo libro (fichas sin modelo). Sin red propia,
// sin base de datos remota y sin claves: la única descarga es la del modelo, que guarda la caché del navegador.

export const WEBLLM_VERSION = '0.2.89';
export const WEBLLM_URL = `https://esm.run/@mlc-ai/web-llm@${WEBLLM_VERSION}`;

// Modelos del catálogo de WebLLM para cada tamaño del diagnóstico. Qwen2.5 por su buen español.
export const MODELOS = {
  grande:  {f16: 'Qwen2.5-3B-Instruct-q4f16_1-MLC',   f32: 'Qwen2.5-3B-Instruct-q4f32_1-MLC'},
  mediano: {f16: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC', f32: 'Qwen2.5-1.5B-Instruct-q4f32_1-MLC'},
  pequeno: {f16: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC', f32: 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC'},
};
const ORDEN = ['grande', 'mediano', 'pequeno'];

// Elige el modelo a partir del resultado de diagnosticar().
export function elegirModelo(diag) {
  if (!diag || diag.motor !== 'webgpu' || !MODELOS[diag.tamano]) return null;
  return MODELOS[diag.tamano][diag.f16 ? 'f16' : 'f32'];
}

// Si un modelo no carga (falta de memoria, etc.), se prueba el siguiente más pequeño.
export function modelosAlternativos(diag) {
  if (!diag || diag.motor !== 'webgpu' || !MODELOS[diag.tamano]) return [];
  return ORDEN.slice(ORDEN.indexOf(diag.tamano)).map(t => MODELOS[t][diag.f16 ? 'f16' : 'f32']);
}

// ---------- Motor libro: sin modelo. Nunca falla. ----------
export class MotorLibro {
  constructor(motivo = '') { this.tipo = 'libro'; this.modelo = null; this.estado = 'libro'; this.motivo = motivo; }
  async cargar() { return this; }
  async generar() { return null; }   // null = «no hay modelo: muestra la ficha»
  async detener() {}
  async liberar() {}
}

// ---------- Motor WebGPU (WebLLM dentro de un worker) ----------
export class MotorWebLLM {
  // importar: () => módulo de WebLLM; crearWorker: () => Worker. Inyectables para las pruebas.
  // enWorker: false carga el modelo en la propia página (para la página de evaluación, que puede
  // abrirse como archivo local, donde no se pueden crear workers). cacheBackend: 'cache' o 'indexeddb'.
  constructor(modelos, {importar = () => import(/* @vite-ignore */ WEBLLM_URL), crearWorker = crearWorkerPorDefecto, enWorker = true, cacheBackend = null, contexto = 2048} = {}) {
    this.tipo = 'webgpu';
    this.candidatos = [].concat(modelos).filter(Boolean);
    this.modelo = this.candidatos[0] || null;
    this.estado = 'sin-cargar';
    this._importar = importar; this._crearWorker = crearWorker; this._enWorker = enWorker; this._cache = cacheBackend; this._contexto = contexto;
    this._motor = null; this._worker = null; this._carga = null; this._parar = false;
  }

  cargar(onProgreso = () => {}) {
    if (this._carga) return this._carga;
    this.estado = 'cargando';
    this._carga = (async () => {
      const webllm = await this._importar();
      let ultimoError;
      for (const id of this.candidatos) {
        try {
          const op = {initProgressCallback: p => onProgreso({fraccion: Number(p && p.progress) || 0, texto: String((p && p.text) || '')})};
          if (this._cache && webllm.prebuiltAppConfig) op.appConfig = {...webllm.prebuiltAppConfig, cacheBackend: this._cache};
          // Ventana de contexto corta: menos memoria de GPU (el profesor solo manda mensajes breves).
          const chat = this._contexto ? {context_window_size: this._contexto} : undefined;
          if (this._enWorker) {
            this._worker = this._crearWorker();
            this._motor = await webllm.CreateWebWorkerMLCEngine(this._worker, id, op, chat);
          } else {
            this._motor = await webllm.CreateMLCEngine(id, op, chat);
          }
          this.modelo = id; this.estado = 'listo';
          return this;
        } catch (e) {
          ultimoError = e;
          this._soltarWorker();
          if (esGPUPerdida(e)) break; // con la GPU perdida, ningún otro modelo cargará en esta pestaña
        }
      }
      this.estado = 'error';
      this._carga = null;
      throw ultimoError || new Error('No hay modelo que cargar');
    })();
    return this._carga;
  }

  async generar(mensajes, {onToken = () => {}, maxTokens = 400, temperatura = 0.3} = {}) {
    if (this.estado !== 'listo') throw new Error('El modelo no está listo');
    this.estado = 'generando'; this._parar = false;
    let texto = '';
    try {
      const flujo = await this._motor.chat.completions.create({
        messages: mensajes, stream: true, max_tokens: maxTokens, temperature: temperatura,
      });
      for await (const trozo of flujo) {
        const d = trozo && trozo.choices && trozo.choices[0] && trozo.choices[0].delta && trozo.choices[0].delta.content;
        if (d) { texto += d; onToken(d, texto); }
        if (this._parar) break;
      }
      return texto;
    } finally {
      if (this.estado === 'generando') this.estado = 'listo';
    }
  }

  async detener() {
    this._parar = true;
    try { this._motor && this._motor.interruptGenerate && await this._motor.interruptGenerate(); } catch { /* da igual */ }
  }

  async liberar() {
    try { this._motor && this._motor.unload && await this._motor.unload(); } catch { /* da igual */ }
    this._motor = null; this._carga = null; this._soltarWorker();
    this.estado = 'sin-cargar';
  }

  _soltarWorker() {
    try { this._worker && this._worker.terminate && this._worker.terminate(); } catch { /* da igual */ }
    this._worker = null;
  }
}

function crearWorkerPorDefecto() {
  return new Worker(new URL('./motor-worker.js', import.meta.url), {type: 'module'});
}

// ---------- Hueco para el respaldo por CPU (llama.cpp en WebAssembly) ----------
// Se rellenará cuando se elija el paquete; hasta entonces, crearMotor cae al modo libro.
export class MotorCPU {
  constructor({cargarAdaptador = null} = {}) {
    this.tipo = 'wasm'; this.modelo = null; this.estado = 'sin-cargar'; this._cargarAdaptador = cargarAdaptador; this._a = null;
  }
  async cargar(onProgreso = () => {}) {
    if (!this._cargarAdaptador) { this.estado = 'error'; throw new Error('El respaldo por CPU aún no está disponible'); }
    this.estado = 'cargando';
    try { this._a = await this._cargarAdaptador(onProgreso); this.modelo = this._a.modelo || null; this.estado = 'listo'; return this; }
    catch (e) { this.estado = 'error'; throw e; }
  }
  async generar(mensajes, op = {}) {
    if (this.estado !== 'listo') throw new Error('El modelo no está listo');
    this.estado = 'generando';
    try { return await this._a.generar(mensajes, op); } finally { this.estado = 'listo'; }
  }
  async detener() { try { this._a && this._a.detener && await this._a.detener(); } catch { /* da igual */ } }
  async liberar() { try { this._a && this._a.liberar && await this._a.liberar(); } catch { /* da igual */ } this._a = null; this.estado = 'sin-cargar'; }
}

// Crea el motor adecuado para el diagnóstico. No carga nada todavía.
export function crearMotor(diag, op = {}) {
  if (diag && diag.motor === 'webgpu') {
    const modelos = modelosAlternativos(diag);
    if (modelos.length) return new MotorWebLLM(modelos, op);
  }
  if (diag && diag.motor === 'wasm') return new MotorCPU(op);
  return new MotorLibro((diag && diag.motivos && diag.motivos.join(' ')) || '');
}

// La GPU se ha perdido (Windows la reinicia, falta de memoria…): en esta pestaña ya no se recupera.
export function esGPUPerdida(e) {
  return /DEVICE_REMOVED|DEVICE_HUNG|device (?:was |is )?lost|GPUDevice was lost|already been disposed/i.test(String((e && (e.message || e)) || ''));
}

// Carga el motor y, si falla, devuelve un motor libro: el profesor nunca desaparece.
export async function cargarConRespaldo(motor, onProgreso) {
  try { return await motor.cargar(onProgreso); }
  catch (e) { try { await motor.liberar(); } catch { /* da igual */ } return new MotorLibro(String((e && e.message) || e)); }
}
