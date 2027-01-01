"""Animate the BoneDry-bound Sadie skin with a measured four-beat feline walk.
BoneDry 0.2.0 preset "walk" resolves to trot, so author the feline foot targets
and analytic IK explicitly. BoneDry provides the reusable 28-joint skin.
Run: blender -b -P animate-sadie.py -- bound.glb body.bones.json head.glb out.glb
"""
import bpy, math, json, sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent));import feline_motion as fm
from mathutils import Vector, Matrix, Quaternion
from math import sin,cos,pi,sqrt
args=sys.argv[sys.argv.index('--')+1:]
bound,bonesfile,headfile,out=map(Path,args[:4])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(bound))
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
body=bpy.data.objects['Sadie_body']
bones=json.loads(bonesfile.read_text());rest={name:(Vector(data['head']),Vector(data['tail'])) for name,data in bones.items()}
assert len(arm.data.bones)==len(rest)==len(body.vertex_groups)
# The imported skeleton is intentionally a flat palette of world joint poses.
# Rest matrices come directly from BoneDry's inverse bind pose.
for name,(h,t) in rest.items():assert (arm.data.bones[name].head_local-h).length<.0001,name
arm.name='SadieRig';body.name='SadieSkin'
# BoneDry's geodesic skin is the starting point. Preserve the soft barrel
# when individual legs swing by stabilizing upper-body weights along the
# axial skeleton; blend continuously into its original limb weights.
def smoothstep(t):
    t=max(0,min(1,t));return t*t*(3-2*t)
axis=[(-.39,'pelvis'),(-.20,'spine'),(.06,'chest'),(.29,'neck'),(.445,'head')]
for v in body.data.vertices:
    x,y,z=v.co
    blend=smoothstep((z-.20)/.19)*smoothstep((x+.50)/.10)*smoothstep((.50-x)/.08)
    if blend<1e-5:continue
    values={body.vertex_groups[g.group].name:g.weight*(1-blend) for g in v.groups}
    a,b=next(((a,b) for a,b in zip(axis,axis[1:]) if a[0]<=x<=b[0]),(axis[0],axis[1]) if x<axis[0][0] else (axis[-2],axis[-1]))
    u=smoothstep((x-a[0])/(b[0]-a[0]));values[a[1]]=values.get(a[1],0)+blend*(1-u);values[b[1]]=values.get(b[1],0)+blend*u
    for name,w in values.items():body.vertex_groups[name].add([v.index],w,'REPLACE')
# Near the ground, an actual paw should stay flat and planted; retain the
# diffuse BoneDry weights above the distal paw and blend into a rigid sole.
paw_names=['paw_FL','paw_FR','paw_BL','paw_BR']
for v in body.data.vertices:
    x,y,z=v.co
    if z>.065:continue
    side='L' if y>0 else 'R';key='paw_'+('F' if x>0 else 'B')+side
    blend=max(0,min(1,(.065-z)/.035));blend=blend*blend*(3-2*blend)
    before={body.vertex_groups[g.group].name:g.weight for g in v.groups}
    if blend>0:
        for name,w in before.items():
            body.vertex_groups[name].add([v.index],w*(1-blend)+(blend if name==key else 0),'REPLACE')
        if key not in before:body.vertex_groups[key].add([v.index],blend,'REPLACE')
# One shared vertex-color material, including the head surfaces.
def lin(x):return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
white=Vector(tuple(map(lin,(.98,.96,.91))));grey=Vector(tuple(map(lin,(.34,.36,.39))));cream=Vector(tuple(map(lin,(.91,.77,.59))))
mat=bpy.data.materials.new('Sadie painted fondant');mat.use_nodes=True
bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.7
attr=mat.node_tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='FurColor';mat.node_tree.links.new(attr.outputs['Color'],bs.inputs['Base Color'])
def smooth(x):x=max(0,min(1,x));return x*x*(3-2*x)
def coat(p):
    x,y,z=p
    # Photo-inspired, asymmetric charcoal patches on the shoulder and rump.
    shade=0
    if z>.28 and -.48<x<.35:
        for cx,cz,wx,wz,side in [(.105,.48,.138,.136,1),(-.315,.465,.132,.117,1),(.13,.44,.112,.135,-1),(-.26,.51,.145,.094,-1)]:
            f=1-((x-cx)/wx)**2-((z-cz)/wz)**2 + .08*sin(x*24+z*17)*sin(z*21)
            sidef=smooth((y*side-.018)/.105)
            shade=max(shade,smooth((f+.035)/.13)*sidef)
    if x<-.46 and z>.55:
        base=smooth((z-.57)/.23);tip=smooth((z-.81)/.20)
        return white.lerp(cream,base).lerp(grey,tip)
    return white.lerp(grey,shade)
def set_color(o,values):
    mesh=o.data;old=mesh.color_attributes.get('FurColor')
    if old:mesh.color_attributes.remove(old)
    c=mesh.color_attributes.new(name='FurColor',type='FLOAT_COLOR',domain='POINT')
    for i,v in enumerate(values):c.data[i].color=(*v,1)
    mesh.color_attributes.active_color=c
    mesh.materials.clear();mesh.materials.append(mat)
    for p in mesh.polygons:p.material_index=0
set_color(body,[coat(v.co) for v in body.data.vertices]);body_count=len(body.data.vertices)
# Import the newly sculpted feline head with its painted cap and eye surfaces.
old=set(bpy.context.scene.objects)
bpy.ops.import_scene.gltf(filepath=str(headfile))
headparts=[]
placement=Matrix.Translation((.41,0,.58))@Matrix.Rotation(pi/2,4,'Z')@Matrix.Scale(.88,4)@Matrix.Translation((0,0,-.53))
prefixes=('spectator_smile','spectator_whisker','spectator_ear','spectator_eye','spectator_head','spectator_inner_ear','spectator_muzzle','spectator_nose','sadie_coat_')
for o in list(set(bpy.context.scene.objects)-old):
    if o.type!='MESH' or not o.name.startswith(prefixes):bpy.data.objects.remove(o,do_unlink=True);continue
    material=o.data.materials[0]
    if material.use_nodes:
        bs0=material.node_tree.nodes.get('Principled BSDF')
        color=Vector(bs0.inputs['Base Color'].default_value[:3]) if bs0 else Vector(material.diffuse_color[:3])
    else:color=Vector(material.diffuse_color[:3])
    source_attr=o.data.color_attributes.active_color
    if source_attr and source_attr.domain=='POINT' and len(source_attr.data)==len(o.data.vertices):source_colors=[Vector(v.color[:3]) for v in source_attr.data]
    else:source_colors=[color]*len(o.data.vertices)
    world=placement@o.matrix_world;o.data=o.data.copy();o.parent=None;o.matrix_world=Matrix.Identity(4);o.data.transform(world)
    set_color(o,source_colors)
    group=o.vertex_groups.new(name='head');group.add(list(range(len(o.data.vertices))),1,'REPLACE')
    headparts.append(o)
assert len(headparts)>=15
# Join only the approved head and bound body; one skinned mesh/material, no
# duplicate face model or per-part draws. BoneDry body groups are retained.
bpy.ops.object.select_all(action='DESELECT')
for o in [body,*headparts]:o.select_set(True)
bpy.context.view_layer.objects.active=body;bpy.ops.object.join()
body=bpy.context.object;body.name='SadieSkin'
# Vertex groups survive joining. Ensure exactly one actual deformation modifier.
mods=[m for m in body.modifiers if m.type=='ARMATURE']
assert len(mods)==1 and mods[0].object==arm
for p in body.data.polygons:p.use_smooth=True
for bone in arm.pose.bones:bone.rotation_mode='QUATERNION'
# Bake the stylized coat into a compact shared 512² texture. This avoids
# jagged interpolated vertex-paint edges when the body mesh deforms, while
# preserving one skinned mesh and one material. No fur/noise texture.
import numpy as np, struct, zlib
bpy.context.view_layer.objects.active=body
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(75),island_margin=.012);bpy.ops.object.mode_set(mode='OBJECT')
mesh=body.data;mesh.calc_loop_triangles();uv=mesh.uv_layers.active.data;N=512
texture=np.zeros((N,N,3),np.float32);mask=np.zeros((N,N),bool)
colors=mesh.color_attributes['FurColor'].data
def coat_arr(q):
    x,y,z=q.T;shade=np.zeros(len(q))
    for cx,cz,wx,wz,side in [(.105,.48,.138,.136,1),(-.315,.465,.132,.117,1),(.13,.44,.112,.135,-1),(-.26,.51,.145,.094,-1)]:
        f=1-((x-cx)/wx)**2-((z-cz)/wz)**2+.08*np.sin(x*24+z*17)*np.sin(z*21)
        f=np.clip((f+.035)/.13,0,1);f=f*f*(3-2*f)
        sy=np.clip((y*side-.018)/.105,0,1);sy=sy*sy*(3-2*sy)
        shade=np.maximum(shade,f*sy*(z>.28)*(x>-.48)*(x<.35))
    a=np.array(white)+shade[:,None]*(np.array(grey)-np.array(white))
    t=(x<-.46)&(z>.55);base=np.clip((z[t]-.57)/.23,0,1);base=base*base*(3-2*base);tip=np.clip((z[t]-.81)/.20,0,1);tip=tip*tip*(3-2*tip)
    ta=np.array(white)+base[:,None]*(np.array(cream)-np.array(white));a[t]=ta+tip[:,None]*(np.array(grey)-ta);return a
for tri in mesh.loop_triangles:
    ids=list(tri.vertices);a=np.array([tuple(uv[l].uv) for l in tri.loops])*N-.5
    lo=np.maximum(0,np.floor(a.min(axis=0)).astype(int));hi=np.minimum(N-1,np.ceil(a.max(axis=0)).astype(int))
    if np.any(hi<lo):continue
    xx,yy=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1));v=a[1]-a[0];w=a[2]-a[0];det=v[0]*w[1]-v[1]*w[0]
    if abs(det)<1e-10:continue
    d=np.stack([xx-a[0,0],yy-a[0,1]],axis=-1);b0=(d[...,0]*w[1]-d[...,1]*w[0])/det;c0=(v[0]*d[...,1]-v[1]*d[...,0])/det
    inside=(b0>=-.001)&(c0>=-.001)&(b0+c0<=1.001)
    if not inside.any():continue
    coords=np.column_stack((1-b0[inside]-c0[inside],b0[inside],c0[inside]))
    if max(ids)<body_count:rgb=coat_arr(coords@np.array([tuple(mesh.vertices[j].co) for j in ids]))
    else:rgb=coords@np.array([tuple(colors[j].color[:3]) for j in ids])
    texture[yy[inside],xx[inside]]=rgb;mask[yy[inside],xx[inside]]=True
# Expand island edges into padding, nearest color, so mipmaps never mix
# with black transparent gaps. No additional layer or material per part.
for _ in range(8):
    newmask=mask.copy()
    for dy,dx in [(0,-1),(0,1),(-1,0),(1,0)]:
        shifted=np.roll(np.roll(mask,dy,axis=0),dx,axis=1);take=shifted&~newmask
        texture[take]=np.roll(np.roll(texture,dy,axis=0),dx,axis=1)[take];newmask[take]=True
    mask=newmask
texture[~mask]=np.array(white)
rgb=np.clip(np.where(texture<=.0031308,texture*12.92,1.055*np.power(np.maximum(texture,0),1/2.4)-.055)*255+.5,0,255).astype(np.uint8)
def chunk(kind,data):return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data)&0xffffffff)
png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',N,N,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(b'\0'+row.tobytes() for row in rgb[::-1]),9))+chunk(b'IEND',b'')
texture_path=out.with_suffix('.coat.png');texture_path.write_bytes(png)
image=bpy.data.images.load(str(texture_path));image.pack()
node=mat.node_tree.nodes.new('ShaderNodeTexImage');node.image=image;node.interpolation='Linear';mat.node_tree.links.new(node.outputs['Color'],bs.inputs['Base Color'])
# Vertex paint is authoring-only; the texture is the final single shader.
mesh.color_attributes.remove(mesh.color_attributes['FurColor'])
# Normalize any tiny imported weight rounding and limit to top 4 per vertex.
for v in body.data.vertices:
    ranked=sorted([(g.group,g.weight) for g in v.groups if g.weight>1e-7],key=lambda r:-r[1])
    assert ranked
    keep=ranked[:4];total=sum(w for _,w in keep)
    for g,_ in ranked[4:]:body.vertex_groups[g].remove([v.index])
    for g,w in keep:body.vertex_groups[g].add([v.index],w/total,'REPLACE')
# Published measured four-beat feline gait, cycle 0.9 seconds at 60fps.
# Source forelimb FK (scapula through digits) is directly reconstructed;
# hindlimb anatomical lengths + floor-locked direct-register IK.
period=fm.period;fps=60;frames=round(period*fps);duty=fm.duty;speed=fm.speed;phase=fm.phases
def delta(h,new,q):
    return Matrix.Translation(new)@q.to_matrix().to_4x4()@Matrix.Translation(-h)
def quat(axis,a):return Quaternion(Vector(axis),a)
def segment_pose(key,a,b):
    h,e=rest[key]
    d=Vector(b)-Vector(a)
    return delta(h,Vector(a),(e-h).rotation_difference(d))
# Use actual fully paw-weighted sole samples to correct vertical toe roll.
feet={}
for tag in ['FL','FR','BL','BR']:
    key='paw_'+tag;idx=body.vertex_groups[key].index
    feet[tag]=[v.co.copy() for v in body.data.vertices if v.co.z<.052 and any(g.group==idx and g.weight>.95 for g in v.groups)]
    assert len(feet[tag])>4,(tag,len(feet[tag]))
def roll_floor(tag,points,contact):
    key='paw_'+tag;D=segment_pose(key,points[-1],points[-2])
    lo=min((D@v).z for v in feet[tag])
    if contact:
        # Rock the planted phalanges about the ground, not the wrist.
        dz=.004-lo
    else:dz=max(0,.003-lo)
    return [Vector(p)+Vector((0,0,dz)) for p in points]
def matrices(u,walk=True):
    t=2*pi*u;out={};contacts={};errors=[]
    if walk:
        front={tag:fm.fore_points(fm.contact_phase(u,tag),1 if tag.endswith('L') else -1) for tag in ['FL','FR']}
        # The measured shoulder blades drive the chest translation and roll.
        refs=[Vector(fm.neutral_front(1 if tag.endswith('L') else -1)[0]) for tag in ['FL','FR']]
        shifts=[Vector(front[tag][0])-r for tag,r in zip(['FL','FR'],refs)]
        chestOffset=(shifts[0]+shifts[1])*.5+Vector((.008*sin(t+.7),.024*sin(t+.9),.009*cos(2*t+.9)))
        roll=max(-.12,min(.12,(shifts[0].z-shifts[1].z)/.22+.05*sin(t+.4)))
        hipOffset=Vector((.014*sin(t+.18),.027*sin(t-.65),.019*cos(2*t+.4)))
    else:
        front={tag:fm.neutral_front(1 if tag.endswith('L') else -1) for tag in ['FL','FR']}
        chestOffset=Vector((0,0,.004*sin(t)));roll=0.;hipOffset=Vector((0,0,.003*sin(t)))
    for name,off,pitch,r in [('pelvis',hipOffset,.044*sin(t) if walk else 0,.085*cos(t-.55) if walk else 0),('spine',(chestOffset+hipOffset)*.5+Vector((0,.012*sin(t+.2),0)) if walk else (chestOffset+hipOffset)*.5,.025*sin(t+.6) if walk else 0,roll*.45),('chest',chestOffset,-.028*sin(t) if walk else 0,roll)]:
        h,_=rest[name];yaw=({'pelvis':.085*sin(t-.65),'spine':.025*sin(t+.2),'chest':-.075*sin(t+.9)}[name] if walk else 0);q=quat((0,0,1),yaw)@quat((1,0,0),r)@quat((0,1,0),pitch);out[name]=delta(h,h+off,q)
    h,_=rest['neck'];new=out['chest']@h;out['neck']=delta(h,new,quat((0,1,0),.025*sin(2*t) if walk else .012*sin(t)))
    h,_=rest['head'];new=out['neck']@h
    # Cat stabilizes its gaze, with small natural nods rather than rigidly
    # riding the shoulder bob.
    new.z+=-.60*chestOffset.z
    new.y-=.55*chestOffset.y
    out['head']=delta(h,new,quat((0,0,1),(.018 if walk else .065)*sin(t-.35))@quat((0,1,0),(.030 if walk else .023)*sin(2*t if walk else t)))
    for tag in ['FL','FR']:
        ph=fm.contact_phase(u,tag);contact=ph<duty if walk else True
        p=roll_floor(tag,front[tag],contact);contacts[tag]=contact
        for name,a,b in zip(['scapula_','thigh_','shin_','carpal_','paw_'],p[:4]+[p[-1]],p[1:5]+[p[-2]]):out[name+tag]=segment_pose(name+tag,a,b)
    for tag in ['BL','BR']:
        side=1 if tag.endswith('L') else -1;ph=fm.contact_phase(u,tag);contact=ph<duty if walk else True;contacts[tag]=contact
        hip=tuple(out['pelvis']@rest['thigh_'+tag][0]) if walk else tuple(rest['thigh_'+tag][0])
        p,err=fm.hind_points(ph,side,hip) if walk else (fm.neutral_hind(side),0)
        p=roll_floor(tag,p,contact);errors.append(err)
        for name,a,b in zip(['thigh_','shin_','hock_','paw_'],p[:3]+[p[-1]],p[1:4]+[p[-2]]):out[name+tag]=segment_pose(name+tag,a,b)
    start=out['pelvis']@rest['tail_1'][0]
    for i in range(1,6):
        key='tail_'+str(i);h,e=rest[key];q=quat((0,0,1),(.36 if walk else .26)*sin(t-i*.7))@quat((0,1,0),.14*sin(t-i*.56));end=start+q@(e-h);out[key]=delta(h,start,q);start=end
    return out,max(errors,default=0),contacts
# Record pose-space trajectories, with explicit verification of loop and IK.
scene=bpy.context.scene;scene.render.fps=fps;scene.frame_start=0;scene.frame_end=frames
def pose(u,walk=True):
    m,err,contacts=matrices(u,walk);keys=arm.pose.bones
    for name,D in m.items():keys[name].matrix=D@arm.data.bones[name].matrix_local
    bpy.context.view_layer.update();return err,contacts
def key_all(frame):
    for b in arm.pose.bones:
        b.keyframe_insert(data_path='location',frame=frame,group=b.name)
        b.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=b.name)
        b.keyframe_insert(data_path='scale',frame=frame,group=b.name)
maxerr=0;contact_counts=[]
for i in range(frames+1):
    err,c=pose(i/frames);maxerr=max(maxerr,err);contact_counts.append(sum(c.values()));key_all(i)
assert maxerr<.018,('unreachable paw targets',maxerr)
assert min(contact_counts)>=2
action=arm.animation_data.action;action.name='Sadie Walk';action.use_fake_user=True
# Mark exact one-cycle clip as looping; sampled at 30fps, linear channels.
for f in action.fcurves:
    for k in f.keyframe_points:k.interpolation='LINEAR'
# A relaxed idle shares the exact same skeleton: slow breathing, tiny
# comfortable body shifts and a gently swishing tail. All paws stay planted.
idle=bpy.data.actions.new('Sadie Idle');idle.use_fake_user=True;arm.animation_data.action=idle
for i in range(181):
    pose(i/180,walk=False);key_all(i)
for f in idle.fcurves:
    for k in f.keyframe_points:k.interpolation='LINEAR'
# Named NLA strips export independent reusable clips, not one long timeline.
arm.animation_data.action=None
for a in [action,idle]:
    track=arm.animation_data.nla_tracks.new();track.name=a.name
    track.strips.new(a.name,0,a)
scene.frame_start=0;scene.frame_end=180;scene.frame_set(0)
# Export only animal; no authoring cameras, IK controls or existing game scene.
bpy.ops.object.select_all(action='DESELECT');arm.select_set(True);body.select_set(True);bpy.context.view_layer.objects.active=arm
out.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_frame_range=False,export_force_sampling=True)
body.data.calc_loop_triangles();report={'bones':len(rest),'vertices':len(body.data.vertices),'triangles':len(body.data.loop_triangles),'material_draws':len(body.data.materials),'coatTextureSize':512,'motionReference':'Rahmati 2025 measured averaged sagittal forelimb','strideM':fm.stride,'speedMps':speed,'periodSeconds':period,'idleSeconds':3,'stanceFraction':duty,'contactOrder':list(phase),'maxIkClampM':maxerr,'minSupportingPaws':min(contact_counts)}
out.with_suffix('.json').write_text(json.dumps(report,indent=2)+'\n');print('SADIE_ANIM',report)
# Actual rendered contactsheet from side and three-quarter angles.
if '--preview' in args:
    from mathutils import Euler
    scene.render.engine='BLENDER_EEVEE_NEXT';scene.render.resolution_x=640;scene.render.resolution_y=480;scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new('PreviewWorld');scene.world.color=(.55,.55,.55);scene.view_settings.view_transform='Standard'
    bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.006));floor=bpy.context.object;floor.name='Preview_ground';fmat=bpy.data.materials.new('Pistachio');fmat.diffuse_color=(.45,.63,.28,1);floor.data.materials.append(fmat)
    def aim(o,point):o.rotation_euler=(Vector(point)-o.location).to_track_quat('-Z','Y').to_euler()
    for pos,power,size in [((1,-3,5),500,4),((-3,0,3),300,3),((1,3,4),350,3)]:
        bpy.ops.object.light_add(type='AREA',location=pos);l=bpy.context.object;l.data.energy=power;l.data.shape='DISK';l.data.size=size;aim(l,(0,0,.4))
    bpy.ops.object.camera_add(location=(1.8,-3,1.6));cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=2.05;aim(cam,(0,0,.45));scene.camera=cam
    for i in [1,7,13,19,25,31]:
        scene.frame_set(i);scene.render.filepath=str(out.parent/f'pose-{i:02}.png');bpy.ops.render.render(write_still=True)
