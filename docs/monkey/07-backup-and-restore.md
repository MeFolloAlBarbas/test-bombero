<!-- Extracted verbatim from the master specification, lines 757-771. -->

## 13. Copias de seguridad y restauración

Formato `.monkey`: ZIP con manifiesto, versiones y hashes. Incluye mazos, notas, tarjetas, campos, plantillas, etiquetas, multimedia, estados, intervalos, acumuladores e historial, configuración, identificadores, `collectionId`, procedencia, tombstones, versión de formato y de esquema, y versión de algoritmo y calendario de cada programación. Solo por acción explícita del usuario; nunca copias automáticas en la nube. En V1 es el mecanismo de transferencia entre dispositivos.

### 13.1. Restauración

Antes de tocar nada, generar un diagnóstico: estructura, hashes, manifiesto, versión y migrador, compatibilidad de algoritmo y calendario, duplicados e identidades repetidas, medios ausentes y conflictos.

- Archivo parcialmente corrupto: informar de qué partes son válidas; restaurar solo con confirmación expresa y marcando lo ausente.
- Restaurar como colección nueva (por defecto) o combinar con la existente mediante la reconciliación de 5.3.
- Mismo staging y activación que la importación (5.7); si falla, la colección anterior queda intacta.
- Los datos restaurados pertenecen al UID autenticado; un UID dentro del archivo es solo procedencia y no concede permisos.
- **V1 y dos dispositivos:** restaurar sustituye o se combina; no es sincronización bidireccional. Si ambas copias se modificaron por separado, la combinación debe mostrar las diferencias y pedir decisión.
- El formato debe seguir siendo portable si cambia el dominio de la aplicación.
