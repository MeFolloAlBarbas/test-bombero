// Textos, plan y ejercicios de la ficha de la viga (viga-pantalla.js).
// Recorrido corto (Pedro, 31/12, 14:48): son muchísimos golpes y la mano de arriba no resbala como en un golpe único.
// Cada parte: nombre, clave, detalle, error y cómo se corrige.
export const FASES=[
  ['Colócate','Un pie a cada lado de la viga y los talones un poco por detrás de su cara.','Muévelos unos centímetros hasta que la maza pegue plana: ese es tu mejor ángulo. Al pegar, el tronco queda a unos 50°, con la espalda larga y las piernas casi estiradas.','La viga, delante de los pies. La maza llega pronto y pega de canto.','Acércate hasta meter la punta de la viga entre los pies.'],
  ['Sube','Ponte casi recto: la cadera levanta la maza, pegada al cuerpo y con los codos doblados.','Llega más o menos a la altura del casco. La mano de abajo no se mueve; la de arriba resbala un palmo.','La maza, por detrás de la cabeza, como para un solo golpe. Pierdes el ritmo y los hombros se vacían.','Recorta: con tantos golpes, cada subida larga cuesta tiempo.'],
  ['Golpea','Siéntate con la maza al bajar y estira las piernas justo al pegar.','Ahí está el impulso: baja el cuerpo entero, no solo los brazos. Mientras las piernas se estiran, el tronco se pliega. Suelta el aire al pegar.','Tirar solo de brazos, con el tronco quieto. Avanza menos y te agota antes.','Dobla las rodillas en cuanto la maza empiece a bajar.'],
  ['Sigue','La viga va primero y tú detrás.','Despega la maza en cuanto oigas el golpe. Mientras sube, un paso corto hacia atrás: un pie en cada golpe, alternando.','Dejar la maza apoyada y empujar. Eso es arrastrar, y elimina.','Golpe y fuera: la maza toca y se va.']];

// Ejercicios: nombre y para qué. El dibujo, en viga-figura.js.
export const EJER={
  muerto:['Peso muerto','El gesto del golpe, con peso'],dominada:['Dominadas con lastre','Tiran de la maza hacia abajo'],banca:['Press de banca','En una prueba casi igual, quien hacía más repeticiones tardaba menos'],granjero:['Paseo del granjero','Que la mano no se abra'],
  bulgara:['Sentadilla búlgara','Sostiene la posición'],remo:['Remo con barra','Sube la maza'],pullover:['Pullover en polea','Brazos casi rectos, como al bajar'],rueda:['Rueda abdominal','Une cadera y brazos'],
  swing:['Swing con pesa rusa','Velocidad de cadera'],balon:['Balón contra el suelo','De 4 o 5 kg, lo más fuerte que puedas'],cajon:['Salto al cajón','Extensión rápida de cadera'],sacos:['Los 10 sacos de la prueba 8','En el examen van justo antes'],
  sueltos:['Golpes sueltos','Que todos suenen secos. Si falla uno, para y colócate'],viga:['Viga entera',''],seguidos:['Golpes seguidos','El mismo ritmo de principio a fin'],pesos:['Mazas de 6, 4 y 5 kg','5 golpes con cada una. En béisbol, alternar pesos sube la velocidad'],lastre:['Viga con caucho y lastre','Los discos, bien atados y en el centro'],neumatico:['Golpes contra una rueda','Lo que dura la prueba en el límite']};
// Plan de 12 semanas. Cada sesión: nombre, descanso entre series y ejercicios (cuál, dosis y, si hace falta, otra nota).
export const BLOQUES=[
  {n:'Fuerza',que:'Más fuerza en cadera, espalda y manos. Con la maza, solo técnica.',s:[
    ['Día 1 · Cadera y tirón','3 min',[['muerto','4 × 5'],['dominada','4 × 5'],['banca','3 × 6'],['granjero','4 × 30 m']]],
    ['Día 2 · Maza','90 s',[['sueltos','8 × 6'],['viga','1 × 200 cm','Sin prisa y grabada de lado']]],
    ['Día 3 · Postura','2 min',[['bulgara','3 × 8 por pierna'],['remo','4 × 8'],['pullover','3 × 10'],['rueda','3 × 8']]]]},
  {n:'Velocidad',que:'La misma fuerza, más deprisa. Es lo que compensa el caucho.',s:[
    ['Día 1 · Potencia','3 min',[['swing','5 × 6'],['muerto','4 × 3','Pesado y subiendo rápido'],['dominada','4 × 3','Subiendo rápido'],['banca','3 × 4','Subiendo rápido']]],
    ['Día 2 · Maza','3 a 5 min',[['pesos','4 rondas'],['seguidos','4 × 20 s'],['viga','2 × 200 cm','A tope']]],
    ['Día 3 · Lanzar y saltar','2 min',[['balon','5 × 5'],['cajon','4 × 4'],['pullover','3 × 8'],['granjero','4 × 20 m','Más pesado que en el bloque anterior']]]]},
  {n:'Viga dura',que:'Peor viga que la del examen, y cansado. Para que ese día no te sorprenda nada.',s:[
    ['Día 1 · Mantener','3 min',[['muerto','3 × 3'],['dominada','3 × 3'],['swing','3 × 6']]],
    ['Día 2 · Con lastre','3 a 5 min',[['lastre','2 × 200 cm','Con 10 kg. Bien atados y en el centro'],['lastre','2 × 100 cm','Con 20 kg. Para antes si pierdes la postura'],['neumatico','3 × 40 s']]],
    ['Día 3 · Como el examen','5 min',[['sacos','1 vez'],['viga','1 × 200 cm','Un solo intento, con casco, gafas, cascos, faja, guantes y botas'],['viga','2 × 200 cm','La técnica, ya cansado']]]]}];
// El ritmo que pide un tiempo, con un golpe cada 0,8 s más o menos: cuántos golpes, cada cuánto y lo que avanza cada uno.
export const ritmo=t=>{const n=Math.round(t/.8);return {n,cada:t/n,cm:200/n}};
