"""python check.py pose[,pose]  -> lowest point of each body part above the mat in cm (0 = touching), and joints. Use it to fix a pose that floats or sinks."""
import sys, json, os, numpy as np, pose as PO; from rig import *
HERE = os.path.dirname(os.path.abspath(__file__)); PS = json.load(open(HERE+'/poses.json')); M = Man('dressed'); W = M.w if hasattr(M, 'w') else None; v0 = np.load(R+'man.npz')['v'].astype(float)
part = {'head': v0[:, 2] > 1.45, 'upper back': (v0[:, 2] > 1.15) & (v0[:, 2] < 1.4) & (abs(v0[:, 0]) < .16), 'hips': (v0[:, 2] > .80) & (v0[:, 2] < .95) & (abs(v0[:, 0]) < .2)}
for S, k in (('L', 1), ('R', -1)):
    x = v0[:, 0]*k; part['foot'+S] = (v0[:, 2] < .1) & (x > 0); part['knee'+S] = (abs(v0[:, 2]-BONES['shin.L'][0][2]) < .05) & (x > 0) & (x < .25); part['hand'+S] = x > abs(BONES['hand.L'][0][0]); part['elbow'+S] = (abs(v0-np.array(BONES['farm.L'][0])*[k, 1, 1]).max(1) < .06)
def shift(p):
    """move the whole pose so its lowest point is at 0: hips and every fixed hand or foot point go together"""
    g = float(M.deform(PO.solve(PO.named(p, PS))[0])[:, 2].min())
    if 'hips' not in p or abs(g) < .003: return
    p['hips'][2] = round(p['hips'][2]-g, 4)
    for k in ('arms', 'armL', 'armR', 'legs', 'legL', 'legR'):
        for t in ('hand', 'foot'):
            if t in p.get(k, {}): p[k][t][2] = round(p[k][t][2]-g, 4)
def save(): open(HERE+'/poses.json', 'w').write('{\n'+',\n'.join(f' "{k}": {json.dumps(q)}' for k, q in PS.items())+'\n}\n')
def low(p, raw=False): v = M.deform(PO.solve(p)[0]); g = 0 if raw else v[:, 2].min(); return {a: round(float(v[m, 2].min()-g)*100, 2) for a, m in part.items() if m.any()}
if sys.argv[1] == 'fit':      # check.py fit lunge legR.foot.2,hips.2 footL=0,footR=0,kneeR=4   -> changes those numbers in poses.json until the parts sit at those heights (cm)
    from scipy.optimize import least_squares; n = sys.argv[2]; path = [[int(k) if k.lstrip('-').isdigit() else k for k in q.split('.')] for q in sys.argv[3].split(',')]; want = {a: float(b) for a, b in (q.split('=') for q in sys.argv[4].replace('_', ' ').split(','))}; p = PS[n]
    def put(x):
        for q, val in zip(path, x):
            o = p
            for k in q[:-1]: o = o[k]
            o[q[-1]] = round(float(val), 4)
    def geto(q):
        o = p
        for k in q: o = o[k]
        return o
    x0 = np.array([geto(q) for q in path], float); sc = np.maximum(np.abs(x0), .3)
    def f(x): put(x*sc); h = low(PO.named(p, PS)); return [h[a]-b for a, b in want.items()]+list((x-x0/sc)*.3)
    r = least_squares(f, x0/sc, diff_step=.02, max_nfev=8, xtol=4e-3, ftol=4e-3); put(r.x*sc); print(n, dict(zip(sys.argv[3].split(','), np.round(r.x*sc, 3).tolist())), low(PO.named(p, PS))); shift(p); save(); sys.exit()
if sys.argv[1] == 'drop': [shift(PS[n]) for n in sys.argv[2].split(',')]; save(); sys.exit()   # check.py drop lunge,plank
for n in sys.argv[1].split(','): p = PO.at_time([[0, n]], 0, PS); print(n, low(p))
