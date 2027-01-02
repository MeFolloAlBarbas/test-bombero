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
    if N:r+='<br>'*(2 if '<img' in r else 5)+'<div style="max-width: 40em; margin: 0 auto;">'+'<br>'.join(f'<i>* {x}</i>' for x in N)+'</div>'
    return a,r
# «mueve» (30/12): el artículo pasa del enunciado a la línea gris y se pone en amarillo lo importante. Lo que ya llevaba color se queda como estaba.
YA=COL['A'];hueco=r'(?:\s|&nbsp;|\xa0)+'
def amarillo(q,L,mas=False):
    if YA in q and not mas:return q
    for f in L:
        r=re.compile(hueco.join(re.escape(html.escape(w,quote=False)) for w in f.split()));T=re.split(r'(<[^>]+>)',q);d=0
        for i,x in enumerate(T):
            if x.startswith('<span'):d+=1
            elif x.startswith('</span'):d-=1
            elif not x.startswith('<') and not d and r.search(x):T[i]=r.sub(lambda m:sp('A',m[0]),x,count=1);break
        q=''.join(T)
    return q
def mueve(a,c):
    m=re.match(r'^(.*?<span style="font-size: ?14px[^>]*>)(.*?)(</span>(?:<br\s*/?>)+)(.*)$',a,re.S)
    if not m:return None
    cab,g,sep,q=m.groups();im=''.join('<br><br>'+x for x in dict.fromkeys(re.findall(r'<img[^>]*>',q)))
    if 'g' in c:g=html.escape(c['g'],quote=False)
    if 'q' in c:q=mk(c['q'])+im
    elif 'art' in c:
        k=len(re.sub(r'\s','',c['art']+'-'));n=0;out=[];fin=False
        for x in re.split(r'(<[^>]+>|&[a-z]+;)',q):
            if fin:out.append(x);continue
            if x.startswith('<'):out.append(x);continue
            if x.startswith('&') and x!='&nbsp;':return None
            if x=='&nbsp;':continue
            for j,ch in enumerate(x):
                if n==k:break
                if not ch.isspace():n+=1
            else:
                if n<k:continue
                j=len(x)
            fin=True;out.append(re.sub(r'^[\s\xa0]+','',x[j:]))
        q=''.join(out)
        for _ in range(3):q=re.sub(r'<(b|span|i)\b[^>]*>\s*</\1>','',q)
        q=re.sub(r'^(?:\s|&nbsp;|\xa0)+','',q)
    if 'am' in c:q=amarillo(q,c['am'],c.get('mas'))
    return cab+g+sep+q
# «retoca» (30/12): normas nuevas sin rehacer la tarjeta: número en cifra, NO/SIN, amarillo, lista vertical y palabra clave de la nota en morado
import os.path as _o;sys.path.insert(0,_o.dirname(_o.abspath(__file__)));from reglas import num,may,RM
esc=lambda s:html.escape(s,quote=False).replace('\xa0','&nbsp;')
def nodos(h,f):
    T=re.split(r'(<!--.*?-->|<[^>]+>)',h,flags=re.S);pila=[]
    for i,x in enumerate(T):
        if x.startswith('<span'):pila.append(any('rgb('+c in x for c in COL.values()))
        elif x.startswith('</span'):pila and pila.pop()
        elif x and not x.startswith('<'):
            u=html.unescape(x);v=f(u,any(pila))
            if v is not None:T[i]=v
    return ''.join(T)
def retoca(a,b,c):
    m=re.match(r'^(.*?<span style="font-size: ?14px[^>]*>.*?</span>(?:<br\s*/?>)+)(.*)$',a,re.S)
    if not m:return None,b
    cab,q=m.groups();nd=c.get('nudo',False)
    if c.get('lista'):
        k=b.find('<div style="max-width: 40em');n=b[k:] if k>=0 else '';r=b[:k] if k>=0 else b
        if k<0 and '<i>*' in b:return None,b
        im=re.findall(r'<img[^>]*>',r);r=resp(c['lista'],q)+(('<br><br>'+'<br><br>'.join(im)) if im else '');b=r+('<br>'*(2 if im else 5)+n if n else '')
    if c.get('num'):
        fn=lambda u,d:esc(num(u,nd)).replace('+ de','+&nbsp;de') if num(u,nd)!=u else None
        # la expresión puede ir partida por una etiqueta de color: «más de <b>500</b>»
        E=r'(?:\s|&nbsp;)';j=lambda h:re.sub(r'\b([Uu])na?('+E+r'*(?:<[^>]+>)+'+E+r'*|'+E+r'+)(sol[oa])\b(?!\s*[.,;:])',r'1\2\3',re.sub(r'(?<!«)\b[Mm]ás'+E+r'+de('+E+r'*(?:<[^>]+>)+'+E+r'*)(?=\d)',r'+&nbsp;de\1',h))
        q=nodos(j(q),fn);b=nodos(j(b),fn)
    if 'am' in c:q=amarillo(q,c['am'])
    if c.get('may'):
        def fm(u,d):
            if may(u)==u:return None
            if d:return esc(may(u))
            o='';z=0
            for m in RM.finditer(u):
                if m[1]:o+=esc(u[z:m.start()])+sp('A',m[0].upper());z=m.end()
            return o+esc(u[z:])
        q=nodos(q,fm)
    if 'mor' in c:
        r=re.compile(r'(?<!\w)'+hueco.join(re.escape(w) for w in c['mor'].split()).replace(hueco,r'\s+')+r'(?!\w)');hecho=[]
        def fp(u,d):
            if hecho or d:return None
            m=r.search(u)
            if not m:return None
            hecho.append(1);return esc(u[:m.start()])+sp('M',esc(m[0]))+esc(u[m.end():])
        P=re.split(r'(<i>\* .*?</i>)',b,flags=re.S)
        for i in range(1,len(P),2):
            if not hecho:P[i]=nodos(P[i],fp)
        b=''.join(P)
        if not hecho:MOR.append(c)
    return cab+q,b
def cambiar(h,S):
    # el espacio puede ser &nbsp; o llevar una etiqueta en medio
    for k,(u,v) in enumerate(S):
        r=re.compile(r'(?:\s|&nbsp;|\xa0|</?b>)+'.join(map(re.escape,u.split())));n=len(r.findall(h))
        if n!=1:print('cambio',k,'aparece',n,'veces');return h
        h=r.sub(lambda m:v,h)
    return h
MOR=[];FALLO=[]
sinc=[]
maz,p=sys.argv[1],json.load(open(sys.argv[2]))
for n,x in p.items():
    r=f'{maz}/{n}.apkg';t=tempfile.mkdtemp();z=zipfile.ZipFile(r);z.extract('collection.anki2',t);db=sqlite3.connect(t+'/collection.anki2')
    hay='monkey-manifest.json' in z.namelist();man=json.loads(z.read('monkey-manifest.json')) if hay else {'version':None};man['version']=x['v'];man['repasar']=[]
    todas=lambda:dict(db.execute('select c.id,n.flds from cards c join notes n on n.id=c.nid'));antes=todas();mud={str(m) for v in json.load(open(f'temario/mazos/cambios/{n}.json'))['versiones'] for m in v.get('mudadas',[])}&{str(i) for i in antes};exige(len(antes)-len(mud)==x['n'],f"{n}: tiene {len(antes)} tarjetas, {len(mud)} mudadas, y se esperaban {x['n']}");mal=[]
    for i,c in x['cambia'].items():
        nid,f=db.execute('select n.id,n.flds from cards c join notes n on n.id=c.nid where c.id=?',(int(i),)).fetchone();a0,b0=f.split('\x1f')
        if [txt(a0),txt(b0)]!=c['antes']:mal.append(i+' antes');continue
        k0=len(MOR);a,b=(a0,cambiar(b0,c['sust'])) if 'sust' in c else retoca(a0,b0,c) if 'retoca' in c else (mueve(a0,c),b0) if 'mueve' in c else cambia(a0,b0,c)
        if len(MOR)>k0:mal.append(i+' morado')
        if a is None:mal.append(i+' forma');continue
        if 'mueve' in c and 'rgb(' not in a.split('</span>',1)[1]:sinc.append(i)
        if [txt(a),txt(b)]!=c['txt']:mal.append(i+' después');continue
        db.execute('update notes set flds=?,mod=? where id=?',(a+'\x1f'+b,int(time.time()),nid))
    # Nuevas: la nota y la tarjeta de su hermana, con unas palabras cambiadas, justo detrás de ella
    def copia(tab,w,por,**k):
        cur=db.execute(f'select * from {tab} where {w}=?',(por,));cols=[d[0] for d in cur.description];f=dict(zip(cols,cur.fetchone()));f.update(k);db.execute(f"insert into {tab} ({','.join(cols)}) values ({','.join('?'*len(cols))})",[f[c] for c in cols])
    for c in x.get('nuevas',[]):
        i=int(c['id']);nid,f,due=db.execute('select n.id,n.flds,c.due from cards c join notes n on n.id=c.nid where c.id=?',(int(c['de']),)).fetchone();exige(i not in antes,c['id']+' ya existe')
        for u,v in c['sust']:f=f.replace(u,v) if f.count(u)==1 else f
        a,b=f.split('\x1f')
        if [txt(a),txt(b)]!=c['txt']:mal.append(c['id']+' nueva');continue
        db.execute('update cards set due=due+1 where due>?',(due,));copia('notes','id',nid,id=i,guid=c['guid'],mod=int(time.time()),flds=f,sfld=txt(a));copia('cards','id',int(c['de']),id=i,nid=i,due=due+1);antes[i]=f
    if mal:
        FALLO+=mal;print(n,'no cuadran',', '.join(mal));db.close();continue
    for i in x['fuera']:
        nid,=db.execute('select nid from cards where id=?',(int(i),)).fetchone();exige(db.execute('select count(*) from cards where nid=?',(nid,)).fetchone()[0]==1,f'{i}: nota con más tarjetas')
        db.execute('delete from cards where id=?',(int(i),));db.execute('delete from notes where id=?',(nid,));del antes[int(i)]
    man['retiradas']=[*man.get('retiradas',[]),*x['fuera']];db.commit();ya=todas();exige(set(ya)==set(antes),n+': faltan tarjetas');exige({str(i) for i,f in ya.items() if f!=antes[i]}<=set(x['cambia']),n+': cambian otras tarjetas')
    db.execute('vacuum');db.close();json.dump(man,open(t+'/monkey-manifest.json','w'),ensure_ascii=False)
    # Solo las imágenes que alguna tarjeta usa
    med=json.loads(z.read('media'));usa=html.unescape(' '.join(ya.values()));med={k:g for k,g in med.items() if g in usa or g.startswith('_')}
    with zipfile.ZipFile(r+'.n','w',zipfile.ZIP_DEFLATED) as o:
        for k in med:o.writestr(k,z.read(k))
        o.writestr('media',json.dumps(med,ensure_ascii=False))
        for g in ('collection.anki2',*(['monkey-manifest.json'] if hay else [])):o.write(f'{t}/{g}',g)
    os.replace(r+'.n',r);print(n,'cambian',len(x['cambia']),'fuera',len(x['fuera']),'quedan',len(ya))
    print(n,'sin color en la pregunta:',len(sinc),sinc[:8]);sinc=[]
if FALLO:sys.exit('Se para: no cuadran '+str(len(FALLO))+' [['+' '.join(FALLO)+']]')
