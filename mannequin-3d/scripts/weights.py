"""Bone-heat skin weights for body/man.npz -> body/skin.npz. Bones are drawn for the left side (+x) and mirrored."""
import bpy, numpy as np, scipy.sparse as sp
import os; R = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) if 'sculpt' in os.path.dirname(os.path.abspath(__file__))[-7:] else os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/').replace(os.sep, '/')
C = {'pelvis': ((0, .01, .93), (0, .015, 1.02)), 'spine': ((0, .015, 1.02), (0, .02, 1.15)), 'chest': ((0, .02, 1.15), (0, .02, 1.36)), 'neck': ((0, .01, 1.40), (0, -.02, 1.50)), 'head': ((0, -.025, 1.51), (0, -.045, 1.66))}
S = {'clav': ((.030, -.01, 1.365), (.150, .012, 1.355)), 'uarm': ((.182, .012, 1.338), (.2984, .0074, 1.071)), 'farm': ((.2984, .0074, 1.071), (.3943, -.065, .8408)), 'hand': ((.3943, -.065, .8408), (.4453, -.120, .7078)),
     'thigh': ((.095, -.005, .860), (.133, .006, .475)), 'shin': ((.133, .006, .475), (.174, .058, .085)), 'foot': ((.174, .050, .070), (.205, -.080, .020))}
BONES = {**C, **{k+'.L': v for k, v in S.items()}, **{k+'.R': tuple((-a[0], a[1], a[2]) for a in v) for k, v in S.items()}}
NAMES = list(BONES)
if __name__ == '__main__':
    d = np.load(R+'man.npz'); v, f = d['v'], d['f']; bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
    # solve heat on a lighter copy (fast, stable), then bring the weights back by nearest points
    me = bpy.data.meshes.new('m'); me.from_pydata(v.tolist(), [], f.tolist()); o = bpy.data.objects.new('m', me); s.collection.objects.link(o)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .009; bpy.context.view_layer.update(); lo = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); lo = bpy.data.objects.new('lo', lo); s.collection.objects.link(lo)
    ar = bpy.data.armatures.new('a'); a = bpy.data.objects.new('a', ar); s.collection.objects.link(a); bpy.context.view_layer.objects.active = a; bpy.ops.object.mode_set(mode='EDIT')
    for n, (h, t) in BONES.items(): b = ar.edit_bones.new(n); b.head = h; b.tail = t
    bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.select_all(action='DESELECT'); lo.select_set(True); a.select_set(True); bpy.context.view_layer.objects.active = a
    print(bpy.ops.object.parent_set(type='ARMATURE_AUTO'))
    W = np.zeros((len(lo.data.vertices), len(NAMES))); gi = {g.index: NAMES.index(g.name) for g in lo.vertex_groups}
    for x in lo.data.vertices:
        for g in x.groups: W[x.index, gi[g.group]] = g.weight
    print('no weight:', (W.sum(1) < .01).sum(), 'of', len(W)); lv = np.array([x.co for x in lo.data.vertices]); ok = W.sum(1) > .01
    from scipy.spatial import cKDTree
    q, i = cKDTree(lv[ok]).query(v, k=6); w = 1/(q+1e-4)**2; X = (W[ok][i]*w[..., None]).sum(1)/w.sum(1)[:, None]
    e = np.vstack([f[:, [i, (i+1) % 4]] for i in range(4)]); A = sp.coo_matrix((np.ones(len(e)*2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(v),)*2).tocsr(); A.data[:] = 1; L = sp.diags(1/np.asarray(A.sum(1)).ravel())@A
    for _ in range(40): X = X+.8*(L@X-X)
    X[X < .004] = 0; X /= X.sum(1)[:, None]
    # make both sides exactly alike
    m = cKDTree(v).query(v*[-1, 1, 1])[1]; mi = [NAMES.index(n[:-1]+{'L': 'R', 'R': 'L'}[n[-1]]) if n[-2:] in ('.L', '.R') else k for k, n in enumerate(NAMES)]; X = (X+X[m][:, mi])/2
    np.savez_compressed(R+'skin.npz', w=X.astype('f4')); print(X.shape, [(n, round(float(X[:, k].sum()))) for k, n in enumerate(NAMES)])
