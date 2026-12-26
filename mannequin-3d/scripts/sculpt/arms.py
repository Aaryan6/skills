"""Lean athletic arms: slimmer, longer, with real biceps / triceps / shoulder lines and calmer fingers. man0.npz -> man.npz (then weights.py, shorts.py)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); import numpy as np, sys
from scipy.sparse.csgraph import connected_components as cc
from rig import lapl, vnorm, R
ss = lambda x, a, b: (lambda u: u*u*(3-2*u))(np.clip((x-a)/(b-a), 0, 1)); un = lambda a: a/np.linalg.norm(a)
S, E, W = map(np.array, [(.182, .012, 1.338), (.284, .008, 1.104), (.374, -.060, .888)])
UP, FO = .036, .016                                                            # extra length (m): upper arm, forearm
def build():
    d = np.load(R+'man0.npz'); v, f = d['v'].copy(), d['f']; L = lapl(f, len(v)).astype(float); zs = 1.28
    while True:
        lo = v[:, 2] < zs; g = cc(L[lo][:, lo])[1]; x = v[lo]; ga, gr, gb = g[x[:, 0].argmax()], g[x[:, 0].argmin()], g[np.abs(x-[0, 0, 1.1]).sum(1).argmin()]
        if ga != gb and gr != gb: break
        zs -= .002
    k = np.flatnonzero(lo); armc = np.zeros(len(v), bool); armc[k[(g == ga) | (g == gr)]] = 1; side = np.sign(v[:, 0]); p = v*np.c_[side, np.ones(len(v)), np.ones(len(v))]
    a1, a2 = un(E-S), un(W-E); L1, L2 = np.linalg.norm(E-S), np.linalg.norm(W-E); print('armpit', zs)
    # one running length along the arm: 0 shoulder, 1 elbow, 2 wrist
    s1 = (p-S)@a1/L1; s2 = 1+(p-E)@a2/L2; s = np.where(s1 < 1, s1, np.maximum(1, s2)); arm = armc | ((p[:, 2] >= zs) & (s1 > -.45) & (p[:, 0] > .165))
    m = arm.astype(float)*ss(s1, .16, .52)
    for _ in range(25): m = m+.8*(L@m-m)
    m = m*np.where(armc, 1, ss(p[:, 0], .165, .20))
    # centre line of the real arm
    T = np.linspace(.60, 2, 30); C = []
    for t in T: q = armc & (np.abs(s-t) < .03); C.append((p[q].max(0)+p[q].min(0))/2)
    C = np.array(C); C = np.array([np.average(C, axis=0, weights=np.exp(-((T-t)/.10)**2)) for t in T]); ctr = np.stack([np.interp(s, T, C[:, i]) for i in range(3)], 1); hi = s < .60; ctr[hi] = S+a1*(s1[hi]*L1)[:, None]+(C[0]-S-a1*(.60*L1))*np.clip(s1[hi]/.60, 0, 1)[:, None]
    ax = np.where((s < 1)[:, None], a1, a2); r = p-ctr; al = (r*ax).sum(1); r = r-ax*al[:, None]; rr = np.linalg.norm(r, axis=1)
    # 1. slim: thick parts most, wrist and elbow least
    K = np.interp(s, [.15, .45, .75, .97, 1.06, 1.25, 1.55, 1.85, 2.0, 2.1], [.92, .80, .77, .85, .85, .80, .80, .90, .97, 1.0]); p = p+r*((K-1)*m)[:, None]
    # 2. muscle shapes, placed by angle round the arm: 0 front (biceps), 180 back (triceps), +90 outside
    fw = np.array([0, -1., 0]); e1 = fw-ax*(ax@fw)[:, None]; e1 /= np.linalg.norm(e1, axis=1)[:, None]; e2 = np.cross(ax, e1); e2 *= np.sign((e2*[1, 0, 0]).sum(1))[:, None]; th = np.degrees(np.arctan2((r*e2).sum(1), (r*e1).sum(1)))
    G = lambda c, w, t0, tw: np.exp(-(((th-t0+180) % 360-180)/tw)**2-((s-c)/w)**2)
    bump = .0135*G(.66, .20, -14, 48)+.0080*G(.52, .21, 158, 36)+.0062*G(.56, .19, -150, 32)+.0040*G(1.20, .16, 55, 38)+.0030*G(1.22, .16, -35, 34)
    line = lambda t0, w, a, b, k: -k*np.exp(-(((th-t0+180) % 360-180)*np.pi/180*np.maximum(rr, .02)/w)**2)*ss(s, a, a+.10)*(1-ss(s, b-.10, b))
    bump += line(80, .0125, .44, 1.0, .0046)+line(-88, .0150, .60, 1.0, .0022)+line(180, .0120, .50, .85, .0020)+line(20, .0110, 1.05, 1.55, .0020)+line(108, .0110, 1.05, 1.60, .0020)
    # shoulder cap: a V that ends between biceps and triceps
    q = (np.abs((th-85+180) % 360-180)*np.pi/180*np.maximum(rr, .02))-np.interp(s, [0, .30, .56], [.085, .050, .0]); bump += -.0040*np.exp(-(q/.0115)**2)*ss(s, .12, .26)*(1-ss(s, .54, .62))
    n = vnorm(v, f)*np.c_[side, np.ones(len(v)), np.ones(len(v))]; p = p+n*(bump*np.clip(m*1.3, 0, 1)*(s < 1.9))[:, None]
    # 3. longer bones: stretch the upper arm where it is free of the body, then the forearm; the hand rides along
    p = p+arm[:, None]*(a1*(UP*ss(s, .42, 1.02))[:, None]+a2*(FO*ss(s, 1.1, 1.95))[:, None])
    # 4. fingers: less splayed (thumb left alone)
    E2, W2 = E+a1*UP, W+a1*UP+a2*FO; hv = np.array([.051, -.055, -.133]); hd = un(hv); nrm = un(np.array([.94, .01, .34])); wd = un(np.cross(nrm, hd)); hand = arm & (s > 1.85) & (p[:, 2] < W2[2]+.01); h, c = (p-W2)@hd, (p-W2)@wd
    # each finger is its own island beyond the knuckles: swing it, whole, toward the middle one, so it keeps its thickness
    cut = .118; q = hand & (h > cut); ix = np.flatnonzero(q); lab = cc(L[ix][:, ix])[1]; F = []
    for sg in (1, -1):
        for l in np.unique(lab[side[ix] == sg]):
            a = ix[lab == l]
            if len(a) > 60: F.append((sg, a, np.median(c[a][h[a] < cut+.008]), np.median(c[a]), h[a].max(), len(a)))
    print([(x[0], round(float(x[2]), 3), round(float(x[4]), 3), x[5]) for x in F])
    for sg in (1, -1):
        fs = sorted([x for x in F if x[0] == sg], key=lambda x: x[2]); mid = np.mean([x[2] for x in fs]); K_ = [(x[2], (x[3]-x[2])/max(np.median(h[x[1]])-cut, .01)) for x in fs]
        z = hand & (side == sg) & (h > .080) & (c > fs[0][2]-.014) & (c < fs[-1][2]+.014) | np.isin(np.arange(len(v)), np.concatenate([x[1] for x in fs])); own = np.zeros(len(v)); near = np.array([k[0] for k in K_]); sl = np.array([k[1] for k in K_]); m2 = sl.mean()
        own[z] = np.interp(c[z], near, sl-m2)
        for x, sx in zip(fs, sl): own[x[1]] = sx-m2
        p = p-wd*(own*.62*np.where(h > .080, (h-.080)*ss(h, .080, .125), 0)*z)[:, None]
    v2 = p*np.c_[side, np.ones(len(v)), np.ones(len(v))]; s_ = v2
    for _ in range(3): s_ = s_+.5*(m[:, None] > .02)*(L@s_-s_); s_ = s_-.52*(m[:, None] > .02)*(L@s_-s_)
    np.savez_compressed(R+'man.npz', v=s_, f=f); print('elbow', E2.round(4).tolist(), 'wrist', W2.round(4).tolist(), 'hand', (W2+hv).round(4).tolist())
build()
