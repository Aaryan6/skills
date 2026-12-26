"""Muscle regions on the resting body as signed distances (metres, positive inside), so outlines stay razor sharp in the shader."""
import numpy as np
from weights import BONES
from rig import vnorm
def poly(P, pts):
    pts = np.array(pts, float); d = np.full(len(P), 9.); ins = np.zeros(len(P), bool)
    # round the corners: Catmull-Rom through the points
    n = len(pts); t = np.linspace(0, 1, 8, endpoint=False)[:, None]; q = np.vstack([.5*(2*pts[i]+(pts[(i+1) % n]-pts[i-1])*t+(2*pts[i-1]-5*pts[i]+4*pts[(i+1) % n]-pts[(i+2) % n])*t*t+(-pts[i-1]+3*pts[i]-3*pts[(i+1) % n]+pts[(i+2) % n])*t**3) for i in range(n)])
    for a, b in zip(q, np.roll(q, -1, 0)):
        u = np.clip(((P-a)@(b-a))/((b-a)@(b-a)), 0, 1); d = np.minimum(d, np.linalg.norm(P-a-u[:, None]*(b-a), axis=1)); c = (a[1] > P[:, 1]) != (b[1] > P[:, 1]); ins ^= c & (P[:, 0] < (b[0]-a[0])*(P[:, 1]-a[1])/(b[1]-a[1]+1e-12)+a[0])
    return np.where(ins, d, -d)
FRONT = {'pec': [(.010, 1.335), (.09, 1.352), (.160, 1.335), (.172, 1.26), (.145, 1.205), (.09, 1.176), (.035, 1.178), (.010, 1.20)], 'serr': [(.140, 1.196), (.172, 1.195), (.186, 1.13), (.172, 1.07), (.150, 1.035), (.105, 1.052), (.136, 1.078), (.100, 1.094), (.136, 1.114), (.104, 1.132), (.138, 1.150), (.116, 1.168)],
         'abs': [(.006, 1.165), (.045, 1.160), (.070, 1.14), (.070, 1.03), (.055, .93), (.006, .88)], 'oblique': [(.078, 1.045), (.112, 1.035), (.150, 1.02), (.142, .965), (.115, .945), (.075, .93)]}
BACK = {'trap': [(.006, 1.44), (.045, 1.42), (.135, 1.385), (.105, 1.315), (.055, 1.22), (.006, 1.10)], 'lat': [(.055, 1.205), (.105, 1.235), (.165, 1.225), (.175, 1.15), (.145, 1.07), (.095, 1.00), (.03, .955), (.010, 1.07)], 'infra': [(.112, 1.315), (.150, 1.365), (.180, 1.315), (.165, 1.25), (.10, 1.225), (.068, 1.225)], 'lowback': [(.007, 1.075), (.036, 1.06), (.052, 1.0), (.050, .945), (.007, .93)]}
def fields(v, f):
    n = vnorm(v, f); P = np.c_[np.abs(v[:, 0]), v[:, 2]]; o = {}
    for D, k in ((FRONT, -1), (BACK, 1)):
        for a, p in D.items(): o[a] = np.where((n[:, 1]*k > -.25) & (v[:, 1]*k > -.05 if a != 'x' else True), poly(P, p), -.05)
    h, t = map(np.array, BONES['uarm.L']); p = np.c_[np.abs(v[:, 0]), v[:, 1], v[:, 2]]; ax = t-h; l = np.linalg.norm(ax); ax /= l; u = (p-h)@ax; r = p-h-u[:, None]*ax; e = np.array([1, 0, 0])-ax*ax[0]; e /= np.linalg.norm(e); g = np.cross(ax, e); rr = np.linalg.norm(r, axis=1); th = np.abs(np.arctan2(r@g, r@e))
    U = u/l; W = np.radians(118)*np.sqrt(np.clip(1-np.clip(U, 0, None)/.60, 0, 1)); s = np.minimum((W-th)*rr*.8, (.60-U)*l); s = np.minimum(s, (np.hypot(p[:, 0]-.02, (p[:, 2]-1.36)*.75)-.135)*.9); o['delt'] = np.where(p[:, 0] > .10, s, -.05)
    # limbs: a patch at some angle round the bone (0 = front, 90 = outside, 180 = back), between two heights, with tapered ends
    side = np.c_[np.abs(v[:, 0]), v[:, 1], v[:, 2]]
    def patch(bone, u0, u1, t0, half, taper=.6):
        h, t = map(np.array, BONES[bone+'.L']); ax = t-h; l = np.linalg.norm(ax); ax = ax/l; q = side-h; u = (q@ax)/l; r = q-(q@ax)[:, None]*ax; f_ = np.array([0, -1., 0]); e1 = f_-ax*(ax@f_); e1 /= np.linalg.norm(e1); e2 = np.cross(ax, e1); e2 *= np.sign(e2[0]); th = np.degrees(np.arctan2(r@e2, r@e1)); rr = np.linalg.norm(r, axis=1); m = np.clip((2*u-u0-u1)/(u1-u0), -1, 1); W = half*(1-taper*np.abs(m)**3); d = (W-np.abs((th-t0+180) % 360-180))*np.pi/180*np.maximum(rr, .02); d = np.minimum(d, np.minimum(u-u0, u1-u)*l); return np.where(rr < (.16 if bone in ('thigh', 'shin') else .085), d, -.05)
    limb = {'biceps': [('uarm', .40, .97, -8, 50)], 'triceps': [('uarm', .36, .95, 165, 62)], 'forearm': [('farm', .05, .72, 45, 58), ('farm', .05, .66, -70, 44)],
            'quad': [('thigh', .16, .90, 0, 25), ('thigh', .20, .92, 56, 24), ('thigh', .50, .97, -52, 22)], 'adductor': [('thigh', .10, .62, -88, 26)], 'ham': [('thigh', .36, .94, 152, 24), ('thigh', .36, .94, -152, 24)], 'calf': [('shin', .06, .56, 150, 27), ('shin', .06, .60, -150, 27)], 'shin': [('shin', .10, .70, 28, 22)]}
    near = {'uarm': side[:, 0] > .165+np.clip(1.22-side[:, 2], 0, .05), 'farm': side[:, 0] > .24, 'thigh': side[:, 0] < .235, 'shin': side[:, 0] < .28}
    for k, ps in limb.items(): o[k] = np.max([np.where(near[a[0]], patch(*a), -.05) for a in ps], 0)
    e = np.linalg.norm((side-[.092, .078, .855])/[.088, .088, .092], axis=1); o['glute'] = np.where((v[:, 1] > .008) & (side[:, 0] < .2), (1-e)*.085, -.05)
    return {k: x.astype('f4') for k, x in o.items()}
