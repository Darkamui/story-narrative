import numpy as np
from PIL import Image
Image.fromarray(np.load('hall/hall_8.npy')).save('hall/hall.jpg', quality=86)
