import bpy,bmesh,sys,math,os,random
import numpy as np
from mathutils import Vector,Matrix
random.seed(4);rng=np.random.default_rng(4)
D=bpy.data;S=bpy.context.scene;root=S.collection
cell=D.collections.new('cell');root.children.link(cell)
for o in list(D.objects):
    if o.type=='MESH':
        for c in list(o.users_collection):c.objects.unlink(o)
        cell.objects.link(o)
# ---------- noise
P=np.concatenate([rng.permutation(256)]*3)
G=rng.normal(size=(256,3));G/=np.linalg.norm(G,axis=1)[:,None]
def perlin(p):
    i=np.floor(p).astype(int);f=p-i;i&=255;u=f*f*f*(f*(f*6-15)+10);r=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1):
                h=P[P[P[i[:,0]+a]+i[:,1]+b]+i[:,2]+c]
                r=r+np.einsum('ij,ij->i',G[h],f-np.array([a,b,c]))*(u[:,0] if a else 1-u[:,0])*(u[:,1] if b else 1-u[:,1])*(u[:,2] if c else 1-u[:,2])
    return r
from concurrent.futures import ThreadPoolExecutor
import time
T0=time.time()
def mark(m):print('MARK',round(time.time()-T0,1),m,flush=True)
EX=ThreadPoolExecutor(8)
def fbm(p,s,o=4):
    if len(p)>20000:return np.concatenate(list(EX.map(lambda q:fbm(q,s,o),np.array_split(p,max(8,len(p)//15000)))))
    r=0;a=1
    for _ in range(o):r=r+a*perlin(p*s+17.3);s*=2.03;a*=.5
    return r
mark('mesh helpers')
# ---------- mesh helpers
def add(name,bm,col=cell):
    me=D.meshes.new(name);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();o=D.objects.new(name,me);col.objects.link(o);return o
def box(bm,lo,hi):
    r=bmesh.ops.create_cube(bm,size=1)['verts']
    for v in r:v.co=Vector([lo[i]+(v.co[i]+.5)*(hi[i]-lo[i]) for i in range(3)])
def cyl(bm,c,r,L,axis='Y',n=24):
    R={'Y':Matrix.Rotation(math.pi/2,4,'X'),'Z':Matrix.Identity(4),'X':Matrix.Rotation(math.pi/2,4,'Y')}[axis]
    bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r,depth=L,matrix=Matrix.Translation(c)@R)
def strip(bm,prof,x0,x1):
    a=[bm.verts.new((x0,y,z)) for z,y in prof];b=[bm.verts.new((x1,y,z)) for z,y in prof];n=len(prof)
    for i in range(n):bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    bm.faces.new(a);bm.faces.new(b)
def mirror(bm,s):
    if s<0:
        for v in bm.verts:v.co.y*=-1
mark('FIX 1 clamps that grip stem an')
# ---------- FIX 1 clamps that grip stem and beam
for o in [o for o in D.objects if o.name.startswith('anodes_clamp')]:D.objects.remove(o)
for k in range(18):
    cx=-7.225+.85*k
    for s,side in((1,'back'),(-1,'front')):
        bm=bmesh.new()
        for q in(-1,1):
            a,b=sorted((cx+q*.077,cx+q*.122));box(bm,(a,.83,2.17),(b,1.125,2.33))
            a,b=sorted((cx+q*.122,cx+q*.185));box(bm,(a,1.095,2.17),(b,1.125,2.33))
            for z in(2.21,2.29):cyl(bm,(cx+q*.155,1.083,z),.017,.026,n=6)
        box(bm,(cx-.122,.79,2.185),(cx+.122,.84,2.315))
        box(bm,(cx-.068,.93,2.19),(cx+.068,.975,2.31))
        cyl(bm,(cx,.83,2.25),.022,.22);cyl(bm,(cx,.77,2.25),.04,.04,n=6);cyl(bm,(cx,.715,2.25),.026,.03,n=6)
        mirror(bm,s);add(f'anodes_clamp_{side}[{k}]',bm)
mark('FIX 2 hood joints')
# ---------- FIX 2 hood joints
prof=[(1.53,2.428),(1.571,2.422),(1.616,2.413),(1.661,2.4),(1.704,2.385),(1.746,2.367),(1.787,2.346),(1.826,2.322),(1.864,2.296),(1.9,2.267),(1.934,2.236),(1.965,2.203),(1.994,2.168),(2.022,2.13),(2.046,2.092),(2.068,2.051),(2.086,2.009)]
def off(d):
    c=np.array([1.35,1.75]);return [tuple(np.array(p)+(np.array(p)-c)/np.linalg.norm(np.array(p)-c)*d) for p in prof]
for s,side in((1,'back'),(-1,'front')):
    for k in range(15):
        x=-6.4+k*.9143;bm=bmesh.new();strip(bm,off(.001)+off(.006)[::-1],x-.035,x+.035);mirror(bm,s);add(f'hood_joint_{side}[{k}]',bm)
    bm=bmesh.new();strip(bm,[(2.17,1.927),(2.17,1.935),(2.125,1.94),(2.09,2.04),(2.082,2.036),(2.115,1.927)],-6.39,6.39);mirror(bm,s);add(f'hood_wiper_{side}',bm)
    # deck plate over the exposed brick edge
    for k in range(8):
        a=-8.0+k*2;bm=bmesh.new();box(bm,(a+.004,2.10,1.4945),(a+1.996,2.306,1.512));mirror(bm,s);add(f'shell_deck_{side}[{k}]',bm)
mark('FIX 3 risers clear of own coll')
# ---------- FIX 3 risers clear of own collector and tied to the supply bar
for o in D.objects:
    if o.name.startswith(('busbars_riser','busbars_arm')):
        M=o.matrix_world.copy();I=M.inverted();arm=o.name.startswith('busbars_arm')
        o.data=o.data.copy()
        for v in o.data.vertices:
            w=M@v.co
            if not arm or w.y>2.8:w.y+=.104 if arm else .10;v.co=I@w
bm=bmesh.new()
for j in range(4):box(bm,(-7.6,3.5992+j*.056,-.26),(7.6,3.5992+j*.056+.052,.03))
add('busbars_supply',bm)
bm=bmesh.new();bi=bmesh.new()
for k in range(9):
    x=-7.2+1.8*k;box(bm,(x-.09,3.574,-.45),(x+.09,3.854,-.32));box(bi,(x-.07,3.6005,-.32),(x+.07,3.834,-.26))
add('hardware_supply_foot',bm);add('hardware_supply_insulator',bi)
bm=bmesh.new()
for c in(-4.235,-1.925,1.925,4.235):
    for i in range(4):
        for z in(-.18,-.04):cyl(bm,(c-.3+.2*i,3.836,z),.026,.03,n=6);cyl(bm,(c-.3+.2*i,3.824,z),.038,.006)
add('hardware_supply_bolts',bm)
mark('FIX 4 clearances, seats, seals')
# ---------- FIX 4 clearances for anode travel, seats for loose parts, seals
LIFT=.15
def mv(pre,fn):
    for o in list(cell.objects):
        if o.name.startswith(pre):
            M=o.matrix_world.copy();I=M.inverted();o.data=o.data.copy()
            for v in o.data.vertices:
                w=M@v.co;fn(w);v.co=I@w
def up(z0,d=LIFT):
    def f(w):
        if w.z>z0:w.z+=d
    return f
mv(('frame_girder','frame_rail','feeders_hopper','feeders_breaker','feeders_air'),up(-9))
mv('frame_column',up(2.2));mv('feeders_chute',up(2.6));mv('feeders_chisel',up(2.0))
def scr(w):w.z=2.492+(w.z-2.48)/.269*(2.749+LIFT-2.492)
mv('hardware_screw',scr)
mv(('hardware_jack','hardware_shaft'),up(-9,.012))
def wall_open(w):
    if abs(w.x)<6.60:
        if abs(abs(w.y)-.70)<.003 and w.z>2.1:w.y=math.copysign(.62,w.y)
        if abs(w.z-2.76)<.003:w.z=2.92
        if abs(w.z-2.42)<.003 and abs(w.y)>1.2:w.z=2.57
mv('hood_end',wall_open)
def ledge(w):
    if 7.3<abs(w.x)<7.90:w.x=math.copysign(min(abs(w.x)+.065,7.90),w.x)
    if 1.6<abs(w.y)<2.12 and abs(w.y)<2.12:w.y=math.copysign(min(abs(w.y)+.045,2.12),w.y)
mv('lining_ledge',ledge)
def door(w):w.x-=math.copysign(.004,w.x)
mv('hood_door',door)
JX=[-5.39,-3.08,-.77,.77,3.08,5.39]
for s,side in((1,'back'),(-1,'front')):
    for k,x in enumerate(JX):
        bm=bmesh.new();box(bm,(x-.20,1.325,2.4004),(x+.20,1.725,2.4125));mirror(bm,s);add(f'hardware_isolator_{side}[{k}]',bm)
        bm=bmesh.new();cyl(bm,(x-.165,1.525,2.602),.021,.17,'X');cyl(bm,(x+.165,1.525,2.602),.021,.17,'X');mirror(bm,s);add(f'hardware_stub_{side}[{k}]',bm)
        bm=bmesh.new();cyl(bm,(x,1.525,2.852),.062,.05,'Z',6);box(bm,(x-.10,1.425,2.877),(x+.10,1.625,2.899));mirror(bm,s);add(f'hardware_nut_{side}[{k}]',bm)
    for k in range(1,16):
        a=-7.225+.85*k
        bm=bmesh.new();box(bm,(a+.082,.925,2.1255),(a+.768,1.1245,2.1335));box(bm,(a+.20,1.117,2.1335),(a+.65,1.1245,2.165));mirror(bm,s);add(f'hood_seal_{side}[{k}]',bm)
        if k%2:
            bm=bmesh.new();box(bm,(a+.385,.90,2.088),(a+.465,1.175,2.0995));mirror(bm,s);add(f'hood_bracket_{side}[{k//2}]',bm)
    for k in range(20):
        c=-7.315+.77*k;bm=bmesh.new()
        for q in((c-.085,.262,c-.0505,.505),(c+.0505,.262,c+.085,.505),(c-.0505,.246,c+.0505,.2805)):box(bm,(q[0],2.545,q[1]),(q[2],2.572,q[3]))
        mirror(bm,s);add(f'shell_seal_{side}[{k}]',bm)
    # collector ends turn down into the floor trench
    bm=bmesh.new()
    for e in(-1,1):
        a,b=sorted((e*7.6805,e*7.90));box(bm,(a,3.067,-.45),(b,3.263,.508))
        a,b=sorted((e*7.62,e*7.96));box(bm,(a,3.00,-.45),(b,3.33,-.435))
    mirror(bm,s);add(f'busbars_drop_{side}',bm)
bm=bmesh.new()
for e in(-1,1):
    for j in range(4):a,b=sorted((e*7.6005,e*7.82));box(bm,(a,3.5992+j*.056,-.45),(b,3.5992+j*.056+.052,.03))
    a,b=sorted((e*7.54,e*7.88));box(bm,(a,3.544,-.45),(b,3.874,-.435))
add('busbars_supply_drop',bm)
mark('anodes: worn, chipped carbon')
# ---------- anodes: worn, chipped carbon
S.frame_set(1);dg=bpy.context.evaluated_depsgraph_get()
def get(me,a):
    r=np.empty(len(me.vertices)*3,dtype=np.float32);me.vertices.foreach_get(a,r);return r.reshape(-1,3).astype(float)
blk=[o for o in D.objects if o.name.startswith(('anodes_block','anodes_yoke'))]
for o in blk:
    m=o.modifiers.new('r','REMESH');m.mode='VOXEL';yk=o.name.startswith('anodes_yoke');m.voxel_size=(.007 if yk else .011)/o.matrix_world.to_scale()[0]
    if yk:sm=o.modifiers.new('sm','SMOOTH');sm.factor=.5;sm.iterations=4
dg.update();new=[(o,D.meshes.new_from_object(o.evaluated_get(dg))) for o in blk]
for o,me in new:
    o.modifiers.clear();o.data=me;p=get(me,'co');n=get(me,'normal');M=np.array(o.matrix_world);w=p@M[:3,:3].T+M[:3,3]
    if o.name.startswith('anodes_yoke'):
        pt=np.clip(fbm(w,22,4)-.12,0,1);e=fbm(w,7,3)*.004+fbm(w,34,4)*.0034-pt*.010
        p=p+n*(e/np.linalg.norm(M[:3,0]))[:,None];me.vertices.foreach_set('co',p.astype(np.float32).ravel());me.shade_smooth();me.update();continue
    e=fbm(w,3,3)*.014+fbm(w,14,4)*.010
    ch=np.clip(fbm(w,6,3)-.16,0,1)*.16
    lo=w.min(0);hi=w.max(0)
    edge=np.sort(np.stack([np.minimum(w[:,0]-lo[0],hi[0]-w[:,0]),np.minimum(w[:,1]-lo[1],hi[1]-w[:,1]),1.55-w[:,2]],1).clip(0),axis=1)[:,1]
    e-=ch*np.exp(-edge/.05)*1.6
    R=np.linalg.norm(M[:3,0]);side=np.minimum(np.minimum(w[:,0]-lo[0],hi[0]-w[:,0]),np.minimum(w[:,1]-lo[1],hi[1]-w[:,1]));e-=.013*(side<.05);e=np.where((side>=.12)&(np.abs(n[:,2])<.8),.006,e);p=p+n*(e/R)[:,None];me.vertices.foreach_set('co',p.astype(np.float32).ravel());me.shade_smooth();me.update()
mark('crust: one continuous broken f')
# ---------- crust: one continuous broken field with alumina drifts
st=.008;X=np.arange(-7.84,7.84,st);Y=np.arange(-2.14,2.14,st);gx,gy=np.meshgrid(X,Y,indexing='ij');x=gx.ravel();y=gy.ravel();p=np.stack([x,y,0*x],1)
low=fbm(p,1.7,3);mid=fbm(p,9,4);fine=fbm(p,45,3);rid=1-np.abs(fbm(p,11,4))*2.2
ay=np.abs(y);k=np.round((x+7.225)/.85).clip(0,17);dx=np.abs(x-(-7.225+.85*k))
inx=.40-dx;iny=np.minimum(ay-.2,1.9-ay);ins=np.minimum(inx,iny)
lump=np.clip(fbm(p,5.5,2),-.1,.5)
z=1.405+low*.06+mid*.05+rid*.03+fine*.012+lump*.10
z+=np.clip((ay-1.93)/.15,0,1)*.10
top=1.532+low*.055+mid*.022+fine*.006
top+=np.clip(1-ins/.35,0,1)*.012
z=np.where(ins>.05,1.33,z)
gapc=np.abs(dx-.425) # distance to the joint between neighbours
sel=np.sin(np.round((x+7.225)/.85-.5)*12.9898+(y>0)*4.1)
wid=(.012+.075*np.clip(fbm(p,3.2,3)+.15*sel+.05,0,.5))*(np.clip(fbm(p,2.1,2)+.28*sel+.12,-1,1)>0)
hole=(gapc+mid*.012<wid)&(ay>.28)&(ay<1.97)
hole|=(np.abs(ay-1.925+mid*.03)<.05*np.clip(fbm(p,1.3,2)+.25*sel-.04,0,.6))
for c in(-5.94,-2.97,0,2.97,5.94):
    r=np.hypot(x-c,y);z-=np.exp(-(r/.16)**2)*.08;hole|=r+mid*.05+fine*.01<.095
near_h=hole.reshape(gx.shape)
hot=near_h.astype(float)
for _ in range(14):
    q=np.pad(hot,1,mode='edge');hot=np.maximum(hot,(q[:-2,1:-1]+q[2:,1:-1]+q[1:-1,:-2]+q[1:-1,2:])/4)
z-=hot.ravel()*.035
nx,ny=gx.shape;idx=np.arange(nx*ny).reshape(nx,ny)
q=np.stack([idx[:-1,:-1],idx[1:,:-1],idx[1:,1:],idx[:-1,1:]],-1).reshape(-1,4);q=q[~hole[q].any(1)].astype(np.int32)
me=D.meshes.new('crust_field');me.vertices.add(nx*ny);me.vertices.foreach_set('co',np.stack([x,y,z],1).astype(np.float32).ravel())
me.loops.add(q.size);me.loops.foreach_set('vertex_index',q.ravel());me.polygons.add(len(q));me.polygons.foreach_set('loop_start',np.arange(0,q.size,4,dtype=np.int32))
at=me.attributes.new('hot','FLOAT','POINT');at.data.foreach_set('value',hot.ravel().astype(np.float32));me.update(calc_edges=True);me.validate();me.shade_smooth()
cr=D.objects.new('crust_field',me);cell.objects.link(cr)
md=cr.modifiers.new('s','SOLIDIFY');md.thickness=.09;md.offset=-1
# molten bath showing just under the broken crust
hs=hole.reshape(gx.shape).copy()
for _ in range(5):hs[1:-1,1:-1]|=hs[2:,1:-1]|hs[:-2,1:-1]|hs[1:-1,2:]|hs[1:-1,:-2]
qa=np.stack([idx[:-1,:-1],idx[1:,:-1],idx[1:,1:],idx[:-1,1:]],-1).reshape(-1,4);qa=qa[hs.ravel()[qa].all(1)].astype(np.int32)
u,inv=np.unique(qa,return_inverse=True);bv=np.stack([x[u],y[u],np.full(len(u),1.345)+mid[u]*.02],1)
gm=D.meshes.new('bath_glow');gm.vertices.add(len(u));gm.vertices.foreach_set('co',bv.astype(np.float32).ravel());gm.loops.add(qa.size);gm.loops.foreach_set('vertex_index',inv.ravel().astype(np.int32));gm.polygons.add(len(qa));gm.polygons.foreach_set('loop_start',np.arange(0,qa.size,4,dtype=np.int32));gm.update(calc_edges=True);gm.shade_smooth()
cell.objects.link(D.objects.new('bath_glow',gm))
for n in('crust_cover','crust_frozen'):D.objects.remove(D.objects[n])
# rubble
rock=[]
for i in range(9):
    bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=4,radius=1);sc=rng.uniform(.6,1.2,3)
    for v in bm.verts:
        c=np.array(v.co)[None]+i*9+20
        v.co=Vector(np.array(v.co)*sc*(1+.55*fbm(c,1.1,1)[0]+.28*fbm(c,3,3)[0]))
    for f in [Vector(rng.normal(size=3)).normalized() for _ in range(6)]:
        for v in bm.verts:
            d=v.co.dot(f)-.62
            if d>0:v.co-=f*d*.9
    o=add(f'rock{i}',bm);rock.append(o.data);D.objects.remove(o)
def rubble(n,fx,fy,smin,smax,fz):
    for i in range(n):
        X_=fx();Y_=fy();r=smin*(smax/smin)**(random.random()**2.4);zz=fz(X_,Y_)
        if zz is None:continue
        o=D.objects.new('crust_rubble',random.choice(rock));o.location=(X_,Y_,zz+r*.35);o.rotation_euler=[random.uniform(0,6.28) for _ in range(3)];o.scale=(r,)*3;cell.objects.link(o)
Z=z.reshape(nx,ny)
def field(a,b):
    i=int((a+7.84)/st);j=int((b+2.14)/st)
    return None if not(0<=i<nx and 0<=j<ny) or near_h[i,j] else Z[i,j]
def field2(a,b):
    f=field(a,b)
    if f is None:return None
    d=abs((a+7.225)-.85*round((a+7.225)/.85))
    return max(f,1.545) if d<.385 else f
sg=lambda:random.choice((-1,1))
rubble(3800,lambda:random.uniform(-7.7,7.7),lambda:sg()*random.uniform(1.88,2.14),.005,.052,field)
rubble(900,lambda:random.uniform(-7.7,7.7),lambda:random.uniform(-.2,.2),.007,.045,field)
rubble(1500,lambda:-7.225+.85*random.randint(0,17)+.425+random.gauss(0,.05),lambda:sg()*random.uniform(.2,1.9),.005,.028,field2)
rubble(1500,lambda:random.uniform(-7.7,7.7),lambda:sg()*(2.10+abs(random.gauss(0,.10))),.003,.030,lambda a,b:1.511 if abs(b)<2.305 else(1.519 if abs(b)<2.375 else None))
rubble(700,lambda:random.uniform(-8,8),lambda:sg()*random.uniform(2.9,4.6),.003,.016,lambda a,b:-.452)
rock and None
D.objects.new('rocks_keep',None)
mark('saving')
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('geo.blend'));print('BUILT geo')
