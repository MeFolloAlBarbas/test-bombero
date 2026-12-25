# Temario (cifrado)

Manuales del temario de Bombero/a Especialista, con el nombre de cada tema según el Anexo III de las bases
(ver `tandas/TEMARIO_BASES.md`). **Están cifrados (AES-256): sin la clave no se pueden abrir.**

- `pdf/` — los PDF originales, cifrados.
- `texto/` — el texto de cada manual, con marcas `=== Página N del PDF ===`, cifrado.
- `indice.json` — nombre y número de páginas de cada manual (sin contenido).

Para descifrar (en una carpeta fuera del repo): `TEMARIO_CLAVE='…' sh scripts/temario.sh [texto|pdf|todo] /tmp/temario`.
Nunca subas al repo los archivos descifrados.

## CPEIS Toledo (desde el 2/12/2026)
- `toledo/pdf/` y `toledo/texto/` — documentos de la oposición del CPEIS Toledo, cifrados con la misma clave.
- `toledo/indice.json` — cada documento con su `carpeta` (de momento solo «Territorio»), `tema` (nombre del archivo) y `titulo`.
- En temario.html se eligen con el desplegable «Temario:». Para añadir uno: cifrarlo igual (openssl … -out "temario/toledo/pdf/<Carpeta> - NN - Título.pdf.enc") y añadirlo a toledo/indice.json.

## Mazos de tarjetas (desde el 11/12/2026)
- Los mazos terminados del agente de tarjetas (.apkg para Monkey, también se abren en Anki) están en `mazos/` del repo privado `test-bombero-datos` desde el 25/12/2026, cifrados con su propia clave (`MAZOS_CLAVE`, no la del temario: esa la tienen los usuarios). No se descargan desde temario.html; llegan por la plataforma. Llevan imágenes y texto del manual: **nunca en este repo, ni cifrados**.
- Cada tema tiene dos: el principal «<Tema> α» y la extensión «Extensión de <Tema> α», en archivos separados.
- `mazos/indice.json` — cada mazo con su `tema` (nombre del manual), `archivo`, `nombre` (al descifrar), `mazo` (nombre dentro de Monkey), `tipo` (principal/extension), `tarjetas` y `actualizado`.
- Para añadir o actualizar uno: `MAZOS_CLAVE=… sh scripts/temario.sh mazo "/ruta/<Tema> α.apkg"` con el repo privado clonado al lado. Se sube **primero** el privado y después, aquí, su entrada en `mazos/indice.json`: eso es lo que publica el servidor.
- El registro de ids y versiones de cada mazo lleva el texto de las tarjetas: está en el repo privado `test-bombero-datos`, `mazos-ids/`. **Nunca aquí.**
- Para descifrarlos: `MAZOS_CLAVE=… sh scripts/temario.sh mazos /tmp/mazos`.
