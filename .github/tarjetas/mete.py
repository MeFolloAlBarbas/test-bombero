# Pone los huecos en el comentario «larga» del reverso y sube la versión del manifiesto. Nada más cambia. No escribe texto de las tarjetas en el registro (es público).
import sys,os,re,json,time,zipfile,sqlite3,tempfile
def exige(ok,que):
    if not ok:sys.exit('Se para: '+que)
maz,p=sys.argv[1],json.load(open(sys.argv[2]));M=re.compile(r'<!--larga (.*?)-->',re.S)
for n,x in p.items():
    r=f'{maz}/{n}.apkg';t=tempfile.mkdtemp();z=zipfile.ZipFile(r);z.extract('collection.anki2',t);db=sqlite3.connect(t+'/collection.anki2')
    man=json.loads(z.read('monkey-manifest.json'));exige(man['version']==x['v0'],n+': versión del manifiesto');man['version']=x['v'];man['repasar']=[]
    exige(db.execute('select count(*) from cards').fetchone()[0]==x['n'],n+': número de tarjetas')
    todas=lambda:dict(db.execute('select c.id,n.flds from cards c join notes n on n.id=c.nid'));antes=todas()
    for i,c in x['larga'].items():
        nid,f=db.execute('select n.id,n.flds from cards c join notes n on n.id=c.nid where c.id=?',(int(i),)).fetchone();exige(len(M.findall(f))==1,f'{n} {i}: sin sus datos')
        a,b=json.loads(M.search(f)[1]),json.loads(M.search(c)[1]);b.pop('h');dif=[k for k in b if a.get(k)!=b[k]]
        exige(dif==(['l'] if i in ('3133642293926470','3035976186923183','219197953575967','24059012682245','3573932382153159') else []),f'{n} {i}: ha cambiado {dif}')
        db.execute('update notes set flds=?,mod=? where id=?',(M.sub(lambda _:c,f),int(time.time()),nid))
    db.commit();des=todas();exige(sorted(str(i) for i,f in des.items() if f!=antes[i])==sorted(x['larga']),n+': cambian otras tarjetas')
    exige(all(M.sub('',f)==M.sub('',antes[i]) for i,f in des.items()),n+': cambia algo fuera del comentario')
    db.close();json.dump(man,open(t+'/monkey-manifest.json','w'),ensure_ascii=False)
    with zipfile.ZipFile(r+'.n','w',zipfile.ZIP_DEFLATED) as o:
        for g in z.namelist():
            if g not in ('collection.anki2','monkey-manifest.json'):o.writestr(g,z.read(g))
        for g in ('collection.anki2','monkey-manifest.json'):o.write(f'{t}/{g}',g)
    os.replace(r+'.n',r);print(n,len(x['larga']))
