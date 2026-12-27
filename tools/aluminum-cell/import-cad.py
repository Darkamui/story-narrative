import bpy,json,base64,numpy as np
from mathutils import Matrix
d=json.load(open("built.json"))
bpy.ops.wm.read_factory_settings(use_empty=True)
b=lambda s,t:np.frombuffer(base64.b64decode(s+"="*(-len(s)%4)),t)
raw=next(iter(d['shapes'].values()))
print({k:(len(raw[k])) for k in('positions','normals','indices')})
ms={};mats={}
for k,s in d['shapes'].items():
    # strings may carry one leading alignment byte group
    P=b(s['positions'],'u1');N=b(s['normals'],'u1');I=b(s['indices'],'u1')
    ms[k]=(P,N,I)
P,N,I=ms[next(iter(ms))]; print(len(P)%12,len(N)%12,len(I)%12,P[:16],I[:16])
lin=lambda c:c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
S=Matrix.Scale(.001,4)
meshes={}
for o in d['bodies']:
    key=(o['shape'],o['color'])
    if key not in meshes:
        P,N,I=(x for x in ms[o['shape']])
        f=lambda x,t:np.frombuffer(x[len(x)%12 if t=='<f4' else len(x)%4:].tobytes(),t)
        v=f(P,'<f4').reshape(-1,3);n=f(N,'<f4').reshape(-1,3);i=f(I,'<u4').reshape(-1,3)
        m=bpy.data.meshes.new(o['file']);m.from_pydata(v.tolist(),[],i.tolist());m.update()
        m.shade_smooth();m.normals_split_custom_set_from_vertices(n.tolist())
        c=o['color']
        if c not in mats:
            a=bpy.data.materials.new(c);a.use_nodes=True;p=a.node_tree.nodes['Principled BSDF']
            p.inputs['Base Color'].default_value=[lin(int(c[j:j+2],16)/255) for j in(1,3,5)]+[1];p.inputs['Roughness'].default_value=.6
            mats[c]=a
        m.materials.append(mats[c]);meshes[key]=m
    ob=bpy.data.objects.new(o['id'].split('#')[1],meshes[key]);bpy.context.scene.collection.objects.link(ob)
    q=o['matrix'];ob.matrix_world=S@Matrix([q[r::4] for r in range(4)])
bpy.context.view_layer.update()
seen={}
for ob in bpy.data.objects:
    bb=[ob.matrix_world@__import__('mathutils').Vector(c) for c in ob.bound_box]
    k=ob.name.split('[')[0];lo=[min(p[j] for p in bb) for j in range(3)];hi=[max(p[j] for p in bb) for j in range(3)]
    if k in seen: seen[k]=([min(x) for x in zip(seen[k][0],lo)],[max(x) for x in zip(seen[k][1],hi)],seen[k][2]+1)
    else: seen[k]=(lo,hi,1)
for k,(l,h,n) in seen.items(): print(k,n,[round(x,2) for x in l],[round(x,2) for x in h])
bpy.ops.wm.save_as_mainfile(filepath=__import__('os').path.abspath("cell-cad.blend"))
