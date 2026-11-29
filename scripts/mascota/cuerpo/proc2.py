import numpy as np, cv2, sys, os
from scipy import ndimage as nd
X0,Y0,X1,Y1=130,10,1180,720
B=np.load('B.npy');BG=np.load('BG.npy')
Bl=B.mean(2);bodyever=cv2.dilate(((Bl>45)|((B.max(2)-B.min(2))>18)).astype(np.uint8),np.ones((31,31))).astype(bool)
Bm=np.where(bodyever[...,None],BG,B);Bml=Bm.mean(2)
H,W=Bl.shape;yy,xx=np.mgrid[0:H,0:W]
def disk(r):
    y,x=np.ogrid[-r:r+1,-r:r+1];return x*x+y*y<=r*r
# borde: el humo se desvanece en los 70 px del borde del recorte (tras el zoom la cámara no veía más allá)
edge=np.minimum.reduce([xx,W-1-xx,yy,H-1-yy]).astype(np.float32);FADE=np.clip(edge/70,0,1)
def mascara(I):
    b,g,r=I[...,0],I[...,1],I[...,2];L=I.mean(2);mx=I.max(2);ch=mx-I.min(2)
    core=((ch>45)&(mx>70))|((r-b>22)&(r>40)&(r>=g))|((b-r>38)&(b>45))|((b-r>14)&(b>28)&(b>g))|((r>g+12)&(r>55))   # incluye el borde rosado/lila de la cabeza
    core=nd.binary_opening(core,disk(2))
    Zs=(xx<300)&(yy>330)                          # zona bajo el brazo del cigarro: quita la mancha naranja fina
    core=np.where(Zs,nd.binary_opening(core,disk(14)),core)
    lab,n=nd.label(core);sz=nd.sum(core,lab,range(1,n+1));core=np.isin(lab,1+np.where(sz>3000)[0])
    near=nd.binary_dilation(core,disk(25))
    bl_all=(L>150)&(ch<60)&(yy>200)
    blanco=(L>165)&(ch<60)&near&(yy>200)
    blanco=blanco|nd.binary_propagation(blanco&(yy>480),mask=bl_all&(yy>480))   # la punta de la barba, aunque se aleje del cuerpo
    blanco=blanco                  # barba, garras, papel del cigarro
    oscuro=(L<Bml-9)&near&(yy<H-75)               # ojos, ala de la gorra, sombras del cuerpo (no la sombra del suelo)
    m=core|blanco                                 # lo oscuro solo entra si queda encerrado (ojos, grietas): evita el halo negro
    up=yy<330                                     # ala de la gorra: entre la gorra (arriba) y la cara (abajo)
    vc=nd.binary_closing(np.pad(m,40),np.ones((61,1),bool))[40:-40,40:-40]
    m=np.where(up,m|vc,m)
    m=nd.binary_closing(np.pad(m,8),disk(5))[8:-8,8:-8]
    f=nd.binary_fill_holes(m);holes=f&~m
    bgl=(L>Bml-10)&(L<Bml+16)&(ch<28)                # huecos que son fondo de verdad (entre brazo y cuerpo, entre piernas)
    lab,n=nd.label(holes)
    if n:
        sz=nd.sum(holes,lab,range(1,n+1));fr=nd.mean(bgl,lab,range(1,n+1))
        keep=np.where((sz<400)|(fr<0.5))[0]+1      # rellena los huecos pequeños o que no parecen fondo
        m=m|np.isin(lab,keep)
    lab,n=nd.label(m);sz=nd.sum(m,lab,range(1,n+1));m=np.isin(lab,1+np.where(sz>2000)[0])
    for _ in range(3):                            # quita el filo oscuro del contorno
        e=m&~nd.binary_erosion(m);m=m&~(e&(L<40))
    return m
def rgba(I,m):
    L=I.mean(2)
    a=np.clip((L-Bml-7)/110,0,1);a=np.where(a<0.04,0,a)*FADE
    b_,g_,r_=I[...,0],I[...,1],I[...,2]
    Zs=(xx<300)&(yy>330)
    a=np.where(Zs&~nd.binary_dilation(m,disk(8))&(r_-b_>12),0,a)   # restos de la mancha naranja del brazo
    a=np.maximum(cv2.GaussianBlur(m.astype(np.float32),(0,0),0.9),a)
    C=np.where(a[...,None]>0.02,(I-(1-a[...,None])*Bm)/np.maximum(a[...,None],0.02),I)
    return np.dstack([np.clip(C[...,::-1],0,255),a*255]).astype(np.uint8)  # RGBA
if __name__=='__main__':
    os.makedirs('o',exist_ok=True)
    idx=[int(x) for x in sys.argv[1:]] or range(192)
    from PIL import Image
    for i in idx:
        I=cv2.imread(f'd/{i:04d}.png')[Y0:Y1,X0:X1].astype(np.float32)
        Image.fromarray(rgba(I,mascara(I)),'RGBA').save(f'o/{i:04d}.png')
