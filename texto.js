// Texto: cómo se mete un texto en el HTML de la web, de Monkey y de Territorio (12/12/2026).
// - escapar(s): solo lo imprescindible para que el texto no se convierta en HTML (& < > " '). Para el contenido de las
//   tarjetas (note-types.js), que se guarda tal cual y no debe cambiar de aspecto.
// - esc(s): escapar + tipografía de la web: un número y su unidad nunca se separan al cortar la línea («0,5 m», «15 %»).
//   Para todo lo que pinta la propia web: preguntas, menús, listas, avisos.
// null y undefined salen como texto vacío (antes, en index.html, salía «undefined»).
// Se carga en index.html como script normal (deja globalThis.Texto); los módulos de Monkey lo importan por efecto
// (import '../texto.js') y en las pruebas con import.
(function (root) {
  'use strict';
  const HTML = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escapar = s => String(s ?? '').replace(/[&<>"']/g, c => HTML[c]);
  // Espacio duro entre un número y la unidad que le sigue (no toca «3 meses», «2 años», «tipo 2»).
  const UNIDAD = /(\d) (?=(?:mm|cm|m|km|m²|m³|kg|g|t|l|L|ml|s|min|h|bar|kPa|Pa|MPa|kN|N|V|kV|A|mA|W|kW|MW|J|kJ|MJ|°C|ºC|°|%|ppm|Hz|dB|lux)(?![\p{L}\d]))/gu;
  const esc = s => escapar(s).replace(UNIDAD, '$1 ');
  root.Texto = { escapar, esc };
})(typeof window !== 'undefined' ? window : globalThis);
