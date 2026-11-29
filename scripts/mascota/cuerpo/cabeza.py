import numpy as np, cv2, proc2 as P
H,W=P.H,P.W
M=lambda i:np.unpackbits(np.load(f'm/{i:04d}.npy'))[:H*W].reshape(H,W).astype(np.float32)
R=slice(20,330)
ref=M(0)[R]
sh=[]
for i in range(192):
    (dx,dy),_=cv2.phaseCorrelate(ref,M(i)[R]);sh.append((dx,dy))
sh=np.array(sh);np.save('sh.npy',sh);print(sh[::12].round(1))
acc=np.zeros((H,W),np.float32)
for i in range(192):
    T=np.float32([[1,0,-sh[i,0]],[0,1,-sh[i,1]]]);acc+=cv2.warpAffine(M(i),T,(W,H))
TOPS=(acc/192)>0.5;np.save('tops.npy',TOPS)
cv2.imwrite('tops.png',(TOPS*255).astype(np.uint8))
