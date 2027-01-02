import sys,glob,os,re,json,zipfile,sqlite3,tempfile
o={}
for r in sorted(glob.glob(sys.argv[1]+'/*.apkg')):
    t=tempfile.mkdtemp();zipfile.ZipFile(r).extract('collection.anki2',t);db=sqlite3.connect(t+'/collection.anki2')
    for i,f in db.execute('select c.id,n.flds from cards c join notes n on n.id=c.nid'):
        a=f.split('\x1f')[0].split('</span><br><br>',1)[-1]
        if not re.search(r'rgb\(\s*255,\s*255,\s*127\s*\)',a):o.setdefault(os.path.basename(r)[:-5],{})[i]=a
print('AMARILLO',{m:len(x) for m,x in o.items()});json.dump(o,open(sys.argv[2],'w'),ensure_ascii=False)
