// Worker del modelo local: WebLLM corre aquí para no bloquear la interfaz de estudio.
import {WebWorkerMLCEngineHandler} from 'https://esm.run/@mlc-ai/web-llm@0.2.89';

const manejador = new WebWorkerMLCEngineHandler();
self.onmessage = m => manejador.onmessage(m);
