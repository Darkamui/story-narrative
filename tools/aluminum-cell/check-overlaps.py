import bpy,re,sys,collections
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
dg=bpy.context.evaluated_depsgraph_get()
fam=lambda n:re.sub(r'\[.*','',n)
P={}
for o in bpy.data.collections['cell'].objects:
    if o.type!='MESH' or o.name.startswith(('crust_rubble','bath','metal_pad')):continue
    M=o.matrix_world;v=[M@x.co for x in o.data.vertices];a=np.array(v)
    P[o.name]=(BVHTree.FromPolygons(v,[tuple(p.vertices) for p in o.data.polygons]),a,a.min(0),a.max(0),len(o.data.polygons))
PG={n:[tuple(p.vertices) for p in bpy.data.objects[n].data.polygons] for n in P}
SK=('crust','lining','cathode')
def depth(A,B,d=(0,0,0)):
    a=A[1]+np.array(d);m=((a>B[2])&(a<B[3])).all(1);w=a[m]
    if len(w)>400:w=w[::len(w)//400]
    mx=0
    for q in w:
        l,n,i,ds=B[0].find_nearest(Vector(q))
        if l is None:continue
        h=B[0].ray_cast(Vector(q),Vector((.0123,.031,1)).normalized());
        if h[0] is not None and h[1].dot(Vector((.0123,.031,1)))>0 and (Vector(q)-l).dot(n)<0:mx=max(mx,ds)
    return mx
names=list(P)
mov=('anodes_','frame_beam','busbars_arm','hood_cover','hood_seal','hood_bracket','hardware_jack','hardware_shaft','hardware_stub','hardware_isolator') 
_B={}
SH=None
def run(dz,moving_only):
    R=collections.defaultdict(lambda:[0,0,''])
    for i,a in enumerate(names):
        if SH is not None and i%2!=SH:continue
        for b in names[i+1:]:
            ma,mb=a.startswith(mov),b.startswith(mov)
            if moving_only and ma==mb:continue
            A,B=P[a],P[b]
            if moving_only:
                if mb:A,B=B,A
                lo,hi=A[2]+[0,0,dz],A[3]+[0,0,dz]
            else:lo,hi=A[2],A[3]
            if (lo>B[3]).any() or (hi<B[2]).any():continue
            if fam(a).startswith(SK) and fam(b).startswith(SK):continue
            if moving_only:
                m_=a if ma else b
                if m_ not in _B:_B[m_]=BVHTree.FromPolygons((A[1]+[0,0,dz]).tolist(),PG[m_])
                bv=_B[m_];n=len(bv.overlap(B[0]));dp=max(depth(A,B,(0,0,dz)),0) if n else 0
            else:n=len(A[0].overlap(B[0]));dp=max(depth(A,B),depth(B,A)) if n else 0
            if n:
                r=R[(fam(a),fam(b))];r[0]+=1
                if dp>=r[1]:r[1]=dp;r[2]=a+' x '+b
    return R
_T={}
def TR(n):
    if n not in _T:
        me=bpy.data.objects[n].data;me.calc_loop_triangles();t=np.empty(len(me.loop_triangles)*3,np.int32);me.loop_triangles.foreach_get('vertices',t);t=t.reshape(-1,3);w=P[n][1][t];_T[n]=(t,w.min(1),w.max(1))
    return _T[n]
mode=sys.argv[-1]
if mode in('hits0','hits1'):
    SH=int(mode[-1])
    for k,r in sorted(run(0,False).items(),key=lambda t:-t[1][1]):print('HIT',k,r[0],'depth mm %.1f'%(r[1]*1000),r[2])
elif mode=='loose':
    adj=collections.defaultdict(set)
    for i,a in enumerate(names):
        for b in names[i+1:]:
            A,B=P[a],P[b]
            if (A[2]-.003>B[3]).any() or (A[3]+.003<B[2]).any():continue
            c=len(A[0].overlap(B[0]))>0
            lo=np.maximum(A[2],B[2])-.02;hi=np.minimum(A[3],B[3])+.02
            if not c:
                t,mn,mx=TR(a);tt=t[((mn<=hi)&(mx>=lo)).all(1)]
                if len(tt):
                    q=A[1][tt].reshape(-1,3);f=np.arange(len(q)).reshape(-1,3).tolist()
                    for sh in((.003,0,0),(-.003,0,0),(0,.003,0),(0,-.003,0),(0,0,.003),(0,0,-.003)):
                        if BVHTree.FromPolygons((q+sh).tolist(),f).overlap(B[0]):c=True;break
            for X,Y in((A,B),(B,A)):
                if c:break
                w=X[1][((X[1]>Y[2]-.003)&(X[1]<Y[3]+.003)).all(1)]
                for q in w[::max(1,len(w)//1500)]:
                    if Y[0].find_nearest(Vector(q),.003)[0] is not None:c=True;break
            if c:adj[a].add(b);adj[b].add(a)
    seen=set()
    for n in names:
        if n in seen:continue
        st=[n];seen.add(n);c=[]
        while st:
            x=st.pop();c.append(x)
            for y in adj[x]-seen:seen.add(y);st.append(y)
        print('GROUP',len(c),sorted({fam(x) for x in c})[:12],'zmin %.3f'%min(P[x][2][2] for x in c))
    for f in ('frame_beam_back','frame_beam_front','busbars_riser[0]','busbars_collector_back','shell_tub'):print('TOUCH',f,sorted({fam(x) for x in adj[f]}))
else:
    dz=float(mode);print('MOVE',dz)
    for k,r in sorted(run(dz,True).items(),key=lambda t:-t[1][1]):print('HIT',k,r[0],'depth mm %.1f'%(r[1]*1000),r[2])
