"""Construct a continuous soft quadruped body in metres, +X forward, Z up.
The approved Sadie head is reused later; this is the uncoated skin input.
Run Blender background: blender -b -P make-sadie-base.py -- output.glb
"""
import bpy, math, sys
from mathutils import Vector
from pathlib import Path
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
# A long plush torso with a softly raised shoulder and haunch, not a sausage.
blob((-.035,0,.455),(.405,.173,.154),'barrel')
blob((.22,0,.492),(.195,.150,.165),'shoulder')
blob((-.285,0,.487),(.210,.172,.168),'haunch')
blob((.373,0,.560),(.143,.125,.145),'neck')
# Named joint coordinates shared with BoneDry and gait author.
bones={}
def bone(name,parent,a,b):
    bones[name]={'parent':parent,'head':a,'tail':b}
bone('pelvis',None,(-.28,0,.48),(-.085,0,.46))
bone('spine','pelvis',(-.085,0,.46),(.105,0,.475))
bone('chest','spine',(.105,0,.475),(.29,0,.50))
bone('neck','chest',(.29,0,.50),(.42,0,.61))
bone('head','neck',(.42,0,.61),(.59,0,.64))
for tag,side in [('L',1),('R',-1)]:
    y=.115*side
    a=(.27,y,.482);b=(.215,y,.265);c=(.285,y,.066);d=(.34,y,.04)
    bone('thigh_F'+tag,'chest',a,b);bone('shin_F'+tag,'thigh_F'+tag,b,c);bone('paw_F'+tag,'shin_F'+tag,c,d)
    soft_tube([a,b,c,d],[.078,.050,.038,.028],'foreleg')
    blob((.311,y,.056),(.066,.053,.054),'fore_paw')
    a=(-.29,y,.478);b=(-.21,y,.32);c=(-.32,y,.145);d=(-.285,y,.064)
    bone('thigh_B'+tag,'pelvis',a,b);bone('shin_B'+tag,'thigh_B'+tag,b,c);bone('hock_B'+tag,'shin_B'+tag,c,d);bone('paw_B'+tag,'hock_B'+tag,d,(-.23,y,.04))
    soft_tube([a,b,c,d,(-.23,y,.04)],[.095,.064,.044,.036,.028],'hindleg')
    blob((-.26,y,.056),(.067,.053,.054),'hind_paw')
# A lifted, curved, tapered tail with rounded continuous end.
tail=[(-.425,0,.52),(-.55,0,.59),(-.67,.012,.73),(-.70,.040,.88),(-.655,.08,1.01),(-.585,.112,1.06)]
r=[.068,.062,.055,.048,.034,.017]
for i in range(len(tail)-1):
    bone('tail_'+str(i+1),'pelvis' if i==0 else 'tail_'+str(i),tail[i],tail[i+1])
soft_tube(tail+[(-.57,.12,1.062)],r+[.004],'tail',sub=6)
blob(tail[-1],(.016,.016,.016),'tail_tip')
# Voxel merge all overlapping soft masses into one continuous skin.
bpy.ops.object.select_all(action='DESELECT')
for o in objects:o.select_set(True)
bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join()
o=bpy.context.object;o.name='Sadie_body'
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
o.data.remesh_voxel_size=.0105;bpy.ops.object.voxel_remesh()
mod=o.modifiers.new('Smooth soft silhouette','SMOOTH');mod.factor=.62;mod.iterations=4;bpy.ops.object.modifier_apply(modifier=mod.name)
# Decimation preserves a good organic silhouette with a modest game budget.
mod=o.modifiers.new('Portable body','DECIMATE');mod.ratio=min(1,9800/max(1,len(o.data.polygons)*2));bpy.ops.object.modifier_apply(modifier=mod.name)
for p in o.data.polygons:p.use_smooth=True
mat=bpy.data.materials.new('fur-white');mat.diffuse_color=(.94,.91,.84,1);o.data.materials.append(mat)
out=Path(sys.argv[sys.argv.index('--')+1]);out.parent.mkdir(parents=True,exist_ok=True)
import json
out.with_suffix('.bones.json').write_text(json.dumps(bones,indent=2)+'\n')
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_animations=False)
o.data.calc_loop_triangles();print('SADIE_BASE',len(o.data.vertices),len(o.data.loop_triangles))
