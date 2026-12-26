"""Any pose from plain numbers. All vectors are [out, front, up]: out = away from the middle of the body, front = where the chest faces, up = to the head.
Limb given by directions (follows the body) or by a fixed world point (hand on a bar, foot on the floor). See references/film.md."""
import numpy as np, copy
from rig import *
import rig
RB = {k: tuple(map(np.array, v)) for k, v in BONES.items()}; HIP0 = np.array([0, -.005, .860]); N = np.linalg.norm
LA = (N(RB['uarm.L'][1]-RB['uarm.L'][0]), N(RB['farm.L'][1]-RB['farm.L'][0])); LL = (N(RB['thigh.L'][1]-RB['thigh.L'][0]), N(RB['shin.L'][1]-RB['shin.L'][0]))
STAND = dict(hips=[0, 0, .855], pitch=0, roll=0, turn=0, bend=[0, 0, 0], head=[0, 0, 0], arms=dict(upper=[.20, -.02, -1], fore=[.10, .16, -1]), legs=dict(foot=[.125, -.05, .085], knee=[.12, 1, 0]))
wv = lambda v, k: np.array([k*v[0], -v[1], v[2]], float)
def ik(a, tgt, l1, l2, pole):
    d = tgt-a; r = np.clip(N(d), abs(l1-l2)+.01, (l1+l2)*.999); u = unit(d); p = pole-u*(pole@u); p = unit(p) if N(p) > 1e-6 else unit(np.cross(u, [1, 0, .01])); c = (l1*l1+r*r-l2*l2)/(2*l1*r); m = a+u*l1*c+p*l1*np.sqrt(max(0, 1-c*c)); return m, a+u*r
def slerp(a, b, u):
    a, b = unit(a), unit(b); w = np.arccos(np.clip(a@b, -1, 1)); return a if w < 1e-5 else (np.sin((1-u)*w)*a+np.sin(u*w)*b)/np.sin(w)
def full(p):
    """fill the gaps with the standing pose, split arms/legs into sides"""
    q = {k: copy.deepcopy(p.get(k, STAND[k])) for k in ('hips', 'pitch', 'roll', 'turn', 'bend', 'head')}
    for g, s in (('arm', 'arms'), ('leg', 'legs')):
        for S in 'LR': q[g+S] = copy.deepcopy(p.get(g+S) or p.get(s) or STAND[s])
    return q
def solve(p):
    """-> (skinning pose, joints, resolved limbs)"""
    p = full(p); P, J, Q = {}, {}, {}; e = lambda ax, d: Ro.from_euler(ax, d, degrees=True)
    Rp = e('z', p['turn'])*e('y', p['roll'])*e('x', p['pitch']); hp = wv(p['hips'], 1); P['pelvis'] = (Rp, HIP0, hp); f, sd, tw = p['bend']
    at = lambda b, x: P[b][0].apply(np.asarray(x)-P[b][1])+P[b][2]
    s0, c0, n0, h0 = RB['spine'][0], RB['chest'][0], RB['neck'][0], RB['head'][0]; Rs = Rp*e('z', tw*.4)*e('y', sd*.45)*e('x', f*.45); P['spine'] = (Rs, s0, at('pelvis', s0)); Rc = Rs*e('z', tw*.6)*e('y', sd*.55)*e('x', f*.55); P['chest'] = (Rc, c0, at('spine', c0))
    a, b, c = p['head']; Rn = Rc*e('z', c*.45)*e('y', b*.45)*e('x', a*.45); P['neck'] = (Rn, n0, at('chest', n0)); P['head'] = (Rn*e('z', c*.55)*e('y', b*.55)*e('x', a*.55), h0, at('neck', h0)); J.update(hips=hp, chest=P['chest'][2], neck=P['neck'][2], head=at('head', RB['head'][1]))
    for S, k in (('L', 1), ('R', -1)):
        m = np.array([k, 1, 1.]); A = p['arm'+S]; F = Ro.identity() if A.get('world') else Rc; cl, S0 = RB['clav.L'][0]*m, RB['uarm.L'][0]*m; base = at('chest', cl)
        want = F.apply(wv(A['upper'], k)) if 'upper' in A else wv(A['hand'], k)-at('chest', S0); loc = Rc.inv().apply(unit(want)); el = np.degrees(np.arcsin(np.clip(loc[2], -1, 1))); fr = -loc[1]
        Rk = Rc*Ro.from_rotvec([0, -k*np.radians(np.interp(el, [-70, -12, 68, 90], [0, 8, 31, 34])), 0])*Ro.from_rotvec([0, 0, k*np.radians(np.interp(fr, [-.6, -.1, 1], [9, 5, -14]))]); P['clav.'+S] = (Rk, cl, base); sh = base+Rk.apply(S0-cl)
        bend = F.apply(wv(A.get('elbow', [.25, -1, -.25]), k))                       # where the elbow points
        if 'upper' in A: u1 = unit(F.apply(wv(A['upper'], k))); f1 = unit(F.apply(wv(A['fore'], k))); eb = sh+u1*LA[0]; wr = eb+f1*LA[1]
        else: eb, wr = ik(sh, wv(A['hand'], k), *LA, bend); u1, f1 = unit(eb-sh), unit(wr-eb)
        nat = u1*0-bend; x = f1-u1*(f1@u1); g = np.clip(N(x)/.12, 0, 1); dirn = x+(1-g)*.12*unit(nat-u1*(nat@u1)); hinge = np.cross(u1, dirn)
        B = {q: [r*m for r in RB[q+'.L']] for q in ('uarm', 'farm', 'hand')}; u0 = B['uarm'][1]-B['uarm'][0]; f0 = B['farm'][1]-B['farm'][0]; h0_ = np.cross(u0, [0, -1., 0]); Rf = Ro.from_matrix(frame(f1, hinge)@frame(f0, h0_).T)
        fg = F.apply(wv(A['fingers'], k)) if 'fingers' in A else f1; pm = F.apply(wv(A['palm'], k)) if 'palm' in A else Rf.apply(PALM*m)
        if abs(unit(pm)@unit(fg)) > .97: pm = Rf.apply(PALM*m)
        o = arm(S, sh, eb, wr, hinge, Rk, palm=pm, fing=fg); o.pop('_tw'); P.update(o); J.update({'sh'+S: sh, 'elbow'+S: eb, 'wrist'+S: wr, 'grip'+S: wr+unit(fg)*.085+unit(pm)*.028, 'palm'+S: unit(pm), 'fing'+S: unit(fg)})
        q = lambda v: [k*v[0], -v[1], v[2]]; mid = (sh+wr)/2; pole = eb-mid if N(eb-mid) > .02 else bend; Q['arm'+S] = dict(kind='upper' if 'upper' in A else 'hand', world=bool(A.get('world')), upper=q(F.inv().apply(u1)), fore=q(F.inv().apply(f1)), hand=q(wr), pole=q(pole), palm=q(pm), fing=q(fg))
        # ---- leg
        G = p['leg'+S]; h, kn0, an0 = RB['thigh.L'][0]*m, RB['thigh.L'][1]*m, RB['shin.L'][1]*m; ho = at('pelvis', h); F = Ro.identity() if G.get('world') else Rp; ispt = 'foot' in G; pol = (Ro.identity() if ispt else F).apply(wv(G.get('knee', [.1, 1, 0]), k))
        if ispt: kn, an = ik(ho, wv(G['foot'], k), *LL, pol)
        else: kn = ho+unit(F.apply(wv(G['upper'], k)))*LL[0]; an = kn+unit(F.apply(wv(G['lower'], k)))*LL[1]
        t1, s1 = unit(kn-ho), unit(an-kn); x = s1-t1*(s1@t1); g = np.clip(N(x)/.12, 0, 1); nb = -pol; hinge = np.cross(t1, x+(1-g)*.12*unit(nb-t1*(nb@t1))); t0 = kn0-h; z0 = np.cross(t0, [0, 1., 0]); Rt = Ro.from_matrix(frame(t1, hinge)@frame(t0, z0).T); Ri = Ro.from_matrix(frame(s1, hinge)@frame(an0-kn0, z0).T)
        front = np.cross(hinge, s1); front = unit(front)*np.sign(front@-x or 1) if N(x) > .02 else unit(pol-s1*(pol@s1)); st = G.get('set', 'flat' if ispt else 'relax'); r0 = np.array([k*.23, -.97, 0.])
        if 'toe' in G: toe = wv(G['toe'], k); top = wv(G.get('top', [0, 0, 1]), k)
        elif st == 'flat': w = pol*[1, 1, 0]; toe = unit(w if N(w) > .1 else np.array([0, -1., 0])); top = np.array([0, 0, 1.])
        elif st == 'point': toe = unit(s1*.95+front*.32); top = front
        elif st == 'tuck': w = unit(pol*[1, 1, 0]) if N(pol*[1, 1, 0]) > .1 else np.array([0, -1., 0]); toe = unit(w*.62+[0, 0, -.78]); top = w*.78+[0, 0, .62]     # on the ball of the foot, heel up
        else: toe = unit(front+s1*.35); top = unit(front*.35-s1)
        Ro_ = Ro.from_matrix(frame(toe, np.cross(top, toe))@frame(r0, np.cross([0, 0, 1.], r0)).T); P['thigh.'+S] = (Rt, h, ho); P['shin.'+S] = (Ri, kn0, kn); P['foot.'+S] = (Ro_, an0, an); J.update({'hip'+S: ho, 'knee'+S: kn, 'ankle'+S: an, 'toe'+S: an+unit(toe)*.15})
        mid = (ho+an)/2; pole = kn-mid if N(kn-mid) > .02 else pol; Q['leg'+S] = dict(kind='foot' if ispt else 'upper', world=bool(G.get('world')), upper=q(F.inv().apply(t1)), lower=q(F.inv().apply(s1)), foot=q(an), pole=q(pole), toe=q(toe), top=q(top))
    return P, J, Q
def between(a, b, u):
    """pose u of the way from a to b. Fixed points stay fixed; directions turn along the shortest arc"""
    a, b = full(a), full(b)
    if u <= 0: return a
    if u >= 1: return b
    lp = lambda x, y: (np.array(x, float)+(np.array(y, float)-np.array(x, float))*u).tolist(); o = {k: (lp(a[k], b[k]) if isinstance(a[k], list) else a[k]+(b[k]-a[k])*u) for k in ('hips', 'pitch', 'roll', 'turn', 'bend', 'head')}; A, B = solve(a)[2], solve(b)[2]; sl = lambda x, y: slerp(np.array(x), np.array(y), u).tolist()
    for S in 'LR':
        for g, tip, lo in (('arm', 'hand', 'fore'), ('leg', 'foot', 'lower')):
            x, y = A[g+S], B[g+S]
            if x['kind'] == y['kind'] == 'upper' and x['world'] == y['world']: q = dict(upper=sl(x['upper'], y['upper']), world=x['world']); q[lo] = sl(x[lo], y[lo])
            else: q = {tip: lp(x[tip], y[tip]), 'world': True}; q['elbow' if g == 'arm' else 'knee'] = sl(x['pole'], y['pole'])
            if g == 'arm':
                if q['world']: q['palm'], q['fingers'] = sl(x['palm'], y['palm']), sl(x['fing'], y['fing'])
                else:                                                             # keep the hand riding on a moving chest
                    fa = [n for n in ('palm', 'fingers') if n in a[g+S] and n in b[g+S]]
                    for n in fa: q[n] = sl(a[g+S][n], b[g+S][n])
            else: q['toe'], q['top'] = sl(x['toe'], y['toe']), sl(x['top'], y['top'])
            o[g+S] = q
    return o
io = lambda u: u**3*(u*(u*6-15)+10)
def at_time(keys, t, POSES):
    """keys: [[seconds, pose-name or pose dict, ease?], ...]"""
    get = lambda p: named(p, POSES); prev = keys[0]
    if t <= keys[0][0]: return get(keys[0][1])
    for k in keys[1:]:
        if t < k[0]: u = (t-prev[0])/max(1e-6, k[0]-prev[0]); u = {'smooth': io, 'linear': lambda x: x, 'snap': lambda x: 1-(1-x)**4, 'drop': lambda x: x*x}[k[2] if len(k) > 2 else 'smooth'](u); return between(get(prev[1]), get(k[1]), u)
        prev = k
    return get(prev[1])
def named(p, POSES):
    """'squat' or {'from': 'squat', 'head': [10,0,0]} or a full dict"""
    if isinstance(p, str): return named(POSES[p], POSES)
    if 'from' in p: b = dict(named(p['from'], POSES)); b.update({k: v for k, v in p.items() if k != 'from'}); return b
    return p
