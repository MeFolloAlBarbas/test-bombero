// Lazy, local-only Zstandard decoder. It is loaded only for modern Anki files.
// The WASM runtime and binary are hosted by the application; there is no CDN fallback.
import './vendor/zstd/wasm_exec.js';

let decoderPromise;

export async function decodeZstd(bytes, { maxOutput = 512 * 1024 * 1024 } = {}) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError('El bloque Zstandard debe ser Uint8Array.');
  if (!Number.isSafeInteger(maxOutput) || maxOutput < 1) throw new RangeError('Límite de descompresión no válido.');
  const decode = await loadDecoder();
  const result = decode(bytes, maxOutput);
  if (result instanceof Error) throw result;
  if (!(result instanceof Uint8Array)) throw new Error('El decodificador Zstandard devolvió un resultado inválido.');
  return result;
}

function loadDecoder() {
  if (typeof globalThis.monkeyZstdDecode === 'function') return Promise.resolve(globalThis.monkeyZstdDecode);
  if (decoderPromise) return decoderPromise;
  decoderPromise = new Promise((resolve, reject) => {
    if (typeof globalThis.Go !== 'function') {
      reject(new Error('El entorno no permite inicializar el decodificador local Zstandard.'));
      return;
    }
    const go = new globalThis.Go();
    const wasmURL = new URL('./vendor/zstd/decoder.wasm', import.meta.url);
    let readyTimer;
    const cleanup = () => {
      if (readyTimer) clearTimeout(readyTimer);
      delete globalThis.monkeyZstdReady;
    };
    globalThis.monkeyZstdReady = () => {
      cleanup();
      if (typeof globalThis.monkeyZstdDecode !== 'function') {
        reject(new Error('El módulo Zstandard se inició sin registrar el decodificador.'));
        return;
      }
      resolve(globalThis.monkeyZstdDecode);
    };
    readyTimer = setTimeout(() => {
      cleanup();
      reject(new Error('El decodificador Zstandard no respondió al iniciarse.'));
    }, 15000);
    (async () => {
      const response = await fetch(wasmURL);
      if (!response.ok) throw new Error(`No se pudo cargar el decodificador Zstandard (${response.status}).`);
      let result;
      try {
        result = await WebAssembly.instantiateStreaming(response.clone(), go.importObject);
      } catch {
        result = await WebAssembly.instantiate(await response.arrayBuffer(), go.importObject);
      }
      go.run(result.instance).catch(error => {
        cleanup();
        reject(error);
      });
    })().catch(error => {
      cleanup();
      reject(error);
    });
  }).catch(error => {
    decoderPromise = undefined;
    throw error;
  });
  return decoderPromise;
}
