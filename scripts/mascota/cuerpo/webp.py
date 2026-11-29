import sys
from PIL import Image
W,H,q,out=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
fr=[Image.open(f'L/{i:04d}.png').convert('RGBA').resize((W,H),Image.LANCZOS) for i in range(len(__import__('glob').glob('L/*.png')))]
fr[0].save(out,save_all=True,append_images=fr[1:],duration=[42 if i%3 else 41 for i in range(len(__import__('glob').glob('L/*.png')))],loop=0,quality=q,method=5,alpha_quality=100,lossless=False,minimize_size=False)
