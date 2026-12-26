import bpy, sys, math, os, numpy as np
R=''
def go(src, out, views=(('front',0),('side',90),('back',180)), scale=1.9, cz=.85, cx=0, res=(700,1100), attr=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; d=np.load(src); me=bpy.data.meshes.new('b'); me.from_pydata(d['v'].tolist(),[],d['f'].tolist()); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); o=bpy.data.objects.new('b',me); s.collection.objects.link(o)
    r=s.render; r.engine='BLENDER_WORKBENCH'; r.resolution_x,r.resolution_y=res; h=s.display.shading; h.light='STUDIO'; h.show_cavity=True; h.cavity_type='WORLD'; h.color_type='SINGLE'; h.single_color=(.6,.6,.62); h.show_shadows=False
    c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera=c; c.data.type='ORTHO'; c.data.ortho_scale=scale; c.data.sensor_fit='VERTICAL'
    fs=[]
    for n,a in views:
        a=math.radians(a); c.location=(cx+5*math.sin(a),-5*math.cos(a),cz); c.rotation_euler=(math.pi/2,0,a); r.filepath=out+n+'.png'; fs.append(r.filepath); bpy.ops.render.render(write_still=True)
    from subprocess import run; run(['ffmpeg','-v','error','-y',*sum([['-i',f] for f in fs],[]),'-filter_complex',f'hstack={len(fs)}',out+'.jpg']); [os.remove(f) for f in fs]
if __name__=='__main__': go(R+sys.argv[1],R+sys.argv[2],scale=float(sys.argv[3]) if len(sys.argv)>3 else 1.9, cz=float(sys.argv[4]) if len(sys.argv)>4 else .85)
