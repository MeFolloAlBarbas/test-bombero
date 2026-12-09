// Google Drive de cada persona (carpeta oculta de la app, «appDataFolder»): ahí se guardan los .apkg importados
// y las imágenes, audios y vídeos añadidos en Monkey, para que los demás dispositivos los descarguen solos.
// Monkey solo puede ver esa carpeta suya: no ve ni toca nada más del Drive.
export const CLIENT_ID='546272558520-onoe3m42vmugtd2cevt27vfnbm4ufdso.apps.googleusercontent.com';
const SCOPE='https://www.googleapis.com/auth/drive.appdata',TK='mk-drive-token',ON='mk-drive-on',SMALL=4.5*1024*1024;
let client=null,token=null,exp=0,loading=null,waiters=[];
export const configured=()=>!!CLIENT_ID;
export function isOn(){try{return localStorage.getItem(ON)==='1';}catch{return false;}}
function setOn(v){try{v?localStorage.setItem(ON,'1'):localStorage.removeItem(ON);}catch{}}
(function restore(){try{const t=JSON.parse(sessionStorage.getItem(TK)||'null');if(t&&t.exp>Date.now()+60e3){token=t.token;exp=t.exp;}}catch{}})();
export const hasToken=()=>!!token&&Date.now()<exp-60e3;
function dropToken(){token=null;exp=0;try{sessionStorage.removeItem(TK);}catch{}}

// Carga el script de Google (una vez). Hay que tenerlo cargado ANTES del clic: si no, el navegador bloquea la ventana.
export function load(){if(!configured())return Promise.resolve(false);if(client)return Promise.resolve(true);
  return loading||(loading=new Promise(res=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;
    s.onload=()=>{try{client=window.google.accounts.oauth2.initTokenClient({client_id:CLIENT_ID,scope:SCOPE,callback:onToken,error_callback:onErr});res(true);}catch(e){console.warn('[Monkey] Google Drive:',e);loading=null;res(false);}};
    s.onerror=()=>{loading=null;res(false);};document.head.append(s);}));}
function onToken(r){if(r?.error)return onErr(r);token=r.access_token;exp=Date.now()+(Number(r.expires_in)||3600)*1000;try{sessionStorage.setItem(TK,JSON.stringify({token,exp}));}catch{}setOn(true);for(const w of waiters.splice(0))w.res(token);}
function onErr(e){const t=e?.type||e?.error||'';const msg=t==='popup_closed'?'Has cerrado la ventana de Google sin terminar':t==='popup_failed_to_open'?'El navegador ha bloqueado la ventana de Google: permite las ventanas emergentes de esta web y vuelve a pulsar':t==='access_denied'?'No se ha dado permiso a Google Drive':'Google no ha dado permiso ahora mismo';for(const w of waiters.splice(0))w.rej(new Error(msg));}

// Pide (o renueva) el permiso. Debe llamarse directamente desde un clic o una tecla.
export function requestToken(){if(hasToken())return Promise.resolve(token);if(!client)return Promise.reject(new Error('Google Drive aún se está cargando: vuelve a pulsar en un momento'));
  const p=new Promise((res,rej)=>waiters.push({res,rej}));if(waiters.length===1){try{client.requestAccessToken({prompt:isOn()?'':'consent'});}catch(e){onErr(e);}}return p;}
export function disconnect(){try{if(token)window.google?.accounts?.oauth2?.revoke(token,()=>{});}catch{}dropToken();setOn(false);}

async function api(url,opt={}){if(!hasToken())throw Object.assign(new Error('Falta el permiso de Google Drive'),{code:'no-token'});
  let r;try{r=await fetch(url,{...opt,headers:{...(opt.headers||{}),Authorization:'Bearer '+token}});}catch(e){throw Object.assign(new Error('Sin conexión con Google Drive'),{code:'offline'});}
  if(r.status===401){dropToken();throw Object.assign(new Error('El permiso de Google Drive ha caducado'),{code:'no-token'});}
  if(!r.ok){const t=await r.text().catch(()=>'');throw Object.assign(new Error(r.status===404?'Ese archivo no está en este Google Drive. ¿Has conectado la misma cuenta de Google en los dos dispositivos?':/storageQuota/i.test(t)?'Tu Google Drive está lleno':/accessNotConfigured|has not been used|disabled/i.test(t)?'La API de Google Drive no está activada en el proyecto':`Google Drive ha respondido ${r.status}`),{status:r.status});}
  return r;}

// Sube un archivo a la carpeta oculta y devuelve su id. Hasta ~4,5 MB va de una vez; si es mayor, por partes reanudables.
export async function upload(blob,{name,props={}}){const mime=blob.type||'application/octet-stream',meta={name,parents:['appDataFolder'],appProperties:props,mimeType:mime};
  if(blob.size<=SMALL){const b='mk'+Math.random().toString(36).slice(2),body=new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${mime}\r\n\r\n`,blob,`\r\n--${b}--`]);
    const r=await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':`multipart/related; boundary=${b}`},body});return (await r.json()).id;}
  const r=await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id',{method:'POST',headers:{'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':mime},body:JSON.stringify(meta)});
  const loc=r.headers.get('Location');if(!loc)throw new Error('Google Drive no ha aceptado la subida');
  const CH=8*1024*1024;let start=0;while(true){const end=Math.min(start+CH,blob.size),last=end===blob.size;
    let res;try{res=await fetch(loc,{method:'PUT',headers:{'Content-Range':`bytes ${start}-${end-1}/${blob.size}`},body:blob.slice(start,end)});}catch{throw Object.assign(new Error('Sin conexión con Google Drive'),{code:'offline'});}
    if(res.status===308){const rg=res.headers.get('Range');start=rg?Number(rg.split('-')[1])+1:end;continue;}
    if(!res.ok)throw new Error(`Google Drive ha respondido ${res.status} al subir`);if(last||res.status===200||res.status===201)return (await res.json()).id;start=end;}}
export async function download(id){return (await api(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media`)).blob();}
export async function remove(id){try{await api(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}`,{method:'DELETE'});}catch(e){if(e.status!==404)throw e;}}
// Archivos pequeños con nombre fijo (9/12: progreso de Territorio de Toledo). Busca por nombre y sobrescribe.
export async function findByName(name){const q=encodeURIComponent(`name='${String(name).replace(/['\\]/g,'\\$&')}' and trashed=false`);
  const r=await api(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)&orderBy=modifiedTime%20desc&pageSize=5`);return (await r.json()).files||[];}
export async function overwrite(id,blob){await api(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(id)}?uploadType=media`,{method:'PATCH',headers:{'Content-Type':blob.type||'application/json'},body:blob});}
