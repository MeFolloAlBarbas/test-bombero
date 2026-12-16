// Corrector ortográfico local de Monkey.
//
// - Usa un diccionario español Hunspell incluido en la web (no se envía nada fuera).
// - Solo corrige automáticamente lo inequívoco: palabras repetidas y tildes/ñ cuando
//   la única candidata cambia solo en eso. Todo lo demás queda como sugerencia.
// - No toca cifras, siglas, palabras con números ni términos de la lista blanca.
//
// El motor (Typo.js) y el diccionario se cargan solo la primera vez que se usa el
// corrector; no forman parte de la carga normal de Monkey.

export const SPELL_LOCALE = 'es_ES';

// Términos profesionales, geográficos y de la oposición que el diccionario general no
// siempre reconoce. Se comparan en minúsculas. No es una lista cerrada: los nombres
// propios y las etiquetas de los mazos también se añaden desde la interfaz.
export const BASE_WHITELIST = new Set(`
autobomba autobombas bombero bomberos parque parques extintor extintores hidrante hidrantes
manguera mangueras racor racores lanza lanzas pitón pitones devanadera devanaderas
espumógeno espumógenos espuma espumas polvo polvos halón halones nebulización nebulizador
nebulizadores aspersión aspiración ventilador ventiladores motobomba motobombas
electrobomba electrobombas nodriza nodrizas polivalente polivalentes articulado articulada
motobomba motobombas motosierra motosierras hidráulico hidráulica hidráulicos hidráulicas
neumático neumáticos brazo brazos escalera escaleras
siniestro siniestros incendio incendios rescate rescates excarcelación excarcelaciones
excarceración excarceraciones desfibrilador desfibriladores desfibrilación inmovilización
inmovilizador collarín camilla camillas ambulancia ambulancias emergencia emergencias
urgencia urgencias operativo operativos intervención intervenciones extinción extinciones
conato conatos deflagración deflagraciones detonación detonaciones combustión combustiones
inflamable inflamables ignífugo ignífuga ignífugos ignífugas piroclasto piroclastos
respiratoria respiratorio máscara mascarilla botella botellas arnés arneses cuerda cuerdas
mosquetón mosquetones descendedor descendedores anticaídas anclaje anclajes casco cascos
guante guantes chaquetón chaquetones pantalón pantalones calzado botas linterna linternas
señalización balizamiento cono conos valla vallas cinta cintas
hemorragia hemorragias fractura fracturas quemadura quemaduras quemado quemada intoxicación
intoxicaciones inhalación inhalaciones asfixia asfixias cardiorrespiratoria cardiorrespiratorio
reanimación vendaje vendajes torniquete torniquetes esguince esguinces luxación luxaciones
contusión contusiones traumatismo traumatismos hipotermia hipertermia deshidratación
anafilaxia alergia alergias epilepsia ictus infarto infartos angina vértigo mareo mareos
convulsión convulsiones síncope síncopes edema edemas ampolla ampollas herida heridas
sangrado sangrados pulso pulsos respiración respiraciones oxígeno oxigenoterapia
ventilación ventilaciones cánula cánulas guedel ambú ambu
toledo tajo alberche tiétar tietar guadarrama henares jarama manzanares guadiana segura
júcar jucar cabriel bullaque alagón alagon arroyo arroyos afluente afluentes desembocadura
desembocaduras vertiente vertientes caudal caudales cauce cauces ribera riberas vega vegas
sierra sierras montaña montañas pico picos valle valles comarca comarcas municipio municipios
pedanía pedanías aldea aldeas localidad localidades embalse embalses laguna lagunas pantano
pantanos acuífero acuíferos manantial manantiales humedal humedales rambla ramblas barranco
barrancos cerro cerros loma lomas meseta mesetas campiña depresión depresiones páramo paramo
páramos paramos dehesa dehesas encinar encinares pinar pinares robledal robledales vegetación
fauna flora endémico endémica endémicos endémicas autovía autovías autopista autopistas
carretera carreteras comarcal provincial nudo nudos enlace enlaces travesía travesías
circunvalación circunvalaciones peaje peajes ferrocarril ferroviaria ferroviario estación
estaciones apeadero apeaderos aeropuerto aeropuertos helipuerto helipuertos presa presas azud
azudes canal canales acequia acequias regadío regadíos secano secanos latifundio latifundios
minifundio minifundios término términos municipal municipales provincia provincias comunidad
comunidades castilla mancha
soterramiento gasoducto gasoductos oleoducto oleoductos hidroeléctrica hidroeléctrico
hidroeléctricas hidroeléctricos eléctrica eléctrico eléctricas eléctricos electrónico
electrónica telemando telemáticos telemetría radiocomunicación radiocomunicaciones
comunicación comunicaciones telefonía satélite satélites aeronave aeronaves
interoperabilidad interoperatividad
oposición oposiciones temario temarios tribunal tribunales convocatoria convocatorias
baremo baremos mérito méritos antigüedad formación titulación titulaciones certificado
certificados teórico teórica teóricos teóricas psicotécnico psicotécnica psicotécnicos
cuestionario cuestionarios supuesto supuestos práctico práctica prácticos prácticas
normativa reglamento artículo artículos disposición disposiciones anexo anexos estatuto
estatutos competencia competencias atribución atribuciones función funciones servicio
servicios unidad unidades dotación dotaciones plantilla plantillas escala escalas categoría
categorías
acartelada acúmulo adinteladas adosarlos aislables alertante aligerante american amoladora ana anclándola anclándolas
and angulaciones apícolas apis arboriculture areal arriostrarlas arrufos aspis austeno autogas berenjenos bfl
bobinador bolita bombus borna bornas botellines brochales brotaciones bulón burgan cabios calzos camilleo cancros
cavitar cementación cepsa cestillos cisa clema colapsos colocarle compartimentador composite comprimirlas confusional
convectiva convectivo conversor coqueras cordinos crotal cuadruplicarla cumbrera cupro deflector deflectores deltado
derribarla desconectador desengrasante desgatillar desplegarlo disa distanciador dominique encamamiento endo enganchón
enjambreras enjarjes enlentecido estasis estéreas esternales evitarle exo fendas fenosa fetor fire fisuración fisuran
flector flexan focalidad fono gallur gestacionales grecado gri grillón grove guard havre hexano hinchándola hiper
huber humidificador inclinarle insignis institute intermamilar international introduciéndolo jabelga jean jumbo
juntarlos laboratories lagunaje laricio lastrarla lastrarlas lataste lesional lesionales letargia licúan ligante line
mallazo maneral mbar medical mei mellifera menoscabarlas mentonera miccionar microbús moverle mugardos narguilles
national nemotécnica neonatos nervada nervado nervados niple nitrilo obedecerle odorizado oriented oxigenarle pain
pallor parecillos pedio pelítica pentano perforables perforante perfusión pireno pisadera poise pontona porexpán
portafusibles portarlos pre pulmos rad rapid realera registral relajarlo renfe repsol revocos rho rodeándole
rotacional rotándola rotarla rugaas secarlo seccionable sedación separándola serpenteante service sifónicos siseos
soldable soldeo suplementa supra taladrarlo telemáticamente teluro tensador tergitas terrestris tetaniza tirolina
tórica tracciona traccionadas traccionados transportín tremens trépano triage trier tronzadoras tubito tudor túmido
turid turones ubicarlos uni variador variadores vigilarle vipera visitables voltearle xantia yesones zirconio
anterio arroyamiento cimenta craneo dentríticas estadíos europeus maximun protusión tarantula
http https www ftp mailto
`.trim().split(/\s+/));

const FOLD = {
  á:'a', à:'a', â:'a', ä:'a', ã:'a', å:'a',
  é:'e', è:'e', ê:'e', ë:'e',
  í:'i', ì:'i', î:'i', ï:'i',
  ó:'o', ò:'o', ô:'o', ö:'o', õ:'o',
  ú:'u', ù:'u', û:'u', ü:'u',
  ñ:'n', ç:'c'
};

export function foldWord(word){
  return String(word ?? '').toLowerCase().replace(/[áàâäãåéèêëíìîïóòôöõúùûüñç]/g,ch=>FOLD[ch]||ch);
}

const LETTER=/^\p{L}$/u;
const WORD_CHAR=/[\p{L}\p{N}\p{M}]/u;
const ONLY_LETTERS=/^[\p{L}\p{M}]+$/u;

// Etiquetas de formato «en línea»: no cortan una palabra. Así, una letra en negrita o en
// color dentro de una palabra (pa<b>l</b>abra, <span style="color:red">H</span>ola) se lee
// como la palabra entera y no como trozos sueltos que parecerían faltas.
const INLINE_TAGS=new Set(['b','strong','i','em','u','s','strike','del','ins','span','font','mark','small','big','sub','sup','a','abbr','cite','q','tt','code','kbd','var','bdi','bdo','wbr']);
function tagName(src,i,end){
  const m=/^<\/?\s*([a-zA-Z][a-zA-Z0-9-]*)/.exec(src.slice(i,Math.min(end+1,i+40)));
  return m?m[1].toLowerCase():'';
}

// Devuelve las palabras reales de un HTML, saltando etiquetas, atributos y entidades.
// Las posiciones permiten reemplazar solo el texto y conservar intacto el HTML. Si una
// palabra cruza etiquetas de formato, `segments` guarda dónde está cada trozo de texto.
export function tokenizeHtml(html){
  const src=String(html ?? ''), tokens=[]; let i=0, cur=null;
  const close=()=>{if(!cur)return;const segs=cur.segments;tokens.push(segs.length>1?{word:cur.word,start:segs[0].start,end:segs[segs.length-1].end,segments:segs}:{word:cur.word,start:segs[0].start,end:segs[0].end});cur=null;};
  while(i<src.length){
    const ch=src[i];
    if(ch==='<'){
      // Se salta la tanda de etiquetas seguidas (</b></span>…). La palabra sigue solo si
      // todas son de formato y justo detrás viene otra letra.
      let k=i,inline=true;
      while(src[k]==='<'){
        const end=src.indexOf('>',k+1);
        if(!INLINE_TAGS.has(tagName(src,k,end)))inline=false;
        k=end<0?src.length:end+1;
      }
      if(cur&&!(inline&&WORD_CHAR.test(src[k]||'')))close();
      i=k;
      continue;
    }
    if(ch==='&'){
      const end=src.indexOf(';',i+1);
      if(end>i&&end-i<=12){close();i=end+1;continue;}
    }
    if(cur?WORD_CHAR.test(ch):LETTER.test(ch)){
      let j=i+1;
      while(j<src.length&&WORD_CHAR.test(src[j]))j++;
      if(!cur)cur={word:'',segments:[]};
      cur.word+=src.slice(i,j);
      cur.segments.push({start:i,end:j});
      i=j;
      continue;
    }
    close();
    i++;
  }
  close();
  return tokens;
}

export function isSkippableWord(word,whitelist=BASE_WHITELIST){
  if(!word||word.length<3||word.length>40)return true;
  if(/\d/u.test(word))return true;
  if(word===word.toUpperCase())return true;                 // siglas: ERA, BIE, BOE…
  if(!ONLY_LETTERS.test(word))return true;                   // guiones, apóstrofos, símbolos
  if(word.slice(1)!==word.slice(1).toLowerCase())return true; // CamelCase o mayúscula interna
  const lower=word.toLowerCase();
  return whitelist?.has?.(lower)||BASE_WHITELIST.has(lower);
}

function isUrlContext(src,token){
  const before=src[token.start-1]||'',after=src[token.end]||'';
  if(before&&'@/:\\'.includes(before))return true;
  if(after&&'@/:\\'.includes(after))return true;
  if(after==='.'&&LETTER.test(src[token.end+1]||''))return true;
  if(before==='.'&&LETTER.test(src[token.start-2]||''))return true;
  return false;
}

export function cleanSuggestions(word,suggestions=[]){
  const seen=new Set(),out=[];
  for(const value of suggestions){
    const s=String(value??'').trim();
    if(!s||s.length>40||/\s/u.test(s))continue;
    if(s.toLowerCase()===String(word).toLowerCase())continue;
    const key=s.toLowerCase();
    if(seen.has(key))continue;
    seen.add(key);
    out.push(s);
    if(out.length>=6)break;
  }
  return out;
}

// La única corrección automática de una palabra es la que cambia solo tildes, diéresis
// o ñ (por ejemplo, habia → había, prevencion → prevención, nino → niño).
export function safeSuggestion(word,suggestions){
  const base=foldWord(word);
  const variants=[];
  for(const s of suggestions){
    if(s===word)continue;
    if(foldWord(s)!==base)continue;
    if(!variants.some(v=>v.toLowerCase()===s.toLowerCase()))variants.push(s);
  }
  if(variants.length!==1)return null;
  let out=variants[0];
  if(/^[A-ZÁÉÍÓÚÜÑ]/.test(word)){
    out=out.charAt(0).toUpperCase()+out.slice(1);
  }else if(word===word.toLowerCase()){
    out=out.toLowerCase();
  }
  return out;
}

// Prefijos frecuentes en el vocabulario técnico. Solo se usan para aceptar palabras cuya
// raíz (de 4 letras o más) está en el diccionario; nunca para corregir.
const PREFIXES=['sobre','contra','auto','semi','anti','multi','micro','macro','electro','termo','hidro','radio','foto','tele','super','sub','pre','post','inter','intra','extra','infra','ultra','bio','geo','neumo','retro','mono','bi','tri','tetra','poli','des','re'];
function hasKnownPrefix(lower,spell){
  for(const p of PREFIXES){
    if(lower.length-p.length<4||!lower.startsWith(p))continue;
    let rest=lower.slice(p.length);
    if(spell.check(rest))return true;
    // «contraincendios», «sobrerrecorrido»: la r doble tras prefijo vuelve a ser simple.
    if(rest.startsWith('rr')&&spell.check(rest.slice(1)))return true;
  }
  return false;
}

// ---- Velocidad y vocabulario propio (9/12) ----
// Memoria por palabra: comprobar y, sobre todo, sugerir es lo lento; una palabra repetida en 300 tarjetas se mira una vez.
let MEMOS=new WeakMap();
const memoDe=spell=>{let m=MEMOS.get(spell);if(!m){m=new Map();MEMOS.set(spell,m);}return m;};
export function resetSpellMemo(){MEMOS=new WeakMap();}
// Vocabulario de tu colección: palabras que el diccionario no conoce pero que aparecen en 3 notas distintas o más son
// casi siempre tecnicismos del manual («hidrantes», «BIEs», «flashover»), no faltas. Solo se marcan si la corrección
// es de tildes (p. ej. «prevencion» → «prevención»), que sí es una falta aunque se repita.
let FRECUENTES=new Map();export const MIN_FRECUENCIA=3;
export function setVocabulario(m){FRECUENTES=m instanceof Map?m:new Map(m||[]);MEMOS=new WeakMap();SIGUEN=PRECEDEN=null;}
// Además (10/12) cuenta, con prefijos propios, cada palabra («\u0001palabra») y cada pareja de palabras seguidas
// («\u0002una otra») de las tarjetas: con eso las sugerencias se ordenan por el contexto de la frase.
export function contarVocabulario(textos){const out=new Map(),uni=new Map(),bi=new Map();
  for(const t of textos){const vistos=new Set(),toks=tokenizeHtml(String(t||''));let prev=null;
    for(const tok of toks){const w=tok.word.toLowerCase();if(tok.word.length>=3)vistos.add(w);uni.set(w,(uni.get(w)||0)+1);if(prev)bi.set(prev+' '+w,(bi.get(prev+' '+w)||0)+1);prev=w;}
    for(const w of vistos)out.set(w,(out.get(w)||0)+1);}
  for(const [w,n] of out)if(n<MIN_FRECUENCIA)out.delete(w);
  for(const [w,n] of uni)out.set('\u0001'+w,n);for(const [k,n] of bi)out.set('\u0002'+k,n);return out;}
// ---- Sugerencias según el contexto (10/12) ----
// Se puntúa cada sugerencia por lo a menudo que aparece en tus tarjetas detrás de la palabra anterior y delante de la
// siguiente, y por lo frecuente que es en ellas; también entran como candidatas palabras de tus tarjetas que encajan en
// esa posición y se escriben casi igual (tecnicismos que el diccionario no conoce).
let SIGUEN=null,PRECEDEN=null;
function indicesContexto(){if(SIGUEN)return;SIGUEN=new Map();PRECEDEN=new Map();
  for(const k of FRECUENTES.keys()){if(k.charCodeAt(0)!==2)continue;const i=k.indexOf(' ');const a=k.slice(1,i),b=k.slice(i+1);
    if(!SIGUEN.has(a))SIGUEN.set(a,[]);SIGUEN.get(a).push(b);if(!PRECEDEN.has(b))PRECEDEN.set(b,[]);PRECEDEN.get(b).push(a);}}
export function distancia(a,b){if(Math.abs(a.length-b.length)>2)return 9;const m=a.length,n=b.length,d=[];for(let i=0;i<=m;i++){d[i]=[i];}for(let j=0;j<=n;j++)d[0][j]=j;
  for(let i=1;i<=m;i++)for(let j=1;j<=n;j++){const c=a[i-1]===b[j-1]?0:1;d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+c);if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);}return d[m][n];}
export function ordenarPorContexto(word,suggestions,prev,next){
  const U=w=>FRECUENTES.get('\u0001'+w)||0,B=(a,b)=>a&&b?FRECUENTES.get('\u0002'+a+' '+b)||0:0;
  const p=prev&&prev.toLowerCase(),n=next&&next.toLowerCase(),w=word.toLowerCase(),fw=foldWord(w);
  const cands=[...suggestions];
  if(p||n){indicesContexto();const vistos=new Set(cands.map(x=>x.toLowerCase()));
    for(const c of [...(p&&SIGUEN.get(p)||[]),...(n&&PRECEDEN.get(n)||[])]){if(vistos.has(c)||c===w||c.length<3)continue;vistos.add(c);const d=distancia(foldWord(c),fw);if(d<=(w.length>6?2:1))cands.push(/^[A-ZÁÉÍÓÚÜÑ]/.test(word)?c.charAt(0).toUpperCase()+c.slice(1):c);}}
  const sc=cands.map((s,i)=>{const l=s.toLowerCase();return {s,v:4*B(p,l)+4*B(l,n)+1.5*Math.log2(1+U(l))-(i<suggestions.length?i*.35:2+distancia(foldWord(l),fw))}});
  return sc.sort((a,b)=>b.v-a.v).map(x=>x.s).slice(0,6);}
// Palabras en inglés (o de otra lengua) que el diccionario español no tiene: combinaciones y finales que el español no usa.
export function pareceExtranjera(word){const w=String(word||'').toLowerCase();if(/[áéíóúñü]/.test(w))return false;
  return /(sh|th|ck|oo|ee|ph|tch|ght|wh|ea[dkmt]|ou[gnst])/.test(w)||/[kw]/.test(w)||/(ing|tion|ness|ment|ship|ful|less|ity|ive|ware|over|out)$/.test(w)||/[bcfghkmptvwx]$/.test(w)||/y[bcdfgklmnprstv]/.test(w)||/^s[bcdfgklmnpqrtvwz]/.test(w);}

// Analiza un texto o un HTML. Devuelve todas las incidencias con su posición.
// `safe` indica que se puede aplicar sin preguntar; el resto son sugerencias.
export function analyzeHtml(html,{spell,whitelist=BASE_WHITELIST,ignoredWords=new Set()}={}){
  if(!spell?.check)throw new Error('El diccionario no está cargado.');
  const src=String(html ?? ''),tokens=tokenizeHtml(src),issues=[];
  for(let k=0;k<tokens.length;k++){const token=tokens[k];
    const word=token.word;
    if(isSkippableWord(word,whitelist))continue;
    if(ignoredWords?.has?.(word.toLowerCase()))continue;
    if(isUrlContext(src,token))continue;
    const MEMO=memoDe(spell);let m;if(MEMO.has(word))m=MEMO.get(word);else{m=revisarPalabra(word,spell,token);MEMO.set(word,m);if(MEMO.size>20000)MEMO.clear();}
    if(!m)continue;
    const vecino=j=>{const t=tokens[j];if(!t)return null;const entre=j<k?src.slice(t.end,token.start):src.slice(token.end,t.start);return /^[\s,;:]*$/u.test(entre.replace(/<[^>]*>/g,''))?t.word:null};
    const suggestions=FRECUENTES.size?ordenarPorContexto(word,m.suggestions,vecino(k-1),vecino(k+1)):m.suggestions;
    issues.push({...token,...m,suggestions});
  }
  return duplicadas(src,tokens,issues,w=>spell.check(w));
}
// Lo que se sabe de una palabra, sin su posición: null si está bien; si no, sus sugerencias.
function revisarPalabra(word,spell,token){
  {
    if(spell.check(word))return null;
    const lower=word.toLowerCase();
    // Una palabra con mayúscula inicial que en minúscula sí existe (p. ej. «Extintor»
    // al empezar una frase) no es una falta.
    if(lower!==word&&spell.check(lower))return null;
    // Palabras compuestas con prefijo técnico (sobretensiones, contraincendios,
    // autoprotección…): si la raíz existe, la palabra se da por buena.
    if(hasKnownPrefix(lower,spell))return null;
    // En inglés u otra lengua: no es una falta de ortografía española.
    if(pareceExtranjera(word))return null;
    const suggestions=cleanSuggestions(word,spell.suggest(word,8));
    // Sin ninguna sugerencia, lo más probable es un tecnicismo que el diccionario no
    // conoce, no una falta: no se marca (9/12).
    if(!suggestions.length)return null;
    const safe=safeSuggestion(word,suggestions);
    // Repetida en muchas notas y sin corrección de tildes: vocabulario del manual.
    if(!safe&&(FRECUENTES.get(lower)||0)>=MIN_FRECUENCIA)return null;
    return {kind:'word',suggestions,safe:!!safe,replacement:safe||null,_len:safe?safe.length:0};
  }
}
// Dónde está una palabra concreta (escrita igual) en un HTML, sin diccionario: para corregirla en el acto.
export function apariciones(html,word,dup=false){const src=String(html??''),tokens=tokenizeHtml(src);
  if(dup)return duplicadas(src,tokens,[]).issues.filter(x=>x.word===word);
  return tokens.filter(t=>t.word===word&&!isUrlContext(src,t)).map(t=>({...t,kind:'word'}));}
function duplicadas(src,tokens,issues,existe=()=>true){
  // Palabras repetidas seguidas: «de de», «la la». Solo si están en el mismo texto y
  // separadas por espacios, para no borrar etiquetas ni formato.
  for(let k=1;k<tokens.length;k++){
    const a=tokens[k-1],b=tokens[k];
    if(a.word.length<2||b.word.length<2)continue;
    if(a.word.toLowerCase()!==b.word.toLowerCase())continue;
    const sigla=w=>w===w.toUpperCase();if(sigla(a.word)!==sigla(b.word))continue;   // «el DB-SE se completa»: una sigla y una palabra
    if(!/^\s+$/u.test(src.slice(a.end,b.start)))continue;
    if(/^\p{Lu}/u.test(a.word)&&b.word===b.word.toLowerCase()&&!existe(b.word))continue;   // nombre científico: «Natrix natrix»
    if(b.word==='para'&&tokens[k-2]?.word.toLowerCase()==='se')continue;   // «cuándo se para para evaluar»
    if(issues.some(x=>x.kind==='duplicate'&&x.start===a.end&&x.end===b.end))continue;
    issues.push({word:b.word,start:a.end,end:b.end,kind:'duplicate',suggestions:[],safe:true,replacement:''});
  }
  // Una palabra con formato dentro solo se corrige sola si no cambia de longitud.
  for(const it of issues){if(it.kind==='word'&&it.safe&&it.segments&&it._len!==it.word.length){it.safe=false;it.replacement=null;}delete it._len;}
  return {issues};
}

export const analyzeText = analyzeHtml;

// Aplica correcciones por posición de atrás hacia delante. Comprueba que el texto
// esperado siga ahí; si algo cambió, esa corrección se descarta en vez de romper el HTML.
export function applyCorrections(source,corrections=[]){
  let text=String(source ?? ''),applied=0,skipped=0;
  const list=[...corrections].filter(c=>Number.isInteger(c.start)&&Number.isInteger(c.end)&&c.start>=0&&c.end>=c.start).sort((a,b)=>b.start-a.start||b.end-a.end);
  for(const c of list){
    if(Array.isArray(c.segments)&&c.segments.length>1){
      // Palabra repartida entre etiquetas de formato: solo se corrige si la palabra nueva
      // tiene las mismas letras (tildes, ñ), letra a letra, para no mover el formato.
      const segs=c.segments,joined=segs.map(g=>text.slice(g.start,g.end)).join(''),rep=String(c.replacement??'');
      if(joined!==c.word||rep.length!==joined.length){skipped++;continue;}
      let k=rep.length;
      for(let n=segs.length-1;n>=0;n--){const g=segs[n],len=g.end-g.start;k-=len;text=text.slice(0,g.start)+rep.slice(k,k+len)+text.slice(g.end);}
      applied++;
      continue;
    }
    const current=text.slice(c.start,c.end);
    const ok=c.kind==='duplicate'?(/^\s+/u.test(current)&&current.trim()===c.word):current===c.word;
    if(!ok){skipped++;continue;}
    text=text.slice(0,c.start)+String(c.replacement??'')+text.slice(c.end);
    applied++;
  }
  return {text,applied,skipped};
}

// Corrige automáticamente lo seguro y devuelve lo que queda por revisar.
export function correctText(text,options={}){
  const first=analyzeHtml(text,options);
  const safe=first.issues.filter(i=>i.safe);
  const result=applyCorrections(text,safe);
  const after=analyzeHtml(result.text,options);
  return {text:result.text,applied:result.applied,pending:after.issues.filter(i=>!i.safe),safeCount:safe.length};
}

// Analiza los campos de una nota (objeto campo → HTML) sin modificar nada.
export function analyzeFields(fields,{ignored={},...options}={}){
  const details={},pending=[];let safeCount=0;
  for(const [field,value] of Object.entries(fields||{})){
    const result=analyzeHtml(String(value??''),{...options,ignoredWords:ignored?.[field]||new Set()});
    const safe=result.issues.filter(i=>i.safe);
    safeCount+=safe.length;
    const rest=result.issues.filter(i=>!i.safe);
    if(rest.length){details[field]=rest;pending.push(...rest.map(i=>({...i,field})));}
  }
  return {details,pending,safeCount};
}

// Analiza y aplica solo las correcciones seguras de todos los campos.
export function correctFields(fields,{ignored={},...options}={}){
  const out={},pending=[];let applied=0;
  for(const [field,value] of Object.entries(fields||{})){
    const result=correctText(String(value??''),{...options,ignoredWords:ignored?.[field]||new Set()});
    out[field]=result.text;
    applied+=result.applied;
    pending.push(...result.pending.map(i=>({...i,field})));
  }
  return {fields:out,pending,applied};
}

// Agrupa por campo y palabra para que la interfaz no repita la misma fila veinte veces.
export function groupIssues(issues=[]){
  const groups=new Map();
  for(const issue of issues){
    const key=`${issue.field||''}|${String(issue.word||'').toLowerCase()}|${(issue.suggestions||[]).join('|')}`;
    const found=groups.get(key);
    if(found){found.count++;continue;}
    groups.set(key,{...issue,count:1});
  }
  return [...groups.values()];
}

export async function createSpell(affData,dicData){
  if(!affData||!dicData)throw new Error('Faltan los archivos del diccionario.');
  const {Typo}=await import('./vendor/typo/typo.mjs');
  const spell=new Typo(SPELL_LOCALE,affData,dicData);
  // Las sugerencias de Typo prueban todas las palabras a dos cambios: casi 3 s por palabra desconocida en un ordenador (16/12).
  spell.suggest=(word,limit=8)=>sugerir(word,w=>spell.check(w),limit);
  return spell;
}
// Candidatas a un solo cambio (tilde, letra cambiada, de más, de menos o dos en otro orden) y, si no hay, a ese cambio más una tilde.
// Si ni así aparece ninguna, casi seguro es un tecnicismo. Van primero las que solo cambian tildes o ñ.
const LETRAS='aábcdeéfghiíjklmnñoópqrstuúüvwxyz',TILDE={a:'á',e:'é',i:'í',o:'ó',u:'ú'};
export function sugerir(word,existe,limit=8){
  const w=String(word).toLowerCase(),uno=new Set();
  for(let i=0;i<w.length;i++)for(const c of LETRAS)if(foldWord(c)===foldWord(w[i]))uno.add(w.slice(0,i)+c+w.slice(i+1));
  for(let i=0;i<w.length-1;i++)uno.add(w.slice(0,i)+w[i+1]+w[i]+w.slice(i+2));
  for(let i=0;i<w.length;i++)uno.add(w.slice(0,i)+w.slice(i+1));
  for(let i=0;i<=w.length;i++)for(const c of LETRAS){if(i<w.length)uno.add(w.slice(0,i)+c+w.slice(i+1));uno.add(w.slice(0,i)+c+w.slice(i));}
  uno.delete(w);let out=[...uno].filter(x=>x.length>2&&existe(x));
  if(!out.length){const sin=[...uno].filter(x=>!/[áéíóú]/.test(x)),dos=new Set();for(const x of sin)for(let i=0;i<x.length;i++)if(TILDE[x[i]])dos.add(x.slice(0,i)+TILDE[x[i]]+x.slice(i+1));out=[...dos].filter(existe);}
  const may=word!==w&&word[0]!==w[0];return out.slice(0,limit).map(x=>may?x[0].toUpperCase()+x.slice(1):x);
}

let sharedSpell=null,sharedLoad=null;

export function resetSpellCache(){
  sharedSpell=null;
  sharedLoad=null;
}

export async function loadSpell({fetchImpl=globalThis.fetch,affUrl,dicUrl}={}){
  if(sharedSpell)return sharedSpell;
  if(sharedLoad)return sharedLoad;
  sharedLoad=(async()=>{
    const aff=affUrl||new URL('./spell/es_ES.aff',import.meta.url);
    const dic=dicUrl||new URL('./spell/es_ES.dic',import.meta.url);
    const [affResponse,dicResponse]=await Promise.all([fetchImpl(aff),fetchImpl(dic)]);
    if(!affResponse.ok||!dicResponse.ok)throw new Error('No se ha podido cargar el diccionario español. Comprueba la conexión y vuelve a intentarlo.');
    const [affData,dicData]=await Promise.all([affResponse.text(),dicResponse.text()]);
    sharedSpell=await createSpell(affData,dicData);
    return sharedSpell;
  })().catch(error=>{sharedLoad=null;throw error;});
  return sharedLoad;
}
