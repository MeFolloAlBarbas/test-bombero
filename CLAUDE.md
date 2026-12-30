# En plaza

Web para opositores a bombero (Hoy · Monkey · Test · Ranking). Repo **público**: todo lo que se escriba aquí lo lee cualquiera.

Lo que vale siempre. Lo de cada carpeta está en `.claude/rules/` y se carga solo al tocar sus archivos; la arquitectura, en `CONTEXT.md`, y el diseño, en `DESIGN.md`, para leer el apartado que haga falta.

- Nada va a `main` sin que Pedro diga «súbelo» o «sube directamente». Cada cambio, en su rama. Lo visual se le enseña antes: móvil y ordenador, claro y oscuro.
- Nunca al repo, commits ni PR: claves, el código de administrador, preguntas, `plan.json`, texto de los mazos ni detalles de un fallo de seguridad que se pueda aprovechar. Las preguntas y los mazos viven en el repo privado.
- El cambio más pequeño que resuelve la tarea entera, sin recortar validación, seguridad ni accesibilidad.
- La versión es siempre `?v=1`: la pone GitHub al publicar. No ejecutar `version.sh`. Si cambia una imagen con el mismo nombre, subir a mano su `?v=`.
- No reescribir el historial sin un sí expreso de Pedro.
- La app se llama «En plaza» y su dirección es mefollolaviga.es. Textos sin nada que se sobreentienda.
- «Hecho» solo tras ejecutar la comprobación; decir qué no se ha probado.

Antes de entregar: `npm run check` y `npm test`, con `# fail 0`. La primera vez: `npm install --no-save --no-package-lock fake-indexeddb@6.2.9` y `npm ci --prefix functions` (sin esto, `npm test` se queda colgado).
