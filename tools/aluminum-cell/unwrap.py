import bpy,bmesh,math,os,time,json,random
import numpy as np
T=time.time()
def mark(*a):print('MARK',round(time.time()-T,1),*a,flush=True)
D=bpy.data;lo=D.collections['lo'];J=json.load(open('cell/parts.json'))
def act(v):
    bpy.ops.object.select_all(action='DESELECT')
    for x in v:x.select_set(True)
    bpy.context.view_layer.objects.active=v[0]
def sheet(n):
    if n.startswith('lining'):return 'b'
    s=J['types'][n]['sheet'];s={'b':'l','h':'u'}.get(s,s)
    return 'h' if s=='u' and n.startswith(('hood','gas')) else s
by={}
for n in J['types']:
    s=J['types'][n]['sheet']=sheet(n);by.setdefault(s,[]).append(lo.objects['L_'+n])
rnd=random.Random(4)
for o in by['b']:      # linings: repeating texture, 1 m a tile, each brick shifted and shaded a little differently
    bm=bmesh.new();bm.from_mesh(o.data);uv=bm.loops.layers.uv[0]
    cl=bm.loops.layers.float_color.get('Col') or bm.loops.layers.float_color.new('Col');seen=set();nb=0
    for f0 in bm.faces:
        if f0 in seen:continue
        nb+=1;st=[f0];seen.add(f0);du,dv,g=rnd.random(),rnd.random(),rnd.gauss(.93,.09);g=min(1,max(.68,g));w=rnd.uniform(-.025,.025)
        while st:
            f=st.pop();n=f.normal;a=max(range(3),key=lambda i:abs(n[i]))
            for l in f.loops:
                c=l.vert.co;p=(c.y,c.z) if a==0 else (c.x,c.z) if a==1 else (c.x,c.y)
                l[uv].uv=(p[0]+du,p[1]+dv);l[cl]=(min(1,g+w),g,max(0,g-w),1)
                for x in l.vert.link_faces:
                    if x not in seen:seen.add(x);st.append(x)
    bm.to_mesh(o.data);bm.free();o.data.color_attributes.active_color_name='Col';mark('tiles',o.name,'pieces',nb)
# crust top: one flat projection in two strips, so there are no seams across the open surface
o=lo.objects['L_crust_field'];bm=bmesh.new();bm.from_mesh(o.data);uv=bm.loops.layers.uv[0];k=0
from mathutils.bvhtree import BVHTree
from mathutils import Vector
bv=BVHTree.FromBMesh(bm);UP=Vector((0,0,1));topf=set()
for f in bm.faces:
    if f.normal.z>.03 and bv.ray_cast(f.calc_center_median()+f.normal*.0005+UP*.0005,UP)[0] is None:
        topf.add(f.index)
        k+=1;s=f.calc_center_median().x>0
        for l in f.loops:l[uv].uv=(l.vert.co.x-(8.1 if s else 0)+30,l.vert.co.y+(4.6 if s else 0)+30)
        f.select=False
    else:f.select=True
bm.to_mesh(o.data);bm.free();mark('crust top faces',k,'of',len(o.data.polygons))
sel=[p.index for p in o.data.polygons if p.index not in topf]
def uarr(o):
    a=np.empty(len(o.data.loops)*2);o.data.uv_layers[0].data.foreach_get('uv',a);return a.reshape(-1,2)
def ua(t):d1=t[:,1]-t[:,0];d2=t[:,2]-t[:,0];return np.abs(d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0])/2
a=uarr(o);t=a.reshape(-1,3,2);m=np.zeros(len(t),bool);m[sel]=True;ar=np.array([p.area for p in o.data.polygons])
H=9.3;x=t[~m]-30;x[...,0]=(x[...,0]+8.1)/H+.01;x[...,1]=(x[...,1]+2.35)/H;mark('crust strip',x.min((0,1)).round(3),x.max((0,1)).round(3));t[~m]=x
o.data.uv_layers[0].data.foreach_set('uv',t.ravel())
# steep and hidden faces go in seven small squares beside the strips
cx=np.array([p.center.x for p in o.data.polygons]);grp=np.where(m,np.clip(((cx+8)/16*6).astype(int),0,5),-1);X0=x[...,0].max()+.004;SQ=min(1-X0-.002,1/7-.002)
def pack(v):act(v);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(rotate=True,margin_method='FRACTION',margin=.004,shape_method='AABB');bpy.ops.object.mode_set(mode='OBJECT')
t=uarr(o).reshape(-1,3,2);tv=np.array([l.vertex_index for l in o.data.loops]).reshape(-1,3);co=np.array([v.co for v in o.data.vertices])
for q in range(6):
    g=np.nonzero(grp==q)[0];us,iv=np.unique(tv[g],return_inverse=True);me=D.meshes.new('tmp');me.from_pydata(co[us].tolist(),[],iv.reshape(-1,3).tolist());me.uv_layers.new(name='UVMap');tmp=D.objects.new('tmp',me);bpy.context.scene.collection.objects.link(tmp)
    act([tmp]);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(80),island_margin=0);bpy.ops.object.mode_set(mode='OBJECT');pack([tmp])
    t[g]=uarr(tmp).reshape(-1,3,2)*SQ+np.array([X0,q/7+.001]);D.objects.remove(tmp)
o.data.uv_layers[0].data.foreach_set('uv',t.ravel())
rk=[r for r in by['c'] if 'rock' in r.name]
for r in rk:
    t=uarr(r)*(.55/max(r.dimensions));r.data.uv_layers[0].data.foreach_set('uv',t.ravel())
    for p in r.data.polygons:p.select=True
act(rk);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.object.mode_set(mode='OBJECT');pack(rk)
for r in rk:t=uarr(r)*SQ+np.array([X0,6/7+.001]);r.data.uv_layers[0].data.foreach_set('uv',t.ravel())
for k in('u','h','l','c'):
    v=by[k]
    if k!='c':act(v);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT')
    if k!='c':bpy.ops.uv.pack_islands(rotate=k!='c',margin_method='FRACTION',margin=.0007 if k!='c' else .0012,shape_method='CONCAVE' if k!='c' else 'AABB');bpy.ops.object.mode_set(mode='OBJECT')
    A=0;Z=0;b=0
    for o in v:x=uarr(o);b=max(b,x.max());A+=ua(x.reshape(-1,3,2)).sum();Z+=sum(p.area for p in o.data.polygons)
    mark('uv',k,'parts',len(v),'area',round(Z,1),'fill',round(A,2),'max',round(b,3),'mm/texel@4k',round(1000*math.sqrt(Z/A)/4096,2))
    for n in('hood_panel','shell_tub','feeders_hopper','frame_beam','crust_field','crust_rock_0','shell_cradle'):
        for o in v:
            if o.name=='L_'+n:print('MARK    ',n,round(1000*math.sqrt(sum(p.area for p in o.data.polygons)/ua(uarr(o).reshape(-1,3,2)).sum())/4096,2))
json.dump(J,open('cell/parts2.json','w'))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('cell/low.blend'));mark('SAVED')
