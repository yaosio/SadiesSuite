"""Batch 3: kitchen objects. Real ceramic cavities, working-sized surfaces,
rounded enamel, independent fittings and interchangeable handles."""
import math,sys
from pathlib import Path
from sculta_components import Scene,PALETTE,fmt,stock_instance,round_box,turned_foot,rounded_loft,round_annulus,pull_handle,applique,star_points
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/storybook-kitchen');OUT.mkdir(parents=True,exist_ok=True)
KITCHEN={**PALETTE,'glaze':(.79,.89,.86),'warm-metal':(.79,.62,.35),'glass-dark':(.19,.29,.30),'shadow':(.18,.22,.24)}
def scene():return Scene(KITCHEN,True,OUT)

def cabinet(s):
 # 1.36 x .48 x .845, identical attachment height and envelope.
 for x in [-.55,.55]:
  for y in [-.157,.157]:turned_foot(s,x,y)
 round_box(s,'mint',(1.31,.438,.68),(0,.008,.394),.051,3,'cabinet_body')
 round_box(s,'cream',(1.34,.464,.056),(0,0,.083),.024,3,'cabinet_lower_icing')
 round_box(s,'cream',(1.36,.48,.125),(0,0,.7825),.055,3,'cabinet_counter')
 # Two broad doors plus two top drawers, with soft raised panel detail.
 for x in [-.326,.326]:
  round_box(s,'mint',(.613,.031,.447),(x,-.211,.344),.013,3,'cabinet_door')
  round_box(s,'peach',(.522,.014,.354),(x,-.225,.344),.005,2,'cabinet_door_inset')
  # drawer faces have flat upper edges, tactile cream handles
  round_box(s,'mint',(.613,.031,.123),(x,-.212,.645),.013,3,'cabinet_drawer')
  pull_handle(s,'gold',(x,-.233,.645),.095,.024,.013,'cabinet_drawer_handle')
 for x in [-.104,.104]:
  pull_handle(s,'gold',(x,-.233,.362),.095,.024,.013,'cabinet_door_handle',True)
 # Finished back panel, slight recessed visual border rather than a second front.
 round_box(s,'teal',(1.182,.018,.555),(0,.228,.404),.008,2,'cabinet_rear_panel')

def fridge(s):
 # 1950s refrigerator silhouette, body and two doors with separate
 # softened seals, rounded cream feet and a soft peach enamel finish.
 round_box(s,'rose',(.442,.425,1.195),(0,.017,.6525),.095,4,'fridge_body')
 round_box(s,'cream',(.437,.44,.085),(0,.005,.0425),.035,3,'fridge_foot')
 round_box(s,'cream',(.46,.090,.807),(0,-.189,.4685),.037,3,'fridge_door')
 round_box(s,'cream',(.46,.090,.335),(0,-.189,1.0525),.037,3,'freezer_door')
 # cream bands near seal read as enamel icing, not chunky metal.
 round_box(s,'cream',(.424,.072,.035),(0,-.194,.882),.014,2,'fridge_seal')
 # handles lie close to door face to remain within catalog depth.
 for z in [.626,1.018]:
  pull_handle(s,'gold',(-.148,-.230,z),.128,.037,.028,'fridge_handle',True)
 # rear ventilation panel and five raised louvers, all within envelope.
 round_box(s,'teal',(.326,.018,.28),(0,.230,.238),.007,2,'fridge_vent_panel')
 for z in [.15,.19,.23,.27,.31]:
  round_box(s,'slate',(.258,.012,.011),(0,.238,z),.004,1,'fridge_vent_rib')
 # Tiny enamel badge atop freezer door, no branding required.
 applique(s,'rose',star_points(.025),(.125,-.235,1.12),.004,'fridge_badge',(90,0,0))

def basin(s):
 # Single watertight ceramic bowl with an actual deep basin and rounded
 # rim. No fake painted rectangle. Outer and inner lofted profiles.
 outer=rounded_loft([(.005,.416,.346),(.018,.446,.380),(.054,.482,.413),(.092,.49,.42),(.191,.49,.42),(.231,.481,.411),(.25,.457,.387)],.16,4)
 inner=rounded_loft([(.064,.24,.184),(.079,.276,.213),(.117,.342,.275),(.185,.398,.326),(.228,.419,.348),(.275,.423,.352)],.23,4)
 s.part('cream',outer+' | cut('+inner+')',tag='basin_ceramic')
 # A thin jade pedestal lip on the underside; no added bulk at the rim.
 s.part('mint',rounded_loft([(0,.416,.346),(.010,.447,.379),(.025,.46,.39),(.044,.456,.387)],.16,4),tag='basin_base_lip')
 # Real drain inset is inside the concave bowl, not drawn on top.
 round_annulus(s,'warm-metal',(0,0,.064),.035,.019,.009,'basin_drain',segments=24)
 s.lathe('glass-dark',(0,0,.064),[(0,0),(.018,0),(.018,.004),(0,.004)],20,tag='basin_drain_hole')

def faucet(s):
 # The old catalog places the stem at +.16 x and the mouth toward -.21.
 # A compact candy-like curved spout matches the existing .56 x .125
 # envelope, and its end is above the hollow ceramic basin.
 s.lathe('warm-metal',(.16,0,0),[(0,0),(.051,0),(.062,.009),(.062,.028),(.05,.047),(.039,.055),(0,.055)],24,tag='faucet_foot')
 # Continuous arched tube; sample a cubic curve into 17 points.
 points=[(.16,0,.035),(.16,0,.24),(.16,0,.318)]
 for j in range(1,19):
  t=j/18;u=1-t
  a=(.16,0,.318);b=(.16,0,.503);c=(-.211,0,.503);d=(-.211,0,.340)
  points.append(tuple(u**3*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t**3*d[k] for k in range(3)))
 points.append((-.211,0,.306))
 s.part('warm-metal','tube(['+','.join(fmt(q) for q in points)+'],r=.034)',tag='faucet_gooseneck')
 # Rounded collar and darker water opening, centered on the true mouth.
 round_annulus(s,'gold',(-.211,0,.294),.039,.020,.026,'faucet_mouth',segments=24)
 s.lathe('glass-dark',(-.211,0,.303),[(0,0),(.019,0),(.019,.004),(0,.004)],16,tag='faucet_mouth_inner')
 # Small separate handle in real body envelope.
 round_box(s,'mint',(.084,.051,.035),(.165,-.034,.13),.014,3,'faucet_lever')
 s.ball('warm-metal',(.16,-.029,.117),.023,(1,.9,.7),12,tag='faucet_joint')

def cooktop(s):
 # Single-burner range, compact enough for the existing slot on cabinet.
 round_box(s,'cream',(.24,.30,.103),(0,0,.0515),.043,3,'cooktop_enamel')
 round_box(s,'glass-dark',(.206,.255,.029),(0,.006,.099),.012,3,'cooktop_glass')
 round_annulus(s,'slate',(0,.033,.111),.087,.074,.011,'burner_outer',segments=32)
 round_annulus(s,'gold',(0,.033,.112),.062,.056,.007,'burner_inner',segments=28)
 # Porcelain controls, no painted coplanar markings.
 for x in [-.062,.062]:
  s.lathe('peach',(x,-.096,.106),[(0,0),(.019,0),(.023,.006),(.021,.015),(0,.019)],16,tag='cooktop_knob')

def toaster(s):
 # Two open slots in an actual rounded enamel toaster. The top shell and
 # body have independent finishes but their outer faces do not coincide.
 slots=[]
 for x in [-.047,.047]:
  slots.append('box(0.038,0.232,0.14) | bevel(vertical,0.016,segs=3) | move'+fmt((x,0,.231)))
 cutter=' | '.join('cut('+e+')' for e in slots)
 body='box(0.218,0.29,0.194) | bevel(all,0.039,segs=3) | move(0,0,0.104) | '+cutter
 cap='box(0.24,0.30,0.071) | bevel(all,0.029,segs=3) | move(0,0,0.2045) | '+cutter
 s.part('rose',body,tag='toaster_shell')
 s.part('cream',cap,tag='toaster_cap')
 round_box(s,'cream',(.221,.286,.036),(0,0,.018),.016,3,'toaster_base')
 for x in [-.047,.047]:
  round_box(s,'glass-dark',(.033,.215,.008),(x,0,.164),.003,2,'toaster_slot_floor')
 # Front dial and control button; side lever sits within the enamel envelope.
 s.ball('gold',(0,-.144,.092),.023,(1,.18,1),16,tag='toaster_dial')
 s.ball('mint',(.061,-.144,.09),.014,(1,.28,1),12,tag='toaster_button')
 round_box(s,'gold',(.016,.044,.03),(.111,0,.105),.007,2,'toaster_lever')

for name,fn in [('kitchen-cabinet',cabinet),('fridge',fridge),('counter-basin',basin),('counter-faucet',faucet),('cooktop',cooktop),('toaster',toaster)]:
 s=scene();fn(s);s.write(name)
