import numpy as np
from PIL import Image
from scipy import ndimage as nd
n=1024;r=np.random.default_rng(5);f=np.hypot(*np.meshgrid(np.fft.fftfreq(n)*n,np.fft.fftfreq(n)*n))
def fbm(p,lo=1,hi=512):
    a=np.where((f>=lo)&(f<=hi),1/np.maximum(f,1)**p,0);x=np.fft.ifft2(np.fft.fft2(r.normal(size=(n,n)))*a).real;return (x-x.mean())/x.std()
big=fbm(1.6,1,24);med=fbm(1.1,8,160);fin=fbm(.3,60,500);sp=lambda s,t:(nd.gaussian_filter(r.normal(size=(n,n)),s,mode='wrap')*s*3.5>t).astype(float)
pore=nd.gaussian_filter(sp(2.2,2.35)+sp(4,2.7),.8,mode='wrap').clip(0,1);grain=nd.gaussian_filter(sp(2.6,2.1),.7,mode='wrap').clip(0,1)
L=(1+.10*big+.09*med+.07*fin)[...,None];c=np.array([.40,.27,.17])*L;c=c*(1-grain[...,None]*.5)+np.array([.55,.43,.31])*L*grain[...,None]*.5;c=c*(1-.72*pore[...,None])
stain=np.clip(fbm(1.8,1,40)*.5-.3,0,1)[...,None];c=c*(1-stain*.35)
h=.35*med+.22*fin-2.4*pore+.5*grain;gx=(np.roll(h,-1,1)-np.roll(h,1,1))*.28;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*.28
N=np.stack([-gx,gy,np.ones_like(h)],-1);N/=np.linalg.norm(N,axis=-1,keepdims=True)
o=np.stack([1-.55*pore,np.clip(.9+.03*med,0,1),np.zeros((n,n))],-1);srgb=lambda x:np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,1e-8)**(1/2.4)-.055)
for k,a in(('col',srgb(c.clip(0,1))),('nrm',N*.5+.5),('orm',o)):Image.fromarray((a.clip(0,1)*255+.5).astype(np.uint8)).save(f'cell/tex/b_{k}.png')
