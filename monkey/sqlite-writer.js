// Escritor mínimo de bases de datos SQLite (formato de archivo 3), sin dependencias.
// Solo lo necesario para exportar a Anki: tablas con filas, sin índices. Páginas de 4096 bytes, texto UTF-8.
// tables: [{name, sql, rows:[{rowid, values:[...]}], indexes:[{name, sql, cols:[índices de columna]}]}] (índices solo sobre columnas enteras)  (en tablas con «integer primary key», el valor de esa columna va como null y su número en rowid)
const PAGE=4096,U=PAGE,enc=new TextEncoder();

function varint(n){n=BigInt(n);if(n<0n)n+=1n<<64n;if(n>0x00ffffffffffffffn){const out=new Uint8Array(9);out[8]=Number(n&0xffn);n>>=8n;for(let i=7;i>=0;i--){out[i]=Number(n&0x7fn)|0x80;n>>=7n;}return out;}
  const b=[];do{b.unshift(Number(n&0x7fn));n>>=7n;}while(n>0n);for(let i=0;i<b.length-1;i++)b[i]|=0x80;return Uint8Array.from(b);}
function concat(parts){let len=0;for(const p of parts)len+=p.length;const out=new Uint8Array(len);let o=0;for(const p of parts){out.set(p,o);o+=p.length;}return out;}
function intBytes(v,n){const out=new Uint8Array(n);let x=BigInt(v);for(let i=n-1;i>=0;i--){out[i]=Number(x&0xffn);x>>=8n;}return out;}

function record(values){const types=[],bodies=[];
  for(const v of values){
    if(v===null||v===undefined){types.push(0);bodies.push(new Uint8Array(0));}
    else if(typeof v==='number'&&Number.isInteger(v)||typeof v==='bigint'){const x=BigInt(v);
      if(x===0n){types.push(8);bodies.push(new Uint8Array(0));}else if(x===1n){types.push(9);bodies.push(new Uint8Array(0));}
      else{const n=x>=-128n&&x<=127n?1:x>=-32768n&&x<=32767n?2:x>=-8388608n&&x<=8388607n?3:x>=-2147483648n&&x<=2147483647n?4:x>=-140737488355328n&&x<=140737488355327n?6:8;
        types.push({1:1,2:2,3:3,4:4,6:5,8:6}[n]);bodies.push(intBytes(x<0n?(1n<<BigInt(n*8))+x:x,n));}}
    else if(typeof v==='number'){types.push(7);const b=new Uint8Array(8);new DataView(b.buffer).setFloat64(0,v);bodies.push(b);}
    else if(v instanceof Uint8Array){types.push(12+v.length*2);bodies.push(v);}
    else{const b=enc.encode(String(v));types.push(13+b.length*2);bodies.push(b);}}
  const typeBytes=types.map(t=>varint(t));let hlen=typeBytes.reduce((s,b)=>s+b.length,0)+1;if(varint(hlen).length>1)hlen+=varint(hlen+1).length-1;
  return concat([varint(hlen),...typeBytes,...bodies]);}

export function buildSQLite(tables){
  const pages=[null,null];   // pages[n] = Uint8Array de la página n (la 1 se rellena al final)
  const alloc=()=>{pages.push(new Uint8Array(PAGE));return pages.length-1;};
  // Celdas de hoja (con desbordamiento si no caben)
  function leafCell(rowid,payload){const P=payload.length,X=U-35;let local=P;
    if(P>X){const M=Math.floor((U-12)*32/255)-23,K=M+((P-M)%(U-4));local=K<=X?K:M;}
    const head=concat([varint(P),varint(rowid)]);if(local===P)return concat([head,payload]);
    // páginas de desbordamiento encadenadas
    let rest=payload.subarray(local),first=0,prev=0;
    while(rest.length){const pn=alloc(),pg=pages[pn],chunk=rest.subarray(0,U-4);pg.set(chunk,4);if(prev)new DataView(pages[prev].buffer).setUint32(0,pn);else first=pn;prev=pn;rest=rest.subarray(chunk.length);}
    return concat([head,payload.subarray(0,local),intBytes(first,4)]);}
  function writePage(pg,headerOff,type,cells,rightPtr){const hsize=(type===0x0d||type===0x0a)?8:12;let content=PAGE;const ptrs=[];
    for(const c of cells){content-=c.length;pg.set(c,content);ptrs.push(content);}
    pg[headerOff]=type;new DataView(pg.buffer).setUint16(headerOff+1,0);new DataView(pg.buffer).setUint16(headerOff+3,cells.length);new DataView(pg.buffer).setUint16(headerOff+5,content);pg[headerOff+7]=0;
    if(type===0x05||type===0x02)new DataView(pg.buffer).setUint32(headerOff+8,rightPtr);
    ptrs.forEach((p,i)=>new DataView(pg.buffer).setUint16(headerOff+hsize+i*2,p));}
  // Árbol B de tabla: hojas y, si hacen falta, páginas interiores. Devuelve la página raíz.
  function buildTree(rows){
    const cells=rows.slice().sort((a,b)=>a.rowid<b.rowid?-1:a.rowid>b.rowid?1:0).map(r=>({rowid:r.rowid,cell:leafCell(r.rowid,record(r.values))}));   // SQLite exige las filas ordenadas por rowid
    let level=[],cur=[],used=8;
    const flush=()=>{const pn=alloc();writePage(pages[pn],0,0x0d,cur.map(c=>c.cell));level.push({page:pn,maxRowid:cur.length?cur[cur.length-1].rowid:0});cur=[];used=8;};
    for(const c of cells){if(used+c.cell.length+2>PAGE&&cur.length)flush();cur.push(c);used+=c.cell.length+2;}flush();
    if(cells.length===0)return level[0].page;
    while(level.length>1){const next=[];let group=[],gused=12;
      const flushI=()=>{const pn=alloc(),ic=group.slice(0,-1).map(x=>concat([intBytes(x.page,4),varint(x.maxRowid)]));writePage(pages[pn],0,0x05,ic,group[group.length-1].page);next.push({page:pn,maxRowid:group[group.length-1].maxRowid});group=[];gused=12;};
      for(const x of level){if(gused+15>PAGE&&group.length>1)flushI();group.push(x);gused+=15;}if(group.length)flushI();
      level=next;}
    return level[0].page;}
  // Índices (árbol B de índice): claves enteras + rowid, ordenadas; carga de abajo arriba con separadores.
  const cmp=(a,b)=>{for(let i=0;i<a.length;i++){const x=BigInt(a[i]??0),y=BigInt(b[i]??0);if(x<y)return -1;if(x>y)return 1;}return 0;};
  function buildIndex(entries){const recs=entries.sort(cmp).map(k=>record(k)),cellOf=r=>concat([varint(r.length),r]);
    let level=[],cur=[],used=8,pairs=[];
    const flushLeaf=()=>{const pn=alloc();writePage(pages[pn],0,0x0a,cur.map(cellOf));cur=[];used=8;return pn;};
    for(let i=0;i<recs.length;i++){const c=cellOf(recs[i]);if(used+c.length+2>PAGE&&cur.length&&i<recs.length-1){pairs.push({child:flushLeaf(),div:recs[i]});continue;}cur.push(recs[i]);used+=c.length+2;}
    let right=flushLeaf();
    while(pairs.length){const next=[];let group=[],gused=12;
      for(let i=0;i<pairs.length;i++){const p=pairs[i],c=concat([intBytes(p.child,4),varint(p.div.length),p.div]);
        if(gused+c.length+2>PAGE&&group.length){const pn=alloc();writePage(pages[pn],0,0x02,group.map(x=>x.cell),p.child);next.push({child:pn,div:p.div});group=[];gused=12;continue;}
        group.push({cell:c});gused+=c.length+2;}
      const pn=alloc();writePage(pages[pn],0,0x02,group.map(x=>x.cell),right);right=pn;pairs=next;}
    return right;}
  // Tablas de datos
  const master=[];for(const t of tables){const root=buildTree(t.rows);master.push({rowid:master.length+1,values:['table',t.name,t.name,root,t.sql]});
    for(const ix of t.indexes||[]){const iroot=buildIndex(t.rows.map(r=>[...ix.cols.map(c=>r.values[c]),r.rowid]));master.push({rowid:master.length+1,values:['index',ix.name,t.name,iroot,ix.sql]});}}
  // Página 1: cabecera de 100 bytes + sqlite_master
  pages[1]=new Uint8Array(PAGE);const mcells=master.map(r=>leafCell(r.rowid,record(r.values)));
  if(mcells.reduce((s,c)=>s+c.length+2,108)>PAGE)throw new Error('Demasiadas tablas para la página 1');writePage(pages[1],100,0x0d,mcells);
  const h=pages[1],dv=new DataView(h.buffer);h.set(enc.encode('SQLite format 3\0'),0);dv.setUint16(16,PAGE);h[18]=1;h[19]=1;h[20]=0;h[21]=64;h[22]=32;h[23]=32;
  dv.setUint32(24,1);dv.setUint32(28,pages.length-1);dv.setUint32(32,0);dv.setUint32(36,0);dv.setUint32(40,1);dv.setUint32(44,4);dv.setUint32(48,0);dv.setUint32(52,0);dv.setUint32(56,1);dv.setUint32(60,0);dv.setUint32(64,0);dv.setUint32(68,0);dv.setUint32(92,1);dv.setUint32(96,3045000);
  return concat(pages.slice(1));}
