# blender -b <light .blend from "build.py ... web"> -P tools/watch/bake.py -- <output folder> [texture size]
# Bakes how much light reaches every surface: red with the movement assembled (without the rotor, which turns), green with each part by itself.
# rotor.png is the shade under the rotor: 28 mm square, seen from above, at the height of the train bridge.
# Writes geo.glb, together.png, alone.png and rotor.png for pack.mjs.
import bpy, math, os, sys, time
import numpy as np
args = sys.argv[sys.argv.index('--') + 1:]; folder = os.path.abspath(args[0]); size = int(args[1]) if len(args) > 1 else 2048
os.makedirs(folder, exist_ok=True); S = bpy.context.scene; D = bpy.data; T = time.time()
parts = [o for o in D.collections['Movement'].objects if o.type == 'MESH']; TURNS = ('rotor', 'engraving')
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for x in p.devices: x.use = x.type == 'OPTIX'
S.cycles.device = 'GPU'; S.cycles.samples = 256; S.cycles.use_denoising = False
bpy.ops.object.select_all(action='DESELECT')
for o in parts:
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='light'); o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=.2, correct_aspect=False, scale_to_bounds=False)
bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=1.5 / size, shape_method='AABB')
bpy.ops.object.mode_set(mode='OBJECT'); print('MARK unwrapped', round(time.time() - T), 's')
used = sum(abs(np.dot(u[:, 0], np.roll(u[:, 1], -1)) - np.dot(u[:, 1], np.roll(u[:, 0], -1))) / 2 for o in parts for f in o.data.polygons for u in [np.array([o.data.uv_layers[0].data[i].uv for i in f.loop_indices])])
print('MARK atlas filled', round(float(used), 3))
plain = D.materials.new('bake'); plain.use_nodes = True; image = D.images.new('light', size, size, float_buffer=False); image.colorspace_settings.name = 'Non-Color'
node = plain.node_tree.nodes.new('ShaderNodeTexImage'); node.image = image; plain.node_tree.nodes.active = node
kept = {o: o.data.materials[0] for o in parts}
for o in parts: o.data.materials[0] = plain
S.world.light_settings.distance = 4; S.render.bake.margin = 6; S.render.bake.use_clear = True
def bake(name):
    bpy.ops.object.bake(type='AO', margin=6, use_clear=True); image.filepath_raw = os.path.join(folder, name + '.png'); image.file_format = 'PNG'; image.save(); print('MARK baked', name, round(time.time() - T), 's')
turning = [o for o in parts if o.name.startswith(TURNS)]
sheet = D.meshes.new('sheet'); sheet.from_pydata([(-14, -14, 4.0), (14, -14, 4.0), (14, 14, 4.0), (-14, 14, 4.0)], [], [(0, 1, 2, 3)]); layer = sheet.uv_layers.new(name='light')
for corner, uv in zip(layer.data, ((0, 0), (1, 0), (1, 1), (0, 1))): corner.uv = uv
floor = D.objects.new('floor', sheet); S.collection.objects.link(floor); shade = D.images.new('rotor', 256, 256); shade.colorspace_settings.name = 'Non-Color'
under = plain.copy(); next(n for n in under.node_tree.nodes if n.type == 'TEX_IMAGE').image = shade; sheet.materials.append(under)
for o in parts: o.hide_render = not o.name.startswith('rotor') or o.name == 'rotor_arbor'
bpy.ops.object.select_all(action='DESELECT'); floor.select_set(True); bpy.context.view_layer.objects.active = floor
bpy.ops.object.bake(type='AO', margin=0, use_clear=True); shade.filepath_raw = os.path.join(folder, 'rotor.png'); shade.file_format = 'PNG'; shade.save(); D.objects.remove(floor)
for o in parts: o.hide_render = False; o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
if 'rotor-only' in args: sys.exit()
for o in turning: o.location.z = 60
bake('together')
for i, o in enumerate(parts): o.location = (60 * (i % 10), 60 * (i // 10), 0)
bake('alone')
for o in parts: o.location = (0, 0, 0); o.data.materials[0] = kept[o]
for o in parts: o['finish'] = o.data.materials[0].name
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True); o.data.materials.clear()
bpy.ops.export_scene.gltf(filepath=os.path.join(folder, 'geo.glb'), use_selection=True, export_yup=False, export_extras=True, export_materials='NONE', export_animations=False)
print('MARK done', round(time.time() - T), 's')
