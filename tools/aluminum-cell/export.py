# part shapes -> geo.glb (one node per shape, centred on its own origin), placements -> layout.json, ambient visibility -> vis.bin
import bpy,os,json,time,re,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
T=time.time();D=bpy.data;lo=D.collections['lo'];J=json.load(open('cell/parts2.json'))
def mat(n):return D.materials.get('web_'+n) or D.materials.new('web_'+n)
# occlusion volume of the assembled cell (Blender axes); the viewer fades it wherever a part has moved
vs=[];fs=[];b0=0;area={}
def add(me,c,r):
    global b0
    q=-1 if r else 1;v=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',v);v=v.reshape(-1,3)*[q,q,1]+c
    vs.append(v);f=np.empty(len(me.polygons)*3,np.int64);me.polygons.foreach_get('vertices',f);fs.append(f.reshape(-1,3)+b0);b0+=len(v)
for i in J['inst']:
    if i['t'] in('bath_pool','bath_glow','metal_pad'):continue
    add(lo.objects['L_'+i['t']].data,i['p'],i['r'])
bv=BVHTree.FromPolygons(np.concatenate(vs).tolist(),np.concatenate(fs).tolist());print('MARK tree',b0,round(time.time()-T,1),flush=True)
lob=np.array([-9.,-4.2,-.7]);hib=np.array([9.,4.2,5.5]);N=(90,42,31)
rng=np.random.default_rng(3);n=26;i=np.arange(n)+.5;ph=np.arccos(1-2*i/n);th=np.pi*(1+5**.5)*i;dirs=[Vector(d) for d in np.stack([np.cos(th)*np.sin(ph),np.sin(th)*np.sin(ph),np.cos(ph)],1)]
wt=np.array([max(.15,.45+.55*d.z) for d in dirs]);out=np.zeros(N[::-1],np.uint8);sz=(hib-lob)/N;RC=bv.ray_cast
for z in range(N[2]):
    for y in range(N[1]):
        for x in range(N[0]):
            p=Vector(lob+sz*(np.array([x,y,z])+.5));s=0
            for d,w in zip(dirs,wt):
                h=RC(p,d,2.6)
                if h[0] is None:s+=w
                elif h[1].dot(d)>0:s+=-.0   # ray started inside a solid
                else:s+=w*min(1,h[3]/2.6)**1.5*.8
            out[z,y,x]=int(255*min(1,s/wt.sum()))
out.tofile('cell/vis.bin');print('MARK volume',N,'mean',out.mean().round(1),round(time.time()-T,1),flush=True)
# rocks: which anode footprint a stone lies on, so it rises with that anode
R=np.load('cell/rocks.npy');blk=[i for i in J['inst'] if i['t'].startswith('anodes_block')]
bx=np.array([[*lo.objects['L_'+i['t']].dimensions[:2]] for i in blk])/2;pc=np.array([i['p'][:2] for i in blk]);own=np.full(len(R),-1)
for j in range(len(blk)):
    # block centre in the shape's own axes can sit off the stem line
    me=lo.objects['L_'+blk[j]['t']].data;v=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',v);v=v.reshape(-1,3);c=(v.min(0)+v.max(0))/2*(-1 if blk[j]['r'] else 1)
    q=np.abs(R[:,1:3]-pc[j]-c[:2]);own[(q[:,0]<bx[j,0]-.02)&(q[:,1]<bx[j,1]-.02)&(R[:,3]>1.4)]=j
print('MARK stones on anodes',int((own>=0).sum()),'on crust',int(((own<0)&(R[:,3]>1.1)).sum()),'below',int((R[:,3]<=1.1).sum()))
names=[re.sub(r'^anodes_block_','',b['n']) for b in blk]
json.dump(dict(types=J['types'],inst=J['inst'],rocks=[[int(r[0]),*[round(float(x),4) for x in r[1:12]],names[o] if o>=0 else ''] for r,o in zip(R,own)],vis=dict(lo=lob.tolist(),hi=hib.tolist(),n=N)),open('cell/layout.json','w'))
exp=[]
for n,d in J['types'].items():
    o=lo.objects['L_'+n];o.name=n;o.location=(0,0,0);o.data.materials.clear();o.data.materials.append(mat(d['sheet']))
    for p in o.data.polygons:p.material_index=0
    if d['sheet']!='b':
        while o.data.color_attributes:o.data.color_attributes.remove(o.data.color_attributes[0])
    if d['sheet']=='m' and not o.data.uv_layers:o.data.uv_layers.new(name='UVMap')
    exp.append(o)
bpy.ops.object.select_all(action='DESELECT')
for o in exp:o.select_set(True)
bpy.context.view_layer.objects.active=exp[0]
bpy.ops.export_scene.gltf(filepath=os.path.abspath('cell/geo.glb'),use_selection=True,export_tangents=True,export_yup=True,export_animations=False,export_materials='EXPORT',export_vertex_color='ACTIVE');print('MARK exported',len(exp),round(time.time()-T,1))
