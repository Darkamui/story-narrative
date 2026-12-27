# blender -b <work>/web.blend -P bake.py -- <config.json> <work dir> <size> [sheets]
# Every part is baked alone, so no neighbour leaves a shadow on it when the model comes apart.
import bpy, sys, json, time, numpy as np
a = sys.argv[sys.argv.index('--') + 1:]; C = json.load(open(a[0])); W = a[1]; R = int(a[2])
J = json.load(open(W + '/layout.json'))['types']; tex = np.load(W + '/tex.npz'); D = bpy.data; S = bpy.context.scene; T = time.time()
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for x in p.devices: x.use = x.type == 'OPTIX'
S.render.engine = 'CYCLES'; S.cycles.device = 'GPU'; S.cycles.use_denoising = False; S.cycles.max_bounces = 2; S.world.light_settings.distance = C['ao']
B = S.render.bake; B.margin = 0; B.use_clear = False; B.normal_space = 'TANGENT'; B.use_selected_to_active = False
info = {}
for m in D.materials:
    if not (m.use_nodes and m.users): continue
    nt = m.node_tree; pr = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None); ou = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
    if not pr or not ou or not ou.inputs[0].links: continue
    im = nt.nodes.new('ShaderNodeTexImage')
    info[m.name] = (nt, pr, ou, im, ou.inputs[0].links[0].from_socket, nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeCombineColor'))
def wire(nt, inp, dst):
    if inp.links: return nt.links.new(inp.links[0].from_socket, dst)
    v = inp.default_value
    if hasattr(v, '__len__'): dst.default_value = tuple(v)[:4]
    elif hasattr(dst.default_value, '__len__'): dst.default_value = (v, v, v, 1)
    else: dst.default_value = v
def mode(ps):
    for nt, pr, ou, im, src, e, cc in info.values():
        for l in list(e.inputs[0].links): nt.links.remove(l)
        if ps == 'col': wire(nt, pr.inputs['Base Color'], e.inputs[0])
        elif ps == 'orm':
            cc.inputs[0].default_value = 1; wire(nt, pr.inputs['Roughness'], cc.inputs[1]); wire(nt, pr.inputs['Metallic'], cc.inputs[2]); nt.links.new(cc.outputs[0], e.inputs[0])
        nt.links.new(e.outputs[0] if ps in ('col', 'orm') else src, ou.inputs[0])
objs = {n: D.objects['W_' + n] for n in J}
for o in D.objects: o.hide_render = True
KIND = dict(col='EMIT', orm='EMIT', nrm='NORMAL', ao='AO'); SP = dict(col=16, orm=8, nrm=24, ao=96)
def bake(o, ps, target):
    o.hide_render = False; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type=KIND[ps], target=target); o.hide_render = True
corner = {n: np.ones((len(o.data.loops), 7), np.float32) for n, o in objs.items()}
for ps in ('col', 'orm', 'nrm', 'ao'):
    mode(ps); S.cycles.samples = SP[ps]
    if ps != 'nrm':                       # corners first
        for n, o in objs.items():
            if tex[n].all(): continue
            c = o.data.color_attributes.new('b', 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = c
            bake(o, ps, 'VERTEX_COLORS'); v = np.empty(len(c.data) * 4, np.float32); o.data.color_attributes['b'].data.foreach_get('color', v); v = v.reshape(-1, 4)
            o.data.color_attributes.remove(o.data.color_attributes['b'])
            off = ~np.repeat(tex[n], 3); k = corner[n]
            if ps == 'col': k[off, :3] = v[off, :3]
            elif ps == 'orm': k[off, 4:6] = v[off, 1:3]
            else: k[off, 3] = v[off, 0]
    for sh in sorted(set(J.values())):
        img = D.images.new(sh + ps, R, R, alpha=True, float_buffer=True, is_data=True); buf = np.full(R * R * 4, -1, np.float32); img.pixels.foreach_set(buf)
        for v in info.values(): v[3].image = img; v[0].nodes.active = v[3]
        for n, o in objs.items():
            if J[n] == sh and tex[n].any(): bake(o, ps, 'IMAGE_TEXTURES')
        img.pixels.foreach_get(buf); q = buf.reshape(R, R, 4)[::-1]; np.save(f'{W}/b_{sh}_{ps}.npy', q.astype(np.float16)); ok = q[..., 3] >= 0
        print('MARK', sh, ps, 'cover', round(float(ok.mean()), 2), 'mean', q[ok][:, :3].mean(0).round(3), round(time.time() - T, 1), flush=True); D.images.remove(img)
np.savez(W + '/corner.npz', **corner); print('MARK done', round(time.time() - T, 1))
