import numpy as np, cv2
X0,Y0,X1,Y1=130,10,1180,720
A=np.stack([cv2.imread(f'd/{i:04d}.png')[Y0:Y1,X0:X1] for i in range(192)])  # BGR uint8
H,W=A.shape[1:3];B=np.zeros((H,W,3),np.float32)
for y in range(0,H,40):
    B[y:y+40]=np.percentile(A[:,y:y+40].astype(np.float32),5,axis=0)
B=cv2.GaussianBlur(B,(0,0),4)
np.save('B.npy',B);cv2.imwrite('B.png',np.clip(B*3,0,255).astype(np.uint8))
