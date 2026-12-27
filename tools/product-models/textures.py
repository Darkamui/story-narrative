# python textures.py <work dir> <sheet>      fills the gaps between pieces and writes the three pictures of a sheet
import numpy as np, sys
from PIL import Image
from scipy import ndimage as nd
W, k = sys.argv[1:3]; Image.MAX_IMAGE_PIXELS = None
def load(ps):
    a = np.load(f'{W}/b_{k}_{ps}.npy').astype(np.float32); ok = a[..., 3] >= 0; a = a[..., :3]
    if ps == 'ao':
        w = nd.gaussian_filter(ok.astype(np.float32), 1.2); a = np.stack([nd.gaussian_filter(np.where(ok, a[..., 0], 0), 1.2) / np.maximum(w, 1e-3)] * 3, -1)
    i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); return a[i[0], i[1]]
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-8) ** (1 / 2.4) - .055)
def save(n, a, plain):
    r = round(len(a) * .0045); a[:r, -r:] = plain          # the plain texel for faces coloured at their corners
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{W}/{k}_{n}.png', compress_level=1)
save('col', srgb(load('col')), 1)
n = load('nrm'); w = n[..., 2:3] < .5; print(k, 'normals turned', round(float(w.mean()), 4)); save('nrm', np.where(w, 1 - n, n), (.5, .5, 1))
o = load('orm'); o[..., 0] = load('ao')[..., 0]; save('orm', o, 1); print(k, 'done')
