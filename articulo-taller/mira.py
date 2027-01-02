# Informe privado de color: qué tarjetas no llevan amarillo en la pregunta o morado en la nota. No imprime texto.
import sys,os,re,json,zipfile,sqlite3,tempfile,glob
R={}
for f in sorted(glob.glob(sys.argv[1]+'/*.apkg')):
    t=tempfile.mkdtemp();zipfile.ZipFile(f).extract('collection.anki2',t);db=sqlite3.connect(t+'/collection.anki2');D={}
    for i,x in db.execute('select c.id,n.flds from cards c join notes n on n.id=c.nid'):
        a,b=x.split('\x1f')[:2];q=re.split(r'</span>(?:<br\s*/?>)+',a,maxsplit=1)[-1];n=re.findall(r'<i>\* (.*?)</i>',b,re.S)
        D[i]=[int('255, 255, 127' in q),int('170, 255, 255' in q),len(n),int(any('255, 170, 255' in z for z in n)),int('<img' in b),int('170, 255, 255' in b)]
    R[os.path.basename(f)[:-5]]=D
json.dump(R,open(sys.argv[2],'w'))
print('informe',len(R),sum(map(len,R.values())))
