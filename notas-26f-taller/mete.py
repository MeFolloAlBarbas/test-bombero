# Cambia unas tarjetas de cada mazo y sube la versión del manifiesto. Nada más cambia. No escribe texto de las tarjetas en el registro (es público).
import base64,sys,os,re,json,time,zipfile,sqlite3,tempfile
def exige(ok,que):
    if not ok:sys.exit('Se para: '+que)
maz,p=sys.argv[1],json.load(open(sys.argv[2]))
for n,x in p.items():
    r=f'{maz}/{n}.apkg';t=tempfile.mkdtemp();z=zipfile.ZipFile(r);z.extract('collection.anki2',t);db=sqlite3.connect(t+'/collection.anki2')
    hay='monkey-manifest.json' in z.namelist();man=json.loads(z.read('monkey-manifest.json')) if hay else {'version':None};exige(man['version']==x['v0'],n+': versión del manifiesto');man['version']=x['v'];man['repasar']=[]
    exige(db.execute('select count(*) from cards').fetchone()[0]==x['n'],n+': número de tarjetas')
    todas=lambda:dict(db.execute('select c.id,n.flds from cards c join notes n on n.id=c.nid'));antes=todas()
    for i,c in x['tarjetas'].items():
        nid,f=db.execute('select n.id,n.flds from cards c join notes n on n.id=c.nid where c.id=?',(int(i),)).fetchone()
        exige(f==c['a0']+'\x1f'+c['b0'],f'{n} {i}: ha cambiado');db.execute('update notes set flds=?,mod=? where id=?',(c['a']+'\x1f'+c['b'],int(time.time()),nid))
    cab=lambda f:re.match(r'(.*?</span>)',f,re.S).group(1);orden=[i for i,in db.execute('select id from cards order by due,id')]
    cn=[d[1] for d in db.execute('pragma table_info(notes)')];cc=[d[1] for d in db.execute('pragma table_info(cards)')];nuevas=x.get('nuevas',[])
    for c in nuevas:
        i,ref=c['id'],int(c['s']);exige(i not in antes,'id repetido');h=cab(antes[ref]);tras=[k for k in orden if '</span>' in antes.get(k,'') and cab(antes[k])==h][-1]
        no=list(db.execute('select n.* from notes n join cards c on c.nid=n.id where c.id=?',(ref,)).fetchone());ca=list(db.execute('select * from cards where id=?',(ref,)).fetchone())
        for k,v in dict(id=i,guid='a+'+format(i,'x'),mod=int(time.time()),flds=h+'<br><br>'+c['q']+'\x1f'+c['b'],sfld=c['sf'][:200],tags='').items():no[cn.index(k)]=v
        ca[cc.index('id')]=i;ca[cc.index('nid')]=i
        db.execute(f'insert into notes values({",".join("?"*len(no))})',no);db.execute(f'insert into cards values({",".join("?"*len(ca))})',ca);orden.insert(orden.index(tras)+1,i)
    if nuevas:db.executemany('update cards set due=? where id=?',[(k+1,i) for k,i in enumerate(orden)])
    antes.update({c['id']:todas()[c['id']] for c in nuevas});exige(len(todas())==x['n']+len(nuevas),n+': total')
    for i,f in x.get('retiradas',{}).items():
        i=int(i);exige(antes[i]==f,f'{n} {i}: ha cambiado');nid,=db.execute('select nid from cards where id=?',(i,)).fetchone();exige(db.execute('select count(*) from cards where nid=?',(nid,)).fetchone()[0]==1,f'{i}: nota con más tarjetas')
        db.execute('delete from cards where id=?',(i,));db.execute('delete from notes where id=?',(nid,));del antes[i];man['retiradas']=[*man.get('retiradas',[]),str(i)]
    exige(set(todas())==set(antes),n+': faltan tarjetas')
    db.commit();exige(sorted(str(i) for i,f in todas().items() if f!=antes[i])==sorted(x['tarjetas']),n+': cambian otras tarjetas')
    db.close();json.dump(man,open(t+'/monkey-manifest.json','w'),ensure_ascii=False)
    with zipfile.ZipFile(r+'.n','w',zipfile.ZIP_DEFLATED) as o:
        for g in z.namelist():
            if g not in ('collection.anki2','monkey-manifest.json','media'):o.writestr(g,z.read(g))
        med=json.loads(z.read('media'))
        for g,d in x.get('media',{}).items():
            exige(g not in med.values(),g+': ya existe');k=str(max(map(int,med),default=-1)+1);med[k]=g;o.writestr(k,base64.b64decode(d))
        o.writestr('media',json.dumps(med,ensure_ascii=False))
        for g in ('collection.anki2',*(['monkey-manifest.json'] if hay else [])):o.write(f'{t}/{g}',g)
    os.replace(r+'.n',r);print(n,len(x['tarjetas']))
