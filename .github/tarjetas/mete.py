# Acorta la primera línea de la respuesta de una tarjeta y pone el manifiesto. Nada más cambia. No escribe texto de las tarjetas en el registro (es público).
import sys,os,re,json,time,html,zipfile,sqlite3,tempfile
def plano(h):
    h=re.sub(r'<br\s*/?>|</div>|<hr[^>]*>','\n',h);h=html.unescape(re.sub(r'<!--.*?-->|<[^>]+>','',h,flags=re.S)).replace('\xa0',' ')
    return '\n'.join(re.sub(r'[ \t]+',' ',l).strip() for l in h.split('\n') if l.strip())
def exige(ok,que):
    if not ok:sys.exit('Se para: '+que)
maz,p=sys.argv[1],json.load(open(sys.argv[2]))
for n,x in p.items():
    r=f'{maz}/{n}.apkg';t=tempfile.mkdtemp();z=zipfile.ZipFile(r);z.extract('collection.anki2',t);db=sqlite3.connect(t+'/collection.anki2')
    exige(db.execute('select count(*) from cards').fetchone()[0]==x['n'],'número de tarjetas')
    todas=lambda:dict(db.execute('select c.id,n.flds from cards c join notes n on n.id=c.nid'));antes=todas()
    nid,f=db.execute('select n.id,n.flds from cards c join notes n on n.id=c.nid where c.id=?',(int(x['id']),)).fetchone();a,b=f.split('\x1f')
    exige(plano(a+'<br>'+b)==x['antes'],'la tarjeta no es la del registro')
    L=[m for m in re.finditer(r'(<div[^>]*>)((?:(?!</?div)[\s\S])*)(</div>)',b) if plano(m[2])==x['viejo']];exige(len(L)==1,f'la línea sale {len(L)} veces')
    k=re.search(r'((?:<(?:b|span)[^>]*>)+)[^<]+((?:</(?:b|span)>)+)',L[0][2]);s=x['nuevo']
    for w in x['marca']:s=s.replace(w,(k[1]+w+k[2]) if k else w)
    b=b[:L[0].start(2)]+s+b[L[0].end(2):];exige(plano(a+'<br>'+b)==x['queda'],'no queda como en el registro');print('con resaltado' if k else 'sin resaltado')
    db.execute('update notes set flds=?,mod=? where id=?',(a+'\x1f'+b,int(time.time()),nid))
    db.commit();exige([str(i) for i,f in todas().items() if f!=antes[i]]==[x['id']],'cambian otras tarjetas')
    db.close();json.dump(x['man'],open(t+'/monkey-manifest.json','w'),ensure_ascii=False)
    with zipfile.ZipFile(r+'.n','w',zipfile.ZIP_DEFLATED) as o:
        for g in z.namelist():
            if g not in ('collection.anki2','monkey-manifest.json'):o.writestr(g,z.read(g))
        for g in ('collection.anki2','monkey-manifest.json'):o.write(f'{t}/{g}',g)
    os.replace(r+'.n',r);print(n,'1 tarjeta')
