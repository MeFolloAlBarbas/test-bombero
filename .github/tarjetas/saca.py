# Saca unas tarjetas tal como están, con sus imágenes. Sale cifrado para el certificado yo.pem.
import sys,json,sqlite3,zipfile,tempfile,re,base64
maz,p,out=sys.argv[1],json.load(open(sys.argv[2])),{}
for n,ids in p.items():
    z=zipfile.ZipFile(f'{maz}/{n}.apkg');t=tempfile.mkdtemp();z.extract('collection.anki2',t);db=sqlite3.connect(t+'/collection.anki2');med={v:k for k,v in json.loads(z.read('media')).items()}
    out.setdefault('_man',{})[n]={'version':json.loads(z.read('monkey-manifest.json'))['version'] if 'monkey-manifest.json' in z.namelist() else None,'n':db.execute('select count(*) from cards').fetchone()[0]}
    for i in ids:
        a,b=db.execute('select n.flds from cards c join notes n on n.id=c.nid where c.id=?',(int(i),)).fetchone()[0].split('\x1f')
        out[i]=dict(m=n,a=a,b=b,img={g:base64.b64encode(z.read(med[g])).decode() for g in re.findall(r'src="([^"]+)"',a+b) if g in med})
# Todo el texto de Infraestructuras, sin imágenes: para ver qué otras tarjetas usan los mismos dibujos.
z=zipfile.ZipFile(f'{maz}/Infraestructuras Eléctricas α.apkg');t=tempfile.mkdtemp();z.extract('collection.anki2',t);out['_inf']=dict(sqlite3.connect(t+'/collection.anki2').execute('select c.id,n.flds from cards c join notes n on n.id=c.nid'))
json.dump(out,open(sys.argv[3],'w'),ensure_ascii=False)
