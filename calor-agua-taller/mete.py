# Reduce mazos: cambia notas (y alguna pregunta), y retira tarjetas. Recibe solo el texto nuevo; el HTML se monta aquí. No escribe texto de las tarjetas en el registro (es público).
import sys,os,re,json,time,zipfile,sqlite3,tempfile,html
def exige(ok,que):
    if not ok:sys.exit('Se para: '+que)
COL=dict(A='255, 255, 127',Z='170, 255, 255',M='255, 170, 255')
sp=lambda f,t:f'<span style="color: rgb({COL[f]});"><b>{t}</b></span>'
def nb(s):
    def g(t):
        t=re.sub(r'(\d) (%|m²|m³|mm\b|cm\b|m\b|km\b|kg\b|g\b|l\b|bar\b|kN|kW|ºC|°C|años|días|horas|minutos|meses|veces)',r'\1&nbsp;\2',t);t=re.sub(r'\+ (de|cu)',r'+&nbsp;\1',t);t=re.sub(r'(Art\.|art\.) (\d)',r'\1&nbsp;\2',t);return re.sub(r'&(gt|lt); (\d)',r'&\1;&nbsp;\2',t)
    return ''.join(x if x.startswith('<') else g(x) for x in re.split(r'(<[^>]+>)',s))
mk=lambda s:nb(re.sub(r'\{([AZM]):(.*?)\}',lambda m:sp(m[1],m[2]),html.escape(s,quote=False)))
def txt(h):
    h=re.sub(r'<!--.*?-->','',h,flags=re.S);h=re.sub(r'<br\s*/?>','\n',h);h=re.sub(r'<div[^>]*>|</div>','\n',h);h=re.sub(r'<[^>]+>','',h)
    h=html.unescape(h).replace('\xa0',' ');return '\n'.join(re.sub(r' +',' ',l).strip() for l in h.split('\n') if l.strip())
pla=lambda h:html.unescape(re.sub(r'\s+',' ',re.sub(r'<[^>]+>','',h))).strip()
def resp(L,q):
    if len(L)==1:return mk(L[0])
    lis=bool(re.match(r'- |\d+\. ',L[0]));w=round(max(.485*len(pla(q))-2,10),1)
    return f'<div style="display: table; margin: 0 auto; text-align: left; min-width: min({w}em, 92%);">'+''.join(f'<div style="margin: {"0.45" if lis else "0.1"}em 0;">{mk(x)}</div>' for x in L)+'</div>'
def cambia(a,b,c):
    k=b.find('<div style="max-width: 40em');n=b[k:] if k>=0 else '';r=re.sub(r'(<br>\s*)+$','',b[:k] if k>=0 else b);ant=re.findall(r'<i>\* (.*?)</i>',n,re.S)
    if 'q' in c:
        i=a.index('</span><br><br>')+len('</span><br><br>');im=list(dict.fromkeys(re.findall(r'<img[^>]*>',a[i:]+r)));q=mk(c['q']);a=a[:i]+q
        if 'a' in c: r=resp(c['a'],q)+(('<br><br>'+'<br><br>'.join(im)) if im else '')
    N=[mk(x) for x in c['n']] if 'n' in c else ant
    if 'a' in c and 'q' not in c:   # solo la respuesta: la pregunta no se toca
        im=list(dict.fromkeys(re.findall(r'<img[^>]*>',r)));r=resp(c['a'],a[a.index('</span><br><br>')+len('</span><br><br>'):])+(('<br><br>'+'<br><br>'.join(im)) if im else '');print('imagenes conservadas',len(im))
    if N:r+='<br>'*(2 if '<img' in r else 5)+'<div style="max-width: 40em; margin: 0 auto;">'+'<br>'.join(f'<i>* {x}</i>' for x in N)+'</div>'
    return a,r
# Solo color: {apartado: [texto, [palabras]]}. No cambia ni una letra; si el apartado no es el esperado, se para
def pinta(b,az):
    k=b.find('<div style="max-width: 40em');n=b[k:] if k>=0 else '';P=re.split(r'(<br\s*/?>|</?div[^>]*>)',b[:k] if k>=0 else b);li=-1;hechos=0
    for j,x in enumerate(P):
        l=txt(x)
        if j%2 or not re.match(r'(- |\d+\. )',l):continue
        li+=1
        if str(li) not in az:continue
        t,pal=az[str(li)];exige(re.sub(r'^(- |\d+\. )','',l)==t,'el apartado no es el esperado: '+str(li))
        c=re.match(r'(?:\s|<[^>]+>|&nbsp;)*(?:-|\d+\.)(?:\s|&nbsp;)+',x).end()
        for w in pal:
            e=r'(?:\s|&nbsp;)+'.join(re.escape(html.escape(y,quote=False)) for y in w.split());m=re.compile(e).search(x,c);exige(m,'no se encuentra la palabra del apartado '+str(li))
            x=x[:m.start()]+sp('Z',m[0])+x[m.end():]
        P[j]=x;hechos+=1
    exige(hechos==len(az),'faltan apartados');return ''.join(P)+n
# Lo mismo con las notas: {nota: [texto, [palabras]]}, en morado. Con un tercero, el texto nuevo de la nota ('' la quita); al añadir «oficial» a «examen» conserva los colores; si no, se le dan otra vez
def pintanota(b,no):
    k=b.find('<div style="max-width: 40em');exige(k>=0,'no hay notas');i=-1;hechas=0
    def una(m):
        nonlocal i,hechas
        i+=1
        if str(i) not in no:return m[0]
        t,pal,*nu=no[str(i)];x=m[2];exige(txt(x)==t,'la nota no es la esperada')
        if nu and not nu[0]:hechas+=1;return '\0'
        if nu:x=re.sub(r'\bexamen\b','examen oficial',x,count=1) if '<' in x and nu[0]==re.sub(r'\bexamen\b','examen oficial',t,count=1) else ' '+mk(nu[0]);exige(txt(x)==nu[0],'la nota nueva no cuadra')
        for w in pal:
            e=r'(?:\s|&nbsp;)+'.join(re.escape(html.escape(y,quote=False)) for y in w.split());f=re.search(e,x);exige(f,'no se encuentra la palabra de la nota')
            x=x[:f.start()]+sp('M',f[0])+x[f.end():]
        hechas+=1;return m[1]+x+'</i>'
    n=re.sub(r'(<i>\s*\*)(.*?)</i>',una,b[k:],flags=re.S);exige(hechas==len(no),'faltan notas');n=re.sub(r'(<br>\s*)+\0|\0(\s*<br>)*','',n);n=n.replace('\0','')
    if '<i>' not in n:exige(not txt(n),'queda algo que no es nota');return re.sub(r'(<br>\s*)+$','',b[:k])   # sin notas, fuera su bloque
    return b[:k]+n
# Y con la pregunta: [palabras], en amarillo
def pintaq(a,pal):
    i=a.index('</span><br><br>')+len('</span><br><br>');q=a[i:]
    for w in pal:
        e=r'(?:\s|&nbsp;)+'.join(re.escape(html.escape(y,quote=False)) for y in w.split());f=re.search(e+r'(?![^<]*>)',q);exige(f,'no se encuentra la palabra de la pregunta')
        q=q[:f.start()]+sp('A',f[0])+q[f.end():]
    return a[:i]+q
def solocolor(a,b,c):
    if 'amarillo' in c:a=pintaq(a,c['amarillo'])
    if 'morado' in c:b=pintanota(b,c['morado'])
    return a,b
maz,p=sys.argv[1],json.load(open(sys.argv[2]))
for n,x in p.items():
    r=f'{maz}/{n}.apkg';t=tempfile.mkdtemp();z=zipfile.ZipFile(r);z.extract('collection.anki2',t);db=sqlite3.connect(t+'/collection.anki2')
    hay='monkey-manifest.json' in z.namelist();man=json.loads(z.read('monkey-manifest.json')) if hay else {'version':None};man['version']=x['v'];man['repasar']=[]
    todas=lambda:dict(db.execute('select c.id,n.flds from cards c join notes n on n.id=c.nid'));antes=todas();exige(len(antes)==x['n'],f"{n}: tiene {len(antes)} tarjetas y se esperaban {x['n']}");mal=[]
    for i,c in x['cambia'].items():
        nid,f=db.execute('select n.id,n.flds from cards c join notes n on n.id=c.nid where c.id=?',(int(i),)).fetchone();a0,b0=f.split('\x1f')
        if [txt(a0),txt(b0)]!=c['antes']:mal.append(i+' antes');continue
        a,b=(a0,pinta(b0,c['azul'])) if 'azul' in c else solocolor(a0,b0,c) if 'morado' in c or 'amarillo' in c else cambia(a0,b0,c)
        if [txt(a),txt(b)]!=c['txt']:mal.append(i+' después');continue
        db.execute('update notes set flds=?,mod=? where id=?',(a+'\x1f'+b,int(time.time()),nid))
    # Nuevas: copia de la nota y la tarjeta de la que salen, con su id y su texto
    def copia(tab,w,por,**k):
        cur=db.execute(f'select * from {tab} where {w}=?',(por,));cols=[d[0] for d in cur.description];f=dict(zip(cols,cur.fetchone()));f.update(k);db.execute(f"insert into {tab} ({','.join(cols)}) values ({','.join('?'*len(cols))})",[f[c] for c in cols])
    for c in x.get('nuevas',[]):
        i=int(c['id']);nid,f=db.execute('select n.id,n.flds from cards c join notes n on n.id=c.nid where c.id=?',(int(c['de']),)).fetchone();a,b=cambia(*f.split('\x1f'),c);exige(i not in antes,c['id']+' ya existe')
        if [txt(a),txt(b)]!=c['txt']:mal.append(c['id']+' nueva');continue
        copia('notes','id',nid,id=i,guid=c['guid'],mod=int(time.time()),flds=a+'\x1f'+b,sfld=txt(a));copia('cards','id',int(c['de']),id=i,nid=i);antes[i]=a+'\x1f'+b
    exige(not mal,f'{n}: no cuadran {len(mal)}: '+', '.join(mal[:25]))
    for i in x['fuera']:
        nid,=db.execute('select nid from cards where id=?',(int(i),)).fetchone();exige(db.execute('select count(*) from cards where nid=?',(nid,)).fetchone()[0]==1,f'{i}: nota con más tarjetas')
        db.execute('delete from cards where id=?',(int(i),));db.execute('delete from notes where id=?',(nid,));del antes[int(i)]
    man['retiradas']=[*man.get('retiradas',[]),*x['fuera']];db.commit();ya=todas();exige(set(ya)==set(antes),n+': faltan tarjetas');exige({str(i) for i,f in ya.items() if f!=antes[i]}<=set(x['cambia']),n+': cambian otras tarjetas')
    if x.get('orden'):   # se reparten los mismos números de orden, en el orden nuevo
        exige(sorted(x['orden'])==sorted(map(str,ya)),n+': el orden no tiene las mismas tarjetas');D=sorted(d for d,in db.execute('select due from cards'));D=D if len(set(D))==len(D) else list(range(1,len(D)+1))
        db.executemany('update cards set due=? where id=?',[(d,int(i)) for d,i in zip(D,x['orden'])]);db.commit()
    db.execute('vacuum');db.close();json.dump(man,open(t+'/monkey-manifest.json','w'),ensure_ascii=False)
    # Solo las imágenes que alguna tarjeta usa
    med=json.loads(z.read('media'));usa=html.unescape(' '.join(ya.values()));med={k:g for k,g in med.items() if g in usa or g.startswith('_')}
    with zipfile.ZipFile(r+'.n','w',zipfile.ZIP_DEFLATED) as o:
        for k in med:o.writestr(k,z.read(k))
        o.writestr('media',json.dumps(med,ensure_ascii=False))
        for g in ('collection.anki2',*(['monkey-manifest.json'] if hay else [])):o.write(f'{t}/{g}',g)
    os.replace(r+'.n',r);print(n,'cambian',len(x['cambia']),'fuera',len(x['fuera']),'quedan',len(ya))
