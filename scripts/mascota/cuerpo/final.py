import numpy as np, cv2, proc2 as P, sys, os
from PIL import Image
H,W=P.H,P.W
TOPS=np.load('tops.npy');sh=np.load('sh.npy');up=np.zeros((H,W),bool);up[:330]=True
M=lambda i:np.unpackbits(np.load(f'm/{i:04d}.npy'))[:H*W].reshape(H,W).astype(bool)
os.makedirs('o',exist_ok=True)
a,b=int(sys.argv[1]),int(sys.argv[2])
for i in range(a,b):
    I=cv2.imread(f'd/{i:04d}.png')[P.Y0:P.Y1,P.X0:P.X1].astype(np.float32)
    T=np.float32([[1,0,sh[i,0]],[0,1,sh[i,1]]])
    t=cv2.warpAffine(TOPS.astype(np.uint8),T,(W,H),flags=cv2.INTER_NEAREST).astype(bool)
    L=I.mean(2);ch=I.max(2)-I.min(2)
    fondo=(np.abs(L-P.Bml)<9)&(ch<22)      # donde se ve fondo liso no se añade nada (si la cabeza se ha girado)
    m=M(i)|(t&up&~fondo)   # la cabeza (orejas, gorra, ala) completa aunque el humo la tape
    Image.fromarray(P.rgba(I,m),'RGBA').save(f'o/{i:04d}.png')
