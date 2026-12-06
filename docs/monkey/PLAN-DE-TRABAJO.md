# Plan de trabajo acordado — 6 de diciembre de 2026

Objetivo: llevar adelante **todo** lo pendiente del maestro, sin introducir costes
obligatorios y sin romper lo que ya funciona. Cada fase se implementa, se prueba y se
para antes de publicar.

Documentos de referencia: `RIESGOS-Y-DECISIONES.md` (auditoría del 6/12),
`PASSKEYS.md` (análisis específico) y los módulos `00`–`10`.

---

## Orden de fases

| Fase | Contenido | Por qué en este orden | Estado |
| --- | --- | --- | --- |
| 0 | Auditoría delta | Saber qué hay de verdad antes de tocar | Hecha (6/12) |
| 1 | Ahorro de escrituras en la web | Es el límite real de la cuota gratuita | Hecha (6/12) |
| 2 | Seguridad operativa | Reglas desplegadas y código de admin | Pendiente de consola |
| 3 | Sincronización robusta | Evitar estudio simultáneo y pérdida de respuestas | Pendiente |
| 4 | Importación grande | Paquetes reales, memoria y reanudación | Pendiente |
| 5 | Passkeys / desbloqueo local | Decisión de producto y coste | Pendiente de decisión |
| 6 | CSP de la web y accesibilidad fina | Endurecer sin romper | Pendiente |
| 7 | Pruebas de navegador y CI | Evitar regresiones | CI hecha (6/12) |
| 8 | Catálogo comercial (solo diseño) | Preparar venta futura sin cobrar | Pendiente |

No se avanza de fase si la anterior deja un fallo crítico abierto.

---

## Fase 1 — Ahorro de escrituras (hecha el 6/12)

**Problema:** una sesión de 20 minutos gasta ~100 escrituras. La cuota gratuita es de
20.000 al día para todo el proyecto.

**Cambio aplicado (mínimo y reversible):**

- Guardado del perfil: de 30 s a **120 s** (`index.html`, `save()`).
- Copia para restablecer PIN: mínimo **10 minutos** entre escrituras (`index.html`, `COPY`).
- Ranking: de 60 s a **120 s** (`index.html`, `pushRank`).
- Prueba nueva que fija los tres umbrales (`tests/site-integration.test.js`).

**Qué no cambia:** el guardado local sigue siendo inmediato; al ocultar la pestaña, al
cerrar y al abrir el ranking se fuerza el guardado en la nube. No se pierde nada
porque el estado local manda y la fusión es aditiva.

**Verificación:** `node --test tests/*.test.js` → **170 pruebas, 0 fallos**; los 4
bloques inline siguen correctos. Estimación conservadora con los nuevos tiempos: una
sesión de 20 minutos baja de ~100 a ~26 escrituras, sobre todo porque el perfil y la
copia dejan de escribir en cada cambio de actividad.

**Matiz técnico:** el guardado del perfil es un *debounce* (cada acción reinicia el
temporizador), así que en estudio continuo casi no escribe hasta que hay una pausa o
se oculta la pestaña; el ranking sí es un *throttle* real de 2 minutos.

**Riesgo:** hasta 2 minutos de retraso en la copia remota si el navegador se cierra de
golpe. Mitigado por el guardado local y el flush al ocultar/cerrar.

---

## Fase 2 — Seguridad operativa

- Confirmar en Firebase Console si las reglas desplegadas contienen el código de
  administrador real y no el marcador `CODIGO_ADMIN`.
- Revisar que `monkey/{pid}` solo es accesible por los dispositivos del perfil.
- Rotar el código si hay cualquier duda.
- No se cambia nada en el repositorio sin ver la consola.

**Aceptación:** captura de las reglas desplegadas y del estado de facturación.

---

## Fase 3 — Sincronización robusta

1. Aviso y bloqueo temporal cuando la misma cuenta estudia en dos dispositivos.
2. Decisión documentada sobre conflictos: mantener "gana la respuesta más reciente"
   (simple) o conservar ambas respuestas (maestro).
3. Pruebas de dos dispositivos y de respuestas simultáneas.

**Aceptación:** ninguna respuesta se pierde en silencio; el usuario sabe qué pasa.

---

## Fase 4 — Importación grande

- Medir memoria y tiempo con paquetes reales de ~105 MB.
- Leer por bloques si el navegador lo permite.
- Reanudación tras cierre o recarga.
- Mensajes claros de falta de espacio y cancelación.

**Aceptación:** importar un paquete real en Chrome Android sin bloquear la interfaz ni
perder la colección anterior.

---

## Fase 5 — Passkeys

Ver `PASSKEYS.md`. Resumen: Firebase Auth no tiene passkey nativo; el login real con
passkey exige backend o servicio externo. La opción gratuita es un **desbloqueo local**
con WebAuthn que protege el acceso en un dispositivo compartido, no la cuenta en el
servidor. Requiere decisión antes de programar.

---

## Fase 6 — CSP y accesibilidad

- CSP en `index.html` con nonce/hash para los cuatro bloques inline.
- Probar Firebase, fuentes, notificaciones y Service Worker.
- Revisar foco, contraste y navegación por teclado.

**Aceptación:** la web funciona igual con CSP activa y sin errores en consola.

---

## Fase 7 — Pruebas y CI

- Mantener `node --test` como base.
- Añadir un smoke de navegador solo si se acepta su mantenimiento.
- GitHub Actions gratuito para ejecutar las pruebas en cada push.
  **Hecho (6/12):** `.github/workflows/pruebas.yml` ejecuta `check-inline` y
  `node --test` en cada push a `main` y en cada *pull request*.

---

## Fase 8 — Catálogo comercial

Solo documentación y modelo de datos: productos, licencias, muestras, versiones y
entrega protegida. Sin pasarela, sin checkout y sin archivos de pago en GitHub Pages.

---

## Reglas de trabajo

- Nada de servicios que exijan facturación sin aprobación expresa.
- No tocar datos reales ni reglas de producción desde el repositorio.
- Cada fase: cambios localizados, pruebas y posibilidad de revertir.
- No publicar sin autorización.
