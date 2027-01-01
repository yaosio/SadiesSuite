"""Batch 12: sugared woodland, six distinct nature shapes in their original
catalog envelopes. Organic silhouettes; repeatable local crowns, petals,
fronds and turned trunks, no baked-in neighboring placements."""
import math,sys
from pathlib import Path
from sculta_components import Scene,PALETTE,fmt,stock_instance,round_box,leaf,blossom
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/storybook-woodland');OUT.mkdir(parents=True,exist_ok=True)
WOOD={**PALETTE,'biscuit':(.75,.51,.31),'bark':(.57,.39,.25),'dark-bark':(.46,.31,.23),'warm-bark':(.68,.46,.28),'buttercream':(.99,.94,.82),'pistachio':(.65,.78,.48),'mint-deep':(.35,.57,.42),'leaf-deep':(.27,.47,.31),'sage':(.51,.68,.43),'lime':(.75,.83,.50),'petal':(.98,.70,.76),'blush':(.93,.58,.67),'raspberry':(.76,.39,.49),'pollen':(.98,.81,.38),'peach':(.95,.69,.52),'redcap':(.82,.40,.42),'honeycap':(.89,.65,.38),'fern-green':(.48,.71,.48)}
def scene():return Scene(WOOD,True,OUT)
def tube(s,cat,pts,r,tag,segments=8):
 return s.part(cat,'sweep(circle2d('+f'{r:.6f}'+f',segs={segments}),['+','.join(fmt(p) for p in pts)+'])',tag=tag)
def cast(s,cat,p,rx,ry,rz,tag,segments=16,rings=9):
 return stock_instance(s,cat,f'sphere(1,segs={segments},rings={rings}) | scale'+fmt((rx,ry,rz)),p,tag)
def trunk(s,h,r,tag='tree'):
 # A single flared solid with gentle bark contour; low roots attached at
 # ground and shallow curved raised bark strips are geometry, not texture.
 levels=[(0,0),(r*1.35,0),(r*1.43,.035),(r*1.13,.10),(r*.86,.23*h),(r*.74,.52*h),(r*.69,.82*h),(r*.63,h),(0,h)]
 s.lathe('bark',(0,0,0),levels,20,tag=tag+'_trunk')
 for a in [15,135,255]:
  u=math.radians(a);x,y=math.cos(u),math.sin(u)
  tube(s,'warm-bark',[(x*r*.60,y*r*.60,.14),(x*r*1.02,y*r*1.02,.065),(x*r*1.43,y*r*1.43,.028)],.025,tag+'_root')
 # Real branches grow from the trunk into the crown.
 for a in [45,165,285]:
  t=math.radians(a);x,y=math.cos(t),math.sin(t)
  tube(s,'bark',[(0,0,h*.60),(x*.11,y*.11,h*.82),(x*.19,y*.19,h+.095)],r*.44,tag+'_branch')
def crown(s,cat,cz,rz,rx,ry,phase,tag):
 # Continuous lobed canopy mesh. Broad irregular meridians are like
 # hand-shaped marzipan, without sharp interpenetrating sphere seams.
 def surface(t,a):
  v=math.sin(t);k=1+.085*v*math.cos(5*a+1.4*t+phase)+.055*v*math.sin(3*a-1.5*t+phase)
  return (rx*v*k*math.cos(a),ry*v*k*math.sin(a),cz-rz*math.cos(t)+.022*v*math.sin(3*a+phase))
 rings=[]
 for i in range(13):
  t=.035+(math.pi-.070)*i/12
  pts=[surface(t,math.tau*j/40) for j in range(40)]
  # Sculta loft expects XY at common Z; use a level, slightly organic perimeter.
  z=cz-rz*math.cos(t)
  rings.append('('+f'{z:.6f}'+',['+','.join(fmt(q[:2]) for q in pts)+'])')
 s.part(cat,'loft(['+','.join(rings)+'])',tag=tag)
 def sample(t,a):
  # Match the actual piecewise planar ring surface; interpolate meridian.
  u=(t-.035)/(math.pi-.070)*12;lo=max(0,min(11,int(u)));f=u-lo
  t0=.035+(math.pi-.070)*lo/12;t1=.035+(math.pi-.070)*(lo+1)/12
  p0=surface(t0,a);p1=surface(t1,a)
  return (p0[0]*(1-f)+p1[0]*f,p0[1]*(1-f)+p1[1]*f,(cz-rz*math.cos(t0))*(1-f)+(cz-rz*math.cos(t1))*f)
 return sample
def oak(s):
 trunk(s,.86,.092,'oak')
 surf=crown(s,'sage',1.18,.435,.478,.465,.4,'oak_crown')
 # Inset small rounded leaf-relief pairs, aligned with actual surface.
 for t,a in [(1.63,-1.72),(1.88,-.52),(2.02,1.0),(1.44,2.65),(2.35,-2.61)]:
  p=surf(t,a);nx,ny,nz=math.sin(t)*math.cos(a),math.sin(t)*math.sin(a),-math.cos(t)
  p=tuple(p[i]-.010*(nx,ny,nz)[i] for i in range(3))
  tilt=math.degrees(math.acos(nz));yaw=math.degrees(math.atan2(nx,-ny))
  # A raised smooth leaf medallion, with root intersecting canopy.
  stock_instance(s,'pistachio','sphere(.049,segs=12,rings=7) | scale(1,.60,.22)',p,'oak_leaf_relief',(tilt,0,yaw+18))
def flowering(s):
 trunk(s,.89,.090,'blossom')
 surf=crown(s,'petal',1.23,.464,.479,.467,1.12,'blossom_crown')
 # Larger little flowers spaced across every side; derive bases from the
 # actual crown, not arbitrary points on neighboring blobs.
 for t,a in [(1.48,-1.88),(2.0,-1.05),(1.6,.0),(2.12,1.34),(1.48,2.65),(2.20,-2.65),(2.70,.30)]:
  p=surf(t,a);nx,ny,nz=math.sin(t)*math.cos(a),math.sin(t)*math.sin(a),-math.cos(t)
  p=tuple(p[i]-.004*(nx,ny,nz)[i] for i in range(3))
  tilt=math.degrees(math.acos(nz));yaw=math.degrees(math.atan2(nx,-ny))
  blossom(s,p,.068,tilt,yaw,'buttercream',False)
def pine(s):
 # The three conical buttercream dollops are a single solid waved tier
 # silhouette, not floating stacked cones. Repeated rings share one mesh.
 s.lathe('bark',(0,0,0),[(0,0),(.093,0),(.10,.022),(.084,.060),(.066,.28),(.056,.40),(0,.40)],18,tag='pine_stem')
 def tier(cat,z,r,h,tag):
  rings=[]
  for t,k,wave in [(0,.66,.025),(.035,.86,.035),(.09,.98,.045),(.15,1,.045),(.23,.94,.038),(.45,.69,.025),(.60,.48,.018),(.77,.27,.013),(.90,.14,.005),(.97,.057,0),(1,.018,0)]:
   pts=[]
   for i in range(40):
    a=math.tau*i/40;q=r*k*(1+wave*math.cos(8*a));pts.append((q*math.cos(a),q*math.sin(a)))
   rings.append('('+f'{z+t*h:.6f}'+',['+','.join(fmt(p) for p in pts)+'])')
  s.part(cat,'loft(['+','.join(rings)+'])',tag=tag)
 tier('mint-deep',.24,.337,.49,'pine_lower')
 tier('sage',.475,.266,.43,'pine_middle')
 tier('pistachio',.716,.196,.430,'pine_top')
def shrubs(s):
 # Low mounded leaves in a cohesive clump: no gap underneath the mass.
 def dome(x,y,w,d,h,c):
  rings=[]
  for t,k in [(0,.70),(.08,.9),(.23,1),(.55,.86),(.80,.61),(.94,.29),(1,.045)]:
   pts=[(w*.5*k*(1+.045*math.cos(5*a))*math.cos(a),d*.5*k*(1+.045*math.cos(5*a))*math.sin(a)) for a in [math.tau*i/24 for i in range(24)]]
   rings.append('('+f'{h*t:.6f}'+',['+','.join(fmt(p) for p in pts)+'])')
  stock_instance(s,c,'loft(['+','.join(rings)+'])',(x,y,0),'shrub_mound')
 dome(-.235,-.105,.51,.48,.50,'sage');dome(.222,-.06,.51,.48,.43,'pistachio')
 dome(-.025,.185,.52,.42,.54,'mint-deep');dome(-.015,-.215,.43,.32,.28,'sage')
 # Two small cream-green embossed leaf pairs rooted in mound surfaces.
 for p,tilt,yaw in [((-.245,-.318,.19),78,0),((.228,-.270,.17),78,0),((-.028,.355,.28),75,180)]:
  stock_instance(s,'lime','sphere(.040,segs=12,rings=6) | scale(1,.62,.20)',p,'shrub_leaf_relief',(tilt,0,yaw))
def mushrooms(s):
 # Warm toadstool stems taper and flare into the cream underside. Spots
 # follow the cap surface with inset bases, never floating snowflakes.
 def mushroom(x,y,h,r,c):
  stemh=h*.62
  s.lathe('buttercream',(x,y,0),[(0,0),(r*.25,0),(r*.30,.025),(r*.26,stemh*.30),(r*.20,stemh*.75),(r*.30,stemh),(0,stemh)],18,tag='mushroom_stem')
  z=stemh*.86
  prof=[(0,0),(r*.68,0),(r*.91,h*.035),(r,h*.08),(r*.93,h*.17),(r*.78,h*.27),(r*.53,h*.35),(r*.23,h*.42),(0,h*.45)]
  s.lathe(c,(x,y,z),prof,24,tag='mushroom_cap')
  s.lathe('shortbread' if 'shortbread' in WOOD else 'buttercream',(x,y,z-.010),[(0,0),(r*.64,0),(r*.84,.013),(r*.89,.028),(r*.65,.030),(0,.030)],20,tag='mushroom_gills')
  # Soft raised icing droplets sunk into cap. Work from explicit profile.
  for i,(frac,a) in enumerate([(0,0),(.49,25),(.54,155),(.48,270)]):
   rr=r*frac;t=math.radians(a)
   # exact linear meridian height of the exported cap
   q=next((p for p in zip(prof[4:],prof[5:]) if p[0][0]>=rr>=p[1][0]),None)
   if q is None:continue
   (r0,z0),(r1,z1)=q;zz=z0+(z1-z0)*(r0-rr)/(r0-r1)
   cast(s,'buttercream',(x+rr*math.cos(t),y+rr*math.sin(t),z+zz-.006),r*.15,r*.15,.014,'mushroom_spot',10,5)
 mushroom(-.18,.10,.53,.188,'redcap');mushroom(.19,.10,.40,.150,'honeycap');mushroom(.025,-.20,.30,.119,'peach')
def fern(s):
 # Low rosette of recognizably pinnate fronds. Each frond is a tapered
 # arch with opposite rounded leaflets; each pair uses exact same mesh.
 def leaflet(cat,p,L,W,tilt,yaw,tag):
  rings=[]
  for t,w,th,bend in [(0,.20,.30,0),(.25,.85,1,.02),(.60,1,.85,.11),(.88,.55,.48,.22),(1,.07,.12,.32)]:
   pts=[(W*.50*w*math.cos(a),-L*.15*bend+W*.20*th*math.sin(a)) for a in [math.tau*i/6 for i in range(6)]]
   rings.append('('+f'{L*t:.6f}'+',['+','.join(fmt(q) for q in pts)+'])')
  stock_instance(s,cat,'loft(['+','.join(rings)+'])',p,tag,(tilt,0,yaw))
 def frond(a,length,high,cat):
  a=math.radians(a);d=(math.cos(a),math.sin(a));perp=(-d[1],d[0])
  def center(t):return (d[0]*length*t,d[1]*length*t,.023+high*math.sin(t*math.pi*.73))
  tube(s,'leaf-deep',[center(t/9) for t in range(10)],.009,'fern_rachis',6)
  for t in [.23,.40,.56,.72,.86]:
   p=center(t);ll=.109*(1-.52*abs(t-.42));ww=.053*(1-.38*t)
   for side in [-1,1]:
    # Leaf local +Z axis tilted about X, yaw follows sideways + slight tip.
    angle=math.degrees(a)+90+65*side
    leaflet(cat,p,ll,ww,67,angle,'fern_leaflet')
  leaflet('lime',center(.88),.073,.027,63,math.degrees(a)+90,'fern_tip')
 # A small grounded heart, branches start from this shared central rosette.
 cast(s,'leaf-deep',(0,0,.034),.051,.045,.034,'fern_heart',12,6)
 for a,L,H,c in [(0,.33,.25,'fern-green'),(72,.31,.28,'sage'),(144,.32,.24,'fern-green'),(216,.33,.21,'pistachio'),(288,.30,.27,'fern-green')]:
  frond(a,L,H,c)
for name,recipe in [('oak-tree',oak),('blossom-tree',flowering),('pine-tree',pine),('nature-shrubs',shrubs),('mushroom-patch',mushrooms),('nature-fern',fern)]:
 s=scene();recipe(s);s.write(name)
