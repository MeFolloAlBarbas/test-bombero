# Corrige una tarjeta por mazo y sube la versión del manifiesto. Nada más cambia. No escribe texto de las tarjetas en el registro (es público).
import sys,os,re,json,time,html,zipfile,sqlite3,tempfile
def plano(h):
    h=re.sub(r'<br\s*/?>|</div>|<hr[^>]*>','\n',h);h=html.unescape(re.sub(r'<!--.*?-->|<[^>]+>','',h,flags=re.S)).replace('\xa0',' ')
    return '\n'.join(re.sub(r'[ \t]+',' ',l).strip() for l in h.split('\n') if l.strip())
def exige(ok,que):
    if not ok:sys.exit('Se para: '+que)
maz,p=sys.argv[1],json.load(open(sys.argv[2]))
for n,x in p.items():
    r=f'{maz}/{n}.apkg';t=tempfile.mkdtemp();z=zipfile.ZipFile(r);z.extract('collection.anki2',t);db=sqlite3.connect(t+'/collection.anki2')
    man=json.loads(z.read('monkey-manifest.json'));exige(man['version']==x['v0'],'versión del manifiesto');man['version']=x['v'];man['repasar']=[]
    exige(db.execute('select count(*) from cards').fetchone()[0]==x['n'],'número de tarjetas')
    todas=lambda:dict(db.execute('select c.id,n.flds from cards c join notes n on n.id=c.nid'));antes=todas()
    nid,f=db.execute('select n.id,n.flds from cards c join notes n on n.id=c.nid where c.id=?',(int(x['id']),)).fetchone();a,b=f.split('\x1f')
    exige(plano(a+'<br>'+b)==x['antes'],'la tarjeta no es la del registro')
    if 'linea' in x:
        viejo,s,marca=x['linea']
        L=[m for m in re.finditer(r'(<div[^>]*>)((?:(?!</?div)[\s\S])*)(</div>)',b) if plano(m[2])==viejo];exige(len(L)==1,f'la línea sale {len(L)} veces')
        k=re.search(r'((?:<(?:b|span)[^>]*>)+)[^<]+((?:</(?:b|span)>)+)',L[0][2])
        for w in marca:s=s.replace(w,(k[1]+w+k[2]) if k else w)
        b=b[:L[0].start(2)]+s+b[L[0].end(2):];print('con resaltado' if k else 'sin resaltado')
        exige(b.count(x['texto'][0])==1,f"el texto sale {b.count(x['texto'][0])} veces");b=b.replace(*x['texto'])
    else:
        m=re.match(r'<!--larga (\{.*?\})-->',b,re.S);exige(m,'no es larga');d=json.loads(m[1]);exige({k for k in d if d[k]!=x['larga'].get(k)}=={'e'} and set(d)==set(x['larga']),'cambia algo más que la escena')
        c=json.dumps(x['larga'],ensure_ascii=False,separators=(',',':')).replace('<','\\u003c').replace('>','\\u003e').replace('--','\\u002d\\u002d');exige(json.loads(c)==x['larga'],'datos')
        b='<!--larga '+c+'-->'+b[m.end():]
    exige(plano(a+'<br>'+b)==x['queda'],'no queda como en el registro')
    db.execute('update notes set flds=?,mod=? where id=?',(a+'\x1f'+b,int(time.time()),nid))
    db.commit();exige([str(i) for i,f in todas().items() if f!=antes[i]]==[x['id']],'cambian otras tarjetas')
    db.close();json.dump(man,open(t+'/monkey-manifest.json','w'),ensure_ascii=False)
    with zipfile.ZipFile(r+'.n','w',zipfile.ZIP_DEFLATED) as o:
        for g in z.namelist():
            if g not in ('collection.anki2','monkey-manifest.json'):o.writestr(g,z.read(g))
        for g in ('collection.anki2','monkey-manifest.json'):o.write(f'{t}/{g}',g)
    os.replace(r+'.n',r);print(n,'1 tarjeta')
