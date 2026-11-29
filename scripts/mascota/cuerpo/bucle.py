# Bucle perfecto: fotogramas I..J-1. El humo suelto se disuelve en los últimos KS fotogramas
# y la figura se transforma (flujo óptico) en los últimos K hacia los K anteriores a I.
import numpy as np, cv2, os, shutil
from PIL import Image
import proc2 as P
I0,J,K,KS=15,192,12,40
ID=np.eye(2,3,dtype=np.float32)
# Corrección del zoom: tras deshacerlo, la figura quedaba un 2 % más estrecha; se corrige durante el propio zoom (106-123)
WC=np.float32([[0.9771,-0.0083,11.1],[0.0114,0.9959,-4.3]])
def corr(j):return 0 if j<=106 else (1 if j>=123 else smooth((j-106)/17))
H,W=P.H,P.W
TOPS=np.load('tops.npy');sh=np.load('sh.npy')
def body(i):
    m=np.unpackbits(np.load(f'm/{i:04d}.npy'))[:H*W].reshape(H,W).astype(np.uint8)
    T=np.float32([[1,0,sh[i,0]],[0,1,sh[i,1]]]);t=cv2.warpAffine(TOPS.astype(np.uint8),T,(W,H),flags=cv2.INTER_NEAREST);t[330:]=0
    b=np.maximum(m,t).astype(np.float32);return cv2.GaussianBlur(cv2.dilate(b,np.ones((3,3))),(0,0),1.2)
def F(i):
    x=np.asarray(Image.open(f'o/{i:04d}.png'),np.float32);return np.dstack([x[...,:3]*x[...,3:]/255,x[...,3:]])
def smooth(w):return w*w*(3-2*w)
def gray(p):
    c=p[...,:3]+(255-p[...,3:])*0.5;return cv2.cvtColor(np.clip(c,0,255).astype(np.uint8),cv2.COLOR_RGB2GRAY)
def warp(p,flow,t):
    gx,gy=np.meshgrid(np.arange(W),np.arange(H))
    return cv2.remap(p,(gx+flow[...,0]*t).astype(np.float32),(gy+flow[...,1]*t).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=0)
par=dict(pyr_scale=0.5,levels=6,winsize=31,iterations=8,poly_n=7,poly_sigma=1.5,flags=0)
shutil.rmtree('L',ignore_errors=True);os.makedirs('L')
n=0
for j in range(I0,J):
    p=F(j)
    c=corr(j);bj=body(j)
    if c>0:
        Wt=(ID+c*(WC-ID)).astype(np.float32)
        p=cv2.warpAffine(p,Wt,(W,H),flags=cv2.INTER_LANCZOS4|cv2.WARP_INVERSE_MAP,borderValue=0)
        bj=cv2.warpAffine(bj,Wt,(W,H),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP)
    if j>=J-KS:   # disolver el humo que no está delante del cuerpo
        f=1-smooth((j-(J-KS)+1)/KS);b=bj[...,None];p=p*(b+(1-b)*f)
    if j>=J-K:
        k=j-(J-K);w=smooth((k+1)/(K+1));q=F(I0-K+k)
        ga,gb=gray(p*bj[...,None]),gray(q*body(I0-K+k)[...,None])   # flujo solo con la figura, sin humo
        fab=cv2.calcOpticalFlowFarneback(gb,ga,None,**par);fba=cv2.calcOpticalFlowFarneback(ga,gb,None,**par)
        p=warp(p,fab,w)*(1-w)+warp(q,fba,1-w)*w   # a se muestrea con el flujo b→a y b con el a→b
    al=p[...,3:];c=np.where(al>0,p[...,:3]*255/np.maximum(al,1e-3),0)
    Image.fromarray(np.dstack([np.clip(c,0,255),np.clip(al,0,255)]).astype(np.uint8),'RGBA').save(f'L/{n:04d}.png');n+=1
print(n)
