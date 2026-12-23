# Cambia el truco de unas tarjetas y pone el manifiesto. Nada más cambia. No escribe texto de las tarjetas en el registro (es público).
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
    # el texto viejo, aunque lleve etiquetas o espacios duros entre palabras
    hueco=r'(?:<[^>]+>|&nbsp;|\xa0|\s)*';busca=re.compile(hueco.join(re.escape(w) for w in re.findall(r'\w+|[^\w\s]',x['viejo'])))
    for i,queda in x['truco'].items():
        nid,f=db.execute('select n.id,n.flds from cards c join notes n on n.id=c.nid where c.id=?',(int(i),)).fetchone();a,b=f.split('\x1f')
        m=busca.findall(b);exige(len(m)==1,f'{i}: el truco viejo sale {len(m)} veces');v=m[0]
        exige(all(len(re.findall(f'<{e}[ >]',v))==v.count(f'</{e}>') for e in ('b','i','span','div')),f'{i}: etiquetas a medias')
        k=re.search(r'((?:<(?:b|span)[^>]*>)+)[^<]+((?:</(?:b|span)>)+)',v);s=x['nuevo']
        if k:s=s.replace('presión (tensión)',k[1]+'presión (tensión)'+k[2]).replace('caudal (intensidad)',k[1]+'caudal (intensidad)'+k[2])
        b=b.replace(v,s);exige(plano(b)==queda,f'{i}: no queda como en el registro');print(i,'con resaltado' if k else 'sin resaltado')
        db.execute('update notes set flds=?,mod=? where id=?',(a+'\x1f'+b,int(time.time()),nid))
    db.commit();exige({str(i) for i,f in todas().items() if f!=antes[i]}==set(x['truco']),'cambian otras tarjetas')
    db.close();json.dump(x['man'],open(t+'/monkey-manifest.json','w'),ensure_ascii=False)
    with zipfile.ZipFile(r+'.n','w',zipfile.ZIP_DEFLATED) as o:
        for g in z.namelist():
            if g not in ('collection.anki2','monkey-manifest.json'):o.writestr(g,z.read(g))
        for g in ('collection.anki2','monkey-manifest.json'):o.write(f'{t}/{g}',g)
    os.replace(r+'.n',r);print(n,len(x['truco']))
