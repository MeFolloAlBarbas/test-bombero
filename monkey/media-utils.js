const text=(bytes,start,end)=>new TextDecoder().decode(bytes.subarray(start,end));

/** Identify supported editor media by its file signature, never by its filename. */
export function sniffMediaBytes(bytes){
  if(!(bytes instanceof Uint8Array))bytes=new Uint8Array(bytes||[]);
  if(bytes.length>=8&&bytes[0]===0x89&&text(bytes,1,4)==='PNG'&&bytes[4]===0x0d&&bytes[5]===0x0a&&bytes[6]===0x1a&&bytes[7]===0x0a)return {mime:'image/png',ext:'png',tag:'image'};
  if(bytes.length>=3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return {mime:'image/jpeg',ext:'jpg',tag:'image'};
  if(bytes.length>=6&&['GIF87a','GIF89a'].includes(text(bytes,0,6)))return {mime:'image/gif',ext:'gif',tag:'image'};
  if(bytes.length>=12&&text(bytes,0,4)==='RIFF'&&text(bytes,8,12)==='WEBP')return {mime:'image/webp',ext:'webp',tag:'image'};
  if(bytes.length>=3&&text(bytes,0,3)==='ID3')return {mime:'audio/mpeg',ext:'mp3',tag:'audio'};
  if(bytes.length>=2&&bytes[0]===0xff&&(bytes[1]&0xe0)===0xe0)return {mime:'audio/mpeg',ext:'mp3',tag:'audio'};
  if(bytes.length>=4&&text(bytes,0,4)==='OggS')return {mime:'audio/ogg',ext:'ogg',tag:'audio'};
  if(bytes.length>=12&&text(bytes,0,4)==='RIFF'&&text(bytes,8,12)==='WAVE')return {mime:'audio/wav',ext:'wav',tag:'audio'};
  if(bytes.length>=12&&text(bytes,4,8)==='ftyp')return {mime:'video/mp4',ext:'mp4',tag:'video'};
  if(bytes.length>=4&&bytes[0]===0x1a&&bytes[1]===0x45&&bytes[2]===0xdf&&bytes[3]===0xa3)return {mime:'video/webm',ext:'webm',tag:'video'};
  throw new Error('Formato multimedia no admitido o contenido no reconocible. Se admiten imágenes PNG/JPEG/GIF/WebP, audio MP3/OGG/WAV y vídeo MP4/WebM.');
}

export const EDITOR_MEDIA_MAX_BYTES=64*1024**2;

// ---- Imagen propia de cada tarjeta (16/12, opción 2 de Pedro) ----
// El enlace va en la ficha del archivo (driveFiles['m:'+id].tj = id de la tarjeta): ya viaja entre dispositivos y no toca el mazo.
export const MIAS='mias';
/** La imagen vigente de una tarjeta: {key, ...ficha} o null. Si dos dispositivos pusieron una a la vez, la más reciente. */
export function miaDe(files,cardId){let r=null;for(const [key,f] of Object.entries(files||{}))if(f?.tj===cardId&&!f.del&&(!r||(f.t||0)>(r.t||0)))r={key,...f};return r;}
/** Medidas para que el lado largo no pase de `max`, sin agrandar. */
export function encoge(w,h,max=1600){const q=Math.min(1,max/Math.max(w,h,1));return [Math.max(1,Math.round(w*q)),Math.max(1,Math.round(h*q))];}
