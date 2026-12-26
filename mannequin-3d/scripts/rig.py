"""Own skinning: dual quaternions + spread-out twist + delta mush, so shoulders survive arms overhead."""
import numpy as np, scipy.sparse as sp
from weights import BONES, NAMES, R
from scipy.spatial.transform import Rotation as Ro
unit = lambda a: np.asarray(a, float)/np.linalg.norm(a)
def frame(x, h): x = unit(x); h = np.asarray(h, float); h = unit(h-x*(h@x)); return np.stack([x, h, np.cross(x, h)], 1)
def swing(a, b):
    a, b = unit(a), unit(b); c = np.cross(a, b); s = np.linalg.norm(c); return Ro.identity() if s < 1e-9 else Ro.from_rotvec(c/s*np.arctan2(s, a@b))
def lapl(f, n):
    e = np.vstack([f[:, [i, (i+1) % 4]] for i in range(4)]); A = sp.coo_matrix((np.ones(len(e)*2, 'f4'), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); A.data[:] = 1; return (sp.diags(1/np.asarray(A.sum(1)).ravel())@A).astype('f4')
def vnorm(v, f):
    n = np.cross(v[f[:, 2]]-v[f[:, 0]], v[f[:, 3]]-v[f[:, 1]]); o = np.stack([np.bincount(f.ravel(), np.repeat(n[:, k], 4), len(v)) for k in range(3)], 1); return o/np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-12)
qmul = lambda a, b: np.stack([a[..., 3]*b[..., 0]+a[..., 0]*b[..., 3]+a[..., 1]*b[..., 2]-a[..., 2]*b[..., 1], a[..., 3]*b[..., 1]-a[..., 0]*b[..., 2]+a[..., 1]*b[..., 3]+a[..., 2]*b[..., 0], a[..., 3]*b[..., 2]+a[..., 0]*b[..., 1]-a[..., 1]*b[..., 0]+a[..., 2]*b[..., 3], a[..., 3]*b[..., 3]-a[..., 0]*b[..., 0]-a[..., 1]*b[..., 1]-a[..., 2]*b[..., 2]], -1)
LBS = .5
NT = 5                                                                           # twist steps along an arm bone
class Man:
    def __init__(s, src='man'):
        d = np.load(R+f'{src}.npz'); s.v, s.f = d['v'].astype(float), d['f']; W = s.tune(np.load(R+'skin.npz')['w'].astype(float)); s.names = []; cols = []
        for k, n in enumerate(NAMES):
            if n[:4] in ('uarm', 'farm'):
                h, t = map(np.array, BONES[n]); u = np.clip((s.v-h)@(t-h)/((t-h)@(t-h)), 0, 1); u = np.clip((u-(.02 if n[0] == 'u' else .12))/.86, 0, 1)*(NT-1)
                for j in range(NT): s.names.append(f'{n}:{j}'); cols.append(W[:, k]*np.clip(1-np.abs(u-j), 0, 1))
            else: s.names.append(n); cols.append(W[:, k])
        s.W = np.stack(cols, 1).astype('f4'); s.L = lapl(s.f, len(s.v)); s.piv = s.W.argmax(1)
        # mush only where joints bend; the head, hands, feet keep their crisp shape
        c = lambda n: W[:, NAMES.index(n)]; s.mask = np.clip(1-sum(c(n)**2 for n in ('head', 'hand.L', 'hand.R', 'foot.L', 'foot.R')), 0, 1).astype('f4')[:, None]
        s.N = 60; s.s0 = s.sm(s.v.astype('f4')); s.fr0 = s.frames(s.s0); s.dl = np.einsum('nij,ni->nj', s.fr0, s.v-s.s0); r = np.linalg.norm((np.abs(s.v*[1, 0, 0])+s.v*[0, 1, 1]-s.pit)/[1, 1.6, 1], axis=1); s.dl *= (1-.92*np.exp(-(r/.060)**2))[:, None]; s.pm = np.exp(-(r/.068)**2)[:, None]
    def tune(s, W):
        '''heat weights let the arm drag the ribs along; keep the arm's pull at the armpit and the collarbone's pull at the top'''
        ss = lambda x, a, b: (lambda u: u*u*(3-2*u))(np.clip((x-a)/(b-a), 0, 1)); ix = NAMES.index; L = lapl(s.f, len(s.v)); W = W.copy(); n = s.v*[1, 1, 1]
        for S in 'LR':
            u, c, h = ix('uarm.'+S), ix('clav.'+S), ix('chest'); a = W[:, u].copy(); k = ss(a, .42, .97); beyond = W[:, ix('farm.'+S)] > .03; k = np.where(beyond, a, k); W[:, u] = k; W[:, h] += (a-k)*.55; W[:, c] += (a-k)*.45
            q = W[:, c]*(1-ss(s.v[:, 2], 1.20, 1.36)*.85); W[:, c] -= q; W[:, h] += q
        # below the armpit the arm and the trunk are separate pieces of skin: find them, and let neither pull the other
        from scipy.sparse.csgraph import connected_components as cc
        zs = 1.30
        while True:
            lo = s.v[:, 2] < zs; g = cc(L[lo][:, lo])[1]; x = s.v[lo]; ga = g[np.argmax(x[:, 0])]; gb = g[np.argmin(np.abs(x-[0, .0, 1.1]).sum(1))]
            if ga != gb: break
            zs -= .003
        k = np.flatnonzero(lo); trunk = np.zeros(len(W), bool); trunk[k[g == gb]] = 1; armv = np.zeros(len(W), bool); armv[k[g == ga]] = 1; armv[k[g == g[np.argmin(x[:, 0])]]] = 1; s.zpit = zs
        ups = [ix(b+S) for b in ('uarm.', 'farm.', 'hand.') for S in 'LR']; tr = [i for i in range(W.shape[1]) if i not in ups]
        f1 = np.where(trunk, ss(s.v[:, 2], zs-.085, zs+.03), 1); mv = W[:, ups].sum(1)*(1-f1); W[:, ups] *= f1[:, None]; W[:, ix('chest')] += mv
        f2 = np.where(armv, ss(s.v[:, 2], zs-.045, zs+.03), 1)[:, None]; W[:, tr] *= f2; W /= W.sum(1)[:, None]
        xs = s.v[armv & (s.v[:, 0] > 0) & (s.v[:, 2] > zs-.006)][:, 0].min(); s.pit = np.array([xs, .012, zs])
        # the thigh must not drag the waistband down in a deep squat: above the hip crease the skin belongs to the pelvis
        y, z = s.v[:, 1], s.v[:, 2]; bk = ss(y, -.03, .05); lo_, hi_ = .845-.055*bk, .955+.0*bk
        for S in 'LR': t = W[:, ix('thigh.'+S)]*ss(z, lo_, hi_); W[:, ix('thigh.'+S)] -= t; W[:, ix('pelvis')] += t
        for _ in range(28): W = W+.8*(L@W-W)
        W[W < .003] = 0; return W/W.sum(1)[:, None]
    def sm(s, x):
        for _ in range(s.N): x = x+s.mask*.8*(s.L@x-x)
        return x
    def frames(s, x):
        n = vnorm(x, s.f); a = x[s.f[:, 1]]-x[s.f[:, 0]]; t = np.zeros_like(x); np.add.at(t, s.f[:, 0], a) if 0 else None
        if not hasattr(s, 'nb'): s.nb = np.empty(len(x), int); s.nb[s.f[:, 0]] = s.f[:, 1]; s.nb[s.f[:, 1]] = s.f[:, 2]; s.nb[s.f[:, 2]] = s.f[:, 3]; s.nb[s.f[:, 3]] = s.f[:, 0]; s.nb = s.nb
        t = x[s.nb]-x; t -= n*(t*n).sum(1)[:, None]; t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-12); return np.stack([t, np.cross(n, t), n], 2)
    grip = 0.; _g = (0., None)
    def curled(s):
        '''fingers rolled round a bar: grip 0 = open hand, 1 = closed'''
        if s.grip <= .001: return s.v
        if s._g[0] == s.grip: return s._g[1]
        v = s.v.copy(); r = .024/s.grip
        for S, k in (('L', 1), ('R', -1)):
            m = np.array([k, 1, 1.]); a, b = (np.array(q)*m for q in BONES['hand.L']); f = unit(b-a); p = PALM*m; p = unit(p-f*(p@f)); w = np.flatnonzero(s.v[:, 0]*k > .3); d = s.v[w]-a; x = d@f; y = d@p; far = x > KNUCKLE; w, x, y = w[far], x[far]-KNUCKLE, y[far]; th = np.minimum(x/r, 2.9); q = r-y; v[w] += np.outer(q*np.sin(th)-x, f)+np.outer(r-q*np.cos(th)-y, p)
        s._g = (s.grip, v); return v
    def bind(s, i): s.si = i; s.Wx = s.W[i].mean(1)                                       # clothes take the weights of the skin they were cut from
    def deform(s, pose, mush=True, cloth=None):
        """pose: {bone: (Rotation, rest pivot, new pivot)}"""
        q = np.stack([pose[n][0].as_quat() for n in s.names]); t = np.stack([np.asarray(pose[n][2])-pose[n][0].apply(pose[n][1]) for n in s.names])
        V, W0, pv = (s.curled(), s.W, s.piv) if cloth is None else (cloth, s.Wx, s.Wx.argmax(1))
        for k in range(1, len(q)): q[k] *= np.sign(q[k]@q[0]) or 1
        D = qmul(np.c_[t, np.zeros(len(t))], q)*.5
        sg = np.sign((q[pv][:, None, :]*q[None]).sum(2)).astype('f4'); w = W0*np.where(sg == 0, 1, sg); a = w@q; b = w@D; l = np.linalg.norm(a, axis=1, keepdims=True); a /= l; b /= l
        T = 2*qmul(b, a*[-1, -1, -1, 1])[:, :3]; u = a[:, :3]; c = np.cross(u, V)+a[:, 3:]*V; x = V+2*np.cross(u, c)+T; Rm = np.stack([pose[n][0].as_matrix() for n in s.names]); y = np.einsum('nk,kij,nj->ni', W0, Rm, V, optimize=True)+W0@t; x = x+(y-x)*LBS                     # part linear: no ballooning
        if cloth is None: dq0 = x
        elif hasattr(s, 'disp'): x = x+s.disp[s.si].mean(1)                       # clothes move with the smoothed skin, so it never pokes through
        if mush and cloth is None: y = s.sm(x.astype('f4')); z = y+np.einsum('nij,nj->ni', s.frames(y), s.dl); x = x+s.mask*(z-x)
        if mush and cloth is None:
            if not hasattr(s, 'pq'): s.pq = np.flatnonzero(s.pm[:, 0] > .004); near = np.zeros(len(s.v), bool); near[s.pq] = 1; near[s.L[s.pq].indices] = 1; s.pn = np.flatnonzero(near); s.pl = s.L[s.pn][:, s.pn]; s.pk = np.where(np.isin(s.pn, s.pq), s.pm[s.pn, 0], 0)[:, None]
            y = x[s.pn]
            for _ in range(90): y = y+s.pk*.8*(s.pl@y-y)                          # iron out the armpit fold
            x = x.copy(); x[s.pn] = y
        if cloth is None: s.disp = x-dq0
        return x
KNUCKLE = .082
PALM = np.array([-.94, -.01, -.34])
def arm(side, sh, el, wr, hinge_fwd, clav, rest_wrist_dir=None, palm=(0, -1, 0), fing=None):
    """rotations for one arm from joint positions. hinge = the elbow's bending axis in the pose"""
    m = np.array([1 if side == 'L' else -1, 1, 1.]); B = {k: [np.array(p)*m for p in BONES[k+'.L']] for k in ('uarm', 'farm', 'hand')}; o = {}
    u0 = B['uarm'][1]-B['uarm'][0]; f0 = B['farm'][1]-B['farm'][0]; k = 1 if side == 'L' else -1; fwd = np.array([0, -1., 0]); h0 = np.cross(u0, fwd); u1 = el-sh; f1 = wr-el
    Ru = Ro.from_matrix(frame(u1, hinge_fwd)@frame(u0, h0).T); Sw = swing(clav.apply(u0), u1)*clav; tw = (Ru*Sw.inv()).as_rotvec()@unit(u1); tw = (tw+np.pi) % (2*np.pi)-np.pi
    for j in range(NT): o[f'uarm.{side}:{j}'] = (Ro.from_rotvec(unit(u1)*tw*j/(NT-1))*Sw, B['uarm'][0], sh)
    Rf = Ro.from_matrix(frame(f1, hinge_fwd)@frame(f0, h0).T); fd = f1 if fing is None else fing; h = B['hand']; hd = h[1]-h[0]
    Rh = Ro.from_matrix(frame(fd, palm)@frame(hd, PALM*m).T); q = Rh*Rf.inv(); t2 = q.as_rotvec()@unit(f1); t2 = (t2+np.pi) % (2*np.pi)-np.pi
    for j in range(NT): o[f'farm.{side}:{j}'] = (Ro.from_rotvec(unit(f1)*t2*j/(NT-1))*Rf, B['farm'][0], el)
    o[f'hand.{side}'] = (Rh, h[0], wr); o['_tw'] = (np.degrees(tw), np.degrees(t2)); return o
