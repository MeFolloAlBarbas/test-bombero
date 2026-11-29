# Quita el zoom del final: cada fotograma posterior a R se lleva al encuadre de R y lo que queda fuera (pies) sale de una placa de los fotogramas 88-100
import cv2, numpy as np, os
from scipy.ndimage import median_filter
C=np.load('cam.npy');R=99
os.makedirs('d',exist_ok=True)
plate=np.median(np.stack([cv2.imread(f'f/{i:04d}.png').astype(np.float32) for i in range(88,101)]),0)
H,W=plate.shape[:2]
def base(i):
    im=cv2.imread(f'f/{i+1:04d}.png').astype(np.float32)
    Zi=np.linalg.inv(C[i]@np.linalg.inv(C[R]))[:2]
    w=cv2.warpAffine(im,Zi,(W,H),flags=cv2.INTER_LANCZOS4,borderValue=(0,0,0))
    m=cv2.warpAffine(np.ones((H,W),np.float32),Zi,(W,H),flags=cv2.INTER_LINEAR,borderValue=0)
    return w,m
D={}
for i in range(R+1,192):
    w,m=base(i);ys=np.where(m[:,W//2]>0.99)[0];cut=ys.max()
    if cut>H-20:D[i]=(0,0);continue
    band=slice(cut-80,cut-6)
    g1=cv2.cvtColor(w[band].astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32);g2=cv2.cvtColor(plate[band].astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32)
    (dx,dy),_=cv2.phaseCorrelate(g2,g1);D[i]=(dx,dy)
ks=sorted(D);dx=median_filter(np.array([D[k][0] for k in ks]),9,mode='nearest');dy=median_filter(np.array([D[k][1] for k in ks]),9,mode='nearest')
for i in range(192):
    if i<=R: out=cv2.imread(f'f/{i+1:04d}.png').astype(np.float32)
    else:
        j=ks.index(i);T=np.float32([[1,0,-dx[j]],[0,1,-dy[j]]])
        w,m=base(i);w=cv2.warpAffine(w,T,(W,H),flags=cv2.INTER_LINEAR);m=cv2.warpAffine(m,T,(W,H),flags=cv2.INTER_LINEAR)
        m=cv2.erode(m,np.ones((7,7)));m=cv2.GaussianBlur(m,(0,0),3)[...,None]
        out=w*m+plate*(1-m)
    cv2.imwrite(f'd/{i:04d}.png',np.clip(out,0,255).astype(np.uint8))
print([round(float(x),1) for x in dx[::6]])
