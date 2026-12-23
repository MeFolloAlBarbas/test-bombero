// Rehace la copia rápida de la colección (decenas de MB) fuera de la pantalla, para poder hacerlo enseguida y sin parones (22/12).
import {empaquetar} from './storage.js?v=1798026435';
onmessage=e=>{const r=indexedDB.open(e.data);r.onerror=()=>postMessage({error:String(r.error)});r.onsuccess=async()=>{const db=r.result;db.onversionchange=()=>db.close();
  try{await empaquetar(db);postMessage({ok:true});}catch(x){postMessage({error:String(x)});}finally{db.close();}};};
