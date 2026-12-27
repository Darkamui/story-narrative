import bpy,bmesh,math,os,time,re,json,collections
import numpy as np
from mathutils import Vector,Matrix
from mathutils.kdtree import KDTree
T=time.time()
def mark(*a):print('MARK',round(time.time()-T,1),*a,flush=True)
D=bpy.data;S=bpy.context.scene;dg=bpy.context.evaluated_depsgraph_get()
cell=D.collections['cell'];hi=D.collections.new('hi');lo=D.collections.new('lo')
for c in(hi,lo):S.collection.children.link(c)
def grab(o):
    e=o.evaluated_get(dg);m=D.meshes.new_from_object(e,preserve_all_data_layers=True,depsgraph=dg);m.transform(o.matrix_world);return m
def vv(m):
    v=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',v);return v.reshape(-1,3)
def act(o):
    o=o if isinstance(o,list) else [o];bpy.ops.object.select_all(action='DESELECT')
    for x in o:x.select_set(True)
    bpy.context.view_layer.objects.active=o[0]
def tris(m):m.calc_loop_triangles();return len(m.loop_triangles)
def dec(o,n):
    t=tris(o.data)
    if t>n:
        md=o.modifiers.new('d','DECIMATE');md.ratio=n/t;act(o);bpy.ops.object.modifier_apply(modifier='d')
def tri(o):o.modifiers.new('t','TRIANGULATE');act(o);bpy.ops.object.modifier_apply(modifier='t')
def weld(m):
    bm=bmesh.new();bm.from_mesh(m);bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=2e-5)
    op=sum(e.is_boundary for e in bm.edges);bm.free();return op
LIM={'hardware_screw':1500,'busbars_flex':900,'hood_cover':3300,'feeders_hopper':6000,'gas_duct':4200,'hardware_jack':1100}
LOW=('shell','lining','cathode','busbars_col','busbars_drop','busbars_flex','busbars_supply','hardware_ped','hardware_flex','hardware_supply')
def SHEET(t):return 'a' if t.startswith('anodes') else 'c' if t.startswith('crust') else 'l' if t.startswith(LOW) else 'm' if t.startswith(('bath','metal')) else 'u'
W={'hood_cover':1.1,'hood_panel':1.4,'hood_joint':1.2,'feeders':1.5,'hardware':1.5,'busbars_flex':1.5,'hood_plate':2.2,'hood_door':1.3,'lining':.75,'shell_tub':.9,'gas_duct':.9,'hood_roof':.8}
types={};inst=[];g=collections.OrderedDict()
for o in cell.objects:
    if o.type!='MESH' or o.name.startswith('crust_rubble'):continue
    g.setdefault(re.sub(r'(_front|_back|_a|_b)?(\[\d+\])?$','',o.name),[]).append(o)
g=collections.OrderedDict((k,sorted(v,key=lambda o:o.name)) for k,v in g.items())
stem={}
def add(t,o,c,rot):inst.append(dict(n=o.name,t=t,p=[round(float(x),5) for x in c],r=int(rot)))
for t,os_ in g.items():
    if t in('anodes_block','anodes_yoke'):continue
    reps=[]
    for o in os_:
        m=grab(o);v=vv(m);c=(v.min(0)+v.max(0))/2;w=v-c;hit=None
        for kd,rn,tn in reps:
            if rn!=len(w):continue
            s=w[::max(1,len(w)//60)]
            for r,q in((0,1),(1,-1)):
                if max(kd.find((x*q,y*q,z))[2] for x,y,z in s)<.004:hit=(tn,r);break
            if hit:break
        if not hit:
            kd=KDTree(len(w));[kd.insert(x,i) for i,x in enumerate(w)];kd.balance()
            tn=t+(f'_{len(reps)}' if reps else '');reps.append((kd,len(w),tn));hit=(tn,0)
            m.transform(Matrix.Translation(-Vector([float(x) for x in c])))
            op=weld(m) if t!='crust_field' else 0
            q=D.objects.new('L_'+tn,m);q.location=[float(x) for x in c];lo.objects.link(q)
            types[tn]=dict(o=q,c=c,open=op,src=o.name)
        add(hit[0],o,c,hit[1])
        if t=='anodes_stem':stem[o.name.split('_stem_')[1]]=([float(x) for x in c],hit[1])
mark('types',len(types))
# cell.blend holds three worn blocks and yokes, reused over the 36 places: these slots show shapes 0, 1 and 2
V=['front[4]','front[7]','front[5]']
for part in('block','yoke'):
    for i,s in enumerate(V):
        o=D.objects[f'anodes_{part}_{s}'];m=grab(o);p=Vector(stem[s][0]);m.transform(Matrix.Translation(-p))
        h=D.objects.new(f'H_anodes_{part}_{i}',m);h.location=p;hi.objects.link(h)
        l=D.objects.new(f'L_anodes_{part}_{i}',m.copy());l.location=p;lo.objects.link(l);dec(l,4200 if part=='block' else 2800)
        types[f'anodes_{part}_{i}']=dict(o=l,c=np.array(p),open=weld(l.data),src=o.name)
    for j,(s,(c,r)) in enumerate(sorted(stem.items(),key=lambda a:(a[0][:4],a[1][0][0]))):
        i=(j*2+j//3)%3;add(f'anodes_{part}_{i}',D.objects[f'anodes_{part}_{s}'],c,r^stem[V[i]][1])
mark('anodes')
l=types['crust_field']['o'];h=D.objects.new('H_crust_field',l.data);h.location=l.location;hi.objects.link(h);l.data=l.data.copy();dec(l,90000);mark('crust',tris(l.data))
for n,d in types.items():
    if n in LIM:dec(d['o'],LIM[n])
    if n=='bath_glow':dec(d['o'],9000)
    tri(d['o'])
use={}
for o in cell.objects:
    if o.name.startswith('crust_rubble'):use.setdefault(o.data.name,[]).append(o)
rocks=[]
for i,(mn,os_) in enumerate(use.items()):
    me=D.meshes[mn];h=D.objects.new(f'H_crust_rock_{i}',me);hi.objects.link(h);h.location=(i*3.,0,-60)
    r=D.objects.new(f'L_crust_rock_{i}',me.copy());lo.objects.link(r);r.location=h.location
    dec(r,64);tri(r);types[f'crust_rock_{i}']=dict(o=r,c=np.zeros(3),open=0,src=mn)
    for o in os_:
        t,q,s=o.matrix_world.decompose();rocks.append([i,*t,q.x,q.y,q.z,q.w,*s,max(o.dimensions)/2])
np.save('cell/rocks.npy',np.array(rocks));mark('rocks',len(rocks),'shapes',len(use))
sh=collections.OrderedDict()
for n,d in types.items():d['sheet']=SHEET(n);sh.setdefault(d['sheet'],[]).append(d['o'])
def near(a,b):return (a-b).length<1e-6
for k,v in sh.items():
    if k=='m':continue
    for o in v:
        while o.data.uv_layers:o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.uv_layers.new(name='UVMap')
    act(v);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62 if k in'lu' else 70),island_margin=0,area_weight=.3)
    bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();bpy.ops.object.mode_set(mode='OBJECT')
    # whole-island scale: large faces that look down, and hidden linings, need less detail
    for o in v:
        n=o.name[2:];w=next((x for p,x in W.items() if n.startswith(p)),1.)
        bm=bmesh.new();bm.from_mesh(o.data);uv=bm.loops.layers.uv[0];seen=set()
        for f0 in bm.faces:
            if f0 in seen:continue
            st=[f0];seen.add(f0);isl=[]
            while st:
                f=st.pop();isl.append(f)
                for a in f.loops:
                    for b in a.edge.link_loops:
                        if b.face in seen:continue
                        n_a=a.link_loop_next[uv].uv;n_b=b.link_loop_next[uv].uv
                        if (near(a[uv].uv,n_b) and near(n_a,b[uv].uv)) or (near(a[uv].uv,b[uv].uv) and near(n_a,n_b)):seen.add(b.face);st.append(b.face)
            A=sum(f.calc_area() for f in isl);nz=sum(f.normal.z*f.calc_area() for f in isl)/max(A,1e-9);s=w
            if nz<-.7 and A>1.5 and not n.startswith('anodes'):s*=.25
            elif n.startswith('lining') and nz>.7 and A>3:s*=.6
            elif n=='shell_tub' and nz>.7 and A>10:s*=.5
            for f in isl:
                for a in f.loops:a[uv].uv*=s
        bm.to_mesh(o.data);bm.free()
    act(v);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True,margin_method='FRACTION',margin=.0008,shape_method='AABB');bpy.ops.object.mode_set(mode='OBJECT')
    ua=0;area=0;b=0
    for o in v:
        uv=np.empty(len(o.data.loops)*2);o.data.uv_layers[0].data.foreach_get('uv',uv);b=max(b,uv.max());t=uv.reshape(-1,3,2)
        d1=t[:,1]-t[:,0];d2=t[:,2]-t[:,0];ua+=abs(d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]).sum()/2;area+=sum(p.area for p in o.data.polygons)
    mark('uv',k,'parts',len(v),'area',round(area,1),'fill',round(ua,2),'max',round(b,3),'mm/texel@4k',round(1000*math.sqrt(area/ua)/4096,2))
cnt=collections.Counter(i['t'] for i in inst);tot=0
for n,d in types.items():
    k=tris(d['o'].data);tot+=k*cnt[n];print('T',n,d['sheet'],'x',cnt[n],'tri',k,'open',d['open'])
mark('total tris without rocks',tot)
json.dump(dict(types={n:dict(sheet=d['sheet'],open=d['open'],c=[float(x) for x in d['c']],src=d['src']) for n,d in types.items()},inst=inst),open('cell/parts.json','w'))
cell.hide_render=True;bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('cell/prep.blend'));mark('SAVED')
