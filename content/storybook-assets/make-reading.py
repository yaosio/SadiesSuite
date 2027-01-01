"""Batch 07: the storybook reading nook. Soft rounded wood, biscuit trim,
rose-glazed ceramics and reusable small props. Metres, Z up; front -Y."""
import math,sys
from pathlib import Path
from sculta_components import Scene,PALETTE,fmt,stock_instance,round_box,pillow,rounded_loft,turned_leg,book,round_annulus,pull_handle,leaf,flower_shape,applique,stem,blossom
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/storybook-reading');OUT.mkdir(parents=True,exist_ok=True)
READING={**PALETTE,'biscuit':(.83,.62,.39),'shortbread':(.95,.82,.62),'buttercream':(.99,.94,.82),'strawberry':(.91,.60,.63),'raspberry':(.78,.40,.48),'toadstool':(.84,.43,.37),'periwinkle':(.61,.68,.84),'sugarblue':(.74,.82,.93),'pistachio':(.65,.78,.58),'leaf-light':(.46,.67,.39),'leaf-deep':(.27,.50,.34),'soil':(.45,.31,.23),'lavender':(.76,.65,.85),'petal':(.98,.68,.75),'pollen':(.97,.78,.32),'softgold':(.85,.64,.33)}
def scene():return Scene(READING,True,OUT)

def desk(s):
 # Rounded apron and independent suspended drawers preserve open knees.
 for x in [-.495,.495]:
  for y in [-.197,.197]:turned_leg(s,'biscuit',(x,y,0),.625,'desk_turned_leg',1.5)
 round_box(s,'biscuit',(1.078,.058,.113),(0,.209,.588),.022,3,'desk_rear_apron')
 for x in [-.495,.495]:
  round_box(s,'biscuit',(.080,.397,.113),(x,0,.588),.026,3,'desk_side_apron')
 # Two plump drawers to the right; a broad central opening is usable.
 round_box(s,'biscuit',(.330,.433,.207),(.331,.007,.533),.024,3,'desk_drawer_case')
 for z in [.486,.583]:
  round_box(s,'periwinkle',(.318,.029,.091),(.331,-.216,z),.012,3,'desk_drawer_face')
  pull_handle(s,'buttercream',(.331,-.241,z),.078,.022,.023,'desk_drawer_pull')
 round_box(s,'pistachio',(.365,.433,.083),(-.292,.007,.594),.033,3,'desk_left_drawer_case')
 round_box(s,'pistachio',(.355,.031,.069),(-.292,-.216,.593),.013,3,'desk_left_drawer_face')
 pull_handle(s,'buttercream',(-.292,-.241,.593),.083,.022,.023,'desk_drawer_pull')
 # The drawer unit's rounded end and back inset finish the side view.
 round_box(s,'periwinkle',(.021,.338,.143),(.493,.0,.535),.009,2,'desk_drawer_end')
 round_box(s,'periwinkle',(.261,.021,.143),(.331,.221,.535),.009,2,'desk_drawer_back')
 # A small bun-like knob on each finished side is unnecessary; continuous
 # curved apron, soft drawer cases and rear molding read from every view.
 s.part('biscuit',rounded_loft([(.620,1.14,.53),(.637,1.19,.565),(.657,1.20,.58),(.675,1.18,.568)],.31,6),tag='desk_biscuit_top')
 s.part('buttercream',rounded_loft([(.671,1.166,.556),(.685,1.198,.577),(.710,1.194,.575),(.733,1.166,.55),(.745,1.135,.526)],.31,6),tag='desk_top')

def stool(s):
 # A square cushion stool, distinct from the macaron pedestal and counter
 # stool. Open space below, rounded blue icing and a soft cream seam.
 for x in [-.113,.113]:
  for y in [-.113,.113]:turned_leg(s,'biscuit',(x,y,0),.294)
 round_box(s,'biscuit',(.356,.356,.055),(0,0,.275),.025,3,'study_stool_base')
 pillow(s,'buttercream',(.380,.380,.048),(0,0,.319),'study_stool_welt')
 pillow(s,'sugarblue',(.367,.367,.071),(0,0,.3695),'study_stool_seat')
 for y in [-.113,.113]:
  round_box(s,'shortbread',(.226,.035,.035),(0,y,.13),.013,2,'study_stool_rail')

def lamp(s):
 # A ceramic mushroom: underside is an actual hollow shade and recessed
 # pale diffuser, not an opaque sphere sitting on a pole.
 s.lathe('biscuit',(0,0,0),[(0,0),(.109,0),(.137,.013),(.149,.031),(.149,.052),(.139,.074),(.104,.092),(0,.092)],24,tag='lamp_foot')
 s.lathe('buttercream',(0,0,.076),[(0,0),(.100,0),(.107,.024),(.092,.058),(.057,.106),(.040,.18),(.044,.26),(.073,.326),(.085,.350),(0,.350)],24,tag='mushroom_stem')
 s.lathe('pistachio',(0,0,.085),[(.087,0),(.107,0),(.113,.008),(.112,.021),(.097,.028),(.087,.025),(.087,0)],24,tag='mushroom_base_icing')
 outer=[(.174,.424),(.199,.430),(.208,.444),(.209,.465),(.199,.502),(.180,.542),(.151,.583),(.115,.618),(.075,.648),(.040,.666),(0,.668)]
 inside=[(0,.641),(.039,.634),(.072,.615),(.108,.590),(.142,.555),(.164,.514),(.179,.476),(.184,.447),(.174,.424)]
 s.part('toadstool','revolve(['+','.join(fmt(q) for q in outer+inside)+'],segs=32)',tag='mushroom_hollow_shade')
 s.lathe('buttercream',(0,0,0),[(.170,.425),(.189,.425),(.205,.432),(.209,.442),(.207,.451),(.193,.453),(.181,.446),(.170,.435),(.170,.425)],32,tag='mushroom_cream_rim')
 s.lathe('buttercream',(0,0,0),[(0,.419),(.145,.419),(.163,.424),(.168,.435),(.160,.445),(0,.445)],24,tag='mushroom_diffuser')
 # Spot buttons lie on the curved surface as raised soft porcelain inlay.
 # Analytic cap interpolation: each button normal matches its local slope.
 rows=[(.157,7,0,.022),(.093,5,28,.023)]
 for rad,count,start,r in rows:
  for (r0,z0),(r1,z1) in zip(outer,outer[1:]):
   if r0>=rad>=r1:
    t=(rad-r0)/(r1-r0);z=z0+t*(z1-z0);slope=(z1-z0)/(r1-r0);break
  tilt=math.degrees(math.atan(-slope));nn=math.radians(tilt)
  for i in range(count):
   a=math.radians(start+i*360/count)
   # The center sinks slightly into the cap, preserving visible inlay and
   # its nominal .42 by .42 envelope even around the widest row.
   p=((rad-.002*math.sin(nn))*math.cos(a),(rad-.002*math.sin(nn))*math.sin(a),z-.002*math.cos(nn))
   stock_instance(s,'buttercream',f'sphere({r},segs=10,rings=5) | scale(1,1,.27)',p,'mushroom_spot',(0,tilt,math.degrees(a)))
 # Solid cap decoration clears the red surface, avoiding grazing z-fight.
 s.ball('buttercream',(0,0,.66816),.019,(1,1,.36),12,tag='mushroom_crown_spot')

def crate(s):
 # Hollow portable crate and fitted removable lid; no hidden duplicate
 # parcel props. Soft slats, side handhold openings, finished rear bracing.
 outer=rounded_loft([(0,.606,.446),(.017,.636,.476),(.375,.636,.476),(.405,.626,.466)],.13,5)
 inner=rounded_loft([(.050,.515,.355),(.066,.548,.389),(.415,.555,.395),(.45,.555,.395)],.12,5)
 holes=[]
 for x in [-.31,.31]:
  holes.append('box(.15,.17,.066) | bevel(all,.025,segs=2) | move'+fmt((x,0,.329)))
 s.part('biscuit',outer+' | cut('+inner+')'+''.join(' | cut('+q+')' for q in holes),tag='crate_hollow')
 # Low slat grooves are expressed as raised bands, kept within envelope.
 for y in [-.242,.242]:
  for x in [-.27,.27]:
   round_box(s,'shortbread',(.061,.023,.341),(x,y,.196),.010,2,'crate_upright')
  for z in [.044,.354]:
   round_box(s,'shortbread',(.598,.024,.062),(0,y,z),.011,2,'crate_crossbar')
  for z in [.137,.245]:
   round_box(s,'wood',(.475,.011,.010),(0,y,z),.004,1,'crate_plank_join')
  # Single soft diagonal brace is readable on each face; no X overlap.
  a=math.degrees(math.atan2(.255,.463))
  round_box(s,'shortbread',(.515,.018,.047),(0,y+math.copysign(.007,y),.199),.008,2,'crate_diag',(0,a if y<0 else -a,0))
 for x in [-.324,.324]:
  for y in [-.195,.195]:
   round_box(s,'shortbread',(.023,.060,.346),(x,y,.193),.01,2,'crate_end_upright')
  round_box(s,'shortbread',(.023,.427,.053),(x,0,.035),.010,2,'crate_end_crossbar')
  # Raised rounded handle surround, actual opening stays unobstructed.
  for z in [.284,.373]:
   round_box(s,'shortbread',(.019,.205,.025),(x,0,z),.008,2,'crate_handle_rim')
 s.part('shortbread',rounded_loft([(.393,.648,.488),(.406,.68,.52),(.452,.68,.52),(.487,.66,.50),(.500,.632,.472)],.16,5),tag='crate_lid')
 # Shallow ribbon medallion on lid, flush inset rather than protruding
 # above the existing asset height.
 round_box(s,'periwinkle',(.227,.142,.003),(.095,-.05,.5015),.001,1,'crate_lid_label')
 applique(s,'buttercream',flower_shape(.036),(.095,-.05,.503),.002,'crate_lid_stamp')

def pot(s):
 # True open pot with soil plug and pastel cream rim; three flowers rise
 # at varied heights, leaves occupy gaps between stems.
 s.lathe('lavender',(0,0,0),[(0,0),(.106,0),(.123,.015),(.128,.04),(.144,.165),(.155,.224),(.160,.243),(.157,.256),(.142,.259),(.128,.242),(.116,.210),(.104,.034),(0,.034)],32,tag='flowerpot_ceramic')
 s.lathe('buttercream',(0,0,.215),[(.142,0),(.159,0),(.169,.011),(.169,.025),(.160,.042),(.143,.044),(.141,.031),(.142,0)],32,tag='flowerpot_icing')
 s.lathe('soil',(0,0,.223),[(0,0),(.136,0),(.142,.008),(.130,.017),(0,.017)],24,tag='flowerpot_soil')
 blossoms=[((0,-.012,.575),.086,42,0,'petal'),((-.092,.016,.461),.051,56,-27,'strawberry'),((.095,.03,.491),.049,38,35,'petal')]
 for j,(p,r,t,a,cat) in enumerate(blossoms):
  stem(s,(p[0]*.16,p[1]*.16,.232),p,.0085 if j==0 else .007)
  blossom(s,p,r,t,a,cat)
 for i in range(6):
  leaf(s,'leaf-light' if i%2 else 'leaf-deep',(0,0,.250+i%2*.026),.145,.068,60,i*60+13,'flowerpot_leaf')

for name,fn in [('desk',desk),('book-wide',lambda s:book(s,0,0,0,.26,.31,.125,'rose')),('mushroom-lamp',lamp),('stool',stool),('parcel-crate',crate),('flower-pot',pot)]:
 s=scene();fn(s);s.write(name)
