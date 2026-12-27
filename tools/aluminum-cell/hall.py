# blender -b cell.blend -P hall.py : the hall around the cell -> hall.hdr (lighting), hall_8.npy (background) and hall.bin (distances)
import bpy,bmesh,math,os,numpy as np
from mathutils import Matrix
D=bpy.data;S=bpy.context.scene;vl=bpy.context.view_layer
vl.layer_collection.children['cell'].exclude=True;room=D.collections['room'];os.makedirs('hall',exist_ok=True)
p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
for x in p.devices:x.use=x.type=='OPTIX'
S.render.engine='CYCLES';S.cycles.device='GPU';S.render.resolution_percentage=100
# the hall duct has a gap where the cell's own duct would join it
bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=False,segments=48,radius1=.45,radius2=.45,depth=6.1,matrix=Matrix.Translation((7.29,0,4.18))@Matrix.Rotation(math.pi/2,4,'X'))
me=D.meshes.new('fill');bm.to_mesh(me);bm.free();me.materials.append(D.materials['galv']);me.shade_smooth();fill=D.objects.new('fill',me);room.objects.link(fill)
c=D.objects.new('c',D.cameras.new('c'));S.collection.objects.link(c);S.camera=c;c.data.type='PANO';c.data.panorama_type='EQUIRECTANGULAR';c.location=(2.13,0,1.6);c.rotation_euler=(math.pi/2,0,-math.pi/2)
def shoot(name,w,h,depth):
    S.render.resolution_x,S.render.resolution_y=w,h;S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_depth=depth
    S.render.filepath=os.path.abspath(f'hall/{name}.exr');bpy.ops.render.render(write_still=True)
    i=D.images.load(S.render.filepath);i.colorspace_settings.name='Non-Color';b=np.empty(w*h*4,np.float32);i.pixels.foreach_get(b);return b.reshape(h,w,4)  # bottom row first
def rgbe(a,p):
    h,w,_=a.shape;m=a.max(-1);e=np.where(m>1e-32,np.ceil(np.log2(np.maximum(m,1e-32))),-128);s=np.where(m>1e-32,256/2.0**e,0)
    o=np.zeros((h,w,4),np.uint8);o[...,:3]=np.clip(a*s[...,None],0,255);o[...,3]=np.where(m>1e-32,e+128,0)
    open(p,'wb').write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n'%(h,w)+o.tobytes())
srgb=lambda x:np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,1e-8)**(1/2.4)-.055)
S.cycles.samples=96;S.cycles.use_denoising=True
a=shoot('pano',4096,2048,'16')[::-1,:,:3]
np.save('hall/hall_8.npy',(np.clip(srgb(a/3),0,1)*255+.5).astype(np.uint8));rgbe(a.reshape(512,4,1024,4,3).mean((1,3)),'hall/hall.hdr');print('MARK light max',a.max(),'mean',a.mean())
# distances: every surface shows the length of the ray that reached it. The other cells are left out, because their
# outlines would stretch when the camera moves; their picture falls on the floor and walls behind them.
room.objects.unlink(fill)
for o in [o for o in room.objects if o.instance_type=='COLLECTION']:room.objects.unlink(o)
m=D.materials.new('dist');m.use_nodes=True;n=m.node_tree;n.nodes.clear();l=n.nodes.new('ShaderNodeLightPath');e=n.nodes.new('ShaderNodeEmission');o=n.nodes.new('ShaderNodeOutputMaterial')
n.links.new(l.outputs['Ray Length'],e.inputs[1]);n.links.new(e.outputs[0],o.inputs[0]);vl.material_override=m;S.world=None
C=S.cycles;C.samples=1;C.use_denoising=False;C.max_bounces=0;C.pixel_filter_type='BOX';C.filter_width=.01;C.sample_clamp_direct=0;C.sample_clamp_indirect=0
a=shoot('depth',1536,768,'32')[...,0].copy();miss=(a<=.01).mean();a[a<=.01]=60
a=a[np.minimum(np.arange(385)*2,767)][:,np.arange(769)*2%1536]
np.clip(a*250,0,65535).astype('<u2').tofile('hall/hall.bin');print('MARK distances',a.min(),np.median(a),a.max(),'missed',round(float(miss),3))
