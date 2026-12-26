"""Turn the CC0 Blender male body into the gym mannequin: bigger, sharper muscles, blank egg head, one closed skin. -> body/man.npz"""
import bpy, bmesh, numpy as np, scipy.sparse as sp, scipy.sparse.csgraph
import os; R = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) if 'sculpt' in os.path.dirname(os.path.abspath(__file__))[-7:] else os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/').replace(os.sep, '/')
d = np.load(R+'geo.npz'); V, F = d['v'], d['f']; V[:, 2] -= V[:, 2].min(); N = len(V)
def lap(F, N):
    e = np.vstack([F[:, [i, (i+1) % 4]] for i in range(4)]); A = sp.coo_matrix((np.ones(len(e)*2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (N, N)).tocsr(); A.data[:] = 1; return sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(), 1))@A
def normals(V, F):
    n = np.cross(V[F[:, 2]]-V[F[:, 0]], V[F[:, 3]]-V[F[:, 1]]); o = np.zeros_like(V)
    for i in range(4): np.add.at(o, F[:, i], n)
    return o/np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-12)
def smooth(L, X, n, k=.8):
    for _ in range(n): X = X+k*(L@X-X)
    return X
ss = lambda x, a, b: (lambda u: u*u*(3-2*u))(np.clip((x-a)/(b-a), 0, 1))
L = lap(F, N); ax = np.abs(V[:, 0])
# body mask: leave hands, feet, head and crotch alone
arm = ax > .24; hand = ss(ax, .36, .32)
M = ss(V[:, 2], .10, .20)*ss(V[:, 2], 1.45, 1.38)*np.where(arm | (ax > .3), hand, 1)
# 1. exaggerate the sculpted detail, two sizes of it
S1 = smooth(L, V, 25); S2 = smooth(L, V, 160)
V = V+M[:, None]*(.75*(V-S1)+.42*(S1-S2))
# 2. bulk: push groups out along the smooth surface normal   (x, y, z, radius xyz, amount m)
n = normals(S2, F)
B = [(.215, .0, 1.31, .075, .10, .085, .013), (.115, -.09, 1.235, .085, .06, .055, .013), (.17, .04, 1.17, .055, .07, .11, .017), (.265, -.03, 1.17, .05, .05, .075, .009), (.265, .05, 1.19, .05, .05, .075, .009), (.32, .0, 1.0, .05, .06, .07, .006),
     (.07, .03, 1.37, .05, .05, .045, .010), (.13, -.08, .68, .07, .07, .13, .012), (.175, -.02, .70, .04, .06, .12, .006), (.10, -.05, .53, .035, .04, .05, .006), (.16, .09, .33, .06, .05, .08, .010), (.11, .10, .82, .06, .05, .07, .006), (.125, -.02, .985, .06, .12, .075, -.013)]
D = np.zeros(N)
for x, y, z, a, b, c, k in B: D += k*np.exp(-(((ax-x)/a)**2+((V[:, 1]-y)/b)**2+((V[:, 2]-z)/c)**2))
V = V+n*(D*.62*ss(V[:, 2], .1, .2))[:, None]
# 3. carve the lines a sculptor would: abs, borders, chest, serratus (drawn in the front view, metres)
def seg(P, line):
    q = np.full(len(P), 9.)
    for a, b in zip(line[:-1], line[1:]):
        a, b = np.array(a), np.array(b); u = np.clip(((P-a)@(b-a))/((b-a)@(b-a)), 0, 1); q = np.minimum(q, np.linalg.norm(P-a-u[:, None]*(b-a), axis=1))
    return q
fn = normals(V, F); front = ss(-fn[:, 1], .05, .45)*(V[:, 1] < .02); P = np.c_[np.abs(V[:, 0]), V[:, 2]]
CUT = [([(0, 1.30), (0, 1.17), (0, .92)], .0075, .0060), ([(.0, 1.115), (.035, 1.118), (.066, 1.108)], .0070, .0048), ([(0, 1.055), (.035, 1.057), (.068, 1.050)], .0070, .0048), ([(0, .995), (.035, .995), (.064, .990)], .0070, .0042),
       ([(.072, 1.150), (.074, 1.08), (.072, 1.0), (.060, .93), (.035, .87)], .0085, .0055), ([(.135, .985), (.105, .945), (.07, .89), (.04, .84)], .010, .0055),
       ([(.012, 1.176), (.05, 1.160), (.10, 1.168), (.145, 1.20)], .008, .0055), ([(.150, 1.165), (.110, 1.130)], .006, .0035), ([(.150, 1.130), (.107, 1.095)], .006, .0035), ([(.148, 1.095), (.105, 1.060)], .006, .0032),
       ([(.180, 1.335), (.165, 1.28), (.172, 1.235)], .009, .0045), ([(.02, 1.345), (.08, 1.352), (.15, 1.368)], .008, .0030),
       ([(.075, .80), (.105, .70), (.115, .60)], .010, .0040), ([(.155, .74), (.150, .62), (.135, .55)], .010, .0035)]
D = np.zeros(N)
for l, w, k in CUT: q = seg(P, l); D -= k*np.exp(-(q/w)**2)
# rounded ab blocks between the cuts
for z in (1.086, 1.026, .962): D += .0045*np.exp(-(((P[:, 0]-.036)/.024)**2+((P[:, 1]-z)/.022)**2))
V = V+fn*(D*.72*front)[:, None]
q = ss(V[:, 2], 1.40, 1.49)*(ax < .12); V[:, 0] *= 1-.20*q; V[:, 1] += q*(-.030-V[:, 1])*.16                      # neck narrows into the head
# keep the arm off the ribs: find both pieces of skin below the original armpit and open a gap that closes only at the crease
from scipy.spatial import cKDTree
V0 = d['v'].copy(); V0[:, 2] -= V0[:, 2].min(); zs = 1.32
while True:
    lo = V0[:, 2] < zs; g = sp.csgraph.connected_components(L[lo][:, lo])[1]; X = V0[lo]; ga, gr, gb = g[X[:, 0].argmax()], g[X[:, 0].argmin()], g[np.abs(X-[0, 0, 1.1]).sum(1).argmin()]
    if ga != gb and gr != gb: break
    zs -= .002
kk = np.flatnonzero(lo); print('armpit at', round(zs, 3))
for side, gg in ((1, ga), (-1, gr)):
    a = kk[(g == gg)]; a = a[V0[a][:, 2] > .95]; b = kk[g == gb]; b = b[(V0[b][:, 0]*side > .08) & (V0[b][:, 2] > .95)]
    for it in range(14):
        i = cKDTree(V[b][:, 1:]).query(V[a][:, 1:], k=8)[1]; tx = (V[b][i][:, :, 0]*side).max(1); want = .011*ss(zs-V[a][:, 2], -.002, .03); need = np.clip(want-(V[a][:, 0]*side-tx), 0, .03); near = np.abs(V[b][i[:, 0]][:, 1]-V[a][:, 1]) < .01; mv = np.zeros(N); mv[a] = need*near
        j = cKDTree(V[a][:, 1:]).query(V[b][:, 1:], k=8)[1]; ax_ = (V[a][j][:, :, 0]*side).min(1); want = .011*ss(zs-V[b][:, 2], -.002, .03); need = np.clip(want-(ax_-V[b][:, 0]*side), 0, .03); near = np.abs(V[a][j[:, 0]][:, 1]-V[b][:, 1]) < .01; mv[b] = -need*near*(V[b][:, 0]*side > .13)
        V[:, 0] += side*.5*smooth(L, mv, 6)*1.4
    print('side', side, 'left to open', float(np.abs(mv).max().round(4)))
# 4. mannequin head: cut the old one off along the jaw, set an egg on the neck, fuse everything into one skin
bm = bmesh.new(); me = bpy.data.meshes.new('b'); me.from_pydata(V.tolist(), [], F.tolist()); bm.from_mesh(me)
c0 = np.array([0, -.045, 1.497]); nn = np.array([0, -.30, 1.0]); nn /= np.linalg.norm(nn)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=c0, plane_no=nn, clear_outer=True); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary]); CV = [tuple(v.co) for v in bm.verts]; bm.verts.index_update(); CF = [[v.index for v in f.verts] for f in bm.faces]; bm.free()
bpy.ops.wm.read_factory_settings(use_empty=True)
def mk(name, v, f): m = bpy.data.meshes.new(name); m.from_pydata(v, [], f); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=64, radius=1); hv = np.array([v.co for v in bm.verts]); hf = [[v.index for v in f.verts] for f in bm.faces]; bm.free()
x, y, z = hv.T; low = np.clip(-z, 0, 1)
hx = x*.0790*(1-.16*low**2); hy = np.where(y < 0, y*.098*(1-.10*low), y*.100*(1-.20*low**1.6))-.014*low**1.3; hz = z*np.where(z > 0, .108, .128); a = np.radians(3)   # skull above, chin forward below
H = np.c_[hx, -.058+hy, 1.583+hz]
k = len(CV); o = mk('man', CV+H.tolist(), CF+[[i+k for i in f] for f in hf])
r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .0036; bpy.context.view_layer.update(); m = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
v = np.empty(len(m.vertices)*3); m.vertices.foreach_get('co', v); v = v.reshape(-1, 3); f = np.empty(len(m.loops), int); m.loops.foreach_get('vertex_index', f); assert len(f) == 4*len(m.polygons); f = f.reshape(-1, 4)
# keep the biggest island only, soften the voxel steps, melt the neck joint
g = sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(f)*4), (f.ravel(), np.roll(f, 1, 1).ravel())), (len(v),)*2))[1]; keep = g == np.bincount(g).argmax(); ix = np.cumsum(keep)-1; f = ix[f[keep[f].all(1)]]; v = v[keep]
L = lap(f, len(v)); s = v
for _ in range(4): s = s+.5*(L@s-s); s = s-.52*(L@s-s)
J = np.exp(-(((v-c0)@nn)/.020)**2)*(v[:, 2] > 1.38)*np.where(v[:, 1] > -.05, 1, .35)
for _ in range(90): s = s+(J*.7)[:, None]*(L@s-s)
v = s; v[:, 0] -= (v[:, 0].max()+v[:, 0].min())/2; print('man', v.shape, f.shape, v.min(0), v.max(0)); np.savez_compressed(R+'man0.npz', v=v, f=f)
