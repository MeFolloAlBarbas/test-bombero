# Añade tarjetas nuevas al final de su sección en los .apkg y pone el manifiesto. Comprueba que las que había quedan idénticas.
import sys,os,re,json,time,zipfile,sqlite3,tempfile
maz,P=sys.argv[1],json.load(open(sys.argv[2]))
for n,x in P.items():
    r=f'{maz}/{n}.apkg';t=tempfile.mkdtemp();z=zipfile.ZipFile(r);z.extract('collection.anki2',t);db=sqlite3.connect(t+'/collection.anki2')
    L=lambda:{i:(n_,g,f) for i,n_,g,f in db.execute('select c.id,n.id,n.guid,n.flds from cards c join notes n on n.id=c.nid')}
    antes=L();assert len(antes)==x['n'],(n,len(antes))
    cab=lambda f:re.match(r'(.*?</span>)',f,re.S).group(1)
    orden=[i for i,in db.execute('select id from cards order by due,id')];secs={i:cab(antes[i][2]) for i in orden if '</span>' in antes[i][2]}
    cn=[d[1] for d in db.execute('pragma table_info(notes)')];cc=[d[1] for d in db.execute('pragma table_info(cards)')];ult={}
    for c in x['nuevas']:
        h=secs[int(c['s'])];ref=int(c['s']);tras=ult.get(h) or [i for i in orden if secs.get(i)==h][-1];i=c['id'];assert i not in antes
        no=list(db.execute('select n.* from notes n join cards c on c.nid=n.id where c.id=?',(ref,)).fetchone());ca=list(db.execute('select * from cards where id=?',(ref,)).fetchone())
        for k,v in dict(id=i,guid='a+'+format(i,'x'),mod=int(time.time()),flds=h+'<br><br>'+c['q']+'\x1f'+c['b'],sfld=c['sf'][:200],tags='').items():no[cn.index(k)]=v
        ca[cc.index('id')]=i;ca[cc.index('nid')]=i
        db.execute(f'insert into notes values({",".join("?"*len(no))})',no);db.execute(f'insert into cards values({",".join("?"*len(ca))})',ca)
        orden.insert(orden.index(tras)+1,i);secs[i]=h;ult[h]=i
    db.executemany('update cards set due=? where id=?',[(k+1,i) for k,i in enumerate(orden)])
    desp=L();assert len(desp)==x['n']+len(x['nuevas']) and all(desp[i]==v for i,v in antes.items()),n
    db.commit();db.close();json.dump(x['man'],open(t+'/monkey-manifest.json','w'),ensure_ascii=False)
    with zipfile.ZipFile(r+'.n','w',zipfile.ZIP_DEFLATED) as o:
        for g in z.namelist():
            if g not in ('collection.anki2','monkey-manifest.json'):o.writestr(g,z.read(g))
        for g in ('collection.anki2','monkey-manifest.json'):o.write(f'{t}/{g}',g)
    os.replace(r+'.n',r);print(n,'+',len(x['nuevas']))
