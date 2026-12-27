# blender -b cell/low.blend -P bake.py -- <sheet> <pass:res,...>   every part is baked alone: no neighbour casts anything on it
import bpy,sys,os,time,numpy as np
k,jobs=sys.argv[-2],[j.split(':') for j in sys.argv[-1].split(',')]
import json
D=bpy.data;S=bpy.context.scene;hi=D.collections['hi'];lo=D.collections['lo'];T=time.time();J=json.load(open('cell/parts2.json'))['types']
p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
for x in p.devices:x.use=x.type=='OPTIX'
S.render.engine='CYCLES';S.cycles.device='GPU'
D.collections['room'].hide_render=True;D.collections['cell'].hide_render=True
w=S.world;w.light_settings.distance=1.2
tg=[lo.objects['L_'+n] for n,d in J.items() if d['sheet']==k]
high={o.name:D.objects.get('H_'+o.name[2:]) for o in tg}
for n in D.materials['carbon'].node_tree.nodes:   # shown on its own, carbon should look like carbon: only a thin film of bath
    if n.type=='MATH' and n.operation=='MULTIPLY' and abs(n.inputs[1].default_value-.7)<1e-4 and n.inputs[0].links and n.inputs[0].links[0].from_node.type=='MATH' and n.inputs[0].links[0].from_node.operation=='SUBTRACT':n.inputs[1].default_value=.13;print('MARK carbon film reduced')
info={}
for m in D.materials:
    if not(m.use_nodes and m.users):continue
    nt=m.node_tree;pr=next((n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'),None);ou=next((n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'),None)
    if not ou or not ou.inputs[0].links:continue
    im=nt.nodes.new('ShaderNodeTexImage');nt.nodes.active=im
    info[m.name]=(nt,pr,ou,im,ou.inputs[0].links[0].from_socket,nt.nodes.new('ShaderNodeEmission'),nt.nodes.new('ShaderNodeCombineColor'))
def wire(nt,inp,dst):
    if inp.links:nt.links.new(inp.links[0].from_socket,dst)
    else:
        v=inp.default_value
        if hasattr(v,'__len__'):dst.default_value=tuple(v)[:4]
        elif hasattr(dst.default_value,'__len__'):dst.default_value=(v,v,v,1)
        else:dst.default_value=v
def setmode(ps):
    for nt,pr,ou,im,src,e,cc in info.values():
        for l in list(e.inputs[0].links):nt.links.remove(l)
        if ps in('col','orm'):
            if pr and ps=='col':wire(nt,pr.inputs['Base Color'],e.inputs[0])
            elif pr:cc.inputs[0].default_value=1;wire(nt,pr.inputs['Roughness'],cc.inputs[1]);wire(nt,pr.inputs['Metallic'],cc.inputs[2]);nt.links.new(cc.outputs[0],e.inputs[0])
            else:e.inputs[0].default_value=(.02,.01,.005,1)
            nt.links.new(e.outputs[0],ou.inputs[0])
        else:nt.links.new(src,ou.inputs[0])
SP=dict(col=16,orm=8,nrm=8,ao=64)
S.cycles.use_denoising=False;S.cycles.max_bounces=2
for o in list(lo.objects)+list(hi.objects):o.hide_render=True
for ps,res in jobs:
    res=int(res);setmode(ps);S.cycles.samples=SP[ps]
    img=D.images.new(f'{k}_{ps}',res,res,alpha=True,float_buffer=True,is_data=True);buf=np.full(res*res*4,-1,np.float32);img.pixels.foreach_set(buf)
    for v in info.values():v[3].image=img;v[0].nodes.active=v[3]
    b=S.render.bake;b.margin=0;b.use_clear=False;b.normal_space='TANGENT'
    for o in tg:
        h=high[o.name];s=h is not None and ps!='ao';o.hide_render=False
        if s:h.hide_render=False
        rock='rock' in o.name;b.use_selected_to_active=s;b.cage_extrusion=.03 if rock else .018;b.max_ray_distance=.08 if rock else .05
        for a in('camera','diffuse','glossy','transmission','shadow','volume_scatter'):setattr(o,'visible_'+a,not s)
        bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
        if s:h.select_set(True)
        t=time.time();bpy.ops.object.bake(type=dict(col='EMIT',orm='EMIT',nrm='NORMAL',ao='AO')[ps]);t=time.time()-t
        if t>8:print('MARK  slow',o.name,ps,round(t,1),flush=True)
        o.hide_render=True
        if h:h.hide_render=True
    img.pixels.foreach_get(buf);a=buf.reshape(res,res,4)[::-1];np.save(f'cell/b_{k}_{ps}.npy',a.astype(np.float16));ok=a[...,3]>=0
    print('MARK',k,ps,res,'cover',round(float(ok.mean()),2),'mean',a[ok][:,:3].mean(0).round(3),round(time.time()-T,1),flush=True);D.images.remove(img)
