# blender -b <light.blend from build.py> -P tools/watch/story.py -- <watch.json> <motion.json> <output .blend>
# Prepares the complete watch for the story pipeline in tools/product-models: every turning part gets its origin on the axis it turns about,
# repeated parts share one mesh, and the watch stands upright with its dial toward the reader. One millimetre becomes one unit on the page.
import bpy, json, math, os, re, sys
import numpy as np
from mathutils import Matrix, Vector
model, moves, target = sys.argv[sys.argv.index('--') + 1:]
D = bpy.data; S = bpy.context.scene; rad = math.radians; model = json.load(open(model)); moves = json.load(open(moves))
for c in ('Movement', 'Outside'):
    for o in list(D.collections[c].objects):
        if o.name not in S.collection.all_objects: S.collection.objects.link(o)


def join(into, *names):
    o = D.objects[into]; more = [D.objects[n] for n in names]
    bpy.ops.object.select_all(action='DESELECT')
    for x in (o, *more): x.select_set(True)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.join()
    for n in names:      # a part that the other scene also shows stays behind
        if n in D.objects: D.objects.remove(D.objects[n])


join('rotor', 'engraving[0]', 'engraving[1]'); join('dial', 'dial_print')

# The page draws its own glass; the bake only needs its colour.
glass = D.materials['sapphire']; nt = glass.node_tree; nt.nodes.clear()
b = nt.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Base Color'].default_value = (.93, .97, 1, 1); b.inputs['Roughness'].default_value = .03
nt.links.new(b.outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs[0])

# Seen from close by, the blasted plates need a finer, softer grain than on the homepage; anything smaller than a texel would only flicker.
nt = D.materials['plate'].node_tree; bump = next(n for n in nt.nodes if n.type == 'BUMP')
bump.inputs['Strength'].links[0].from_node.inputs[1].default_value *= .4; bump.inputs['Height'].links[0].from_node.inputs['Detail'].default_value = 1

# CAD axes -> the reader's: 3 o'clock to the right, 12 o'clock up, the dial toward the reader (Blender's -y). A hundredth of a unit is a millimetre.
right, up = (Vector((math.cos(rad(a)), math.sin(rad(a)), 0)) for a in (30, -60))
stand = Matrix((right, (0, 0, 1), up)).to_4x4(); assert abs(stand.determinant() - 1) < 1e-6
stand = Matrix.Scale(.01, 4) @ stand
axis = {}
for g in moves['groups']:
    for name in g['parts']: axis[name] = (Vector(g['axis_point_mm']), Vector(g['axis_direction']).normalized())
first = {}
for body in model['bodies']:
    name = body['id'].split('#', 1)[1]; o = D.objects.get(name)
    if not o: continue
    m = np.array(body['matrix'], float).reshape(4, 4); m = Matrix((m if np.allclose(m[3], (0, 0, 0, 1)) else m.T).tolist())
    if name not in axis and body['shape'] in first:      # the same shape again: one mesh, another place
        o.data = first[body['shape']][0]; o['axis'] = (0., 0., 0.); o.matrix_world = stand @ m @ first[body['shape']][1].inverted() @ first[body['shape']][2]; continue
    origin = Vector(o['axis'])
    if name in axis: p, d = axis[name]; origin = p + d * (origin - p).dot(d)
    o.data.transform(Matrix.Translation(-origin)); o['axis'] = (0., 0., 0.); shift = Matrix.Translation(origin); o.matrix_world = stand @ shift
    if name not in axis: first[body['shape']] = (o.data, m, shift)
D.orphans_purge(do_recursive=True); bpy.context.view_layer.update()
seen = {}
for o in S.objects:
    if o.type == 'MESH': seen.setdefault(o.data.name, [sum(len(p.vertices) - 2 for p in o.data.polygons), 0]); seen[o.data.name][1] += 1
print('DONE', len(seen), 'shapes', sum(n for n, _ in seen.values()), 'triangles', sum(n * k for n, k in seen.values()), 'drawn')
print('HEAVY', sorted(((n * k, name, k) for name, (n, k) in seen.items()), reverse=True)[:34])
for name in ('hour_markers[6]', 'clamps[1]', 'bridge_screws[2]', 'lug_bars[1]'):
    o = D.objects.get(name)
    if o: print('PLACE', name, [round(x * 100, 2) for x in o.matrix_world.translation])
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(target), compress=True)
