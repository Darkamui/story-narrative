"""Builds the homepage brain from anatomical surface parts.

blender -b -P tools/brain/build.py -- <folder of STL parts> <output .blend> <output .glb>   (absolute paths)

The parts are BodyParts3D surfaces (see docs/HOMEPAGE.md for the licence). Each one is lightly smoothed, reduced to a
budget and given back the normals of the full surface. Shade is stored at the corners: red is occlusion with the brain closed,
green is occlusion of the part on its own, blue is how deep in a fold the point lies (0.5 is flat).
One unit is 10 cm; x is the brain's left, -y its front, z up.
"""
import os
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

SOURCE, BLEND, GLB = sys.argv[sys.argv.index('--') + 1:][:3]
# name: (ids, triangles for each). The side is read from where the part lies.
PAIRS = {
    'superior-frontal': ('FMA72653 FMA72654', 6200), 'middle-frontal': ('FMA72655 FMA72656', 5400), 'inferior-frontal': ('FMA72701 FMA72702', 3000),
    'precentral': ('FMA72661 FMA72662', 5600), 'postcentral': ('FMA72665 FMA72666', 5200), 'superior-parietal': ('BP49 BP50', 5600),
    'supramarginal': ('FMA72667 FMA72668', 3600), 'angular': ('FMA72669 FMA72670', 3600), 'occipital': ('FMA72975 FMA72976', 7600),
    'superior-temporal-front': ('FMA72800 FMA72801', 2600), 'superior-temporal-back': ('FMA72804 FMA72805', 3000), 'middle-temporal': ('FMA72685 FMA72686', 4600),
    'inferior-temporal': ('FMA72687 FMA72688', 3800), 'fusiform': ('FMA72689 FMA72690', 3200), 'parahippocampal': ('FMA72705 FMA72706', 2200),
    'cingulate': ('FMA72717 FMA72718', 4200), 'insula': ('FMA72977 FMA72978', 2600), 'hippocampus': ('FMA72713 FMA72714', 1800),
    'caudate': ('FMA72826 FMA72827', 1600), 'putamen': ('FMA72828 FMA72829', 1500), 'pallidum': ('FMA72830 FMA72831', 900), 'amygdala': ('FMA72832 FMA72833', 700),
    'thalamus': ('FMA258714 FMA258716', 1600), 'fornix': ('FMA72924 FMA72925', 1200), 'optic-tract': ('FMA62382 FMA67936', 600),
    'superior-colliculus': ('FMA73422 FMA73423', 400), 'inferior-colliculus': ('FMA73434 FMA73435', 400),
}
SINGLES = {
    'orbital': ('BP51', 6000), 'white-matter': ('FMA61822', 26000), 'corpus-callosum': ('FMA86464', 9000), 'cerebellum': ('FMA67944', 64000), 'pons': ('FMA67943', 11000),
    'medulla': ('FMA62004', 8000), 'midbrain': ('FMA61993nsn', 3000), 'peduncle': ('FMA62394', 2500), 'hypothalamus': ('FMA62008nsn', 1500), 'pituitary': ('FMA13889', 900),
    'pineal': ('FMA62033', 400), 'optic-chiasm': ('FMA62045', 500), 'fornix-commissure': ('FMA61970', 400),
}
SMOOTH = {'cerebellum': 1, 'white-matter': 4}
MIDDLE, SCALE = np.array((-.65, -89.6, 1560.)), .01


def arrays(mesh):
    p = np.empty(len(mesh.vertices) * 3); mesh.vertices.foreach_get('co', p)
    n = np.empty(len(mesh.vertices) * 3); mesh.vertex_normals.foreach_get('vector', n)
    e = np.empty(len(mesh.edges) * 2, dtype=np.int32); mesh.edges.foreach_get('vertices', e)
    return p.reshape(-1, 3), n.reshape(-1, 3), e.reshape(-1, 2)


def spread(values, edges, times, amount=.5):
    a, b = np.concatenate((edges[:, 0], edges[:, 1])), np.concatenate((edges[:, 1], edges[:, 0]))
    count = np.maximum(1, np.bincount(a, minlength=len(values)))
    for _ in range(times):
        if values.ndim == 1: near = np.bincount(a, values[b], len(values)) / count
        else: near = np.stack([np.bincount(a, values[b, k], len(values)) / count for k in range(3)], 1)
        values = values + (near - values) * amount
    return values


def folds(p, n, edges):
    """How far the neighbourhood lies out along the normal: positive in a fold, negative on a crown."""
    broad = spread(p, edges, 14, .6)
    return spread(((broad - p) * n).sum(1), edges, 3)


def make(name, file, budget):
    bpy.ops.wm.stl_import(filepath=os.path.join(SOURCE, file + '.stl'))
    ob = bpy.context.object; me = ob.data
    p, _, edges = arrays(me)
    # Taubin smoothing takes off the scanning steps without shrinking the part.
    for _ in range(SMOOTH.get(name, 2)): p = spread(spread(p, edges, 1, .5), edges, 1, -.52)
    p = (p - MIDDLE) * SCALE
    me.vertices.foreach_set('co', p.ravel()); me.update()
    p, n, edges = arrays(me)
    deep = folds(p, n, edges)
    me.calc_loop_triangles()
    tri = np.empty(len(me.loop_triangles) * 3, dtype=np.int32); me.loop_triangles.foreach_get('vertices', tri); tri = tri.reshape(-1, 3)
    tree = BVHTree.FromPolygons(p.tolist(), tri.tolist())
    before = len(tri)
    if before > budget:
        cut = ob.modifiers.new('reduce', 'DECIMATE'); cut.ratio = budget / before
        bpy.ops.object.modifier_apply(modifier=cut.name)
    me = ob.data
    q, own, _ = arrays(me)
    normals, fold = own.copy(), np.zeros(len(q))
    for i, at in enumerate(q):
        _, _, face, _ = tree.find_nearest(Vector(at))
        corner = tri[face]; w = 1 / np.maximum(1e-7, np.linalg.norm(p[corner] - at, axis=1)); w /= w.sum()
        m = w @ n[corner]; m /= max(1e-9, np.linalg.norm(m)); fold[i] = w @ deep[corner]
        if m @ own[i] > .35: normals[i] = m
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), dtype=bool))
    me.normals_split_custom_set_from_vertices(normals.tolist())
    middle = q.mean(0)
    if name in PAIRS: name += '-l' if middle[0] > 0 else '-r'
    ob.name = me.name = name
    depth[name] = fold
    print('PART', name, before, len(me.polygons), 'at', *np.round(middle, 2), 'fold', *np.round(np.percentile(fold, (2, 50, 98)) * 1000, 1), flush=True)
    return ob


bpy.ops.wm.read_factory_settings(use_empty=True)
depth = {}
parts = [make(name, file, budget) for table in (PAIRS, SINGLES) for name, (files, budget) in table.items() for file in files.split()]
assert len(depth) == len(parts), 'two parts ended up on the same side'

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
for device in prefs.devices: device.use = device.type == 'OPTIX'
scene.cycles.device = 'GPU'; scene.cycles.samples = 256
scene.world = bpy.data.worlds.new('World'); scene.world.light_settings.distance = .5
scene.render.bake.target = 'VERTEX_COLORS'
paint = bpy.data.materials.new('brain'); paint.use_nodes = True


def bake(ob, name):
    """Occlusion at the vertices of one part, from whatever else can be seen by the renderer."""
    layer = ob.data.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
    ob.data.color_attributes.active_color = layer
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type='AO')
    layer = ob.data.color_attributes[name]
    out = np.empty(len(ob.data.vertices) * 4, dtype=np.float32); layer.data.foreach_get('color', out)
    return out.reshape(-1, 4)[:, 0]


for ob in parts: ob.data.materials.clear(); ob.data.materials.append(paint)
closed = {ob.name: bake(ob, 'closed') for ob in parts}
for ob in parts: ob.hide_render = True
for ob in parts:
    ob.hide_render = False
    alone = bake(ob, 'alone'); ob.hide_render = True
    fold = depth[ob.name]
    scale = .0036 if ob.name == 'cerebellum' else .018
    colour = np.stack((closed[ob.name], alone, np.clip(.5 + fold / scale, 0, 1), np.ones(len(fold))), 1).astype(np.float32)
    for name in ('closed', 'alone'): ob.data.color_attributes.remove(ob.data.color_attributes[name])
    layer = ob.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); layer.data.foreach_set('color', colour.ravel())
    ob.data.color_attributes.active_color = layer
    print('SHADE', ob.name, *np.round(colour.mean(0), 2))
for ob in parts: ob.hide_render = False
print('TOTAL', sum(len(ob.data.polygons) for ob in parts))
bpy.ops.wm.save_as_mainfile(filepath=BLEND, compress=True)
bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', export_yup=True, export_materials='NONE', export_vertex_color='ACTIVE',
                          export_active_vertex_color_when_no_material=True, export_texcoords=False, export_animations=False)
