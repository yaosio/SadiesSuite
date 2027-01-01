"""Batch 4: small tableware and food. Tiny but tactile true 3D shapes.
The old room placement envelope and serving support surface remain exact."""
import math,sys
from pathlib import Path
from sculta_components import Scene,PALETTE,fmt,stock_instance,ceramic_profile,round_annulus,curved_label,applique,star_points,rounded_rect
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/storybook-crockery');OUT.mkdir(parents=True,exist_ok=True)
COLORS={**PALETTE,'apple-red':(.77,.26,.31),'apple-leaf':(.36,.58,.32),'jam':(.63,.22,.30),'jam-lid':(.94,.77,.61)}
def scene():return Scene(COLORS,True,OUT)

def cup(s):
 # Real mug: include the open handle inside the small existing footprint.
 # Bowl hollow from rim to its sealed thick foot; glaze is a single solid.
 x=-.019
 ceramic_profile(s,'mint',[(0,0),(.038,0),(.044,.007),(.047,.017),(.054,.035),(.057,.07),(.058,.125),(.057,.16),(.055,.174),(.049,.176),(.044,.169),(.047,.145),(.046,.08),(.039,.043),(.027,.032),(0,.032)],(x,0,0),36,'cup_vessel')
 # A raised cream rim and soft foot bead (the cup remains hollow).
 round_annulus(s,'cream',(x,0,.166),.056,.045,.014,'cup_rim',segments=36)
 # Open oval loop, with both terminals buried inside the body. Tiny mug
 # still fits .16 x .16; all portions of the handle are real geometry.
 points=[(x+.050,0,.142),(.082,0,.154),(.082,0,.052),(x+.050,0,.071)]
 pts=[]
 for j in range(17):
  t=j/16;u=1-t
  pts.append(tuple(u**3*points[0][k]+3*u*u*t*points[1][k]+3*u*t*t*points[2][k]+t**3*points[3][k] for k in range(3)))
 s.part('mint','tube(['+','.join(fmt(p) for p in pts)+'],r=.009)',tag='cup_handle')
 applique(s,'cream',star_points(.017),(x,-.057,.099),.003,'cup_star',(90,0,0))

def bowl(s):
 # A gently rounded concave bowl, glazed pink, cream lip and low foot.
 ceramic_profile(s,'rose',[(0,0),(.052,0),(.062,.008),(.062,.019),(.074,.028),(.093,.05),(.109,.083),(.114,.112),(.114,.145),(.111,.154),(.104,.156),(.099,.149),(.102,.123),(.095,.091),(.081,.065),(.057,.043),(.03,.035),(0,.035)],(0,0,0),40,'bowl_vessel')
 round_annulus(s,'cream',(0,0,.148),.115,.100,.012,'bowl_rim',segments=40)
 ceramic_profile(s,'cream',[(0,0),(.057,0),(.065,.004),(.065,.012),(.061,.02),(0,.02)],(0,0,.003),28,'bowl_foot_trim')

def dish(s):
 # A fluted little saucer for snacks and crockery. True indentation.
 # The old height is a maximum; no attachments require it to be a thick slab.
 ceramic_profile(s,'cream',[(0,0),(.037,0),(.045,.005),(.046,.012),(.063,.02),(.076,.032),(.079,.044),(.078,.051),(.071,.054),(.065,.049),(.054,.030),(.038,.022),(0,.022)],(0,0,0),36,'dish_vessel')
 round_annulus(s,'gold',(0,0,.052),.073,.069,.005,'dish_rim',segments=36)
 # Small cream/mint motif in the bottom (real shallow relief).
 applique(s,'mint',star_points(.013),(0,0,.0215),.002,'dish_star')

def platter(s):
 # Low cake stand / serving platter. It has the old .125 support
 # height, with a broad level serving area for a separate fruit item.
 ceramic_profile(s,'mint',[(0,0),(.082,0),(.101,.006),(.103,.018),(.091,.034),(.072,.052),(.074,.072),(.091,.086),(0,.086)],(0,0,0),32,'platter_pedestal')
 # Continuous slightly wavy scalloped edge, with broad flat top plateau.
 # Scallops are baked into the geometry and no unsupported toppings.
 spec=[(.075,.132,0),(.085,.153,.004),(.098,.160,.007),(.108,.164,.005),(.119,.158,.007),(.125,.145,0)]
 levels=[]
 for z,r,amp in spec:
  points=[]
  for i in range(48):
   a=math.tau*i/48;rr=r+amp*math.cos(8*a);points.append((rr*math.cos(a)*1.025,rr*math.sin(a)))
  levels.append('('+f'{z:.6f}'+',['+','.join(fmt(p) for p in points)+'])')
 s.part('cream','loft(['+','.join(levels)+'])',tag='platter_top')
 # Subtle pink stripe below the serving top, with actual separation.
 round_annulus(s,'rose',(0,0,.018),.104,.092,.01,'platter_edge',segments=40)

def fruit(s):
 # Apple dimple, warm glossy-clay shape, stubby wooden stem and a real
 # curved leaf. Stay inside .15 cubed; whole apple is independently movable.
 ceramic_profile(s,'apple-red',[(0,0),(.025,0),(.043,.007),(.056,.024),(.068,.048),(.074,.076),(.071,.101),(.058,.121),(.042,.129),(.028,.127),(.015,.115),(0,.114)],(0,0,0),36,'apple_body')
 s.part('wood','cyl(0.007,0.026,segs=12) | rot(0,-13,0) | move(-0.003,0,0.127)',tag='apple_stem')
 # A little tapered leaf with a true rounded edge and raised vein.
 pts=[(0,0),(.010,-.011),(.026,-.014),(.040,-.008),(.052,0),(.041,.009),(.026,.014),(.009,.01)]
 stock_instance(s,'apple-leaf','extrude2d(['+','.join(fmt(p) for p in pts)+'],0,0.004) | bevel(all,0.0014,segs=2)',(-.003,0,.125),'apple_leaf',(0,-14,0))
 s.part('mint','tube([(0,0,0.129),(0.016,0,0.133),(0.034,0,0.137),(0.043,0,0.139)],r=0.0009)',tag='apple_leaf_vein')

def jar(s):
 # A filled strawberry preserve jar, opaque fruit-coloured glaze with
 # rounded shoulders, cream raised label and a little draped cloth cap.
 ceramic_profile(s,'jam',[(0,0),(.051,0),(.062,.008),(.068,.02),(.072,.05),(.072,.15),(.068,.185),(.056,.210),(.056,.235),(0,.235)],(0,0,0),36,'jar_body')
 curved_label(s,'cream',.069,.077,.093,.064,46,'jar_label')
 # Raised strawberry badge on the curved label; small distinct surfaces.
 pts=[(0,.021),(.021,.013),(.025,.002),(.017,-.013),(0,-.026),(-.017,-.013),(-.025,.002),(-.021,.013)]
 applique(s,'apple-red',pts,(0,-.077,.111),.0025,'jar_berry',(90,0,0))
 leaf=[(-.017,0),(-.005,.012),(0,.005),(.005,.015),(.017,0),(0,-.008)]
 applique(s,'apple-leaf',leaf,(0,-.077,.135),.0025,'jar_leaf',(90,0,0))
  # The closed fabric bonnet itself forms the lid; no intersecting cap mesh.
 # Fluted fabric bonnet with rounded scalloped hem; a single continuous loft.
 spec=[(.216,.069,.009),(.227,.070,.009),(.242,.068,.008),(.259,.065,.005),(.274,.059,.003),(.283,.052,0),(.286,.044,0)]
 levels=[]
 for z,r,amp in spec:
  pts=[]
  for j in range(40):
   a=math.tau*j/40;rr=r+amp*math.cos(8*a);pts.append((rr*math.cos(a),rr*math.sin(a)))
  levels.append('('+f'{z:.6f}'+',['+','.join(fmt(p) for p in pts)+'])')
 s.part('jam-lid','loft(['+','.join(levels)+'])',tag='jar_bonnet')
 # Ribbon follows the actual fluted bonnet cross-section rather than
 # a circular hoop which would float above the recessed folds.
 band=[]
 for z,r,amp in [(.237,.0693,.0083),(.239,.0706,.0082),(.247,.0689,.0071),(.249,.0680,.0067)]:
  pts=[]
  for j in range(40):
   a=math.tau*j/40;rr=r+amp*math.cos(8*a);pts.append((rr*math.cos(a),rr*math.sin(a)))
  band.append('('+f'{z:.6f}'+',['+','.join(fmt(p) for p in pts)+'])')
 s.part('rose','loft(['+','.join(band)+'])',tag='jar_ribbon')
 # Tiny tied bow sits inside the maximum footprint.
 s.ball('rose',(0,-.071,.260),.010,(1.0,.50,.7),12,tag='jar_bow_knot')
 for x in [-.013,.013]:s.ball('rose',(x,-.069,.260),.012,(1.2,.55,.64),12,tag='jar_bow_loop')

for name,fn in [('cup',cup),('bowl',bowl),('dish',dish),('serving-plate',platter),('fruit',fruit),('preserve-jar',jar)]:
 s=scene();fn(s);s.write(name)
