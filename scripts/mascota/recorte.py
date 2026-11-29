import numpy as np, glob
from PIL import Image
from scipy import ndimage as nd
S,X,Y=344,150,12
fr=[np.asarray(Image.open(f).convert('RGB').crop((X,Y,X+S,Y+S)),np.float32) for f in sorted(glob.glob('f/*.png'))]
A=np.stack(fr)
B=np.percentile(A,5,axis=0)            # fondo: lo más oscuro de cada píxel (el humo solo aclara)
B=nd.uniform_filter(B,size=(15,15,1))
np.save('B.npy',B)
def disk(r):
    y,x=np.ogrid[-r:r+1,-r:r+1];return x*x+y*y<=r*r
BRIM=84
TOP=None
STAT=None
BR=np.zeros((S,S),bool);BR[78:108,:]=True
from PIL import ImageDraw
_p=Image.new('L',(S,S),0);ImageDraw.Draw(_p).polygon([(140,150),(60,150),(58,260),(58,300),(50,320),(44,344),(140,344)],fill=1)
POLY=np.asarray(_p).astype(bool)          # silueta del cuerpo detrás del brazo, marcada a mano
Z=np.zeros((S,S),bool);Z[150:,:140]=True
_h=Image.new('L',(S,S),0);ImageDraw.Draw(_h).polygon([(254,238),(282,246),(286,300),(280,340),(254,340),(250,280)],fill=1)
HOLE=np.asarray(_h).astype(bool)          # hueco entre el otro brazo y el cuerpo, marcado a mano: ahí se ve el fondo   # zona por donde se mueve el brazo
def rgba(I,i):
    mx,mn=I.max(2),I.min(2);ch=mx-mn;L=I.mean(2)
    R,G,Bc=I[...,0],I[...,1],I[...,2]
    core=((ch>45)&(mx>70))|((R-Bc>22)&(R>38)&(R>=G))|((Bc-R>38)&(Bc>45))|((L>150)&(ch<60)&(np.arange(S)[:,None]>110))
    # mancha naranja que deja el brazo: tira fina bajo el codo -> apertura en esa zona
    z=np.zeros_like(core);z[190:,:85]=True
    op=nd.binary_opening(core,disk(9))
    core=np.where(z,op,core)
    lab,n=nd.label(core);sz=nd.sum(core,lab,range(1,n+1))
    core=np.isin(lab,1+np.where(sz>1500)[0])
    big=nd.binary_fill_holes(np.pad(nd.binary_closing(np.pad(core,14),disk(12))[14:-14,14:-14],((0,6),(0,0)),constant_values=True))[:-6]
    small=nd.binary_fill_holes(nd.binary_closing(np.pad(core,4),disk(3))[4:-4,4:-4])
    if TOP is None: return small
    m=TOP.copy();m[BRIM:]=big[BRIM:]|TOP[BRIM:]
    if STAT is None: return m
    m=m|STAT
    cig=(L>125)&Z
    ceniza=nd.binary_dilation(cig,disk(8))&(L>32)&(ch<40)&Z   # la punta gris del cigarro (más clara que el fondo)
    arm=core|cig|ceniza                       # el cigarro (papel, brasa y ceniza) va con el brazo
    arm=nd.binary_fill_holes(nd.binary_closing(np.pad(arm,5),disk(4))[5:-5,5:-5])
    lab,n=nd.label(arm&Z&~POLY);
    if n:
        sz=nd.sum(arm,lab,range(1,n+1));arm=arm&~np.isin(lab,1+np.where(sz<400)[0])
    m=np.where(Z,POLY|arm,m)
    hole=HOLE&(L<60)&(ch<40)
    hole=nd.binary_closing(hole,disk(2))&HOLE
    m=m&~hole
    for k in range(5):   # quita el borde oscuro del contorno (más pasadas en la zona del brazo)
        edge=m&~nd.binary_erosion(m)
        m=m&~(edge&(L<45)&~BR&((Z|(np.arange(S)[None,:]>230)) if k>=2 else True))
    return m
def rgba2(I):
    L=I.mean(2);m=rgba(I,0)
    Bl=B.mean(2)
    a=np.clip((L-Bl-14)/105,0,1)
    a=np.where(a<0.06,0,a)
    a=np.where(Z&~nd.binary_dilation(m,iterations=8)&(I[...,0]-I[...,2]>12),0,a)   # restos naranjas de la mancha del brazo
    me=m
    a=np.maximum(nd.gaussian_filter(me.astype(np.float32),0.7),a)
    C=np.where(a[...,None]>0.02,(I-(1-a[...,None])*B)/np.maximum(a[...,None],0.02),I)
    C=np.clip(C,0,255)
    return np.dstack([C,a*255]).astype(np.uint8)
import os;os.makedirs('o',exist_ok=True)
U=np.zeros((S,S),int)
for I in A[::4]:U+=rgba(I,0)
TOP=U>=(len(A[::4])*0.5)
TOP=nd.binary_fill_holes(TOP)
TC=nd.binary_fill_holes(nd.binary_closing(np.pad(TOP,20),disk(13))[20:-20,20:-20])
TOP[45:]=TC[45:]
U=np.zeros((S,S),int)
for I in A[::4]:U+=rgba(I,0)
STAT=U>=(len(A[::4])*0.6)
STAT[150:,:140]=False
for i,I in enumerate(A):
    o=rgba2(I);Image.fromarray(o,'RGBA').save(f'o/{i:03d}.png')
