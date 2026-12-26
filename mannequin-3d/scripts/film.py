"""Render a film.json. All commands take the film folder's film.json:
  poses                     contact sheet of every named pose (no film needed: film.py poses out.jpg [name,name])
  sheet  film.json          one small picture per half second, all shots
  still  film.json 1.2,3    full-size stills at film seconds
  render film.json          every frame, full size (only shots that changed), then frames.mp4 + tracks.json
  icons  film.json          menu pictures in the film's own body
env: SC scale (1), SPP samples (24)"""
import bpy, sys, os, math, time, json, hashlib, subprocess, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import lib, pose as PO, muscles
from lib import box, mat, Cam, lathe
from rig import Man, R
SC = float(os.environ.get('SC', 1)); SPP = int(os.environ.get('SPP', 24)); FPS = 30; MATZ = .022
POSES = json.load(open(HERE+'/poses.json')); FIELD = None
COL = {'red': ((.13, .004, .001), (1, .105, .012), (.16, .22, 1.)), 'orange': ((.14, .03, 0), (1, .27, .01), (1, .75, .3)), 'teal': ((0, .09, .06), (.02, 1., .55), (.55, 1., .85)), 'green': ((.02, .10, 0), (.13, 1., .05), (.6, 1., .5)), 'purple': ((.04, .005, .13), (.30, .06, 1.), (.75, .55, 1.)), 'blue': ((0, .03, .14), (.03, .30, 1.), (.5, .8, 1.)), 'yellow': ((.13, .09, 0), (1, .62, .02), (1, .9, .5))}
def base(w, h, alpha=False):
    s = lib.reset(1, SPP, alpha, False); r = s.render; r.engine = 'BLENDER_EEVEE_NEXT'; e = s.eevee; e.taa_render_samples = SPP; e.use_raytracing = True; e.use_shadows = True; e.shadow_ray_count = 3 if SPP > 12 else 1; e.shadow_step_count = 8; r.resolution_x, r.resolution_y = w, h; s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; return s
def glowmat(name, base_, rough, **kw):
    """surface + two glowing muscle channels (attributes litA, litB hold signed distance to the muscle edge)"""
    m = mat(name, base_, rough, 0, kw.pop('bump', 0.), kw.pop('scale', 8.), **kw); n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; ctl = {}
    N = lambda t, **k: (lambda o: ([setattr(o, a, c) for a, c in k.items()], o)[1])(n.new(t))
    def M(op, a, c=None):
        o = N('ShaderNodeMath', operation=op)
        for i, x in enumerate((a, c)):
            if x is not None: o.inputs.__getitem__(i).__setattr__('default_value', x) if isinstance(x, (int, float)) else l.new(x, o.inputs[i])
        return o.outputs[0]
    tc = N('ShaderNodeTexCoord'); no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 26; no.inputs['Detail'].default_value = 5; l.new(tc.outputs['Generated'], no.inputs['Vector']); nz = N('ShaderNodeMapRange'); l.new(no.outputs['Fac'], nz.inputs[0])
    for i, x in enumerate((.35, .7, .55, 1.35)): nz.inputs[i+1].default_value = x
    col = None; surf = b.outputs[0]
    for c in 'AB':
        f = N('ShaderNodeAttribute', attribute_name='lit'+c).outputs['Fac']; g = lambda w: M('EXPONENT', M('MULTIPLY', M('MULTIPLY', M('DIVIDE', f, w), M('DIVIDE', f, w)), -1.)); edge = M('ADD', g(.0021), M('MULTIPLY', g(.010), .045)); mr = N('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); l.new(f, mr.inputs[0]); mr.inputs[1].default_value = -.001; mr.inputs[2].default_value = .006; fill = mr.outputs[0]
        pw = N('ShaderNodeValue'); pw.outputs[0].default_value = 0; mx = N('ShaderNodeMix', data_type='RGBA'); l.new(M('MULTIPLY', M('MULTIPLY', fill, pw.outputs[0]), .97), mx.inputs[0]); mx.inputs[6].default_value = (*base_, 1)
        if col: l.new(col, mx.inputs[6])
        col = mx.outputs[2]; e1, e2 = N('ShaderNodeEmission'), N('ShaderNodeEmission'); l.new(M('MULTIPLY', M('MULTIPLY', M('MULTIPLY', fill, pw.outputs[0]), nz.outputs[0]), .80), e1.inputs[1]); l.new(M('MULTIPLY', M('MULTIPLY', edge, pw.outputs[0]), 3.2), e2.inputs[1])
        for e in (e1, e2): a = N('ShaderNodeAddShader'); l.new(surf, a.inputs[0]); l.new(e.outputs[0], a.inputs[1]); surf = a.outputs[0]
        ctl[c] = (pw.outputs[0], mx.inputs[7], e1.inputs[0], e2.inputs[0])
    l.new(col, b.inputs['Base Color']); l.new(surf, next(x for x in n if x.type == 'OUTPUT_MATERIAL').inputs[0]); m['ctl'] = 1; return m, ctl
class Body:
    def __init__(s):
        s.M = Man('dressed'); d = np.load(R+'dressed.npz'); s.si = d['si']; s.sv = d['sv'].astype(float); s.M.bind(s.si); s.F = muscles.fields(np.load(R+'man.npz')['v'].astype(float), s.M.f); m, c1 = glowmat('skin', (.50, .515, .54), .46); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Coat Weight'].default_value = .12; b.inputs['Coat Roughness'].default_value = .35
        k, c2 = glowmat('cloth', (.012, .0125, .014), .62, bump=.16, scale=220., Sheen_Weight=.35, Sheen_Roughness=.4); s.ctl = [c1, c2]; s.o = s.mesh('man', s.M.v, s.M.f, m); s.c = s.mesh('shorts', s.sv, d['sf'], k); so = s.c.modifiers.new('s', 'SOLIDIFY'); so.thickness = .003; so.offset = 1; s.c.data.materials.append(mat('band', (.022, .023, .026), .5)); bd = d['band']; s.c.data.polygons.foreach_set('material_index', [int(min(bd[i] for i in p.vertices) > .5) for p in s.c.data.polygons]); s.last = None
        for o in (s.o, s.c): [o.data.attributes.new('lit'+a, 'FLOAT', 'POINT') for a in 'AB']
    def mesh(s, name, v, f, mt): me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], [[i for i in q if i >= 0] for q in f.tolist()]); me.polygons.foreach_set('use_smooth', [True]*len(me.polygons)); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(mt); return o
    def light(s, names, ch, col):
        bad = [n for n in names if n not in s.F]; assert not bad, f'unknown muscle {bad}; have {sorted(s.F)}'; x = np.max([s.F[n] for n in names], 0) if names else np.full(len(s.M.v), -.05, 'f4'); s.o.data.attributes['lit'+ch].data.foreach_set('value', x.astype('f4')); s.c.data.attributes['lit'+ch].data.foreach_set('value', x[s.si].mean(1).astype('f4')); C = COL[col] if isinstance(col, str) else col
        for c in s.ctl: [setattr(c[ch][i+1], 'default_value', (*C[i], 1)) for i in range(3)]
    def power(s, ch, v): [setattr(c[ch][0], 'default_value', v) for c in s.ctl]
    def pose(s, p, ground=True):
        key = str(s.M.grip)+json.dumps(p, sort_keys=True, default=float)
        if s.last and s.last[0] == key: return s.last[1]
        P, J, _ = PO.solve(p); v = s.M.deform(P); c = s.M.deform(P, cloth=s.sv); dz = MATZ-min(v[:, 2].min(), c[:, 2].min()) if ground else 0; v[:, 2] += dz; c[:, 2] += dz
        for o, x in ((s.o, v), (s.c, c)): o.data.vertices.foreach_set('co', x.ravel().astype('f4')); o.data.update()
        J = {k: (np.array(x)+[0, 0, dz] if not k.startswith(('palm', 'fing')) else x) for k, x in J.items()}; s.last = (key, J); return J
class Set:
    """the dark studio. props: mat, wall, bar, dumbbells, box, bench, ball"""
    def __init__(s, shot):
        s.ob = []; s.follow = []; s.lamps = []; props = shot.get('props', ['mat']); wall = next((p for p in props if p == 'wall' or isinstance(p, dict) and 'wall' in p), None); before = set(bpy.data.objects); dark = mat('dark', (.0115, .0165, .0195), .60, 0, .05, 60., .06); y = .138 if wall == 'wall' else (-wall['wall'] if wall else 3.6)
        box(60, 60, .2, 0, mat('fl', (.022, .027, .032), .5, 0, .05, 40.), (0, 0, -.1)); steel = mat('steel', (.32, .34, .37), .28, 1.); rub = mat('rub', (.02, .022, .026), .6, 0, .1, 90.)
        for p in props:
            k, a = (p, {}) if isinstance(p, str) else next(iter(p.items())); a = a if isinstance(a, dict) else {}
            if k == 'mat':
                w, d = a.get('size', [2.7, .92] if wall else [1.0, 2.1]); c = a.get('at', [0, -(y-d/2-.01)] if wall else [0, 0]); o = box(w, d, MATZ, .008, mat('mat', (.036, .042, .050), .7, 0, .22, 320.), (c[0], -c[1], MATZ/2)); o.rotation_euler.z = math.radians(a.get('turn', 0))
            elif k == 'bar': o = lathe([(0, -.62), (.014, -.62), (.014, .62), (0, .62)], steel, 32); s.follow.append(('bar', o, a))
            elif k == 'dumbbells':
                for S in 'LR': o = lathe([(0, -.13), (.046, -.13), (.05, -.12), (.05, -.065), (.046, -.055), (.014, -.055), (.014, .055), (.046, .055), (.05, .065), (.05, .12), (.046, .13), (0, .13)], rub, 40); s.follow.append(('db'+S, o, a))
            elif k in ('box', 'bench'): w, d, h = a.get('size', [.5, .4, .45] if k == 'box' else [.36, 1.2, .43]); c = a.get('at', [0, -.1]); box(w, d, h, .02, rub, (c[0], -c[1], h/2+MATZ))
            elif k == 'ball': r = a.get('r', .3); c = a.get('at', [0, 0, r]); bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=64, ring_count=32, location=(c[0], -c[1], c[2])); bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(rub)
            elif k != 'wall': raise SystemExit(f'unknown prop {k}')
        az = math.radians(np.mean(shot.get('camera', {}).get('az', 0))); az = 0 if wall else az; rot = lib.Matrix.Rotation(az, 3, 'Z'); bk = box(60, .2, 14, 0, dark, tuple(rot@lib.Vector((0, y+.1, 6)))); bk.rotation_euler.z = az; z = shot.get('light_height', 1.15)
        def L(p, t, size, pw, col, sy=None, sp=math.pi): o = lib.area(tuple(rot@lib.Vector(p)), tuple(rot@lib.Vector(t)), size, pw*2.9, col, sy, spread=sp)
        L((-2.3, -2.5, 3.9), (0, 0, z), 1.2, 25, (.95, .97, 1.), sp=2.0); L((3.0, -3.4, 1.4), (0, 0, z), 2.4, 5.5, (.62, .78, 1.)); L((.15, -.75, 3.7), (0, 0, z), .8, 9, (.86, .93, 1.), sp=1.7); ry = -.16 if wall else 1.1
        for k in (-1, 1): L((k*1.55, ry, z+(.3 if wall else 1.0)), (0, .02, z+(.1 if wall else -.1)), .22, 6 if wall else 11, (.70, .77, 1.), 2.2 if wall else 1.6, 1.5 if wall else .9)
        s.ob = [o for o in bpy.data.objects if o not in before]
    def update(s, J):
        def put(o, c, d): o.location = c; o.rotation_euler = lib.Vector(d).to_track_quat('Z', 'Y').to_euler()
        for k, o, a in s.follow:
            if k == 'bar': put(o, (J['gripL']+J['gripR'])/2, J['gripL']-J['gripR'])
            else: S = k[-1]; put(o, J['grip'+S], np.cross(J['palm'+S], J['fing'+S]))
    def clear(s): [bpy.data.objects.remove(o) for o in s.ob]
mixn = lambda a, u: np.array(a[0], float)+(np.array(a[1], float)-np.array(a[0], float))*u
def camera(C, shot, t):
    c = {**dict(az=0, el=2, dist=6.3, look=[0, 0, 1.05], lens=70), **shot.get('camera', {})}; u = PO.io(np.clip(t/shot['dur'], 0, 1)) if c.get('ease', 'smooth') == 'smooth' else t/shot['dur']; g = lambda k, nest: (mixn(c[k], u) if isinstance(c[k][0] if isinstance(c[k], list) else 0, list) or (not nest and isinstance(c[k], list)) else np.array(c[k], float))
    az, el, dist, lens, L = math.radians(g('az', 0)), math.radians(g('el', 0)), float(g('dist', 0)), float(g('lens', 0)), PO.wv(g('look', 1), 1); C.at((L[0]+dist*math.sin(az)*math.cos(el), L[1]-dist*math.cos(az)*math.cos(el), max(.08, L[2]+dist*math.sin(el))), tuple(L), lens=lens)
def curve(k, t):
    if t <= k[0][0]: return k[0][1]
    for a, b in zip(k, k[1:]):
        if t < b[0]: return a[1]+(b[1]-a[1])*lib.ss(t, a[0], b[0])
    return k[-1][1]
def bloom(s, h):
    s.view_layers[0].use_pass_emit = True; s.use_nodes = True; t = s.node_tree; t.nodes.clear(); r = t.nodes.new('CompositorNodeRLayers'); out = r.outputs['Image']
    for size, k in ((.012, .55), (.05, .40)): b = t.nodes.new('CompositorNodeBlur'); b.filter_type = 'FAST_GAUSS'; b.size_x = b.size_y = int(h*size); t.links.new(r.outputs['Emit'], b.inputs[0]); m = t.nodes.new('CompositorNodeMixRGB'); m.blend_type = 'ADD'; m.inputs[0].default_value = k; t.links.new(out, m.inputs[1]); t.links.new(b.outputs[0], m.inputs[2]); out = m.outputs[0]
    t.links.new(out, t.nodes.new('CompositorNodeComposite').inputs[0])
def setup(shot, B): B.M.grip = shot.get('grip', 1. if any(k in json.dumps(shot.get('props', [])) for k in ('bar', 'dumbbell')) else 0.); B.light(shot.get('muscles', []), 'A', shot.get('color', 'red')); B.light(shot.get('muscles2', []), 'B', shot.get('color2', 'orange')); return Set(shot)
def frame(shot, B, S, C, t, F):
    ps = {**POSES, **F.get('poses', {})}; J = B.pose(PO.at_time(shot['keys'], t, ps), shot.get('ground', True)); S.update(J); d = shot['dur']; dflt = [[0, 0], [.35, 1], [max(.4, d-.5), 1], [d-.1, 0]]
    B.power('A', curve(shot.get('glow', dflt), t)*(1+.08*math.sin(t*7))); B.power('B', curve(shot.get('glow2', shot.get('glow', dflt)), t)); camera(C, shot, t); return J
def sheet(files, out, cols, w): n = len(files); rows = -(-n//cols); lst = out+'.txt'; open(lst, 'w').write(''.join(f"file '{f}'\nduration 1\n" for f in files)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-vf', f'scale={w}:-1,tile={cols}x{rows}', '-frames:v', '1', out]); os.remove(lst)
VIEWS = {'chest': (-1, 1.185, 2.05, ['pec']), 'abs': (-1, 1.02, 1.9, ['abs', 'oblique']), 'shoulders': (-1, 1.25, 2.05, ['delt']), 'arms': (-1, 1.12, 2.5, ['biceps', 'forearm']), 'back': (1, 1.215, 2.05, ['trap', 'lat', 'infra', 'delt']), 'glutes': (1, .86, 1.9, ['glute', 'lowback']), 'legs': (-1, .52, 2.6, ['quad', 'shin']), 'hams': (1, .52, 2.6, ['ham', 'calf'])}
if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'poses':
        names = sys.argv[3].split(',') if len(sys.argv) > 3 else list(POSES); s = base(300, 400); bloom(s, 400); B = Body(); C = Cam(70, 0); S = Set({'dur': 1, 'camera': {'az': 40}}); B.light(['quad', 'delt', 'pec', 'glute', 'ham', 'lat'], 'A', 'red'); tmp = os.path.abspath(sys.argv[2])+'_'; fs = []
        for n in names:
            J = B.pose(PO.at_time([[0, n]], 0, POSES)); S.update(J); c = (J['head']+J['hips']+J['ankleL']+J['ankleR'])/4
            for a, az in (('a', 48), ('b', -8)): camera(C, {'dur': 1, 'camera': dict(az=az, el=9, dist=5.6, look=[c[0], -c[1], max(.55, c[2]*1.05)])}, 0); f = f'{tmp}{len(fs):03d}.png'; s.render.filepath = f; bpy.ops.render.render(write_still=True); fs.append(f)
            print('done', n, flush=True)
        sheet(fs, os.path.abspath(sys.argv[2]), 10, 200); [os.remove(f) for f in fs]; sys.exit()
    film = os.path.abspath(sys.argv[2]); D = os.path.dirname(film)+'/'; F = json.load(open(film, encoding='utf-8')); W, H = F.get('size', [1080, 1920]); os.makedirs(D+'out', exist_ok=True); st = np.cumsum([0]+[x['dur'] for x in F['shots']])
    if mode == 'icons':
        os.makedirs(D+'comp/assets', exist_ok=True); s = base(520, 600, True); B = Body(); C = Cam(90, 0); [lib.area((x, y, z), (0, 0, 1.2), q, p*2.9) for x, y, z, q, p in ((-1.6, -3, 3.2, 1.2, 22), (2.5, -2.5, 1.5, 2, 5), (-1.6, 3, 3.2, 1.2, 22), (2.5, 2.5, 1.5, 2, 5))]; B.o.data.vertices.foreach_set('co', B.M.v.ravel().astype('f4'))
        for it in F['menu']['items']:
            y, z, d, ms = VIEWS[it['icon']]; B.light(it.get('muscles', ms), 'A', it.get('color', 'teal'))
            for sfx, p in (('off', 0), ('on', .62)): B.power('A', p); C.at((0, y*d, z), (0, 0, z)); s.render.filepath = f"{D}comp/assets/icon-{it['icon']}-{sfx}.png"; bpy.ops.render.render(write_still=True)
            print('done', it['icon'], flush=True)
        sys.exit()
    k = .25 if mode == 'sheet' else SC; w, h = int(W*k)//2*2, int(H*k)//2*2
    if mode == 'sheet': SPP = 8
    s = base(w, h); bloom(s, h); B = Body(); C = Cam(70, 0); files = []; tracks = []
    from bpy_extras.object_utils import world_to_camera_view as w2c
    want = [float(x) for x in sys.argv[3].split(',')] if mode == 'still' else None
    for i, shot in enumerate(F['shots']):
        n = round(shot['dur']*FPS); ts = [f/FPS for f in range(n)] if mode == 'render' else (list(np.arange(.05, shot['dur'], .5)) if mode == 'sheet' else [t-st[i] for t in want if st[i] <= t < st[i+1]])
        if not ts: continue
        S = setup(shot, B); key = hashlib.md5(json.dumps([shot, [PO.named(q[1], {**POSES, **F.get('poses', {})}) for q in shot['keys']], w, h, SPP], sort_keys=True).encode()).hexdigest()[:10]; fd = f'{D}out/frames/{i:02d}-{key}/'; os.makedirs(fd, exist_ok=True) if mode == 'render' else 0; t0 = time.time()
        for q, t in enumerate(ts):
            p = f'{fd}{q:04d}.png' if mode == 'render' else (f'{D}out/s{len(files):03d}.png' if mode == 'sheet' else f'{D}out/still-{st[i]+t:06.2f}.png'); files.append(p)
            if mode == 'render' and os.path.exists(p) and os.path.exists(p+'.j'): tracks.append(json.load(open(p+'.j'))); continue
            J = frame(shot, B, S, C, t, F); s.render.filepath = p; bpy.ops.render.render(write_still=True)
            if mode == 'render': bpy.context.view_layer.update(); tr = {a: [round(float(c.x*W), 1), round(float((1-c.y)*H), 1)] for a, x in J.items() if not a.startswith(('palm', 'fing')) for c in [w2c(s, C.o, lib.Vector(x))]}; json.dump(tr, open(p+'.j', 'w')); tracks.append(tr)
        S.clear(); print(f'shot {i+1}/{len(F["shots"])}: {len(ts)} frames, {time.time()-t0:.0f} s', flush=True)
    if mode == 'sheet': sheet(files, D+'out/sheet.jpg', min(10, len(files)), 200); [os.remove(f) for f in files]
    if mode == 'render':
        os.makedirs(D+'comp/assets', exist_ok=True); json.dump(tracks, open(D+'out/tracks.json', 'w')); lst = D+'out/list.txt'; open(lst, 'w').write(''.join(f"file '{f}'\nduration {1/FPS:.6f}\n" for f in files)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-r', str(FPS), '-frames:v', str(len(files)), '-c:v', 'libx264', '-crf', '12', '-g', '1', '-pix_fmt', 'yuv420p', D+'comp/assets/shot.mp4']); print('frames.mp4 ->', D+'comp/assets/shot.mp4')
