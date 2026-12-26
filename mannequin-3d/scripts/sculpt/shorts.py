"""Fitted black shorts cut from the smoothed hips, and the body tucked in underneath. man.npz -> dressed.npz"""
import bpy, bmesh, sys, os, numpy as np; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from rig import lapl, vnorm, R
from scipy.spatial import cKDTree
ss = lambda x, a, b: (lambda u: u*u*(3-2*u))(np.clip((x-a)/(b-a), 0, 1))
TOP, HEM = .958, .700
if __name__ == '__main__':
    d = np.load(R+'man.npz'); v, f = d['v'], d['f']; L = lapl(f, len(v)); z = v[:, 2]; arm = np.abs(v[:, 0]) > .235
    m = (ss(z, HEM-.01, HEM+.04)*(1-ss(z, TOP-.03, TOP+.01))*~arm)[:, None]; b = v.astype('f8')
    hi = m*ss(z, .755, .83)[:, None]
    for k in range(260): b = b+(m if k < 45 else hi)*.8*(L@b-b)                                        # cloth bridges the dips and flattens the front
    mc = m*(np.exp(-(v[:, 0]/.055)**2)*(v[:, 1] < .0)*ss(z, .755, .79)*ss(z, .95, .90))[:, None]
    b[:, 1] = np.where((mc[:, 0] > 0), b[:, 1]+mc[:, 0]*np.maximum(0, -.078-b[:, 1]-.10*np.clip(z-.80, 0, .2)), b[:, 1])
    for _ in range(500): b = b+mc*.8*(L@b-b)
    b += vnorm(b, f)*m*.004                                                        # smoothing shrinks: give the volume back
    n = vnorm(b, f); q = (z > HEM-.06) & (z < TOP+.04) & ~arm; keep = q[f].all(1); ix = np.cumsum(q)-1
    me = bpy.data.meshes.new('s'); me.from_pydata(b[q].tolist(), [], ix[f[keep]].tolist()); bm = bmesh.new(); bm.from_mesh(me)
    def cut(co, no): bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)
    cut((0, 0, TOP), (0, .10, 1)); cut((0, 0, HEM), (0, .06, -1)); bmesh.ops.triangulate(bm, faces=[p for p in bm.faces if len(p.verts) > 4]); bm.verts.index_update()
    sv = np.array([p.co for p in bm.verts]); sf = [[p.index for p in g.verts] for g in bm.faces]; i = cKDTree(b).query(sv, k=4)[1]; sn = n[i].mean(1); sn /= np.linalg.norm(sn, axis=1, keepdims=True)
    x, y, h = sv[:, 0], sv[:, 1], sv[:, 2]; hem = ss(h, HEM+.09, HEM); an = np.arctan2(y, np.abs(x)-.10); off = .0045+.0022*hem+.0014*hem*np.sin(an*5+x*30)
    r = np.hypot(np.abs(x)*1.0, (h-.80)); th = np.arctan2(h-.80, np.abs(x)); off += .0015*np.sin(h*105+np.abs(x)*62+np.sin(x*23+1)*1.3)*np.exp(-((h-.80)/.045)**2)*np.exp(-((np.abs(x)-.075)/.05)**2)+.0010*np.sin(h*120+np.sin(an*2+x*9)*2.6)*np.exp(-((h-.885)/.035)**2)   # creases from the crotch, folds under the band
    band = ss(h, TOP-.042, TOP-.037); off = off*(1-band)+.0075*band
    sv = sv+sn*off[:, None]; body = b-n*m*.003
    import scipy.sparse as sp                                                     # last pass on the cloth itself: one clean front panel
    e = np.array([(p.verts[0].index, p.verts[1].index) for p in bm.edges]); A = sp.coo_matrix((np.ones(len(e)*2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(sv),)*2).tocsr(); Lc = sp.diags(1/np.asarray(A.sum(1)).ravel())@A
    pin = np.array([not p.is_boundary for p in bm.verts]); c = (ss(np.abs(x), .078, .035)*ss(h, HEM+.004, HEM+.03)*ss(h, .90, .86)*(y < .0)*pin)[:, None]
    for _ in range(900): sv = sv+c*.8*(Lc@sv-sv)
    body[:, 1] += .028*ss(np.abs(v[:, 0]), .085, .05)*ss(z, .725, .76)*ss(z, .92, .88)*(v[:, 1] < 0)
    np.savez_compressed(R+'dressed.npz', v=body, f=f, sv=sv, sf=np.array([g if len(g) == 4 else g+[-1] for g in sf]), si=i, band=band); print('shorts', len(sv), len(sf))
