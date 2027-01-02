# Notas sin palabra en morado: qué nota de cada tarjeta y si ya lleva otro color. Va al repo privado.
import sys,glob,os,re,json,zipfile,sqlite3,tempfile
o={}
for r in sorted(glob.glob(sys.argv[1]+'/*.apkg')):
    t=tempfile.mkdtemp();zipfile.ZipFile(r).extract('collection.anki2',t);db=sqlite3.connect(t+'/collection.anki2');s={}
    for i,f in db.execute('select c.id,n.flds from cards c join notes n on n.id=c.nid'):
        b=f.split('\x1f')[1];k=b.find('<div style="max-width: 40em')
        if k<0:continue
        N=re.findall(r'<i>\s*\*(.*?)</i>',b[k:],re.S);m=[[j,x] for j,x in enumerate(N) if not re.search(r'rgb\(\s*255,\s*170,\s*255\s*\)',x)]
        if m:s[i]=[len(N),m]
    o[os.path.basename(r)[:-5]]=s;print('MORADO',os.path.basename(r)[:-5],len(s))
json.dump(o,open(sys.argv[2],'w'),ensure_ascii=False)
