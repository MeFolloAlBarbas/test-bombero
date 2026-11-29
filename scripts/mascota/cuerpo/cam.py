import cv2, numpy as np
def g(i):return cv2.cvtColor(cv2.imread(f'f/{i:04d}.png'),cv2.COLOR_BGR2GRAY)
orb=cv2.ORB_create(4000);bf=cv2.BFMatcher(cv2.NORM_HAMMING,crossCheck=True)
C=[np.eye(3)];prev=g(1);kp,dp=orb.detectAndCompute(prev,None)
for i in range(2,193):
    cur=g(i);k,d=orb.detectAndCompute(cur,None);m=bf.match(dp,d)
    src=np.float32([kp[x.queryIdx].pt for x in m]);dst=np.float32([k[x.trainIdx].pt for x in m])
    M,inl=cv2.estimateAffinePartial2D(src,dst,method=cv2.RANSAC,ransacReprojThreshold=1.5)
    C.append(np.vstack([M,[0,0,1]])@C[-1]);kp,dp=k,d
np.save('cam.npy',np.array(C))
for i in range(0,192,12):
    M=C[i];print(i+1,round(float(np.hypot(M[0,0],M[1,0])),3),M[:2,2].round(1))
