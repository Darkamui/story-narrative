# blender -b <look.blend> -P web.py -- <config.json> <work dir>
# Turns the finished Blender model into web parts: one mesh per different part, a texture sheet for faces
# with room for detail, and colour kept at the corners for the small pieces (components, fins, wire, screws).
import bpy, bmesh, sys, os, re, json, time, math, numpy as np
cfgp, W = sys.argv[-2:]
C = json.load(open(cfgp)); os.makedirs(W, exist_ok=True)
D = bpy.data; S = bpy.context.scene; T = time.time()
def mark(*a): print('MARK', round(time.time() - T, 1), *a, flush=True)
def act(v):
    bpy.ops.object.select_all(action='DESELECT')
    for x in v: x.select_set(True)
    bpy.context.view_layer.objects.active = v[0]
def edit(v, *ops):
    act(v); bpy.ops.object.mode_set(mode='EDIT')
    for f in ops: f()
    bpy.ops.object.mode_set(mode='OBJECT')
def uvs(o):
    a = np.empty(len(o.data.loops) * 2); o.data.uv_layers['uv'].data.foreach_get('uv', a); return a.reshape(-1, 3, 2)
def put(o, a, layer='uv'): o.data.uv_layers[layer].data.foreach_set('uv', np.ravel(a))
FLAT = (.997, .997)          # a plain white texel; faces placed here take everything from their corners

# 1. parts, and the different shapes they use
types = {}; inst = []; bymesh = {}
for o in sorted([o for o in D.objects if o.type == 'MESH'], key=lambda o: [t.zfill(4) if t.isdigit() else t for t in re.split(r'(\d+)', o.name)]):
    if o.name in C['skip'] or o.hide_render: continue
    key = o.data.name
    if key not in bymesh:
        n = re.sub(r'\W+', '_', re.sub(r'\[\d+\]', '', o.name)); n = C.get('shape', {}).get(n, n)
        while n in types: n += '_b'
        w = D.objects.new('W_' + n, o.data.copy()); w.data.name = 'W_' + n; w.scale = o.matrix_world.to_scale(); S.collection.objects.link(w)
        for i, s in enumerate(o.material_slots): w.data.materials[i] = s.material
        types[n] = dict(o=w, sheet=C['sheet'].get(n, C['main'])); bymesh[key] = n
    p, q, s = o.matrix_world.decompose()
    if max(s) - min(s) > 1e-6: mark('UNEVEN SCALE', o.name, s)
    inst.append([re.sub(r'\[(\d+)\]', r'_\1', o.name), bymesh[key], [round(x, 6) for x in p], [round(x, 6) for x in (q.x, q.y, q.z, q.w)]])
for o in D.objects:
    if not o.name.startswith('W_'): o.hide_render = True
mark('shapes', len(types), 'parts', len(inst))

# 2. fewer triangles where nobody can see them
for n, t in types.items():
    o = t['o']; r = next((v for k, v in C['reduce'].items() if re.fullmatch(k, n)), 1); act([o])
    if r < 1:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = r; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
        for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
        crease = next((v for k, v in C.get('crease', {}).items() if re.fullmatch(k, n)), None)
        if crease:      # small raised details, such as stitches, must not bend the shading of the surface round them
            bm = bmesh.new(); bm.from_mesh(o.data)
            for e in bm.edges:
                if len(e.link_faces) == 2 and (e.link_faces[0].material_index != e.link_faces[1].material_index or e.calc_face_angle(0) > math.radians(crease)): e.smooth = False
            bm.to_mesh(o.data); bm.free(); o.data.update()
    m = o.modifiers.new('t', 'TRIANGULATE'); m.keep_custom_normals = True; bpy.ops.object.modifier_apply(modifier='t')

# 3. which faces go on the sheet
def pieces(me):
    par = np.arange(len(me.vertices)); e = np.empty(len(me.edges) * 2, np.int64); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
    while True:
        a, b = par[e[:, 0]], par[e[:, 1]]; m = np.minimum(a, b); q = par.copy()
        np.minimum.at(q, a, m); np.minimum.at(q, b, m); q = q[q]
        if (q == par).all(): return par
        par = q
tex = {}
for n, t in types.items():
    o = t['o']; me = o.data; nf = len(me.polygons)
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    fv = np.empty(nf * 3, np.int64); me.polygons.foreach_get('vertices', fv); fv = fv.reshape(-1, 3)
    mi = np.empty(nf, np.int64); me.polygons.foreach_get('material_index', mi)
    fm = np.array([s.material.name if s.material else '' for s in o.material_slots])[mi]
    on = np.ones(nf, bool)
    if any(re.fullmatch(k, n) for k in C['corner']): on[:] = False
    elif n in C.get('only', {}):          # a populated board: its two flat faces on the sheet, everything soldered to it at the corners
        nr = np.empty(nf * 3); me.polygons.foreach_get('normal', nr); nr = np.abs(nr.reshape(-1, 3)); on = np.isin(fm, C['only'][n])
        if n in C.get('boards', []): on &= nr[:, int(np.argmin(o.dimensions))] > .9
    elif n not in C['full']:
        co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); g = pieces(me)
        lo = np.full((len(g), 3), 9.); hi = -lo; np.minimum.at(lo, g, co); np.maximum.at(hi, g, co)
        on = np.linalg.norm(hi - lo, axis=1)[g[fv[:, 0]]] * o.scale[0] > C['small']
        on &= ~np.isin(fm, C['cornerMaterials'])
    tex[n] = on
    for nm in ('uv', 'surf', 'glow'): me.uv_layers.new(name=nm)
    me.uv_layers['uv'].active = True; me.uv_layers['uv'].active_render = True
    a = np.zeros((nf * 3, 2)); a[:, 0] = np.repeat(np.isin(fm, C.get('glow', [])), 3); put(o, a, 'glow')
    me.polygons.foreach_set('select', on)
    if on.any(): edit([o], lambda: bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0))
    if n in C.get('boards', []):           # boards are projected straight down, one piece a side
        ax = int(np.argmin(o.dimensions)); i, j = [x for x in range(3) if x != ax]; co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
        nr = np.empty(nf * 3); me.polygons.foreach_get('normal', nr); side = nr.reshape(-1, 3)[:, ax] > 0; k = 1 / np.ptp(co, 0).max()
        put(o, np.stack([co[fv][..., i] * k + side[:, None] * 9, co[fv][..., j] * k], -1))
def link(k, n):                              # smallest label over everything that shares a key
    lab = np.arange(n); f = np.repeat(np.arange(n), len(k) // n); m = k.max() + 1
    while True:
        b = np.full(m, n); np.minimum.at(b, k, lab[f]); q = np.full(n, n); np.minimum.at(q, f, b[k]); q = np.minimum(q, lab); q = q[q]
        if (q == lab).all(): return lab
        lab = q
def shelf(w, h, m):                          # skyline packing of boxes into a strip one unit wide; returns positions and the height used
    sky = [[0., 0., 1.]]; P = np.zeros((len(w), 2)); top = 0
    for i in np.argsort(-h):
        a, b = w[i] + m, h[i] + m; best = None
        for s0 in range(len(sky)):
            x = sky[s0][0]
            if x + a > 1: break
            y = 0; s1 = s0
            while s1 < len(sky) and sky[s1][0] < x + a: y = max(y, sky[s1][1]); s1 += 1
            if best is None or y < best[0]: best = (y, x)
        if best is None: return P, 9.
        y, x = best; P[i] = x, y; top = max(top, y + b); new = []
        for sx, sy, sw in sky:
            e = sx + sw
            if e <= x or sx >= x + a: new.append([sx, sy, sw]); continue
            if sx < x: new.append([sx, sy, x - sx])
            if e > x + a: new.append([x + a, sy, e - x - a])
        new.append([x, y + b, a]); sky = sorted(new)
        k = 0
        while k < len(sky) - 1:
            if abs(sky[k][1] - sky[k + 1][1]) < 1e-9: sky[k][2] += sky[k + 1][2]; del sky[k + 1]
            else: k += 1
    return P, top
for k in sorted({t['sheet'] for t in types.values()}):
    v = [t['o'] for n, t in types.items() if t['sheet'] == k and tex[n].any()]; isl = []
    for o in v:
        n = o.name[2:]; on = np.nonzero(tex[n])[0]; a = uvs(o)[on]; me = o.data
        fv = np.empty(len(me.polygons) * 3, np.int64); me.polygons.foreach_get('vertices', fv); fv = fv.reshape(-1, 3)[on]
        co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3) * o.scale[0]
        key = np.concatenate([fv.ravel()[:, None], np.round(a.reshape(-1, 2) * 1e6).astype(np.int64)], 1)
        _, key = np.unique(key, axis=0, return_inverse=True); g = link(key.ravel(), len(on))
        q = co[fv]; aw = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) / 2
        d, e = a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]; au = np.abs(d[:, 0] * e[:, 1] - d[:, 1] * e[:, 0]) / 2
        for r in np.unique(g):
            m = g == r; z, u = aw[m].sum(), au[m].sum(); ext = np.linalg.norm(np.ptp(q[m].reshape(-1, 3), 0))
            if u <= 0 or ext < C['sliver'] or z / ext < C['sliver'] * .3: tex[n][on[m]] = False; continue
            p = a[m].reshape(-1, 2) * math.sqrt(z / u) * C.get('sharp', {}).get(n, 1); p -= p.mean(0)      # turned to its tightest box
            best = min((np.prod(np.ptp(p @ np.array([[math.cos(x), -math.sin(x)], [math.sin(x), math.cos(x)]]), 0)), x) for x in np.linspace(0, math.pi / 2, 31)[:-1])[1]
            p = p @ np.array([[math.cos(best), -math.sin(best)], [math.sin(best), math.cos(best)]])
            if np.ptp(p[:, 0]) < np.ptp(p[:, 1]): p = p[:, ::-1] * [1, -1]
            if np.ptp(p[:, 0]) > 1.6 * ext * C.get('sharp', {}).get(n, 1): mark('stretched', n, len(p) // 3, round(ext, 4), round(np.ptp(p[:, 0]), 4)); tex[n][on[m]] = False; continue
            p -= p.min(0); isl.append([o, on[m], p, *p.max(0)])
    w, h = np.array([i[3] for i in isl]), np.array([i[4] for i in isl]); lo, hi = 0, 2 / math.sqrt((w * h).sum()); mg = 5 / 4096
    for _ in range(14):
        f = (lo + hi) / 2; P, H = shelf(w * f, h * f, mg)
        if H <= 1: lo = f
        else: hi = f
    P, H = shelf(w * lo, h * lo, mg); U = {o.name: uvs(o) for o in v}; A = 0
    for (o, fs, p, *_), at in zip(isl, P): U[o.name][fs] = ((p * lo + at) * .988 + .003).reshape(-1, 3, 2); A += (p.max(0) * lo).prod()
    for o in v: a = U[o.name]; a[~tex[o.name[2:]]] = FLAT; put(o, a)
    mark('sheet', k, 'shapes', len(v), 'islands', len(isl), 'boxes fill', round(A, 2), 'mm a texel at 4096', round(1000 / (lo * .988 * 4096), 3))
for n, t in types.items():
    if not tex[n].any(): put(t['o'], np.tile(FLAT, len(t['o'].data.loops)))
mark('triangles', sum(len(t['o'].data.polygons) for t in types.values()), 'drawn', sum(len(types[i[1]]['o'].data.polygons) for i in inst), 'corner-coloured', sum(int((~v).sum()) for v in tex.values()))
json.dump(dict(types={n: t['sheet'] for n, t in types.items()}, parts=inst), open(W + '/layout.json', 'w'))
np.savez(W + '/tex.npz', **tex)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(W + '/web.blend'), copy=True); mark('SAVED')
