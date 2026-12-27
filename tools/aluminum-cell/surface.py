import bpy,bmesh,sys,math,os,random
import numpy as np
from mathutils import Vector,Matrix
random.seed(4);rng=np.random.default_rng(4)
D=bpy.data;S=bpy.context.scene;root=S.collection
cell=D.collections['cell']
rock=sorted({o.data for o in cell.objects if o.name.startswith('crust_rubble')},key=lambda m:m.name)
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
mark('materials')
# ---------- materials
def mk(name):
    m=D.materials.get(name) or D.materials.new(name);m.use_nodes=True;m.node_tree.nodes.clear();return m
class N:
    def __init__(s,m):s.t=m.node_tree;s.m=m
    def n(s,typ,**kw):
        k=s.t.nodes.new(typ)
        for a,v in kw.items():
            if not a.startswith('i_'):setattr(k,a,v)
        for a,v in kw.items():
            if a.startswith('i_'):
                a=a[2:];key=int(a) if a.isdigit() else a.replace('_',' ')
                if isinstance(v,bpy.types.NodeSocket):s.t.links.new(v,k.inputs[key])
                else:k.inputs[key].default_value=v
        return k
    def math(s,op,a,b=0.,clamp=False):return s.n('ShaderNodeMath',operation=op,use_clamp=clamp,i_0=a,i_1=b).outputs[0]
    def noise(s,vec,scale,detail=6,rough=.6):return s.n('ShaderNodeTexNoise',i_Vector=vec,i_Scale=scale,i_Detail=detail,i_Roughness=rough).outputs[0]
    def ramp(s,v,a,b):return s.n('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP',i_0=v,i_1=a,i_2=b).outputs[0]
    def mix(s,f,a,b):
        k=s.t.nodes.new('ShaderNodeMix');k.data_type='RGBA'
        for i,v in((0,f),(6,a),(7,b)):
            if isinstance(v,bpy.types.NodeSocket):s.t.links.new(v,k.inputs[i])
            else:k.inputs[i].default_value=v if i==0 else (*v[:3],1)
        return k.outputs[2]
def surface(name,ca,cb,metal=0,r0=.5,r1=.7,rust=.0,rustc=((.16,.06,.022),(.045,.02,.012)),chip=0,chipc=(.10,.055,.035),dust=.3,dustc=(.50,.46,.40),bev=.004,bump=.25,streak=.4,dent=0,spangle=0,brush=0,soot=0,fine=120):
    m=mk(name);g=N(m);geo=g.n('ShaderNodeNewGeometry');inf=g.n('ShaderNodeObjectInfo')
    of=g.n('ShaderNodeVectorMath',operation='SCALE',i_0=(37.,11.,23.));g.t.links.new(inf.outputs['Random'],of.inputs['Scale'])
    p=g.n('ShaderNodeVectorMath',operation='ADD',i_0=geo.outputs['Position'],i_1=of.outputs[0]).outputs[0]
    big=g.noise(p,1.6);med=g.noise(p,9,8,.65);fin=g.noise(p,fine,5,.6);brk=g.noise(p,26,12,.78);wide=g.noise(p,3.7,10,.72)
    sv=g.n('ShaderNodeVectorMath',operation='MULTIPLY',i_0=p,i_1=(22.,22.,.9)).outputs[0];stk=g.noise(sv,1,5)
    ao=g.n('ShaderNodeAmbientOcclusion',samples=6,i_Distance=.10).outputs['AO'];cav=g.math('SUBTRACT',1.,ao)
    bv=g.n('ShaderNodeBevel',samples=4,i_Radius=.010).outputs[0]
    edge=g.ramp(g.math('SUBTRACT',1.,g.n('ShaderNodeVectorMath',operation='DOT_PRODUCT',i_0=bv,i_1=geo.outputs['Normal']).outputs['Value']),.01,.16)
    up=g.ramp(g.n('ShaderNodeSeparateXYZ',i_0=geo.outputs['Normal']).outputs[2],.35,.95)
    col=g.mix(g.ramp(big,.3,.7),ca,cb);col=g.mix(g.math('MULTIPLY',g.ramp(med,.35,.75),.35),col,tuple(c*.6 for c in ca))
    if spangle:sp=g.n('ShaderNodeSeparateColor',i_0=g.n('ShaderNodeTexVoronoi',i_Vector=p,i_Scale=38.).outputs[1]).outputs[0];col=g.mix(g.math('MULTIPLY',sp,spangle),col,tuple(c*.55 for c in ca))
    met=metal;rgh=g.n('ShaderNodeMapRange',i_0=med,i_1=.3,i_2=.7,i_3=r0,i_4=r1).outputs[0]
    grime=g.math('ADD',g.math('MULTIPLY',g.ramp(stk,.5,.75),streak),g.math('MULTIPLY',g.ramp(cav,.25,.9),.65),clamp=True)
    col=g.mix(grime,col,tuple(c*.28+.004 for c in ca) if not metal else (.11,.095,.08));cover=grime
    if soot:
        s_=g.math('MULTIPLY',g.ramp(g.math('ADD',g.n('ShaderNodeSeparateXYZ',i_0=geo.outputs['Position']).outputs[2],g.math('MULTIPLY',stk,.25)),2.02,2.3),soot);col=g.mix(s_,col,(.05,.042,.035));cover=g.math('MAXIMUM',cover,s_)
    if chip:
        c_=g.math('MAXIMUM',g.ramp(g.math('ADD',g.math('MULTIPLY',edge,.30),brk),.90-.12*chip,.93-.12*chip),g.ramp(g.math('ADD',g.math('MULTIPLY',brk,.75),g.math('MULTIPLY',wide,.75)),1.02-.07*chip,1.04-.07*chip));col=g.mix(c_,col,g.mix(fin,chipc,rustc[1]));rgh=g.mix(c_,rgh,(.8,.8,.8))
    if rust:
        r_=g.ramp(g.math('ADD',g.math('ADD',g.math('MULTIPLY',wide,.6),g.math('MULTIPLY',stk,.4)),g.math('MULTIPLY',cav,.12)),.72-.4*rust,.88-.4*rust);col=g.mix(r_,col,g.mix(g.ramp(g.math('ADD',g.math('MULTIPLY',brk,.55),g.math('MULTIPLY',stk,.45)),.36,.64),*rustc));rgh=g.mix(r_,rgh,(.88,.88,.88));cover=g.math('MAXIMUM',cover,r_)
    if dust:
        dm=g.math('ADD',g.math('MULTIPLY',up,g.math('ADD',.34,g.math('MULTIPLY',wide,.34))),g.math('MULTIPLY',cav,.30));d_=g.math('MULTIPLY',g.ramp(g.math('ADD',dm,g.math('MULTIPLY',g.math('SUBTRACT',g.math('ADD',g.math('MULTIPLY',fin,.6),g.math('MULTIPLY',brk,.4)),.5),.7)),.28,.78),dust,clamp=True);col=g.mix(d_,col,g.mix(fin,dustc,tuple(c*.65 for c in dustc)));rgh=g.mix(d_,rgh,(.95,.95,.95));cover=g.math('MAXIMUM',cover,d_)
    if metal:met=g.math('MULTIPLY',g.math('SUBTRACT',1.,cover),metal)
    h=g.math('ADD',g.math('MULTIPLY',med,.6),g.math('MULTIPLY',fin,.25))
    if brush:h=g.math('ADD',h,g.math('MULTIPLY',g.noise(g.n('ShaderNodeVectorMath',operation='MULTIPLY',i_0=p,i_1=(420.,420.,5.)).outputs[0],1,3),brush))
    if dent:h=g.math('ADD',h,g.math('MULTIPLY',g.noise(p,4.5,1,.3),dent))
    nb=g.n('ShaderNodeBevel',samples=4,i_Radius=bev).outputs[0]
    bn=g.n('ShaderNodeBump',i_Strength=bump,i_Distance=.006,i_Height=h,i_Normal=nb).outputs[0]
    b=g.n('ShaderNodeBsdfPrincipled',i_Base_Color=col,i_Metallic=met,i_Roughness=rgh,i_Normal=bn);g.n('ShaderNodeOutputMaterial',i_0=b.outputs[0]);return m
green=surface('green',(.042,.112,.092),(.066,.145,.120),r0=.36,r1=.62,chip=2.25,dust=.7,streak=.75)
yellow=surface('yellow',(.52,.235,.022),(.40,.17,.018),r0=.35,r1=.6,chip=2.5,dust=.6,streak=.7)
steel=surface('steel',(.050,.044,.039),(.075,.062,.050),r0=.5,r1=.75,rust=.72,dust=.6,streak=.6,bump=.45)
deck=surface('deck',(.075,.062,.05),(.10,.08,.06),r0=.6,r1=.8,rust=.8,dust=.4,dustc=(.36,.33,.29),streak=.6,bump=.7)
yoke=surface('yoke',(.050,.030,.022),(.080,.044,.030),r0=.75,r1=.92,rust=.80,rustc=((.105,.046,.024),(.028,.018,.015)),dust=.75,dustc=(.40,.33,.26),bev=.010,bump=1.6,fine=70)
alu=surface('alu',(.70,.69,.67),(.60,.59,.57),metal=1,r0=.36,r1=.58,dust=.45,streak=.30,brush=.5,bump=.16)
rod=surface('rod',(.66,.66,.65),(.56,.555,.54),metal=1,r0=.36,r1=.6,dust=.35,streak=.35,brush=.6,bump=.2,bev=.006)
hood=surface('hood',(.68,.68,.67),(.56,.56,.55),metal=1,r0=.30,r1=.5,dust=.5,streak=.38,dent=3.2,bump=.22,soot=.75)
bus=surface('bus',(.62,.60,.56),(.52,.50,.46),metal=.9,r0=.45,r1=.7,dust=.8,streak=.35,brush=.3)
galv=surface('galv',(.40,.42,.42),(.30,.32,.32),metal=.8,r0=.40,r1=.68,rust=.20,dust=.45,streak=.85,spangle=.45,dent=1.2)
grey=surface('grey',(.24,.235,.225),(.17,.165,.155),metal=.85,r0=.38,r1=.6,rust=.35,dust=.4,bev=.005)
blue=surface('blue',(.03,.10,.22),(.03,.09,.19),chip=.6,dust=.4)
copperbar=surface('cbar',(.10,.045,.025),(.15,.065,.035),r0=.7,r1=.9,rust=.8,dust=.5)
white=surface('white',(.6,.6,.57),(.55,.55,.52),dust=.4,chip=.3)
insul=surface('insul',(.30,.12,.05),(.25,.10,.045),dust=.5)
brick=surface('brick',(.30,.15,.08),(.24,.12,.07),r0=.85,r1=.95,dust=.6)
def carbon():
    m=mk('carbon');g=N(m);geo=g.n('ShaderNodeNewGeometry');p=geo.outputs['Position'];sx=g.n('ShaderNodeSeparateXYZ',i_0=p)
    big=g.noise(p,3.2);med=g.noise(p,16,8,.7);fin=g.noise(p,110,6,.7)
    pit=g.ramp(g.n('ShaderNodeTexVoronoi',i_Vector=p,i_Scale=75).outputs[0],.0,.35)
    up=g.ramp(g.n('ShaderNodeSeparateXYZ',i_0=geo.outputs['Normal']).outputs[2],.2,.9)
    col=g.mix(g.ramp(fin,.3,.7),(.010,.0095,.009),(.045,.042,.039))
    ash=g.math('MULTIPLY',g.math('ADD',g.math('MULTIPLY',up,g.ramp(g.math('ADD',g.math('ADD',g.math('MULTIPLY',big,.35),g.math('MULTIPLY',med,.2)),g.math('MULTIPLY',fin,.45)),.44,.62)),g.math('MULTIPLY',g.ramp(fin,.52,.72),.18)),.52,clamp=True)
    col=g.mix(ash,col,g.mix(fin,(.36,.33,.29),(.17,.155,.14)))
    sk=g.math('SUBTRACT',1.,g.ramp(g.math('ADD',sx.outputs[2],g.math('MULTIPLY',med,-.12)),1.33,1.40));col=g.mix(g.math('MULTIPLY',sk,.7),col,(.33,.27,.20))
    h=g.math('ADD',g.math('ADD',med,g.math('MULTIPLY',fin,.6)),g.math('MULTIPLY',pit,.5))
    bn=g.n('ShaderNodeBump',i_Strength=.8,i_Distance=.010,i_Height=h).outputs[0]
    b=g.n('ShaderNodeBsdfPrincipled',i_Base_Color=col,i_Roughness=.9,i_Normal=bn);b.inputs['Specular IOR Level'].default_value=.3;g.n('ShaderNodeOutputMaterial',i_0=b.outputs[0]);return m
def crust(name,hot):
    m=mk(name);g=N(m);p=g.n('ShaderNodeNewGeometry').outputs['Position'];big=g.noise(p,2.6);med=g.noise(p,13,8,.65);fin=g.noise(p,130,6,.7)
    col=g.mix(g.ramp(big,.35,.65),(.50,.47,.42),(.34,.30,.25));col=g.mix(g.ramp(med,.52,.72),col,(.17,.14,.115));col=g.mix(g.math('MULTIPLY',g.ramp(fin,.5,.8),.6),col,(.56,.54,.50))
    if not hot:col=g.mix(g.n('ShaderNodeObjectInfo').outputs['Random'],col,(.13,.115,.10))
    bn=g.n('ShaderNodeBump',i_Strength=.8,i_Distance=.009,i_Height=g.math('ADD',med,g.math('MULTIPLY',fin,.5))).outputs[0]
    em={}
    if hot:
        a=g.n('ShaderNodeAttribute',attribute_name='hot').outputs['Fac'];e=g.math('POWER',g.math('MULTIPLY',a,g.math('ADD',med,.42)),7.)
        col=g.mix(g.ramp(a,.15,.8),col,(.12,.07,.045));em=dict(i_Emission_Color=(1,.16,.015,1),i_Emission_Strength=g.math('MULTIPLY',e,5.))
    b=g.n('ShaderNodeBsdfPrincipled',i_Base_Color=col,i_Roughness=.93,i_Normal=bn,**em);g.n('ShaderNodeOutputMaterial',i_0=b.outputs[0]);return m
def bath():
    m=mk('bath');g=N(m);p=g.n('ShaderNodeNewGeometry').outputs['Position'];n=g.noise(p,7,5)
    e=g.n('ShaderNodeEmission',i_Color=g.mix(g.ramp(n,.35,.65),(1,.15,.012),(1,.36,.05)),i_Strength=g.n('ShaderNodeMapRange',i_0=n,i_1=.3,i_2=.7,i_3=11.,i_4=32.).outputs[0]);g.n('ShaderNodeOutputMaterial',i_0=e.outputs[0]);return m
def concrete():
    m=mk('floor');g=N(m);p=g.n('ShaderNodeNewGeometry').outputs['Position'];big=g.noise(p,.5,8,.6);med=g.noise(p,4,8,.7);fin=g.noise(p,60,6,.7)
    col=g.mix(g.ramp(big,.35,.65),(.15,.14,.128),(.23,.215,.195));col=g.mix(g.math('MULTIPLY',g.ramp(med,.5,.7),.6),col,(.055,.05,.045));col=g.mix(g.math('MULTIPLY',g.ramp(g.math('ADD',g.math('MULTIPLY',big,.5),g.math('MULTIPLY',med,.5)),.55,.7),.6),col,(.40,.37,.33))
    vo=g.n('ShaderNodeTexVoronoi',feature='DISTANCE_TO_EDGE',i_Scale=.42,i_Vector=g.n('ShaderNodeVectorMath',operation='ADD',i_0=p,i_1=g.n('ShaderNodeTexNoise',i_Vector=p,i_Scale=1.5,i_Detail=6.).outputs[1]).outputs[0]).outputs[0]
    ck=g.math('MULTIPLY',g.math('SUBTRACT',1.,g.ramp(vo,.0,.006)),g.ramp(big,.42,.55));col=g.mix(g.math('MULTIPLY',ck,.8),col,(.03,.027,.024))
    bn=g.n('ShaderNodeBump',i_Strength=.5,i_Distance=.006,i_Height=g.math('SUBTRACT',g.math('ADD',med,fin),ck)).outputs[0]
    b=g.n('ShaderNodeBsdfPrincipled',i_Base_Color=col,i_Roughness=g.n('ShaderNodeMapRange',i_0=med,i_1=.3,i_2=.7,i_3=.25,i_4=.85).outputs[0],i_Normal=bn);g.n('ShaderNodeOutputMaterial',i_0=b.outputs[0]);return m
def emit(name,c,s):
    m=mk(name);g=N(m);g.n('ShaderNodeOutputMaterial',i_0=g.n('ShaderNodeEmission',i_Color=(*c,1),i_Strength=s).outputs[0]);return m
carb=carbon();cf=crust('crustf',1);cs=crust('crustr',0);ba=bath();fl=concrete()
for r in rock:r.materials.append(cs);r.shade_smooth()
def plate():
    m=mk('plate');g=N(m);p=g.n('ShaderNodeNewGeometry').outputs['Position'];x=g.math('ABSOLUTE',g.n('ShaderNodeSeparateXYZ',i_0=p).outputs[0]);n=g.noise(p,30,10,.75)
    col=g.mix(g.ramp(n,.55,.75),(.62,.61,.57),(.30,.27,.23));col=g.mix(g.ramp(x,PL,PL+.001),col,(.012,.012,.013))
    g.n('ShaderNodeOutputMaterial',i_0=g.n('ShaderNodeBsdfPrincipled',i_Base_Color=col,i_Roughness=.55).outputs[0]);return m
_o=D.objects['hood_plate_a'];_x=sorted({round((_o.matrix_world@v.co).x,4) for v in _o.data.vertices});print('PLATE x',_x);PL=(_x[1]+_x[2])/2;pl=plate()
rules=[('hardware_isolator',insul),('hardware_stub',grey),('hood_seal',galv),('hood_bracket',galv),('shell_seal',brick),('anodes_block',carb),('anodes_yoke',yoke),('anodes_stem',rod),('anodes_clamp',grey),('bath',ba),('busbars_riser',alu),('busbars_arm',alu),('busbars',bus),('cathode_bar',copperbar),('cathode',carb),('crust_field',cf),('feeders_hopper',green),('feeders_breaker',yellow),('feeders_air',blue),('feeders_chisel',grey),('feeders',galv),('frame_beam',alu),('frame',green),('gas',galv),('hardware_base',green),('hardware_jack',yellow),('hardware_pedestal',steel),('hardware_supply_ins',insul),('hardware_supply_foot',steel),('hardware',grey),('hood_door',yellow),('hood_plate',pl),('hood_end',galv),('hood_roof',galv),('hood',hood),('shell_deck',deck),('lining_sidewall',steel),('lining',brick),('metal',alu),('shell',steel)]
for o in list(cell.objects):
    if o.name.startswith('crust_rubble'):continue
    for k_,m in rules:
        if o.name.startswith(k_):
            o.data.materials.clear();o.data.materials.append(m);o.data.polygons.foreach_set('material_index',np.zeros(len(o.data.polygons),dtype=np.int32));break
    else:print('NOMAT',o.name)
mark('potroom')
# ---------- potroom
room=D.collections.new('room');root.children.link(room)
def rb(name,m,boxes):
    bm=bmesh.new()
    for a,b in boxes:box(bm,a,b)
    o=add(name,bm,room);o.data.materials.append(m);return o
W=19.;H=48.
rb('floor',fl,[((-W,-H,-.55),(W,H,-.45))])
wall=surface('wall',(.20,.205,.195),(.14,.145,.14),r0=.6,r1=.8,rust=.15,dust=.2)
bw=[((s*W-.05,-H+i*.4,-.45),(s*W+.05,-H+i*.4+.25,12)) for i in range(240) for s in(-1,1)]+[((s*(W+.08)-.03,-H,-.45),(s*(W+.08)+.03,H,12)) for s in(-1,1)]
for s in(-1,1):
    bw+=[((-W+i*.4,s*H-.05,-.45),(-W+i*.4+.25,s*H+.05,12)) for i in range(95)]+[((-W,s*(H+.08)-.03,-.45),(W,s*(H+.08)+.03,12))]
bw+=[((-W,-H,12),(W,H,12.2))]
rb('walls',wall,bw)
colm=surface('colm',(.10,.115,.115),(.08,.09,.09),r0=.5,r1=.7,rust=.3,dust=.3)
bx=[]
for i in range(16):
    a=-45+6*i
    for s in(-1,1):bx+=[((s*18-.2,a-.15,-.45),(s*18-.17,a+.15,10)),((s*18+.17,a-.15,-.45),(s*18+.2,a+.15,10)),((s*18-.2,a-.02,-.45),(s*18+.2,a+.02,10))]
    bx+=[((-18,a-.12,9.8),(18,a+.12,10.0)),((-18,a-.12,11.2),(18,a+.12,11.4))]+[((-18+j*2,a-.05,10),(-18+j*2+.12,a+.05,11.3)) for j in range(19)]
bx+=[((s*17.3-.18,-H,7.4),(s*17.3+.18,H,8.0)) for s in(-1,1)]
rb('structure',colm,bx)
# overhead crane parked down the line
rb('crane',yellow,[((-17.2,y0,8.0),(17.2,y0+.7,9.3)) for y0 in(25.,28.)]+[((s*17.2-.4,24.4,7.95),(s*17.2+.4,29.3,8.5)) for s in(-1,1)]+[((-6.,24.9,9.3),(-2.5,28.8,10.0)),((-4.9,26.2,5.2),(-3.6,27.5,9.3))])
# gas main joining the end ducts, x 7.29 z 4.18
RD=.45
bm=bmesh.new();ys=[]
for i in range(-4,4):ys.append((i*10.5+3.03,(i+1)*10.5-3.03))
for a,b in ys+[(42+3.03,H),(-H,-42-3.03)]:
    cyl(bm,(7.29,(a+b)/2,4.18),RD,b-a,n=48)
    for q in range(1,int((b-a)/1.4)+1):cyl(bm,(7.29,a+q*(b-a)/(int((b-a)/1.4)+1),4.18),RD+.03,.05,n=48)
    for q in(a+.02,b-.02):cyl(bm,(7.29,q,4.18),.57,.04,n=48)
o=add('gas_main',bm,room);o.data.materials.append(galv);[setattr(f,'use_smooth',len(f.vertices)==4) for f in o.data.polygons]
rb('door',yellow,[((3.0,s*H-.12,-.45),(8.,s*H+.12,5.2)) for s in(-1,1)])
rb('windows',emit('win',(.80,.90,1.0),6.5),[((s*18.93-.03,-44+3*i,5.0),(s*18.93+.03,-44+3*i+2.6,7.0)) for i in range(30) for s in(-1,1)]+[((-17+3*i,s*47.9-.03,6.2),(-17+3*i+2.6,s*47.9+.03,8.2)) for i in range(12) for s in(-1,1)])
rb('rooflight',emit('sky',(.82,.91,1),9),[((s*6-.7,-45+6*i+1,11.9),(s*6+.7,-45+6*i+5,11.98)) for i in range(15) for s in(-1,1)])
for i in range(-3,4):
    for xx in(-6,6):
        l=D.objects.new('lamp',D.lights.new('lamp','AREA'));l.data.shape='DISK';l.data.size=.7;l.data.energy=460;l.data.color=(1,.80,.58);l.location=(xx,i*7,9.2);room.objects.link(l)
for i in(-4,-3,-2,-1,1,2,3,4):
    e=D.objects.new('neighbour',None);e.instance_type='COLLECTION';e.instance_collection=cell;e.location=(0,i*10.5,0);room.objects.link(e)
w=D.worlds.new('w');S.world=w;w.use_nodes=True;bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND');bg.inputs[0].default_value=(.5,.55,.6,1);bg.inputs[1].default_value=.05
S.render.engine='CYCLES';S.cycles.device='GPU';S.cycles.use_denoising=True;S.cycles.max_bounces=6;S.cycles.sample_clamp_indirect=6
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('cell.blend'));print('BUILT')
