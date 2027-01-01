"""Construct a continuous soft quadruped body in metres, +X forward, Z up.
The approved Sadie head is reused later; this is the uncoated skin input.
Run Blender background: blender -b -P make-sadie-base.py -- output.glb
"""
import bpy, math, sys
from mathutils import Vector
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent));import feline_motion as fm
bpy.ops.wm.read_factory_settings(use_empty=True)
objects=[]
def blob(pos,scale,name,orient=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=pos)
    o=bpy.context.object;o.name=name;o.scale=scale
    if orient is not None:o.rotation_euler=Vector(orient).to_track_quat('Z','Y').to_euler()
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True);objects.append(o)
    return o
def segment(a,b,width,depth,name,overlap=.045):
    av,bv=Vector(a),Vector(b);v=bv-av
    return blob((av+bv)/2,(width,depth,v.length/2+overlap),name,v)
def soft_tube(points,radii,name,sub=5,sides=16):
    # A single Catmull-Rom swept surface, no overlapping segment bulges.
    ps=list(map(Vector,points));samples=[]
    for i in range(len(ps)-1):
        a=ps[max(0,i-1)];b=ps[i];c=ps[i+1];d=ps[min(len(ps)-1,i+2)]
        for j in range(sub):
            u=j/sub
            q=.5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u*u*u)
            r=radii[i]+(radii[i+1]-radii[i])*u;samples.append((q,r))
    samples.append((ps[-1],radii[-1]))
    vs=[];fs=[]
    for i,(q,r) in enumerate(samples):
        v=(samples[min(i+1,len(samples)-1)][0]-samples[max(0,i-1)][0]).normalized()
        axis=Vector((0,1,0));u=(axis-v*axis.dot(v)).normalized();w=v.cross(u).normalized()
        for j in range(sides):
            a=math.tau*j/sides;vs.append(q+r*(u*math.cos(a)+w*math.sin(a)))
        if i:
            for j in range(sides):fs.append(((i-1)*sides+j,(i-1)*sides+(j+1)%sides,i*sides+(j+1)%sides,i*sides+j))
    fs.extend([tuple(reversed(range(sides))),tuple((len(samples)-1)*sides+j for j in range(sides))])
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(vs,[],fs);mesh.update();o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);objects.append(o)
# Long adult-cat silhouette. An asymmetric loft produces a continuous
# barrel/chest/haunch instead of a row of round balloons.
def body_loft(levels,name):
    vs=[];fs=[];N=36
    # Cubic interpolation of dimensions and centre for a supple outline.
    rows=[]
    for i in range(len(levels)-1):
        a,b,c,d=[Vector(levels[max(0,min(len(levels)-1,j))]) for j in [i-1,i,i+1,i+2]]
        for j in range(5):
            t=j/5;rows.append(.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t))
    rows.append(Vector(levels[-1]))
    for x,z,w,h in rows:
        for i in range(N):
            a=math.tau*i/N;y=w*math.cos(a);zz=h*math.sin(a);vs.append((x,y,z+zz))
    for r in range(len(rows)-1):
        for i in range(N):fs.append((r*N+i,r*N+(i+1)%N,(r+1)*N+(i+1)%N,(r+1)*N+i))
    fs.extend([tuple(reversed(range(N))),tuple((len(rows)-1)*N+i for i in range(N))])
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(vs,[],fs);mesh.update();o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);objects.append(o)
body_loft([(-.53,.42,.012,.02),(-.47,.42,.095,.105),(-.37,.414,.193,.189),(-.23,.397,.208,.199),(-.07,.395,.211,.208),(.10,.404,.204,.202),(.25,.431,.182,.193),(.36,.46,.145,.158),(.445,.515,.102,.104),(.49,.53,.022,.025)],'long_sculpted_torso')
# Named anatomical joints follow published mean forelimb kinematics and
# measured segment proportions. The scapulas articulate independently.
bones={}
def bone(name,parent,a,b):bones[name]={'parent':parent,'head':a,'tail':b}
bone('pelvis',None,(-.32,0,.407),(-.14,0,.416))
bone('spine','pelvis',(-.14,0,.416),(.06,0,.420))
bone('chest','spine',(.06,0,.420),(.27,0,.45))
bone('neck','chest',(.27,0,.45),(.43,0,.53))
bone('head','neck',(.43,0,.53),(.60,0,.54))
for tag,side in [('L',1),('R',-1)]:
    # scapula, upper arm, forearm, carpus, digit. The last bone is
    # oriented toe→knuckle so that the distal contact is its pivot.
    a,b,c,d,e,f=fm.neutral_front(side)
    bone('scapula_F'+tag,'chest',a,b);bone('thigh_F'+tag,'scapula_F'+tag,b,c);bone('shin_F'+tag,'thigh_F'+tag,c,d);bone('carpal_F'+tag,'shin_F'+tag,d,e);bone('paw_F'+tag,'carpal_F'+tag,f,e)
    soft_tube([a,b,c,d,e,f],[.077,.067,.054,.035,.034,.019],'foreleg',sub=6)
    # sculpt paw as a single rounded wedge, not a sphere attached to a tube.
    segment(e,f,.038,.030,'front_toes',.018)
    a,b,c,d,e=fm.neutral_hind(side)
    bone('thigh_B'+tag,'pelvis',a,b);bone('shin_B'+tag,'thigh_B'+tag,b,c);bone('hock_B'+tag,'shin_B'+tag,c,d);bone('paw_B'+tag,'hock_B'+tag,e,d)
    soft_tube([a,b,c,d,e],[.089,.071,.049,.034,.019],'hindleg',sub=6);segment(d,e,.039,.030,'hind_toes',.018)
# A lifted, curved, tapered tail with rounded continuous end.
tail=[(-.46,0,.49),(-.60,0,.51),(-.77,.018,.58),(-.87,.048,.69),(-.90,.078,.81),(-.86,.108,.91)]
r=[.072,.070,.064,.053,.039,.023]
for i in range(len(tail)-1):
    bone('tail_'+str(i+1),'pelvis' if i==0 else 'tail_'+str(i),tail[i],tail[i+1])
soft_tube(tail+[(-.851,.116,.918)],r+[.004],'tail',sub=6)
blob(tail[-1],(.024,.024,.026),'tail_tip')
# Voxel merge all overlapping soft masses into one continuous skin.
bpy.ops.object.select_all(action='DESELECT')
for o in objects:o.select_set(True)
bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join()
o=bpy.context.object;o.name='Sadie_body'
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
o.data.remesh_voxel_size=.0105;bpy.ops.object.voxel_remesh()
mod=o.modifiers.new('Smooth soft silhouette','SMOOTH');mod.factor=.68;mod.iterations=9;bpy.ops.object.modifier_apply(modifier=mod.name)
# Decimation preserves a good organic silhouette with a modest game budget.
mod=o.modifiers.new('Portable body','DECIMATE');mod.ratio=min(1,13500/max(1,len(o.data.polygons)*2));bpy.ops.object.modifier_apply(modifier=mod.name)
for p in o.data.polygons:p.use_smooth=True
mat=bpy.data.materials.new('fur-white');mat.diffuse_color=(.94,.91,.84,1);o.data.materials.append(mat)
out=Path(sys.argv[sys.argv.index('--')+1]);out.parent.mkdir(parents=True,exist_ok=True)
import json
out.with_suffix('.bones.json').write_text(json.dumps(bones,indent=2)+'\n')
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_animations=False)
o.data.calc_loop_triangles();print('SADIE_BASE',len(o.data.vertices),len(o.data.loop_triangles))
