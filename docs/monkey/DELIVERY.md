# Entrega de Monkey integrada — 2 de diciembre de 2026

## Qué contiene

Este paquete es el repositorio completo de Test Bombero Madrid con la integración local de Monkey. No es una aplicación independiente ni una reconstrucción de la web. El acceso Monkey sustituye al acceso interno Glosario dentro de Laboratorio; los datos y funciones originales del glosario permanecen.

Incluye:

- Web original completa y recursos estáticos.
- Módulos Monkey en `monkey/`.
- Integración de `index.html` con el acceso Monkey dentro de Laboratorio.
- Ampliación del Service Worker existente `firebase-messaging-sw.js`, manteniendo Firebase Messaging.
- Importador Anki con Zstandard WASM local, lector/generador ZIP64, staging por generaciones y recuperación segura de estados interrumpidos.
- Editor de campos y plantillas, adjuntos multimedia locales, buscador, estadísticas, copias y restauración.
- Especificación original completa en `docs/monkey/MASTER.md`, documentación modular, auditoría, estado y pruebas.
- Pruebas automatizadas y comando de comprobación de sintaxis.

## Comprobación local reproducida

Requiere Node.js 22 o superior. Desde la raíz del proyecto:

```bash
npm run check
npm test
```

Resultado reproducido en Node.js 22.16.0: cuatro bloques JavaScript inline de `index.html` con sintaxis correcta, módulos/Service Worker/pruebas con sintaxis correcta y **91 pruebas superadas, 0 fallidas**.

Las pruebas no equivalen a ejecución en Chrome/Android ni a pruebas con colecciones reales de Anki. Chromium 144 no llegó a devolver el DOM en este entorno y agotó el tiempo incluso con una página mínima.

## Qué no debe darse por terminado

El estado y los bloqueos están enumerados en `STATUS.md`. Persisten límites de rendimiento/importación, reanudación exacta, compatibilidad parcial Anki, funciones avanzadas de editor/buscador/estadísticas, combinación de copias, pruebas reales en Chrome/Android y publicación remota. La sincronización automática, los presupuestos medidos de Firestore y la publicación remota no forman parte de esta entrega.

## Publicación

El paquete no se ha desplegado. Para publicar, hay que revisar el diff frente al repositorio remoto, ejecutar las pruebas desde el entorno real y desplegar mediante el flujo autorizado del repositorio. No se incluyen credenciales ni secretos.
