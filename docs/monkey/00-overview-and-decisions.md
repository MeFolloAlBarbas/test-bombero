<!-- Extracted verbatim from the master specification, lines 1-44. -->

# Monkey — Prompt maestro completo (actualizado 1-12-2026)

Dec 1, 2026 · @beatriz

## 0. Decisiones de cierre

Esta versión integra las tres revisiones y no deja decisiones de arquitectura al desarrollador. Las marcadas con **\[D\]** son valores por defecto elegidos en la revisión: pueden cambiarse aquí antes de entregar el documento, nunca durante la implementación.

| Decisión | Valor | Apartado |
| --- | --- | --- |
| Alcance | V1: Monkey local completo, con transferencia manual. V2: sincronización automática | 19 |
| Unidad de capacidad **\[D\]** | Respuestas (cada pulsación de Otra vez, Difícil o Bien) | 10.0 |
| Tarjetas nuevas con atraso **\[D\]** | No se bloquean por regla: solo reciben la capacidad sobrante tras vencidas y atrasadas. Mínimo diario configurable, por defecto 0 | 10.6, 10.8 |
| Pasos de aprendizaje de 24 h o más | Se planifican y ordenan como revisiones; pueden adelantarse | 10.4, 10.7 |
| Índice de dominio **\[D\]** | Fórmula R/H con factor de confianza | 11.1 |
| Búsqueda por campo **\[D\]** | Parcial por defecto; `campo:=valor` para coincidencia exacta | 14.5 |
| Dispositivos por cuenta **\[D\]** | 5 para dimensionar cuotas; configurable | 16.5 |
| Importación de `.colpkg` | Como colección nueva por defecto; fusión siempre explícita | 5.1.1 |
| Modelo de datos en V1 | Preparado para sincronizar: `operationId`, secuencia por dispositivo, revisiones, tombstones y `collectionId` desde el primer día | 6.1 |
| Forma de uso del documento | Documento maestro de requisitos + módulos en `/docs/monkey/` + prompt corto por fase | 19.0 |

**Cambios respecto a la versión casi definitiva:** sincronización simplificada (sin destinatarios ni confirmaciones por receptor), capacidad adaptativa sin efecto trinquete, clasificación de aprendizaje por duración del paso, formatos modernos de Anki y `.colpkg`, puente de teclado del iframe, acumuladores estadísticos, máquinas de estados de importación, reglas de suspensión, eliminación y tarjetas derivadas, presupuesto de Firestore descontando el consumo existente y puertas de aprobación entre fases.

**Regla de precedencia:** si dos apartados parecen contradecirse, prevalece el más específico. Si la contradicción persiste, detenerse y preguntar.

## 1. Objetivo general

Desarrollar **Monkey**, un sistema de repetición espaciada inspirado en Anki, integrado como sección de la web existente **Test Bombero Madrid**. Debe importar colecciones de Anki, estudiar con un algoritmo propio, planificar sesiones, mostrar estadísticas, buscar y editar tarjetas, funcionar sin conexión y, en V2, sincronizar entre dispositivos.

No es una aplicación independiente ni una reconstrucción de la web: respeta su diseño, arquitectura, autenticación y funcionalidades.

Prioridades, por orden:

1. Funcionamiento local y sin conexión.
2. Conservación íntegra de los datos importados.
3. Aislamiento de datos entre usuarios.
4. Sincronización fiable entre dispositivos (V2).
5. Consumo mínimo de Firebase.
6. Rendimiento con colecciones grandes.
7. Interfaz coherente con Test Bombero Madrid.
8. Actualizaciones y migraciones sin pérdida de información.

No sacrificar la integridad de los datos para simplificar la implementación.
