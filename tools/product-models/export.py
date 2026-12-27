# blender -b <work>/web.blend -P export.py -- <work dir>      part shapes -> geo.glb, in centimetres, each about its own origin
import bpy, sys, os, json, numpy as np
from mathutils import Matrix
W = sys.argv[-1]; D = bpy.data; J = json.load(open(W + '/layout.json')); K = np.load(W + '/corner.npz'); exp = []
for n, sh in J['types'].items():
    o = D.objects['W_' + n]; me = o.data; o.name = n; k = K[n]
    me.transform(Matrix.Diagonal((*(o.scale * 100), 1))); o.scale = (1, 1, 1); o.location = (0, 0, 0)
    m = D.materials.get('web_' + sh) or D.materials.new('web_' + sh); me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('material_index', np.zeros(len(me.polygons), np.int32))
    while me.color_attributes: me.color_attributes.remove(me.color_attributes[0])
    c = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); c.data.foreach_set('color', np.concatenate([np.sqrt(np.clip(k[:, :3], 0, 1)), np.clip(k[:, 3:4], 0, 1)], 1).ravel())
    me.color_attributes.active_color_name = 'Col'
    g = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['glow'].data.foreach_get('uv', g)
    s = np.stack([np.clip(k[:, 4], 0, 1) * .5 + g[::2] * .5, 1 - np.clip(k[:, 5], 0, 1)], 1)      # the exporter turns v upside down
    me.uv_layers['surf'].data.foreach_set('uv', s.ravel().astype(np.float32)); me.uv_layers.remove(me.uv_layers['glow']); o.hide_render = False; exp.append(o)
bpy.ops.object.select_all(action='DESELECT')
for o in exp: o.select_set(True)
bpy.context.view_layer.objects.active = exp[0]
bpy.ops.export_scene.gltf(filepath=os.path.abspath(W + '/geo.glb'), use_selection=True, export_yup=True, export_animations=False, export_materials='EXPORT', export_vertex_color='ACTIVE')
print('MARK exported', len(exp))
