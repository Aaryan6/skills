"""Real 3D scenes for the edit: Blender (Cycles) as a Python module. Times are seconds on the film's own clock."""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix, Euler
HERE = os.path.dirname(os.path.abspath(__file__)); FPS = 30
clamp = lambda x, a=0., b=1.: max(a, min(b, x))
def ss(t, a, b): u = clamp((t-a)/(b-a)); return u*u*(3-2*u)                     # smooth
def eo(t, a, d, p=3): return 1-(1-clamp((t-a)/d))**p                            # fast start, soft landing
def ei(t, a, d, p=2): return clamp((t-a)/d)**p
def io(t, a, b): u = clamp((t-a)/(b-a)); return u**3*(u*(u*6-15)+10)
mixv = lambda a, b, u: tuple(x+(y-x)*u for x, y in zip(a, b))
GOLD = (1., .66, .24); CREAM = (.86, .78, .66); BLUSH = (.62, .26, .25)


def reset(scale=.5, spp=48, alpha=False, blur=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; r = s.render; r.engine = 'CYCLES'; c = s.cycles
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    c.device = 'GPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = 'OPTIX'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.max_bounces = 8; c.diffuse_bounces = 3; c.glossy_bounces = 4; c.transmission_bounces = 8; c.transparent_max_bounces = 12; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.blur_glossy = .5
    r.resolution_x, r.resolution_y = 1080, 1920; r.resolution_percentage = int(scale*100); r.fps = FPS; r.use_persistent_data = os.environ.get('KEEP', '1') == '1'; r.use_motion_blur = blur; r.motion_blur_shutter = .5; r.film_transparent = alpha
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA' if alpha else 'RGB'; r.image_settings.compression = 15
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.010, .010, .012, 1); return s


# ---------- materials
def mat(name, col, rough=.5, metal=0., bump=0., scale=8., var=0., **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    if bump or var:
        tc = n.new('ShaderNodeTexCoord'); oi = n.new('ShaderNodeObjectInfo'); ad = n.new('ShaderNodeVectorMath'); ad.operation = 'ADD'; l.new(tc.outputs['Object'], ad.inputs[0]); mu = n.new('ShaderNodeVectorMath'); mu.operation = 'SCALE'; mu.inputs['Scale'].default_value = 40; l.new(oi.outputs['Random'], mu.inputs[0]); l.new(mu.outputs[0], ad.inputs[1])
        no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = scale; no.inputs['Detail'].default_value = 9; no.inputs['Roughness'].default_value = .66; l.new(ad.outputs[0], no.inputs['Vector'])
    if bump: bu = n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = bump; bu.inputs['Distance'].default_value = .03; l.new(no.outputs['Fac'], bu.inputs['Height']); l.new(bu.outputs[0], b.inputs['Normal'])
    if var:
        n2 = n.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = scale*.22; n2.inputs['Detail'].default_value = 6; l.new(ad.outputs[0], n2.inputs['Vector']); cr = n.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .32; cr.color_ramp.elements[1].position = .70; cr.color_ramp.elements[0].color = (*[c*(1-var) for c in col], 1); cr.color_ramp.elements[1].color = (*[min(1, c*(1+var)) for c in col], 1); l.new(n2.outputs['Fac'], cr.inputs[0]); l.new(cr.outputs[0], b.inputs['Base Color'])
    return m


def stone(name='stone', gold=False):
    """dark carved stone; with gold=True the object's colour alpha (obj.color[0]) turns it to polished gold"""
    m = mat(name, (.27, .255, .245), .78, 0, .5, 9., .34)
    if gold:
        n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']; o = next(x for x in n if x.type == 'OUTPUT_MATERIAL'); g = n.new('ShaderNodeBsdfPrincipled'); g.inputs['Base Color'].default_value = (*GOLD, 1); g.inputs['Metallic'].default_value = 1; g.inputs['Roughness'].default_value = .24; oi = n.new('ShaderNodeObjectInfo'); sp = n.new('ShaderNodeSeparateColor'); l.new(oi.outputs['Color'], sp.inputs[0]); mx = n.new('ShaderNodeMixShader'); l.new(sp.outputs[0], mx.inputs[0]); l.new(b.outputs[0], mx.inputs[1]); l.new(g.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], o.inputs[0])
    return m


def gold(r=.2, b=.05): return mat('gold', GOLD, r, 1., b, 30.)
def emit(col, k, name='em'):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (*col, 1); e.inputs[1].default_value = k; o = n.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0], o.inputs[0]); return m
def glass(rough=.0, col=(1, 1, 1)):
    """thin clear glass: lets light straight through, so lamps inside it still light the set"""
    m = bpy.data.materials.new('glass'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear(); o = n.new('ShaderNodeOutputMaterial'); t = n.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (*col, 1); g = n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = rough+.015; f = n.new('ShaderNodeLayerWeight'); f.inputs[0].default_value = .22; x = n.new('ShaderNodeMixShader'); l.new(f.outputs['Fresnel'], x.inputs[0]); l.new(t.outputs[0], x.inputs[1]); l.new(g.outputs[0], x.inputs[2]); l.new(x.outputs[0], o.inputs[0]); return m
def floor(z=0., col=(.018, .017, .017), rough=.22):
    m = mat('floor', col, rough, 0, .10, 3.); bpy.ops.mesh.primitive_plane_add(size=120, location=(0, 0, z)); o = bpy.context.object; o.data.materials.append(m)
    n = m.node_tree.nodes; l = m.node_tree.links; no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 26; no.inputs['Detail'].default_value = 8; mr = n.new('ShaderNodeMapRange'); mr.inputs[1].default_value = .3; mr.inputs[2].default_value = .75; mr.inputs[3].default_value = rough*.6; mr.inputs[4].default_value = rough*1.8; l.new(no.outputs['Fac'], mr.inputs[0]); l.new(mr.outputs[0], n['Principled BSDF'].inputs['Roughness']); return o


# ---------- geometry
def link(name, me, m=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.location = loc
    if m: o.data.materials.append(m) if not o.data.materials else None
    return o
def box(w, d, h, bev=.03, m=None, loc=(0, 0, 0), seg=3, name='box'):
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1); bmesh.ops.scale(b, vec=(w, d, h), verts=b.verts)
    if bev: bmesh.ops.bevel(b, geom=b.edges[:], offset=bev, segments=seg, profile=.6, affect='EDGES')
    me = bpy.data.meshes.new(name); b.to_mesh(me); b.free(); [setattr(p, 'use_smooth', bev > .05) for p in me.polygons]; return link(name, me, m, loc)
def lathe(pts, m=None, seg=64, loc=(0, 0, 0), name='lathe'):
    v = [(r*math.cos(k*math.tau/seg), r*math.sin(k*math.tau/seg), z) for r, z in pts for k in range(seg)]; f = [(i*seg+k, i*seg+(k+1) % seg, (i+1)*seg+(k+1) % seg, (i+1)*seg+k) for i in range(len(pts)-1) for k in range(seg)]
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update(); [setattr(p, 'use_smooth', True) for p in me.polygons]; return link(name, me, m, loc)
# ---------- light, camera, motion
def area(loc, target, size, power, col=(1, .86, .66), sy=None, cam=False, spread=math.pi):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.color = col; l.size = size; l.spread = spread
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = bpy.data.objects.new('a', l); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = cam; return o
def spot(loc, target, power, angle=.5, col=(1, .84, .60), blend=.35, soft=.12):
    l = bpy.data.lights.new('s', 'SPOT'); l.energy = power; l.color = col; l.spot_size = angle; l.spot_blend = blend; l.shadow_soft_size = soft; o = bpy.data.objects.new('s', l); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def point(loc, power, col=(1, .7, .35), soft=.05): l = bpy.data.lights.new('p', 'POINT'); l.energy = power; l.color = col; l.shadow_soft_size = soft; o = bpy.data.objects.new('p', l); bpy.context.collection.objects.link(o); o.location = loc; return o
class Cam:
    def __init__(s, lens=50, f=2.8): c = bpy.data.cameras.new('c'); s.o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(s.o); bpy.context.scene.camera = s.o; c.sensor_fit = 'VERTICAL'; c.sensor_height = 36; c.lens = lens; c.dof.use_dof = f > 0; c.dof.aperture_fstop = max(f, .1); s.c = c
    def at(s, loc, look, focus=None, roll=0., lens=None):
        d = Vector(look)-Vector(loc); e = d.to_track_quat('-Z', 'Y').to_euler(); e.rotate_axis('Z', roll); prev = s.o.rotation_euler.copy(); s.o.location = loc; s.o.rotation_euler = e.to_matrix().to_euler('XYZ', prev); s.c.dof.focus_distance = (Vector(focus)-Vector(loc)).length if focus else d.length
        if lens: s.c.lens = lens
