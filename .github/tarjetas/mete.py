# Añade al reverso de unas tarjetas los datos de larga.js y pone el manifiesto. Nada más cambia.
import sys,os,re,json,time,zipfile,sqlite3,tempfile
maz,p=sys.argv[1],json.load(open(sys.argv[2]))
for n,x in p.items():
    r=f'{maz}/{n}.apkg';t=tempfile.mkdtemp();z=zipfile.ZipFile(r);z.extract('collection.anki2',t);db=sqlite3.connect(t+'/collection.anki2')
    assert db.execute('select count(*) from cards').fetchone()[0]==x['n'],n
    antes=dict(db.execute('select c.id,n.flds from cards c join notes n on n.id=c.nid'))
    for i,c in x['larga'].items():
        nid,f=db.execute('select n.id,n.flds from cards c join notes n on n.id=c.nid where c.id=?',(int(i),)).fetchone();a,b=f.split('\x1f')
        db.execute('update notes set flds=?,mod=? where id=?',(a+'\x1f'+c+re.sub(r'^<!--larga .*?-->','',b,flags=re.S),int(time.time()),nid))
    limpia=lambda f:re.sub(r'\x1f<!--larga .*?-->','\x1f',f,flags=re.S)
    for i,f in db.execute('select c.id,n.flds from cards c join notes n on n.id=c.nid'):
        assert (limpia(f)==limpia(antes[i]) and x['larga'][str(i)] in f) if str(i) in x['larga'] else f==antes[i],i   # solo cambian las del parche
    db.commit();db.close();json.dump(x['man'],open(t+'/monkey-manifest.json','w'),ensure_ascii=False)
    with zipfile.ZipFile(r+'.n','w',zipfile.ZIP_DEFLATED) as o:
        for g in z.namelist():
            if g not in ('collection.anki2','monkey-manifest.json'):o.writestr(g,z.read(g))
        for g in ('collection.anki2','monkey-manifest.json'):o.write(f'{t}/{g}',g)
    os.replace(r+'.n',r);print(n,len(x['larga']))
