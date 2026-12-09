import {analyzeAnkiFile} from './anki-import.js?v=1796815606';

self.addEventListener('message', async event => {
  const data = event.data || {};
  if (data.type !== 'analyze') return;
  const controller = new AbortController();
  try {
    const result = await analyzeAnkiFile(data.file, {
      timezone: data.timezone || 'Europe/Madrid',
      signal: controller.signal,
      onProgress: progress => self.postMessage({type: 'progress', progress})
    });
    self.postMessage({type: 'result', result});
  } catch (error) {
    self.postMessage({type: 'error', name: error?.name || 'Error', message: error?.message || String(error)});
  }
});
