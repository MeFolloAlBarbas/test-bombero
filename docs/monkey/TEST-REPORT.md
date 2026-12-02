# Informe de pruebas — 2 de diciembre de 2026

## Entorno

- Node.js 22.16.0.
- Proyecto estático original integrado en el directorio raíz.
- No se instalaron dependencias de navegador adicionales.
- Chromium 144 está presente, pero no llegó a devolver el DOM incluso al probar una página mínima con `--headless --no-sandbox`; la comprobación terminó por timeout.

## Ejecución

```bash
npm run check
npm test
```

## Resultado

| Comprobación | Resultado |
|---|---:|
| JavaScript inline de `index.html` | 4 bloques con sintaxis correcta |
| Módulos Monkey, Service Worker y pruebas | Sintaxis correcta |
| Pruebas automatizadas | 91 superadas |
| Pruebas fallidas | 0 |
| Recursos del app shell ausentes | 0 |
| Simulaciones de planificación | Incluidas en la suite, 60 días |
| Prueba Zstandard WASM | Trama real descomprimida, sin `node:zlib` |

## Cobertura de alto nivel

- Algoritmo y calendario: intervalos, valoraciones, reaprendizaje, dominio, zona horaria y DST.
- Planificador: capacidad, atrasos, descansos, nuevas por rotación, límites por mazo y estabilidad/orden determinista.
- Importación: SQLite/ZIP sintéticos, paquetes heredados y modernos, protobuf, cloze, filtros `type`/`hint`, medios, identidad de medios, reconciliación y recuperación de staging.
- Zstandard: ejecución del decodificador local WebAssembly sobre una trama Zstandard real y límites de salida.
- ZIP/ZIP64: CRC, STORE/DEFLATE, ZIP64 forzado, rechazo de traversal, cifrado, duplicados y multidisco.
- Editor: propagación de campos, etiquetas, plantillas y CSS sin reiniciar progreso; preservación de ediciones en la reconciliación y copias.
- Multimedia: identificación por firma binaria de PNG/JPEG/GIF/WebP, MP3/OGG/WAV y MP4/WebM; rechazo de firmas desconocidas.
- Buscador: operadores, frases, campos, comodines, jerarquías, fechas, estados y entradas inválidas.
- Copias: validación de esquema, hash, conteos, duplicados, seguridad de rutas, compatibilidad v1 y remapeo de identidades.
- Integración: sustitución interna de Glosario, reutilización de perfil, Service Worker único, conservación Firebase Messaging y existencia de recursos cacheados.

## No cubierto por esta ejecución

- Interacciones DOM reales, responsive y regresión visual/funcional del sitio.
- IndexedDB y OPFS reales, transacciones abortadas en navegador, cuotas reales y recuperación tras cierre.
- Importación de colecciones Anki reales de distintas versiones y gran tamaño.
- Integración del decodificador Zstandard con el Worker en Chrome real.
- Chrome Android y proveedores de archivos del sistema.
- Recepción real de notificaciones Firebase.
- Restauración sobre IndexedDB/OPFS real, combinación de dos copias y conflicto entre dispositivos.
- Pruebas de producción, métricas Firebase y publicación GitHub Pages.

El resultado es una suite local verde, no una certificación completa de V1.
