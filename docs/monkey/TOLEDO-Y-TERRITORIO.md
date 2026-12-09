# CPEIS Toledo y Territorio — primera entrega (7 de diciembre de 2026)

## Qué se ha hecho

1. **Selector de oposición** en la cabecera, visible también en la pantalla de inicio:
   - Bombero Especialista · Madrid (comportamiento anterior).
   - CPEIS Toledo.
   - La elección se recuerda en el dispositivo (`bm-test-v1-opo`).
2. **Rutas propias de Toledo**, sin router nuevo: `#toledo`, `#toledo/monkey`,
   `#toledo/territorio`. La ruta antigua `#toledo/laboratorio` sigue resolviendo a la
   portada de Toledo, pero su tarjeta y su pantalla ya no se muestran (8/12).
   - Los enlaces antiguos de Madrid (`#inicio`, `#tarjetas`, `#ranking`, `#admin`,
     `#dia-…`, `#historial`, `#desempate`, `#practica`) siguen abriendo Madrid.
   - Un enlace de Toledo abre Toledo aunque el dispositivo recordara Madrid.
3. **Monkey reutilizado, no duplicado.** Toledo llama al mismo `monkey/main.js`.
   - La base local se separa con el prefijo `toledo_`: `monkey_user_toledo_<pid>`.
   - Madrid sigue usando `monkey_user_<pid>`.
   - El contexto de Toledo lleva `scope:'toledo'` y desactiva Firestore/sync: sus datos
     quedan en este dispositivo hasta que existan reglas específicas y se autorice.
4. **Navegación de CPEIS Toledo**: Monkey · Territorio. El apartado Laboratorio se
   retiró de la interfaz el 8/12 por ahora; no se borran sus datos ni rutas internas.
   - Monkey abre la biblioteca real con sus mazos, importación, estudio y repasos.
   - Territorio comprueba el paquete de datos geográficos antes de usarlo.
5. **Territorio, contrato y validador** (`monkey/territorio.js`):
   - Valida `schema`, `oposicion:'toledo'`, entidades, geometrías GeoJSON, relaciones,
     referencias, categorías, niveles, dificultad, estado de validación y ejercicios.
   - Avisa de coordenadas fuera de la caja aproximada de Toledo, anillos abiertos,
     nombres o identificadores repetidos y fuentes ausentes.
   - No contiene datos reales ni crea tarjetas: la extracción del temario y la creación
     de tarjetas de Territorio corresponden a Claude y quedan fuera de esta entrega.
6. **Título del documento** adaptado a la oposición (`Test Bombero Madrid` / `CPEIS Toledo`).

## Contrato del paquete de Territorio

```json
{
  "schema": 1,
  "oposicion": "toledo",
  "fuente": "Temario CPEIS Toledo",
  "entidades": [
    {
      "id": "comarca-toledo",
      "nombre": "Toledo",
      "categoria": "comarca",
      "geometria": {"type": "Polygon", "coordinates": [[[-4.1,39.8],[-4.0,39.8],[-4.0,39.9],[-4.1,39.9],[-4.1,39.8]]]},
      "relaciones": [{"tipo": "contiene", "destino": "municipio-toledo"}],
      "fuente": "Territorio - 01",
      "nivel": 1,
      "dificultad": 1,
      "validacion": "pendiente"
    }
  ],
  "ejercicios": []
}
```

- **Categorías**: comarca, municipio, río, arroyo, embalse, laguna, sierra, montaña,
  pico, valle, carretera, nudo y localidad.
- **Geometrías**: Point, MultiPoint, LineString, MultiLineString, Polygon y MultiPolygon.
  Cada categoría admite solo las formas coherentes con su naturaleza.
- **Relaciones**: contiene, pertenece-a, atraviesa, nace-en, desemboca-en, limita-con,
  incluye y situado-en.
- **Ejercicios**: modalidad `mapa` o `pregunta`; la pregunta tradicional exige respuesta.
- Las geometrías viven separadas de las tarjetas: una entidad podrá generar varias
  tarjetas con identificadores estables sin duplicar la información geográfica.

## Decisiones y límites

- **Sin un segundo motor**: Monkey es el único motor de repetición espaciada.
- **Sin Firestore para Toledo todavía**: no se tocan reglas ni datos reales. El sync de
  Toledo queda pendiente de una decisión y de reglas específicas.
- **Sin tarjetas de Territorio en esta fase**: el encargo las reserva a Claude. Aquí
  solo se prepara el contrato que deben cumplir y la comprobación previa.
- **Sin mapa todavía**: la pantalla no finge un mapa vacío; explica que se conectará
  cuando exista el paquete validado.
- **Datos reales del temario**: los documentos siguen cifrados y no se ha usado ninguna
  clave. No se ha extraído ni inventado contenido geográfico.

## Verificación

- `node scripts/check-inline.mjs` → 4 bloques inline correctos.
- `node --test tests\*.test.js` → **218 pruebas, 0 fallos** (21 archivos).
- Pruebas nuevas:
  - Toledo comparte motor y usa almacenamiento separado sin sync.
  - Las rutas de Toledo y la detección desde el hash existen.
  - Doce pruebas del validador: paquete mínimo, esquema/oposición, ids, nombres,
    categorías, geometrías, coordenadas, anillos, líneas, referencias, ejercicios,
    fuentes y paquetes malformados.
- Comprobación en navegador local (sin Firebase real):
  - `#toledo` muestra CPEIS Toledo y su navegación.
  - `#toledo/monkey` crea y usa `monkey_user_toledo_prueba-local`.
  - `#tarjetas` (Madrid) usa `monkey_user_prueba-local`; las dos bases coexisten.
  - El cambio de oposición actualiza cabecera, pestañas y título sin errores de consola.
  - Un paquete de ejemplo se valida desde la pantalla de Territorio.

## Pendiente

1. Extraer el contenido real de los documentos cifrados de Toledo (requiere la clave y
   autorización).
2. Crear las tarjetas de Territorio a partir de ese contenido (Claude).
3. Diseñar el mapa interactivo y la validación cartográfica.
4. Decidir y, si se autoriza, preparar reglas de Firestore para sincronizar Toledo.
5. Probar en Chrome Android y con paquetes reales.
6. Abordar las partes III a V del maestro (ortografía, tipos de tarjeta, editor
   documental) en fases separadas.
