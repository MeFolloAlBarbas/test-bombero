# Test Bombero Madrid

App de entrenamiento tipo test para la oposición de Bombero Especialista del Ayuntamiento de Madrid.

- **Web:** https://mefolloalbarbas.es, en Firebase Hosting (`.github/workflows/web.yml`). GitHub Pages publica lo mismo como reserva.
- **`index.html`**: la app. **`monkey/`**: las tarjetas.
- **`servidor/`**: el servidor de Cloudflare (Worker y D1). `functions/`: la ruta de reserva hacia él.
- **Preguntas y calendario:** en el repo privado `test-bombero-datos`; el servidor solo entrega cada pregunta cuando llega su hora.
- **`firebase-config.js`**: la configuración de Firebase (no es secreta).
- **`firestore.rules`**: copia de las reglas de Firestore. No se publican solas: se pegan a mano en la consola.

Qué significa cada concepto y qué módulo manda en él: [`CONTEXT.md`](CONTEXT.md). Diseño: [`DESIGN.md`](DESIGN.md).

## Cómo funciona

- **Entrada:** los perfiles nuevos, con Google. Los antiguos con nombre y PIN tienen que protegerse con Google antes del 16/1/2027.
- **Preguntas de hoy:** de lunes a sábado, una cada hora de 9:00 a 20:00 (hora de Madrid), y algunos días una extra a las 20:00. Solo se responden ese día y una vez.
- **Puntuación:** acierto +1, fallo −0,33, en blanco 0.
- **Ranking semanal:** el corte está en más del 70 % del máximo posible. La semana se cierra el lunes siguiente a las 9:00.
- **Progreso:** se guarda en el navegador y en la cuenta, y se junta entre dispositivos. También el de Monkey (`monkey/sync.js`, `monkey/gana.js`).

## Comprobar los cambios

Con Node.js 22 o superior:

```bash
npm install --no-save --no-package-lock fake-indexeddb@6.2.9
npm ci --prefix functions
npm run check
npm test
npm run navegador   # si se toca Monkey, la cuenta o la sincronización
```

Sin `npm ci --prefix functions`, `npm test` se queda colgado.

## Documentos de `docs/monkey/`

Describen sobre todo la primera versión de Monkey, de principios de diciembre de 2026, y tienen partes anticuadas. Si contradicen al código o a `CONTEXT.md`, mandan el código y `CONTEXT.md`.
