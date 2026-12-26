// Temas de las preguntas (16/12/2026): nombre, orden de las bases (Anexo III) y grupo de Fallos, una sola vez.
// Un tema nuevo se añade aquí y sale en Fallos y en la Comunidad. Los bloques de Monkey van aparte: salen del número de tema
// de cada mazo (ordenDeBases en monkey/main.js). Se carga en index.html como script normal (deja globalThis.Temas) y en las pruebas con import.
(function (root) {
  'use strict';
  // Grupos de Fallos (Pedro, 16/12), en su orden. Edificaciones lleva II-13 a II-15, como en Monkey (bases del 18/12/2026).
  const GRUPOS = ['Legislación', 'CTE + Vehículos', 'Bomberil', 'Edificaciones'], [LEY, CTE, BOM, EDI] = GRUPOS;
  // [nombre, grupo, nombre en el banco de preguntas si es otro]. En la Comunidad, ANETVA y NTP van aparte (Pedro, 16/12).
  const LISTA = [
    ['Constitución', LEY], ['Estatuto CAM', LEY], ['Régimen local', LEY], ['Haciendas locales', LEY], ['EBEP', LEY],
    ['Procedimiento administrativo', LEY], ['Igualdad', LEY], ['PRL', LEY],
    ['Teoría del fuego', BOM], ['Incendios de interior', BOM], ['Buceo en humos', BOM], ['Hidráulica', BOM], ['Incendios de vegetación', BOM],
    ['Trabajos verticales (ANETVA)', BOM, 'Trabajos en altura'], ['Tráfico (APRAT)', BOM], ['Himenópteros', BOM], ['Ascensores', BOM],
    ['Edificaciones', EDI], ['Consolidación de estructuras', EDI],
    ['Accesos forzados', BOM], ['Arbolado urbano', BOM], ['NRBQ', BOM], ['Electricidad', BOM], ['Instalaciones eléctricas', BOM],
    ['ACS', BOM], ['Gas y GLP', BOM], ['Agua fría', BOM], ['Trabajos verticales (NTP)', BOM, 'Trabajos en altura'], ['EPI', BOM], ['Protección respiratoria', BOM],
    ['Corte y soldadura', BOM], ['Sanitario (SVB)', BOM], ['Patología cardiovascular', BOM], ['Síntomas clínicos', BOM], ['Atención sanitaria', BOM],
    ['Reglamento Bomberos', LEY], ['Protección civil', LEY], ['CTE DB-SI', CTE], ['Vehículos', CTE],
  ];
  const DE_BANCO = new Map(LISTA.map(([nombre, g, banco]) => [banco || nombre, g]));
  // banco: los nombres que llevan las preguntas, el glosario, los parecidos y las erratas. Uno desconocido se ve en Bomberil.
  root.Temas = { GRUPOS, COMUNIDAD: LISTA.map(x => x[0]), BANCO: [...DE_BANCO.keys()], grupo: t => DE_BANCO.get(t) || BOM };
})(typeof window !== 'undefined' ? window : globalThis);
