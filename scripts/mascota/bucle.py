# Bucle sin salto: del fotograma I al J del vídeo; los últimos K se funden con los K anteriores a I
import numpy as np
from PIL import Image
I,J,K=18,175,12
F=lambda i:np.asarray(Image.open(f'o/{i:03d}.png'),np.float32)
out=[F(i) for i in range(I,J-K)]
for k in range(K):
    w=(k+1)/(K+1);w=w*w*(3-2*w)
    a,b=F(J-K+k),F(I-K+k)
    pa=a[...,:3]*a[...,3:]/255;pb=b[...,:3]*b[...,3:]/255
    al=a[...,3]*(1-w)+b[...,3]*w;pc=pa*(1-w)+pb*w
    c=np.where(al[...,None]>0,pc*255/np.maximum(al[...,None],1e-3),0)
    out.append(np.dstack([np.clip(c,0,255),al]))
for i,o in enumerate(out):Image.fromarray(o.astype(np.uint8),'RGBA').save(f'L/{i:03d}.png')
print(len(out))
