"""Sculpt an adult storybook cat head, +X forward, Z up. Named modular
surfaces; real embedded almond eyes, swept ears and a softly tapered muzzle.
blender -b -P make-sadie-head.py -- output.glb
"""
import bpy,math,sys
from mathutils import Vector
from pathlib import Path
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
def lin(x):return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
palette={'white':(.98,.96,.91),'grey':(.34,.36,.39),'cream':(.91,.77,.59),'pink':(.82,.52,.52),'nose':(.58,.37,.40),'ink':(.16,.17,.18),'eye':(.65,.67,.32),'pupil':(.11,.125,.12),'glint':(.99,.97,.9),'whisker':(.57,.55,.51)}
def material(name):
    m=bpy.data.materials.get('fur-'+name)
    if m:return m
    m=bpy.data.materials.new('fur-'+name);m.use_nodes=True;bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*map(lin,palette[name]),1);bs.inputs['Roughness'].default_value=.72 if name not in ['eye','pupil','glint'] else .37;return m
def mesh(name,vs,fs,cat):
    me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);me.materials.append(material(cat))
    for p in me.polygons:p.use_smooth=True
    return o
def rows(levels,sub=4):
    lv=list(map(Vector,levels));out=[]
    for i in range(len(lv)-1):
        a,b,c,d=[lv[max(0,min(len(lv)-1,j))] for j in [i-1,i,i+1,i+2]]
        for j in range(sub):
            t=j/sub;out.append(.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t))
    return out+[lv[-1]]
# Tapered adult head. Wide lower cheeks, flatter forehead and short muzzle.
lv=[(.325,.548,.025,.043),(.35,.55,.087,.092),(.40,.557,.122,.122),(.46,.552,.15,.135),(.515,.542,.145,.121),(.562,.526,.118,.092),(.607,.507,.085,.066),(.645,.503,.054,.041),(.665,.509,.023,.022)]
vs=[];fs=[];N=24
for x,z,w,h in rows(lv,4):
    for j in range(N):
        t=2*pi*j/N;yy=w*cos(t)*(1+.10*max(0,-sin(t)));zz=h*sin(t)
        vs.append((x,yy,z+zz))
for j in range(len(vs)//N-1):
    for i in range(N):fs.append((j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i))
fs.extend([tuple(reversed(range(N))),tuple(len(vs)-N+i for i in range(N))])
skull=mesh('spectator_head_v2',vs,fs,'white')
def smooth(t):t=max(0,min(1,t));return t*t*(3-2*t)
white=Vector(tuple(map(lin,palette['white'])));grey=Vector(tuple(map(lin,palette['grey'])));cream=Vector(tuple(map(lin,palette['cream'])))
def coat(p):
    x,y,z=p
    # Foreground Sadie's cap is asymmetrical, interrupted by white blaze
    # on the forehead and a soft cream cheek near the right eye.
    boundary=.610+.028*sin(y*18+.5)+.018*(x-.46)
    top=smooth((z-boundary+.006)/.014)
    blaze=smooth((.031-abs(y+.010))/.020)*smooth((x-.455)/.10)
    gray=top*(1-blaze)
    field=1-((x-.562)/.078)**2-((y+.100)/.074)**2-((z-.53)/.062)**2
    amber=smooth((field+.02)/.18)
    return white.lerp(cream,amber).lerp(grey,gray)
c=skull.data.color_attributes.new('HeadCoat',type='FLOAT_COLOR',domain='POINT')
for v in skull.data.vertices:c.data[v.index].color=(*coat(v.co),1)
skull.data.color_attributes.active_color=c
m=material('white').copy();m.name='Sadie head coat';skull.data.materials.clear();skull.data.materials.append(m);bs=m.node_tree.nodes.get('Principled BSDF');attr=m.node_tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='HeadCoat';m.node_tree.links.new(attr.outputs['Color'],bs.inputs['Base Color'])
def blob(name,p,sc,cat,n=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,location=p);o=bpy.context.object;o.name=name;o.scale=sc
    if n is not None:o.rotation_euler=Vector(n).to_track_quat('Z','Y').to_euler()
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True);o.data.materials.clear();o.data.materials.append(material(cat))
    for f in o.data.polygons:f.use_smooth=True
    return o
def ear(name,levels,cat):
    vs=[];fs=[];N=18
    for z,x,y,rx,ry in rows(levels,4):
        for j in range(N):
            a=2*pi*j/N;vs.append((x+rx*cos(a),y+ry*sin(a),z))
    for r in range(len(vs)//N-1):
        for i in range(N):fs.append((r*N+i,r*N+(i+1)%N,(r+1)*N+(i+1)%N,(r+1)*N+i))
    fs.extend([tuple(reversed(range(N))),tuple(len(vs)-N+i for i in range(N))]);return mesh(name,vs,fs,cat)
for side in [-1,1]:
    # Rounded triangular ears, broad base inside the skull.
    ear('spectator_ear_v2',[(.621,.425,.087*side,.049,.065),(.656,.425,.097*side,.052,.064),(.695,.416,.112*side,.044,.050),(.744,.403,.126*side,.031,.032),(.783,.395,.138*side,.014,.015),(.797,.393,.140*side,.004,.005)],'grey' if side<0 else 'white')
    ear('spectator_inner_ear_v2',[(.659,.462,.099*side,.017,.040),(.681,.461,.109*side,.017,.040),(.714,.443,.121*side,.014,.029),(.750,.426,.132*side,.010,.016),(.777,.407,.137*side,.003,.004)],'pink')
    # Embedded almond-shaped eyes, narrow vertical pupils and subtle glints.
    n=Vector((.77,.638*side,.08)).normalized();u=Vector((-side*.638,.77,0)).normalized();v=n.cross(u).normalized()
    if v.z<0:v=-v
    center=Vector((.553,.113*side,.570))
    def almond(name,center,w,h,depth,cat):
        # a smoothly tapering domed lens; dark perimeter follows the lid.
        vs=[];fs=[];N=24
        for r0 in [0.001,.35,.72,1]:
            for j in range(N):
                t=2*pi*j/N;a=cos(t);b=sin(t);b*=.72+.28*abs(b)
                vs.append(center+u*(a*w*r0)+v*(b*h*r0)+n*(depth*(1-r0*r0)))
        for r in range(3):
            for i in range(N):fs.append((r*N+i,r*N+(i+1)%N,(r+1)*N+(i+1)%N,(r+1)*N+i))
        fs.extend([tuple(reversed(range(N))),tuple(len(vs)-N+i for i in range(N))]);return mesh(name,vs,fs,cat)
    almond('spectator_eye_rim_v2',center,.049,.027,.012,'ink')
    almond('spectator_eye_v2',center+n*.005,.043,.022,.012,'eye')
    almond('spectator_eye_pupil_v2',center+n*.016,.012,.019,.004,'pupil')
    blob('spectator_eye_glint_v2',center+n*.022-u*.010+v*.006,(.0042,.0042,.002),'glint',n)
    # Tiny soft muzzle pads recessed into the sculpt, not a pair of spheres.
    blob('spectator_muzzle_v2',(.615,.042*side,.489),(.037,.039,.025),'white')
# Small rounded triangular nose and mouth with three gentle swept whiskers.
blob('spectator_nose_v2',(.660,0,.512),(.018,.022,.014),'nose')
def tube(name,pts,r,cat):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=8;c.bevel_resolution=1;c.bevel_depth=r
    spl=c.splines.new('BEZIER');spl.bezier_points.add(len(pts)-1)
    for p,co in zip(spl.bezier_points,pts):p.co=co;p.handle_left_type=p.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.data.materials.append(material(cat));bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH')
tube('spectator_smile_v2',[(.667,0,.503),(.661,0,.487),(.650,.026,.478)],.0022,'ink')
tube('spectator_smile_v2',[(.661,0,.487),(.650,-.026,.478)],.0022,'ink')
for side in [-1,1]:
    for i in [-1,0,1]:
        tube('spectator_whisker_v2',[(.636,.058*side,.491+i*.008),(.622,.103*side,.491+i*.015),(.588,.149*side,.490+i*.022)],.0011,'whisker')
out=Path(sys.argv[sys.argv.index('--')+1])
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_animations=False)
print('Head shapes',len([o for o in bpy.context.scene.objects if o.type=='MESH']))
