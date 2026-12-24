# Corrige unas tarjetas de cada mazo y sube la versión del manifiesto. Nada más cambia. No escribe texto de las tarjetas en el registro (es público).
import sys,os,re,json,time,html,zipfile,sqlite3,tempfile
def plano(h):
    h=re.sub(r'<br\s*/?>|</div>|<hr[^>]*>','\n',h);h=html.unescape(re.sub(r'<!--.*?-->|<[^>]+>','',h,flags=re.S)).replace('\xa0',' ')
    return '\n'.join(re.sub(r'[ \t]+',' ',l).strip() for l in h.split('\n') if l.strip())
fallos=[]
def exige(ok,que):
    if not ok:raise ValueError(que)
HUECO=r'(?:\s|&nbsp;|</?(?:b|i|span|strong|em|font)[^>]*>)*'
def patron(t):
    # el mismo texto, aunque en la tarjeta lleve colores o espacios duros en medio
    return HUECO.join(re.escape(html.escape(c,quote=False)) for c in t if not c.isspace())
def cambia(b,viejo,nuevo):
    m=list(re.finditer(patron(viejo),b));exige(len(m)==1,f'el texto sale {len(m)} veces')
    s=m[0][0];ab=re.findall(r'<(/?)(b|i|span|strong|em|font)[^>]*>',s);exige(sum(-1 if x else 1 for x,_ in ab)==0,'corta un resaltado')
    return b[:m[0].start()]+nuevo+b[m[0].end():]
def una(a,b,c):
    for v,n in c.get('delante',[]):a=cambia(a,v,n)
    for v,n in c.get('detras',[]):b=cambia(b,v,n)
    for v in c.get('quita',[]):
        L=[m for m in re.finditer(r'<div[^>]*>(?:(?!</?div)[\s\S])*</div>',b) if plano(m[0])==v];exige(len(L)==1,f'la línea a quitar sale {len(L)} veces');b=b[:L[0].start()]+b[L[0].end():]
    if c.get('nota'):
        exige(not re.search(r'<i>\s*\*',b),'ya tiene nota');b+='<br>'*(2 if '<img' in b else 5)+'<div style="max-width: 40em; margin: 0 auto;"><i>* '+c['nota']+'</i></div>'
    return a,b
maz,p=sys.argv[1],json.load(open(sys.argv[2]))
for n,x in p.items():
    r=f'{maz}/{n}.apkg';t=tempfile.mkdtemp();z=zipfile.ZipFile(r);z.extract('collection.anki2',t);db=sqlite3.connect(t+'/collection.anki2')
    man=json.loads(z.read('monkey-manifest.json'));exige(man['version']==x['v0'],n+': versión del manifiesto');man['version']=x['v'];man['repasar']=x['repasar']
    exige(db.execute('select count(*) from cards').fetchone()[0]==x['n'],n+': número de tarjetas')
    todas=lambda:dict(db.execute('select c.id,n.flds from cards c join notes n on n.id=c.nid'));antes=todas()
    for i,c in x['tarjetas'].items():
        try:
            nid,f=db.execute('select n.id,n.flds from cards c join notes n on n.id=c.nid where c.id=?',(int(i),)).fetchone();a,b=f.split('\x1f')
            exige(plano(a+'<br>'+b)==c['antes'],'no es la del registro')
            a,b=una(a,b,c);exige(plano(a+'<br>'+b)==c['queda'],'no queda como en el registro')
            for et in ('b','i','span','div'):exige(len(re.findall(f'<{et}[ >]',b))==len(re.findall(f'</{et}>',b)),'etiquetas sin cerrar')
            db.execute('update notes set flds=?,mod=? where id=?',(a+'\x1f'+b,int(time.time()),nid))
        except ValueError as e:fallos.append(f'{n} {i}: {e}')
    db.commit()
    if not fallos:exige(sorted(str(i) for i,f in todas().items() if f!=antes[i])==sorted(x['tarjetas']),n+': cambian otras tarjetas')
    db.close();json.dump(man,open(t+'/monkey-manifest.json','w'),ensure_ascii=False)
    with zipfile.ZipFile(r+'.n','w',zipfile.ZIP_DEFLATED) as o:
        for g in z.namelist():
            if g not in ('collection.anki2','monkey-manifest.json'):o.writestr(g,z.read(g))
        for g in ('collection.anki2','monkey-manifest.json'):o.write(f'{t}/{g}',g)
    os.replace(r+'.n',r);print(n,len(x['tarjetas']))
if fallos:sys.exit('Se para:\n'+'\n'.join(fallos))
