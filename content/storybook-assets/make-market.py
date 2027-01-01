"""Batch 08: parcel-and-preserves market. Reusable candy-pastry street
furniture, actual countertop support, readable two-sided signs and cavities.
Metres, Z up; front -Y."""
import math,sys
from pathlib import Path
from sculta_components import Scene,PALETTE,fmt,stock_instance,round_box,pillow,rounded_loft,turned_leg,pull_handle,flower_shape,applique,leaf,stem,blossom
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/storybook-market');OUT.mkdir(parents=True,exist_ok=True)
MARKET={**PALETTE,'biscuit':(.83,.62,.39),'shortbread':(.95,.82,.62),'buttercream':(.99,.94,.82),'strawberry':(.91,.60,.63),'raspberry':(.78,.40,.48),'pistachio':(.65,.78,.58),'mint-deep':(.42,.66,.54),'blue-glaze':(.35,.57,.72),'blue-soft':(.61,.78,.87),'ink':(.23,.38,.42),'softgold':(.85,.64,.33),'stone':(.81,.79,.70),'petal':(.98,.68,.75),'pollen':(.97,.78,.32),'leaf-light':(.46,.67,.39),'leaf-deep':(.27,.50,.34),'soil':(.45,.31,.23)}
def scene():return Scene(MARKET,True,OUT)

def planar(s,cat,pts,depth,p,tag,reverse=False):
 # Extruded raised design in a vertical face. Same geometry on each side.
 return stock_instance(s,cat,'extrude2d(['+','.join(fmt(q) for q in pts)+'],0,'+f'{depth:.6f}'+')',p,tag,(-90 if reverse else 90,0,0))
def beam_yz(s,cat,x,a,b,w,t,tag,segments=2):
 dy,dz=b[0]-a[0],b[1]-a[1];length=math.hypot(dy,dz)
 return round_box(s,cat,(w,t,length),(x,(a[0]+b[0])/2,(a[1]+b[1])/2),min(w,t)*.23,segments,tag,(-math.degrees(math.atan2(dy,dz)),0,0))

def stall(s):
 # A rounded cabinet, with real service surfaces on both sides instead of
 # a painted frontage. Soft mint inset doors and a biscuit/cream counter.
 s.part('mint-deep',rounded_loft([(0,1.03,.49),(.018,1.13,.58),(.069,1.13,.58),(.09,1.08,.54)],.18,5),tag='stall_plinth')
 round_box(s,'pistachio',(1.080,.535,.704),(0,0,.40),.062,3,'stall_cabinet')
 for x in [-.267,.267]:
  round_box(s,'buttercream',(.485,.031,.538),(x,-.270,.401),.014,2,'stall_front_welt')
  round_box(s,'mint-deep',(.430,.024,.479),(x,-.288,.404),.010,2,'stall_front_panel')
  planar(s,'buttercream',flower_shape(.063),.005,(x,-.301,.406),'stall_flower')
  round_box(s,'mint-deep',(.492,.035,.539),(x,.273,.401),.016,2,'stall_rear_door')
  pull_handle(s,'buttercream',(x-math.copysign(.16,x),.302,.44),.083,.027,.024,'stall_rear_pull',True)
 s.part('biscuit',rounded_loft([(.745,1.10,.57),(.759,1.23,.655),(.787,1.28,.687),(.812,1.28,.687)],.18,5),tag='stall_counter_biscuit')
 s.part('buttercream',rounded_loft([(.806,1.27,.68),(.828,1.30,.70),(.870,1.30,.70),(.887,1.27,.675),(.895,1.24,.645)],.18,5),tag='stall_counter')
 # Rear posts, top crossbar and cantilevered canopy ribs keep shelf access
 # open. Canopy strips share their curved cloth section source by color.
 for x in [-.51,.51]:
  s.lathe('biscuit',(x,.218,.895),[(0,0),(.048,0),(.057,.014),(.057,.050),(.044,.077),(.035,.57),(.044,.69),(.058,.731),(.052,.775),(0,.775)],16,tag='stall_post')
  beam_yz(s,'shortbread',x,(.21,1.48),(-.12,1.626),.037,.041,'stall_brace')
  beam_yz(s,'biscuit',x,(.24,1.646),(0,1.666),.043,.041,'stall_rafter',1)
  beam_yz(s,'biscuit',x,(0,1.666),(-.36,1.559),.043,.041,'stall_rafter',1)
 round_box(s,'shortbread',(1.12,.071,.070),(0,.218,1.632),.022,2,'stall_crossbar')
 w=1.4/7
 yzs=[(-.44,1.59),(-.39,1.606),(-.28,1.661),(-.16,1.705),(0,1.74),(.16,1.723),(.29,1.684),(.39,1.638),(.44,1.602)]
 section=yzs+[(y,z-.055) for y,z in reversed(yzs)]
 # x local->Y, y local->Z, extrusion axis->X.
 expr='extrude2d(['+','.join(fmt(q) for q in section)+f'],{-w/2:.6f},{w/2:.6f}) | rot(90,0,0) | rot(0,0,90)'
 val=[(-w/2,.123),(w/2,.123),(w/2,.058)]+[(w/2*math.cos(math.pi*j/10),.058-.052*math.sin(math.pi*j/10)) for j in range(1,11)]
 for j in range(7):
  x=(j-3)*w;cat='strawberry' if j%2==0 else 'buttercream'
  stock_instance(s,cat,expr,(x,0,0),'awning_stripe')
  planar(s,cat,val,.035,(x,-.405,1.468),'awning_front_scallop')
  planar(s,cat,val,.035,(x,.405,1.48),'awning_rear_scallop',True)

def picnic(s):
 # One joined A-frame and attached bench rails, not disconnected stools.
 # Food rests on a real flat three-plank top at the original 0.765 m height.
 for x in [-.52,.52]:
  for t in [-1,1]:
   beam_yz(s,'biscuit',x,(t*.54,.042),(t*.168,.633),.116,.105,'picnic_frame_leg')
   round_box(s,'biscuit',(.146,.175,.062),(x,t*.54,.031),.026,2,'picnic_foot')
  round_box(s,'biscuit',(.146,1.315,.094),(x,0,.322),.032,3,'picnic_crossbeam')
  round_box(s,'shortbread',(.155,.61,.085),(x,0,.618),.028,2,'picnic_top_bearer')
 round_box(s,'biscuit',(1.05,.099,.10),(0,0,.369),.035,2,'picnic_long_brace')
 for y in [-.57,.57]:
  round_box(s,'biscuit',(1.456,.289,.064),(0,y,.349),.028,3,'picnic_bench_base')
  pillow(s,'buttercream',(1.48,.3,.035),(0,y,.3985),'picnic_bench_welt')
  pillow(s,'strawberry',(1.45,.285,.081),(0,y,.4245),'picnic_bench_pad')
 # Wide long soft boards: small seams read as wooden structure at close
 # inspection but the continuous flat underlayer supports small props.
 s.part('biscuit',rounded_loft([(.635,1.40,.69),(.649,1.48,.75),(.678,1.48,.75),(.700,1.44,.72)],.23,5),tag='picnic_biscuit_top')
 for y in [-.247,0,.247]:
  round_box(s,'shortbread',(1.46,.246,.070),(0,y,.730),.032,3,'picnic_top_board')

def plinth_post(s,cat,base_r,total,tag):
 # Universal curved street-fixture pedestal profile (real floor contact).
 s.lathe('stone',(0,0,0),[(0,0),(base_r*.87,0),(base_r,.019),(base_r,.081),(base_r*.91,.114),(base_r*.72,.14),(0,.14)],24,tag=tag+'_foot')
 h=total-.125
 levels=[(0,0),(.093,0),(.099,.026),(.090,.06),(.061,h*.19),(.052,h*.38),(.056,h*.7),(.067,h*.84),(.088,h*.95),(.086,h),(0,h)]
 stock_instance(s,cat,'revolve(['+','.join(fmt(p) for p in levels)+'],segs=24)',(0,0,.125),tag+'_post')
 s.lathe('buttercream',(0,0,.125),[(.07,0),(.098,0),(.103,.014),(.102,.028),(.096,.039),(.070,.037),(.070,0)],24,tag=tag+'_collar')

def postbox(s):
 plinth_post(s,'blue-glaze',.24,.65,'postbox')
 # Body opens into a real mail slot and hollow envelope chamber. Separate
 # cream cap and rear service door retain the soft rural mailbox outline.
 out=rounded_loft([(.62,.56,.36),(.64,.64,.406),(.70,.66,.41),(.99,.66,.41),(1.08,.64,.395),(1.10,.60,.375)],.23,6)
 hole=rounded_loft([(.69,.47,.29),(.71,.51,.32),(1.08,.52,.32),(1.14,.52,.32)],.20,5)
 slot='box(.34,.17,.065) | bevel(all,.024,segs=2) | move(0,-.185,1.000)'
 s.part('blue-glaze',out+' | cut('+hole+') | cut('+slot+')',tag='postbox_hollow')
 rim='box(.399,.043,.112) | bevel(all,.018,segs=3) | move(0,-.209,1.000)'
 s.part('buttercream',rim+' | cut('+slot+')',tag='postbox_slot_frame')
 s.part('buttercream',rounded_loft([(1.075,.65,.40),(1.087,.70,.43),(1.118,.70,.43),(1.163,.647,.412),(1.222,.52,.365),(1.273,.35,.28),(1.301,.19,.165),(1.31,.05,.05)],.45,7),tag='postbox_roof')
 # Embossed mail envelope, with actual joined flap and simple V crease.
 round_box(s,'buttercream',(.289,.026,.162),(0,-.208,.819),.011,2,'postbox_envelope')
 for sign in [-1,1]:
  round_box(s,'blue-soft',(.158,.009,.012),(sign*.068,-.224,.833),.004,1,'postbox_envelope_crease',(0,-sign*25,0))
 # Rear service door and knob complete back, no open unsupported side.
 round_box(s,'blue-soft',(.445,.033,.294),(0,.205,.821),.015,3,'postbox_rear_door')
 round_box(s,'buttercream',(.09,.024,.023),(.128,.228,.83),.008,2,'postbox_rear_pull')

def clock(s):
 plinth_post(s,'mint-deep',.25,1.128,'clock')
 z=1.43
 # A round double-sided clock case with soft gold crown. Axis is along Y.
 body=[(0,0),(.258,0),(.290,.012),(.321,.038),(.33,.070),(.33,.23),(.321,.262),(.290,.288),(.258,.300),(0,.300)]
 stock_instance(s,'blue-glaze','revolve(['+','.join(fmt(q) for q in body)+'],segs=32) | rot(90,0,0)',(0,.15,z),'clock_case')
 for face in [-1,1]:
  # A face disk, radial gold ring and soft dark hands at both sides.
  disc=[(0,0),(.234,0),(.259,.006),(.266,.018),(.264,.028),(0,.028)]
  stock_instance(s,'buttercream','revolve(['+','.join(fmt(q) for q in disc)+'],segs=28)',(0,face*.141,z),'clock_dial',(90 if face<0 else -90,0,0))
  ring=[(.262,0),(.285,0),(.300,.009),(.302,.018),(.286,.031),(.263,.030),(.262,0)]
  stock_instance(s,'softgold','revolve(['+','.join(fmt(q) for q in ring)+'],segs=24)',(0,face*.147,z),'clock_rim',(90 if face<0 else -90,0,0))
  for i in range(12):
   a=math.tau*i/12;r=.205 if i%3==0 else .218
   # Narrow tactile marks are tiny flat beads, not a texture.
   d=(.022,.010,.049) if i%3==0 else (.013,.009,.024)
   if i%3==0:round_box(s,'ink',d,(r*math.sin(a),face*.171,z+r*math.cos(a)),.0035,1,'clock_tick',(0,math.degrees(a),0))
   else:stock_instance(s,'ink','box'+fmt(d),(r*math.sin(a),face*.171,z+r*math.cos(a)),'clock_tick',(0,math.degrees(a),0))
  for length,ang,w in [(.17,30,.026),(.13,120,.037)]:
   a=math.radians(ang);x=(-face)*length*.5*math.sin(a);zz=z+length*.5*math.cos(a)
   round_box(s,'ink',(w,.019,length),(x,face*.183,zz),.008,2,'clock_hand',(0,(-face)*ang,0))
  stock_instance(s,'softgold','sphere(.027,segs=10,rings=5) | scale(1,.38,1)',(0,face*.195,z),'clock_hub')
 s.lathe('buttercream',(0,0,1.735),[(0,0),(.105,0),(.125,.018),(.116,.042),(.082,.066),(.054,.100),(0,.100)],20,tag='clock_crown')
 s.lathe('softgold',(0,0,1.835),[(0,0),(.040,0),(.048,.018),(.045,.037),(.025,.067),(0,.085)],16,tag='clock_finial')

def sign(s):
 plinth_post(s,'biscuit',.20,.94,'signpost')
 # Arrow is the wooden plaque itself, not a flat icon on a rectangle.
 pts=[(-.37,-.087),(-.38,-.048),(-.38,.048),(-.37,.087),(.12,.087),(.12,.155),(.37,.023),(.385,0),(.37,-.023),(.12,-.155),(.12,-.087)]
 expr='extrude2d(['+','.join(fmt(p) for p in pts)+'],0,.105) | bevel(all,.018,segs=2)'
 stock_instance(s,'shortbread',expr,(0,.0525,1.005),'sign_outer',(90,0,0))
 for face in [-1,1]:
  a=[(x*.85,y*.76) for x,y in pts]
  planar(s,'mint-deep',a,.018,(0,face*.050,1.005),'sign_inset',face>0)
  planar(s,'buttercream',flower_shape(.043),.004,(-.22,face*.069,1.005),'sign_flower',face>0)
  round_box(s,'buttercream',(.227,.009,.019),(-.015,face*.071,1.005),.004,1,'sign_arrow_dash')
 # Rounded fastening behind the board (visible in profile).
 round_box(s,'biscuit',(.130,.126,.109),(0,0,.871),.031,2,'signpost_bracket')

def planter(s):
 # A soft rounded-square ceramic planter with a real open cavity/soil,
 # repeating leaf shapes and three clustered blossoms, not a random pile.
 out=rounded_loft([(0,.69,.69),(.021,.75,.75),(.11,.79,.79),(.24,.83,.83),(.275,.83,.83)],.20,5)
 inn=rounded_loft([(.068,.61,.61),(.084,.65,.65),(.28,.70,.70),(.34,.70,.70)],.22,6)
 s.part('strawberry',out+' | cut('+inn+')',tag='planter_hollow')
 rim=rounded_loft([(.249,.83,.83),(.266,.86,.86),(.305,.86,.86),(.323,.83,.83)],.20,5)
 s.part('buttercream',rim+' | cut('+inn+')',tag='planter_icing')
 s.part('soil',rounded_loft([(.242,.69,.69),(.264,.70,.70),(.275,.684,.684)],.22,5),tag='planter_soil')
 # Four soft overlapping rosettes form a full planting without
 # blocky foliage placeholders. Repeated leaf meshes vary only by pose.
 for i,(x,y) in enumerate([(-.155,-.135),(.155,-.135),(-.145,.135),(.155,.135)]):
  for j in range(3):
   leaf(s,'leaf-light' if (i+j)%2==0 else 'leaf-deep',(x,y,.279),.183,.112,63,(i*83+j*120+24)%360,'planter_leaf')
 for j in range(2):
  leaf(s,'pistachio',(0,0,.279),.182,.112,28,j*180+65,'planter_leaf')
 for p,r,t,a,cat in [((-.17,-.105,.523),.078,38,-18,'petal'),((.13,.11,.581),.083,34,148,'buttercream'),((.15,-.17,.479),.068,48,28,'strawberry'),((-.17,.16,.482),.068,34,170,'petal')]:
  stem(s,(p[0]*.84,p[1]*.84,.27),p,.008,'planter_stem')
  blossom(s,p,r,t,a,cat,False)

for name,fn in [('market-stall',stall),('picnic-table',picnic),('town-postbox',postbox),('street-clock',clock),('path-signpost',sign),('courtyard-planter',planter)]:
 s=scene();fn(s);s.write(name)
