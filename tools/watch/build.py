# blender -b --factory-startup -P tools/watch/build.py -- <mesh.npz from mesh.py> <output .blend> [web]
# Turns the meshes of the 3D Builds shapes into the finished Blender model: clean faces, polished edges, one finish per part, engraving, studio.
# The movement stands in the scene 'Movement', the complete watch in the scene 'Watch' (blender -b watch.blend -S Watch -o out -f 1).
import bpy, bmesh, math, os, re, sys
import numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import delaunay_2d_cdt
source, target, *light = sys.argv[sys.argv.index('--') + 1:]
D = bpy.data; rad = math.radians
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; S.name = 'Movement'
S.unit_settings.system = 'METRIC'; S.unit_settings.scale_length = .001; S.unit_settings.length_unit = 'MILLIMETERS'

# --- Finishes ---------------------------------------------------------------------------------------------------------
# under: colour of the flat faces on the dial side. flat: colour, roughness, brush strength and angle, grain strength and grains per mm. edge: polished bevels and cones. wall: milled sides.
FINISH = {
    'plate':    dict(flat=(.80, .79, .77), rough=.40, grain=.55, grains=9, edge=(.86, .85, .83), wall=(.36, .35, .35), wall_rough=.24, under=(.052, .054, .060)),
    'bridge':   dict(flat=(.84, .83, .81), rough=.27, brush=.8, angle=8, edge=(.93, .92, .91), wall=(.46, .45, .45), wall_rough=.24),
    'cock':     dict(flat=(.74, .73, .76), rough=.11, brush=.10, angle=-35, edge=(.93, .92, .93), wall=(.42, .41, .43), wall_rough=.2),
    'rotor':    dict(flat=(.80, .78, .75), rough=.31, brush=.75, angle=62, edge=(.88, .86, .83), wall=(.62, .60, .58), wall_rough=.28),
    'tungsten': dict(flat=(.20, .197, .20), rough=.42, grain=1, grains=13, edge=(.42, .415, .42), wall=(.25, .245, .25), wall_rough=.42, speck=.75),
    'gilt':     dict(flat=(.95, .58, .13), rough=.22, brush=.18, angle=0, edge=(1, .68, .22), wall=(.72, .40, .08), wall_rough=.25),
    'steel':    dict(flat=(.70, .70, .71), rough=.16, brush=.10, angle=20, edge=(.86, .86, .87), wall=(.58, .58, .60), wall_rough=.2),
    'dark':     dict(flat=(.20, .20, .21), rough=.26, brush=.35, angle=0, edge=(.42, .42, .44), wall=(.15, .15, .16), wall_rough=.3, turned=1),
    'mirror':   dict(flat=(.90, .89, .88), rough=.07, edge=(.94, .93, .92), wall=(.80, .79, .78), wall_rough=.12),
    'screw':    dict(flat=(.84, .83, .82), rough=.17, brush=.25, angle=0, edge=(.92, .91, .90), wall=(.62, .61, .61), wall_rough=.22, turned=1),
    'spring':   dict(flat=(.62, .64, .68), rough=.14, edge=(.72, .74, .78), wall=(.66, .69, .75), wall_rough=.13),
    'ruby':     dict(flat=(.86, .02, .16), rough=.04, glass=.4),
    'violet':   dict(flat=(.42, .03, .66), rough=.03, glass=.82),
    'ceramic':  dict(flat=(.80, .80, .81), rough=.12, plain=1),
    # Outside of the watch.
    'satin':    dict(flat=(.72, .715, .71), rough=.27, brush=.75, angle=30, edge=(.90, .89, .885), wall=(.66, .655, .65), wall_rough=.27, band=.55),
    'polish':   dict(flat=(.88, .875, .87), rough=.05, edge=(.90, .895, .89), wall=(.86, .855, .85), wall_rough=.06),
    'back':     dict(flat=(.70, .695, .69), rough=.24, brush=.7, angle=0, edge=(.90, .89, .885), wall=(.80, .795, .79), wall_rough=.1, turned=1),
    'hand':     dict(flat=(.93, .925, .92), rough=.10, edge=(.96, .955, .95), wall=(.88, .875, .87), wall_rough=.1),
    'dial':     dict(flat=(.020, .022, .027), rough=.36, sunray=1),
    'red':      dict(flat=(.52, .008, .012), rough=.22, plain=1, coat=1),
    'print':    dict(flat=(.86, .87, .88), rough=.45, plain=1),
    'rubber':   dict(flat=(.016, .016, .017), rough=.55, plain=1),
    'sapphire': dict(flat=(.985, .992, 1), rough=0, clear=1),
    'leather':  dict(flat=(.235, .088, .032), rough=.50, leather=1),
    'thread':   dict(flat=(.70, .60, .44), rough=.8, plain=1),
    'ink':      dict(flat=(.018, .018, .02), rough=.5, plain=1),
}
# First match wins: part pattern, finish, bevel width in mm.
OUTSIDE = r'^(dial|dial_print|hour_markers.*|noon_markers.*|(hour|minute|seconds)_hand|seconds_arbor|case_.*|bezel|.*_crystal|.*_gasket|casing_ring|clamps.*|clamp_screws.*|crown|crown_tube|strap_.*|lug_bars.*|buckle.*|keepers.*)$'
PARTS = [
    (r'^dial$', 'dial', .03), (r'^dial_print$', 'print', 0), (r'_markers\[|^(hour|minute)_hand$', 'hand', .02), (r'^seconds_hand$', 'red', .012),
    (r'^case_middle$', 'satin', .09), (r'^bezel$', 'polish', .06), (r'^case_back$', 'back', .03), (r'_crystal$', 'sapphire', 0), (r'_gasket$', 'rubber', 0),
    (r'^strap_|^keepers', 'leather', 0), (r'^crown$', 'polish', .02), (r'^crown_tube$|^lug_bars|^buckle_bar', 'steel', .03), (r'^buckle', 'polish', .10),
    (r'^casing_ring$', 'plate', .05), (r'^clamps', 'steel', .025), (r'^clamp_screws', 'screw', .035),
    (r'main_plate', 'plate', .05), (r'train_bridge', 'bridge', .06), (r'balance_bridge|guard_plate', 'cock', .05), (r'(centre|pallet)_bridge', 'bridge', .04),
    (r'rotor$', 'rotor', .035), (r'rotor_weight', 'tungsten', .05), (r'rotor_arbor|bearing_ring', 'steel', .02), (r'rotor_rivets', 'mirror', .03), (r'rotor_screw', 'screw', .05),
    (r'bearing_balls', 'ceramic', 0), (r'(train|centre|small|staff)_jewels|cap_jewel|_stone$|impulse_jewel', 'ruby', .012), (r'shock_jewel', 'violet', 0),
    (r'barrel_cover', 'bridge', .025), (r'(ratchet|crown)_wheel$', 'dark', .018), (r'barrel$|(centre|third|fourth|reversing|reduction|minute|hour)_wheel|stud$|stud_pin', 'gilt', .014),
    (r'balance_wheel', 'gilt', .035), (r'hairspring', 'spring', 0), (r'mainspring|click_spring|shock_spring', 'spring', .008),
    (r'(bridge|small)_screws|crown_wheel_screw', 'screw', .035), (r'_pins|guard_pin', 'mirror', .05), (r'shock_setting|regulator_index|stud_holder', 'steel', .025),
    (r'click$|pawls|setting_|yoke', 'steel', .02), (r'', 'steel', .008),
]


def material(name, f):
    m = D.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); m.diffuse_color = (*f['flat'], 1)
    if f.get('glass') or f.get('plain'):
        if f.get('coat'): b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .04
        b.inputs['Base Color'].default_value = (*f['flat'], 1); b.inputs['Roughness'].default_value = f['rough']
        if f.get('glass'): b.inputs['Transmission Weight'].default_value = f['glass']; b.inputs['IOR'].default_value = 1.76
        return m
    def node(kind, **values):
        n = N.new(kind)
        for key, value in values.items(): setattr(n, key, value)
        return n
    def maths(op, a, c=None):
        n = node('ShaderNodeMath', operation=op)
        for i, v in enumerate((a, c)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    def mix(factor, a, c, color=False):
        n = node('ShaderNodeMix', data_type='RGBA' if color else 'FLOAT'); L.new(factor, n.inputs[0])
        for s, v in zip((6, 7) if color else (2, 3), (a, c)):
            if isinstance(v, (int, float)): n.inputs[s].default_value = v
            elif isinstance(v, tuple): n.inputs[s].default_value = (*v, 1)
            else: L.new(v, n.inputs[s])
        return n.outputs[2 if color else 0]
    def noise(vector, scale, detail=3, rough=.6):
        n = node('ShaderNodeTexNoise'); L.new(vector, n.inputs[0]); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; return n.outputs[0]
    def raised(height, strength, distance, below=None):
        n = node('ShaderNodeBump'); L.new(height, n.inputs['Height']); n.inputs['Strength'].default_value = strength; n.inputs['Distance'].default_value = distance
        if below: L.new(below, n.inputs['Normal'])
        return n.outputs[0]
    at = node('ShaderNodeTexCoord').outputs['Object']
    if f.get('clear'):  # sapphire with an anti-reflective coating: a quarter of the plain reflection, and shadows let the light through
        out = next(n for n in N if n.type == 'OUTPUT_MATERIAL'); N.remove(b)
        through = node('ShaderNodeBsdfRefraction'); through.inputs['IOR'].default_value = 1.77; through.inputs['Roughness'].default_value = 0; through.inputs['Color'].default_value = (*f['flat'], 1)
        shine = node('ShaderNodeBsdfAnisotropic'); shine.inputs['Roughness'].default_value = 0; shine.inputs['Color'].default_value = (.82, .90, 1, 1)
        edge = node('ShaderNodeFresnel'); edge.inputs[0].default_value = 1.77; both = node('ShaderNodeMixShader')
        L.new(maths('MULTIPLY', edge.outputs[0], .22), both.inputs[0]); L.new(through.outputs[0], both.inputs[1]); L.new(shine.outputs[0], both.inputs[2])
        ray = node('ShaderNodeLightPath'); last = node('ShaderNodeMixShader'); clear = node('ShaderNodeBsdfTransparent')
        L.new(maths('MAXIMUM', ray.outputs['Is Shadow Ray'], ray.outputs['Is Diffuse Ray']), last.inputs[0]); L.new(both.outputs[0], last.inputs[1]); L.new(clear.outputs[0], last.inputs[2]); L.new(last.outputs[0], out.inputs[0])
        return m
    if f.get('sunray'):  # brushed from the middle outward under a clear lacquer
        flatten = node('ShaderNodeVectorMath', operation='MULTIPLY'); L.new(at, flatten.inputs[0]); flatten.inputs[1].default_value = (1, 1, 0)
        ray = node('ShaderNodeVectorMath', operation='NORMALIZE'); L.new(flatten.outputs[0], ray.inputs[0]); lines = noise(ray.outputs[0], 130, 4, .8)
        L.new(mix(lines, tuple(c * .62 for c in f['flat']), tuple(c * 1.5 for c in f['flat']), True), b.inputs['Base Color']); b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = f['rough']
        b.inputs['Anisotropic'].default_value = .82; b.inputs['Anisotropic Rotation'].default_value = .25; L.new(node('ShaderNodeTangent', direction_type='RADIAL', axis='Z').outputs[0], b.inputs['Tangent'])
        b.inputs['Coat Weight'].default_value = .6; b.inputs['Coat Roughness'].default_value = .03
        return m
    if f.get('leather'):  # calf: fine pores between flat scales, and a colour that wears a little unevenly
        warp = node('ShaderNodeVectorMath', operation='ADD'); L.new(at, warp.inputs[0]); wide = node('ShaderNodeTexNoise'); L.new(at, wide.inputs[0]); wide.inputs['Scale'].default_value = 2.2; soft_warp = node('ShaderNodeVectorMath', operation='SCALE'); soft_warp.inputs[3].default_value = .38; L.new(wide.outputs[1], soft_warp.inputs[0]); L.new(soft_warp.outputs[0], warp.inputs[1])
        cell = node('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); L.new(warp.outputs[0], cell.inputs[0]); cell.inputs['Scale'].default_value = 3.1
        crease = node('ShaderNodeMapRange'); L.new(cell.outputs[0], crease.inputs[0]); crease.inputs[2].default_value = .34; crease.interpolation_type = 'SMOOTHSTEP'
        tone = mix(noise(at, .16, 4), tuple(c * .62 for c in f['flat']), tuple(c * 1.42 for c in f['flat']), True)
        L.new(mix(crease.outputs[0], tuple(c * .74 for c in f['flat']), tone, True), b.inputs['Base Color'])
        L.new(maths('ADD', maths('MULTIPLY', noise(at, 2.5), .25), f['rough'] - .12), b.inputs['Roughness'])
        L.new(raised(crease.outputs[0], .42, .03, raised(noise(at, 11, 3, .7), .28, .03)), b.inputs['Normal'])
        return m
    split = node('ShaderNodeSeparateXYZ'); L.new(node('ShaderNodeNewGeometry').outputs['True Normal'], split.inputs[0])
    up = maths('ABSOLUTE', split.outputs[2])
    flat, wall = maths('GREATER_THAN', up, .985), maths('LESS_THAN', up, .1)
    color = mix(wall, mix(flat, f['edge'], f['flat'], True), f['wall'], True)
    if f.get('under'): color = mix(maths('LESS_THAN', split.outputs[2], -.985), color, f['under'], True)
    rough = mix(wall, mix(flat, .07, f['rough']), f['wall_rough'])
    height = None; sides = None
    if f.get('band'):  # lines that run round the sides of the case
        level = node('ShaderNodeVectorMath', operation='MULTIPLY'); L.new(at, level.inputs[0]); level.inputs[1].default_value = (.12, .12, 24); sides = noise(level.outputs[0], 1, 5, .7)
        rough = maths('ADD', rough, maths('MULTIPLY', maths('MULTIPLY', wall, maths('SUBTRACT', sides, .5)), f['band'] * .5))
    if f.get('brush'):
        spread = node('ShaderNodeMapping')
        if f.get('turned'):  # rings around the middle of the part
            axis = node('ShaderNodeAttribute', attribute_type='OBJECT', attribute_name='axis')
            off = node('ShaderNodeVectorMath', operation='SUBTRACT'); L.new(at, off.inputs[0]); L.new(axis.outputs['Vector'], off.inputs[1])
            level = node('ShaderNodeVectorMath', operation='MULTIPLY'); L.new(off.outputs[0], level.inputs[0]); level.inputs[1].default_value = (1, 1, 0)
            length = node('ShaderNodeVectorMath', operation='LENGTH'); L.new(level.outputs[0], length.inputs[0])
            ring = node('ShaderNodeCombineXYZ'); L.new(length.outputs['Value'], ring.inputs[1]); L.new(ring.outputs[0], spread.inputs[0])
        else:
            L.new(at, spread.inputs[0]); spread.vector_type = 'TEXTURE'; spread.inputs['Rotation'].default_value[2] = rad(f['angle'])
        line = node('ShaderNodeVectorMath', operation='MULTIPLY'); L.new(spread.outputs[0], line.inputs[0]); line.inputs[1].default_value = (.35, 26, .35)
        noise = node('ShaderNodeTexNoise'); L.new(line.outputs[0], noise.inputs[0]); noise.inputs['Detail'].default_value = 5; noise.inputs['Roughness'].default_value = .7
        height = noise.outputs[0]
        rough = maths('ADD', rough, maths('MULTIPLY', maths('MULTIPLY', flat, maths('SUBTRACT', height, .5)), f['brush'] * .5))
    if f.get('grain'):
        fine = node('ShaderNodeTexNoise'); L.new(at, fine.inputs[0]); fine.inputs['Scale'].default_value = f['grains']; fine.inputs['Detail'].default_value = 3; fine.inputs['Roughness'].default_value = .75
        height = fine.outputs[0]
        if f.get('speck'):  # bright facets of the sintered grains
            cell = node('ShaderNodeTexVoronoi'); L.new(at, cell.inputs[0]); cell.inputs['Scale'].default_value = f['grains'] * 2.2
            grey = node('ShaderNodeSeparateColor'); L.new(cell.outputs['Color'], grey.inputs[0])
            bright = maths('MULTIPLY', maths('POWER', grey.outputs[0], 3), f['speck'])
            color = mix(bright, color, (.80, .79, .80), True); rough = maths('SUBTRACT', rough, maths('MULTIPLY', bright, .22))
    L.new(color, b.inputs['Base Color']); L.new(rough, b.inputs['Roughness']); b.inputs['Metallic'].default_value = 1
    if height:
        amount = f.get('brush', 0) * .10 + f.get('grain', 0) * .5
        bump = node('ShaderNodeBump'); L.new(height, bump.inputs['Height']); bump.inputs['Distance'].default_value = .02
        L.new(maths('MULTIPLY', flat if f.get('brush') else maths('SUBTRACT', 1, maths('MULTIPLY', wall, .75)), amount), bump.inputs['Strength']); L.new(bump.outputs[0], b.inputs['Normal'])
        if sides: L.new(raised(sides, f['band'] * .10, .02, bump.outputs[0]), b.inputs['Normal'])
    return m


materials = {name: material(name, f) for name, f in FINISH.items()}

def shade(bm, edges):
    """A normal for every face corner: flat faces stay flat, curved walls run smoothly, and a bevel starts and ends in line with the faces it joins."""
    bm.normal_update(); soft_angle = math.cos(rad(24)); out = []
    groups = {}
    for v in bm.verts:
        found = []
        for l in v.link_loops:
            if l.face in edges: continue
            n, weight = l.face.normal, l.face.calc_area() * l.calc_angle()
            home = next((g for g in found if g[1].dot(n) > soft_angle), None)
            if home: home[0] += n * weight; home[1] = home[0].normalized() if home[0].length else n
            else: found.append([n * weight, n.copy()])
        groups[v] = [g[1] for g in found]
    for face in bm.faces:
        for l in face.loops:
            near = groups[l.vert]
            if near: out.append(max(near, key=face.normal.dot).copy() if max(face.normal.dot(n) for n in near) > .3 else face.normal.copy())
            else:
                n = sum((f.normal * f.calc_area() for f in l.vert.link_faces if f.normal.dot(face.normal) > .5), Vector()); out.append(n.normalized() if n.length else face.normal.copy())
    return out


def refill(bm, edges):
    """The bevel leaves folded polygons inside flat faces that have holes: empty each flat face and fill it again from its outline."""
    bm.normal_update(); bm.faces.ensure_lookup_table(); seen, regions = set(), []
    for start in bm.faces:
        if start in edges or start in seen or len(start.verts) < 3: continue
        region, queue, n = [start], [start], start.normal.copy(); seen.add(start); biggest = start.calc_area()
        while queue:
            for e in queue.pop().edges:
                for f in e.link_faces:
                    if f in seen or f in edges: continue
                    area = f.calc_area()
                    if abs(f.normal.dot(n)) > .99999 or area < 1e-7: seen.add(f); region.append(f); queue.append(f)
        if len(region) > 1 or len(start.verts) > 4: regions.append((region, max(region, key=lambda f: f.calc_area()).normal.copy()))
    worst = 0
    for region, n in regions:
        inside = set(region); before = sum(f.calc_area() * (1 if f.normal.dot(n) > 0 else -1) for f in region)
        rim = [(l.vert, l.link_loop_next.vert) for f in region for l in f.loops if sum(1 for g in l.edge.link_faces if g in inside) == 1]
        inner = [e for e in {e for f in region for e in f.edges} if all(g in inside for g in e.link_faces)]
        across = n.orthogonal().normalized(); up = n.cross(across); corners = list({v for pair in rim for v in pair}); place = {v: i for i, v in enumerate(corners)}
        base = max(region, key=lambda f: f.calc_area()).calc_center_median(); flat = [Vector(((v.co - base).dot(across), (v.co - base).dot(up))) for v in corners]
        spots, _, triangles, origin, _, _ = delaunay_2d_cdt(flat, [(place[a], place[b]) for a, b in rim], [], 0, 1e-6)
        a = np.array([flat[place[p]] for p, _ in rim]); b = np.array([flat[place[q]] for _, q in rim]); keep = []
        middle = np.array([sum((spots[i] for i in t), Vector((0, 0))) / 3 for t in triangles])
        for t, (x, y) in zip(triangles, middle):   # how many times the outline runs round the triangle
            side = (b[:, 0] - a[:, 0]) * (y - a[:, 1]) - (x - a[:, 0]) * (b[:, 1] - a[:, 1])
            if ((a[:, 1] <= y) & (b[:, 1] > y) & (side > 0)).sum() - ((a[:, 1] > y) & (b[:, 1] <= y) & (side < 0)).sum() > 0: keep.append(t)
        bmesh.ops.delete(bm, geom=region, context='FACES_ONLY')
        for e in inner:
            if e.is_valid and not e.link_faces: bm.edges.remove(e)
        verts = [corners[o[0]] if o else bm.verts.new(base + across * p.x + up * p.y) for p, o in zip(spots, origin)]; after = 0
        for t in keep:
            pick = [verts[i] for i in t]
            if len(set(pick)) < 3 or bm.faces.get(pick): continue
            f = bm.faces.new(pick); f.normal_update()
            if f.normal.dot(n) < 0: f.normal_flip()
            after += f.calc_area()
        if before > .02: worst = max(worst, abs(after - before) / before)
    for v in [v for v in bm.verts if not v.link_edges]: bm.verts.remove(v)
    bm.normal_update(); return len(regions), worst


# --- Parts ------------------------------------------------------------------------------------------------------------
parts = D.collections.new('Movement'); S.collection.children.link(parts); outside = D.collections.new('Outside')
# The face of the watch: 3 o'clock along x, 12 o'clock along y, the wearer along z.
FACE = Matrix(((math.cos(rad(30)), math.cos(rad(-60)), 0), (math.sin(rad(30)), math.sin(rad(-60)), 0), (0, 0, -1)))


def stitches(o):
    """The stitches are one body with the strap: every small patch between sharp edges, in line with a seam, is thread."""
    side, length = (1, 72) if o.name == 'strap_short' else (-1, 116); turn = 80.; tilt = rad(25)
    o.data.materials.append(materials['thread']); bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); bm.faces.ensure_lookup_table(); seen = set(); count = 0
    for start in bm.faces:
        if start in seen: continue
        patch, queue = [start], [start]; seen.add(start)
        while queue:
            for e in queue.pop().edges:
                if len(e.link_faces) == 2 and e.calc_face_angle(0) > rad(35): continue
                for f in e.link_faces:
                    if f not in seen: seen.add(f); patch.append(f); queue.append(f)
        area = sum(f.calc_area() for f in patch); p = FACE.transposed() @ (sum((f.calc_center_median() * f.calc_area() for f in patch), Vector()) / max(area, 1e-9))
        s = (math.atan2(p.y * side - 21.5 + turn * math.sin(tilt), p.z + 4.6 + turn * math.cos(tilt)) - tilt) * turn
        if area < 4 and abs(abs(p.x) - (19.6 - 3.6 * s / length) / 2 + 1.7) < .6 and 5 < s < length - 3:
            for f in patch: o.data.polygons[f.index].material_index = 1
            count += 1
    bm.free(); return count


data = np.load(source)
for name in [k[:-2] for k in data.files if k.endswith('/f')]:
    mesh = D.meshes.new(name); mesh.from_pydata(data[name + '/v'].tolist(), [], data[name + '/f'].tolist()); o = D.objects.new(name, mesh)
    finish, width = next((f, w) for pattern, f, w in PARTS if re.search(pattern, o.name))
    bm = bmesh.new(); bm.from_mesh(o.data); edges = set()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    if finish != 'sapphire': bmesh.ops.dissolve_limit(bm, angle_limit=rad(.3), verts=bm.verts, edges=bm.edges, delimit={'NORMAL'})
    if width:
        sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > rad(32)]
        before = bm.calc_volume(); short = sorted(e.calc_length() for e in sharp)
        made = bmesh.ops.bevel(bm, geom=sharp, offset=width, offset_type='WIDTH', segments=2 if width >= .03 and not light else 1, profile=.6, affect='EDGES', clamp_overlap=False, loop_slide=False, miter_outer='SHARP')
        edges = set(made['faces'])
        flat, lost = refill(bm, edges)
        print('BEVEL', o.name, len(sharp), 'shortest', round(short[0], 4), 'median', round(short[len(short) // 2], 3), 'volume', round(bm.calc_volume() / before, 4), 'flat', flat, 'area', round(lost, 4))
    normals = shade(bm, edges)
    bm.to_mesh(o.data); bm.free()
    old = o.data.attributes.get('custom_normal')
    if old: o.data.attributes.remove(old)
    o.data.shade_smooth(); o.data.normals_split_custom_set(normals); o.data.update()
    o.data.materials.clear(); o.data.materials.append(materials[finish]); o['axis'] = tuple(float(x) for x in data[name + '/axis'])
    if name.startswith('strap_'): print('STITCHES', name, stitches(o), 'patches')
    (outside if re.search(OUTSIDE, name) else parts).objects.link(o)


# --- Engraving on the rotor arm ---------------------------------------------------------------------------------------
def engrave(name, text, x, y, size, turn):
    c = D.curves.new(name, 'FONT'); c.body = text; c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.space_character = 1.12
    c.font = D.fonts.load('C:/Windows/Fonts/bahnschrift.ttf', check_existing=True)
    text_object = D.objects.new('text', c); parts.objects.link(text_object); bpy.context.view_layer.update()
    mesh = D.meshes.new_from_object(text_object.evaluated_get(bpy.context.evaluated_depsgraph_get())); D.objects.remove(text_object)
    mesh.transform(Matrix.Translation((x, y, 4.956)) @ Matrix.Rotation(rad(turn), 4, 'Z')); mesh.name = name
    mesh.materials.clear(); mesh.materials.append(materials['ink'])
    o = D.objects.new(name, mesh); o['axis'] = (0., 0., 0.); parts.objects.link(o)


# The arm runs beside the middle of the rotor, 1.07 mm to the right of the axis.
along = 64.5; c, s = math.cos(rad(along)), math.sin(rad(along))
engrave('engraving[0]', 'AUTOMATIC', c * 5.6 + s * 1.12, s * 5.6 - c * 1.12, .98, along)
engrave('engraving[1]', '21 600 A/h', c * -5.9 + s * 1.05, s * -5.9 - c * 1.05, .98, along)

# --- Studio: the photograph's camera and soft boxes -------------------------------------------------------------------
cam = D.objects.new('Camera', D.cameras.new('Camera')); S.collection.objects.link(cam); S.camera = cam
cam.matrix_world = Matrix(((.98792, -.0362, .15067, 13.74), (.11603, .81727, -.56445, -54.187), (-.10271, .57511, .8116, 75.953), (0, 0, 0, 1)))
cam.data.sensor_width = 36; cam.data.lens = 5368.7 / 1880 * 36; cam.data.clip_start = 1; cam.data.clip_end = 2000


def soft(name, at, size, power, tint=(1, 1, 1), look=(0, 0, 3)):
    l = D.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = power; l.color = tint
    o = D.objects.new(name, l); S.collection.objects.link(o); o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()


soft('Key', (-34, 66, 70), (46, 26), 17000)
soft('Side', (-85, -14, 34), (14, 80), 6500)
soft('Rim', (80, 34, 26), (12, 80), 5200, (.95, .97, 1))
soft('Front', (24, -84, 20), (80, 7), 2600)
# The room: a grey sweep that is bright overhead and dark below, so that polished sides turn black as they do in the photograph.
w = D.worlds.new('Studio'); S.world = w; w.use_nodes = True; nt = w.node_tree; bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
way = nt.nodes.new('ShaderNodeTexCoord'); rise = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(way.outputs['Generated'], rise.inputs[0])
lift = nt.nodes.new('ShaderNodeMapRange'); lift.inputs[1].default_value = -1; nt.links.new(rise.outputs[2], lift.inputs[0]); nt.links.new(lift.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
stops = ramp.color_ramp.elements
for at, grey in ((.40, .012), (.49, .02), (.55, .16), (.72, .10), (.88, .34), (1, .55)):
    stop = stops.new(at); stop.color = (grey, grey, grey * 1.02, 1)
stops.remove(stops[0])
stops[len(stops) - 1].color = (.55, .55, .56, 1)
S.render.engine = 'CYCLES'; S.cycles.samples = 160; S.cycles.use_denoising = True; S.cycles.max_bounces = 10
S.render.resolution_x = S.render.resolution_y = 1880; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - High Contrast'
outside.use_fake_user = True; D.orphans_purge(do_recursive=True)

# --- The complete watch, seen from the dial side ----------------------------------------------------------------------
W = S.copy(); W.name = 'Watch'; W.use_fake_user = True   # a copied scene has no user, and Blender would not save it
for o in list(W.collection.objects): W.collection.objects.unlink(o)
W.collection.children.link(outside); W.render.resolution_x, W.render.resolution_y = 1600, 2000
flipped = w.copy(); flipped.name = 'Dial studio'; W.world = flipped
floor = next(n for n in flipped.node_tree.nodes if n.type == 'VALTORGB').color_ramp.elements[0]; floor.color = (.05, .05, .052, 1)
turned = next(n for n in flipped.node_tree.nodes if n.type == 'MAP_RANGE'); turned.inputs[1].default_value = 1; turned.inputs[2].default_value = -1


def face_on(o, at, look):
    way = Vector(look) - Vector(at); o.matrix_world = Matrix.Translation(FACE @ Vector(at)) @ (FACE @ way.to_track_quat('-Z', 'Y').to_matrix()).to_4x4()


front = D.objects.new('Dial camera', D.cameras.new('Dial camera')); W.collection.objects.link(front); W.camera = front; front.data.lens = 100; front.data.clip_end = 2000; face_on(front, (62, -92, 170), (0, -1.5, -4))
for name, at, size, power, tint in (('Dial key', (-60, 74, 62), (56, 40), 21000, (1, .985, .96)), ('Dial side', (92, 18, 40), (16, 90), 7000, (.94, .97, 1)), ('Dial front', (-30, -96, 40), (70, 12), 4200, (1, 1, 1)), ('Dial low', (86, -70, -30), (60, 40), 9000, (1, .98, .95))):
    l = D.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = power; l.color = tint
    o = D.objects.new(name, l); W.collection.objects.link(o); face_on(o, at, (0, 0, 0))
for c in (parts, outside): print('DONE', c.name, len(c.objects), 'parts', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in c.objects), 'triangles')
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(target), compress=True)
