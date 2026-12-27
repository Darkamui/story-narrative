# python tools/watch/mesh.py <watch.step> <watch.glb> <output .npz> [distance in mm, angle]
# Meshes the exact CAD shapes finer than the 3D Builds export does. Names come from the export, matched by place and size.
# Needs Python 3.12 with cadquery-ocp and numpy.
import json, struct, sys, time, collections
import numpy as np
from OCP.BRep import BRep_Tool
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.STEPControl import STEPControl_Reader
from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED, TopAbs_SOLID
from OCP.TopExp import TopExp_Explorer
from OCP.TopLoc import TopLoc_Location
from OCP.TopoDS import TopoDS
step, glb, target = sys.argv[1:4]; fine, bend = map(float, sys.argv[4:6] or (.004, .16)); T = time.time()

raw = open(glb, 'rb').read(); size = struct.unpack('<I', raw[12:16])[0]; doc = json.loads(raw[20:20 + size]); named = {}
def turn(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def visit(index, M):
    node = doc['nodes'][index]; m = np.eye(4)
    if 'matrix' in node: m = np.array(node['matrix']).reshape(4, 4).T
    else: m[:3, :3] = turn(node.get('rotation', [0, 0, 0, 1])) * np.array(node.get('scale', [1, 1, 1])); m[:3, 3] = node.get('translation', [0, 0, 0])
    M = M @ m
    if 'mesh' in node:
        lows, highs = [], []
        for p in doc['meshes'][node['mesh']]['primitives']:
            a = doc['accessors'][p['attributes']['POSITION']]; view = doc['bufferViews'][a['bufferView']]
            stride = view.get('byteStride', 12); start = 20 + size + 8 + view.get('byteOffset', 0) + a.get('byteOffset', 0)
            v = np.ndarray((a['count'], 3), '<f4', raw, start, (stride, 4)) @ M[:3, :3].T + M[:3, 3]
            lows.append(v.min(0)); highs.append(v.max(0))
        low, high = np.min(lows, 0), np.max(highs, 0)      # glTF is Y up: back to the CAD axes, Z up
        named[node['name']] = (np.array([low[0], -high[2], low[1], high[0], -low[2], high[1]]), np.array([M[0, 3], -M[2, 3], M[1, 3]]))
    for child in node.get('children', []): visit(child, M)
for root in doc['scenes'][doc.get('scene', 0)]['nodes']: visit(root, np.eye(4))
unit = 1000 if max(abs(b[0]).max() for b in named.values()) < 1 else 1

reader = STEPControl_Reader(); reader.ReadFile(step); reader.TransferRoots(); shape = reader.OneShape()
solids, look = [], TopExp_Explorer(shape, TopAbs_SOLID)
while look.More(): solids.append(TopoDS.Solid(look.Current())); look.Next()
print(len(solids), 'solids for', len(named), 'names', round(time.time() - T, 1), 's')
out = collections.defaultdict(list); used = collections.Counter()
for solid in solids:
    BRepMesh_IncrementalMesh(solid, fine, False, bend, True)
    points, faces, kinds = [], [], []; count = 0; look = TopExp_Explorer(solid, TopAbs_FACE)
    while look.More():
        face = TopoDS.Face(look.Current()); place = TopLoc_Location(); mesh = BRep_Tool.Triangulation_s(face, place); look.Next()
        if mesh is None: continue
        move = place.Transformation(); flip = face.Orientation() == TopAbs_REVERSED
        for i in range(1, mesh.NbNodes() + 1): p = mesh.Node(i).Transformed(move); points.append((p.X(), p.Y(), p.Z()))
        for i in range(1, mesh.NbTriangles() + 1):
            a, b, c = mesh.Triangle(i).Get(); faces.append((a + count - 1, (c if flip else b) + count - 1, (b if flip else c) + count - 1))
        count += mesh.NbNodes()
    v = np.array(points); key = np.round(v / 2e-5).astype(np.int64); _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
    v = v[first]; f = back.reshape(-1)[np.array(faces)]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    box = np.r_[v.min(0), v.max(0)]
    # The export turns the yoke and the setting lever the wrong way round the stem; those two are recognised by their height.
    near = min((float(np.abs(b * unit - box).max()), n) for n, (b, _) in named.items() if n not in used and n != 'dial_print')
    if near[0] > .06: near = min((float(np.abs(b[[2, 5]] * unit - box[[2, 5]]).max()), n) for n, (b, _) in named.items() if n in ('yoke', 'setting_lever'))
    # The dial print is one name for many separate letters and strokes: whatever is left and lies inside its box.
    if near[0] > .06:
        lot = named['dial_print'][0] * unit; near = (float(max((lot[:3] - box[:3]).max(), (box[3:] - lot[3:]).max(), 0)), 'dial_print')
    name = near[1]; assert near[0] < .06 and (name not in used or name == 'dial_print'), (name, near, box)
    used[name] += 1; out[name].append((v, f))
assert len(used) == len(named)
data = {}; total = 0
for name, bodies in out.items():
    base = 0; V, F = [], []
    for v, f in bodies: V.append(v); F.append(f + base); base += len(v)
    data[name + '/v'] = np.concatenate(V); data[name + '/f'] = np.concatenate(F).astype(np.int32); data[name + '/axis'] = named[name][1] * unit
    total += len(data[name + '/f'])
np.savez_compressed(target, **data); print(len(out), 'parts', total, 'triangles', round(time.time() - T, 1), 's')
