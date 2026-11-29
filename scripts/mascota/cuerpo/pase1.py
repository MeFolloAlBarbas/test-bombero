import numpy as np, cv2, proc2 as P, time, sys
a,b=int(sys.argv[1]),int(sys.argv[2])
for i in range(a,b):
    I=cv2.imread(f'd/{i:04d}.png')[P.Y0:P.Y1,P.X0:P.X1].astype(np.float32)
    np.save(f'm/{i:04d}.npy',np.packbits(P.mascara(I)))
