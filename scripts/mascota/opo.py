import numpy as np
from PIL import Image
from scipy import ndimage as nd
def clave(I):
    I=I.astype(np.float32);R,G,B=I[...,0],I[...,1],I[...,2]
    mx=np.maximum(R,B);v=(G-mx)[:12,-200:];K=float(np.median(v))-14
    a=1-np.clip((G-mx-14)/(K-14),0,1)
    a=np.where(a<.12,0,np.clip((a-.12)/.80,0,1))
    G2=np.minimum(G,mx*.97+3)
    a[a>.96]=1
    out=np.dstack([R,G2,B])
    luz=(a<.93)&(R>B+25)&(nd.uniform_filter((a<.93).astype(np.float32),9)>.55)   # el resplandor de la bombilla y el flexo
    out[luz]=(255,226,130)
    # el color del borde, del interior: sin ribete verde
    dentro=nd.binary_erosion(a==1,iterations=2)
    idx=nd.distance_transform_edt(~dentro,return_distances=False,return_indices=True);d=nd.distance_transform_edt(~dentro)
    borde=(a>0)&~luz&(d>0)&(d<4)
    out[borde]=out[idx[0][borde],idx[1][borde]]
    return np.dstack([out,a*255]).clip(0,255).astype(np.uint8)
def caja(x):
    m=x[...,3]>40;l,n=nd.label(m);s=nd.sum(m,l,range(1,n+1));m=np.isin(l,1+np.where(s>60)[0]);r=np.where(m.any(1))[0];c=np.where(m.any(0))[0];return c[0],r[0],c[-1]+1,r[-1]+1

for n,x0,x1,ya,yb,h in [('ayto',18,1100,11,466,433),('comu',172,1092,28,478,424)]:
    I=np.asarray(Image.open({'ayto':'oficios','comu':'estudio'}[n]+'.jpg').convert('RGB'))
    # se limpia la viñeta entera y se recorta después
    for k,y in (('a',ya),('b',yb)):
        q=clave(I[y:y+h]);l,m=nd.label(q[...,3]>25);t=nd.sum(q[...,3]>25,l,range(1,m+1));q[...,3]=np.where(np.isin(l,1+np.where(t>25)[0]),q[...,3],0)
        
        if n=='ayto':   # la tubería se pierde hacia arriba, sin corte
            q[:90,:400,3]=(q[:90,:400,3]*np.linspace(0,1,90)[:,None]).astype(np.uint8)
        im=Image.fromarray(q[:,x0:x1]);w=860;im=im.convert('RGBa').resize((w,round(w*h/(x1-x0))),Image.LANCZOS).convert('RGBA');im.save(f'opo-{n}-{k}.webp',quality=86,method=6,alpha_quality=90);print(n,k,im.size)
