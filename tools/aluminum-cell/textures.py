import numpy as np,sys
from PIL import Image
from scipy import ndimage as nd
k=sys.argv[1]
def load(ps):
    a=np.load(f'cell/b_{k}_{ps}.npy').astype(np.float32);ok=a[...,3]>=0;a=a[...,:3]
    if ps=='ao':
        w=nd.gaussian_filter(ok.astype(np.float32),1.);a=np.stack([nd.gaussian_filter(np.where(ok,a[...,0],0),1.)/np.maximum(w,1e-3)]*3,-1)
    if ok.all():return a
    i=nd.distance_transform_edt(~ok,return_distances=False,return_indices=True);return a[i[0],i[1]]
srgb=lambda x:np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,1e-8)**(1/2.4)-.055)
def save(n,a):
    Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(f'cell/tex/{k}_{n}.png',compress_level=1)
save('col',srgb(load('col')))
n=load('nrm');w=n[...,2:3]<.5;print(k,'normals turned',round(float(w.mean()),4));save('nrm',np.where(w,1-n,n))
o=load('orm')
o[...,0]=np.asarray(Image.fromarray(load('ao')[...,0]).resize(o.shape[1::-1],Image.BICUBIC))
save('orm',o);print(k,'done')
