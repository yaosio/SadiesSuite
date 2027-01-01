"""Batch 2: soft bedtime and play pieces. Catalog metres and Z-up authoring."""
import math,sys
from pathlib import Path
from sculta_components import Scene,PALETTE,fmt,stock_instance,round_box,pillow,turned_foot,rounded_arch,star_points,applique,candy_ring,rounded_rect
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/storybook-bedroom');OUT.mkdir(parents=True,exist_ok=True)
def scene():return Scene(PALETTE,True,OUT)

def bed(s):
 # Footprint .87 x 1.46; max height .64. A crib-like cloud headboard,
 # soft mattress and folded raspberry quilt. The back is a real finished panel.
 for x in [-.32,.32]:
  for y in [-.49,.49]:turned_foot(s,x,y)
 round_box(s,'mint',(.87,1.20,.164),(0,0,.134),.055,3,'bed_frame')
 round_box(s,'cream',(.85,1.195,.070),(0,0,.218),.030,3,'bed_frame_icing')
 # Mattress top .396; no sliver between base and mattress.
 round_box(s,'ivory',(.825,1.16,.158),(0,0,.317),.067,3,'bed_mattress')
 rounded_arch(s,'mint',.862,.482,.153,(0,.723,.156),bevel=.011,tag='bed_headboard',cloud=True)
 rounded_arch(s,'cream',.68,.352,.035,(0,.577,.215),bevel=.008,tag='bed_headboard_cushion',cloud=True)
 # The back is properly finished; a gentle relief inset is part of the shell.
 rounded_arch(s,'teal',.66,.34,.012,(0,.73,.215),bevel=.004,tag='bed_headboard_rear',cloud=True)
 # raised little star on inside headboard; broad silhouette stays clean.
 applique(s,'gold',star_points(.042),(0,.543,.545),.004,'bed_headboard_star',(90,0,0))
 pillow(s,'cream',(.61,.273,.132),(0,.391,.452),'bed_pillow')
 # A lofted duvet with rounded edge drapes over the foot; pillow is separate.
 pillow(s,'rose',(.836,.77,.164),(0,-.203,.447),'bed_duvet')
 round_box(s,'peach',(.791,.19,.060),(0,.13,.504),.027,3,'bed_fold')
 # embroidered stars sit on the actual duvet top plane, not hovering
 for x,y in [(-.155,-.24),(.155,-.24),(0,-.355)]:
  applique(s,'cream',star_points(.039),(x,y,.528),.003,'bed_quilt_star')

def nightstand(s):
 for x in [-.122,.122]:
  for y in [-.117,.117]:turned_foot(s,x,y)
 round_box(s,'mint',(.354,.337,.376),(0,.009,.24),.052,3,'cabinet_case')
 round_box(s,'cream',(.39,.39,.067),(0,0,.4465),.030,3,'cabinet_icing_top')
 round_box(s,'cream',(.381,.383,.049),(0,0,.079),.021,3,'cabinet_icing_lower')
 for z in [.183,.329]:
  round_box(s,'peach',(.314,.038,.128),(0,-.167,z),.015,3,'drawer_front')
  s.ball('gold',(0,-.186,z),.019,(1,.43,1),16,tag='drawer_knob')

def toy_chest(s):
 # Closed lid is a useful plane for other independently placed props.
 for x in [-.23,.23]:
  for y in [-.135,.135]:turned_foot(s,x,y)
 round_box(s,'blue',(.609,.396,.269),(0,.008,.183),.063,3,'chest_body')
 round_box(s,'cream',(.632,.423,.052),(0,0,.076),.022,3,'chest_icing_base')
 # lid slab and a softer cap; no raised details interrupt the top surface
 round_box(s,'rose',(.64,.43,.115),(0,0,.3725),.051,3,'chest_lid')
 round_box(s,'cream',(.627,.417,.036),(0,0,.320),.015,3,'chest_lid_trim')
 # Small wooden pull on front, with a recognizably chest-like recessed grip.
 round_box(s,'honey',(.12,.026,.050),(0,-.196,.253),.011,3,'chest_pull_mount')
 round_box(s,'gold',(.060,.012,.023),(0,-.208,.254),.005,2,'chest_pull')
 # Painted crest on side and quiet tiny hinges on rear
 applique(s,'cream',star_points(.047),(0,-.192,.166),.004,'chest_star',(90,0,0))
 for x in [-.19,.19]:
  round_box(s,'honey',(.06,.017,.065),(x,.197,.319),.007,2,'chest_hinge')

def play_mat(s):
 # The top is a level surface at .125; leave centre clear for toys.
 round_box(s,'cream',(.88,.84,.105),(0,0,.0525),.045,3,'mat_base')
 round_box(s,'blue',(.80,.76,.036),(0,0,.1045),.013,3,'mat_field')
 # Low embossed cream piping sits inside the cushioned edge silhouette.
 # Colourful rainbow arc near the back, two stars around the play area.
 for i,cat in enumerate(['rose','peach','gold','mint']):
  r=.149-i*.024;th=.020;cx,cy=0,.135
  pts=[(cx+r*math.cos(math.pi*j/16),cy+r*math.sin(math.pi*j/16)) for j in range(17)]
  pts+= [(cx+(r-th)*math.cos(math.pi*j/16),cy+(r-th)*math.sin(math.pi*j/16)) for j in range(16,-1,-1)]
  applique(s,cat,pts,(0,0,.1225),.0025,'mat_rainbow')
 for x,y,r in [(-.273,.205,.045),(.274,.205,.045),(-.265,-.235,.036),(.27,-.235,.036)]:
  applique(s,'cream',star_points(r),(x,y,.1225),.0025,'mat_star')
 # Two soft stitched dashes form a playful border without tiny polygons.
 for x in [-.33,.33]:
  for y in [-.063,.063]:
   round_box(s,'mint',(.024,.043,.005),(x,y,.1225),.002,1,'mat_stitch')

def stacking(s):
 # True rings and a wooden centre spindle. A stable rounded foot on floor.
 s.lathe('blue',(0,0,0),[(0,0),(.116,0),(.143,.011),(.15,.036),(.146,.066),(.125,.095),(0,.095)],32,tag='stack_base')
 s.lathe('honey',(0,0,.079),[(0,0),(.034,0),(.035,.345),(.027,.36),(0,.36)],20,tag='stack_spindle')
 for cat,r,z,h in [('rose',.14,.083,.10),('peach',.119,.180,.095),('mint',.098,.271,.09),('blue',.079,.356,.074)]:
  candy_ring(s,cat,r,.030,h,(0,0,z),'stack_ring')
 s.lathe('gold',(0,0,.423),[(0,0),(.053,0),(.061,.018),(.056,.04),(.040,.063),(.018,.075),(0,.077)],24,tag='stack_cap')

def rocket(s):
 # A tiny retro toy, not a generic cone on a cylinder. Real curving
 # lathed body, three separate rounded fins and a raised porthole.
 s.lathe('slate',(0,0,0),[(0,0),(.056,0),(.071,.012),(.075,.047),(.067,.068),(0,.068)],28,tag='rocket_nozzle')
 s.lathe('cream',(0,0,.052),[(0,0),(.065,0),(.081,.026),(.103,.080),(.114,.169),(.113,.273),(.098,.366),(.075,.413),(0,.423)],36,tag='rocket_body')
 s.lathe('rose',(0,0,.44),[(0,0),(.083,0),(.086,.016),(.076,.050),(.056,.10),(.035,.138),(.014,.169),(0,.18)],36,tag='rocket_nose')
 s.lathe('gold',(0,0,.421),[(0,0),(.089,0),(.095,.007),(.093,.015),(.086,.027),(0,.027)],32,tag='rocket_collar')
 pts=[(.058,.045),(.128,.024),(.14,.04),(.134,.096),(.105,.15),(.085,.226),(.067,.244),(.051,.225),(.052,.09)]
 for a in [0,120,240]:
  expr='extrude2d(['+','.join(fmt(p) for p in pts)+'],0,0.027) | bevel(all,0.008,segs=2) | rot(90,0,0)'
  # offset extrusion to centre on radial plane
  theta=math.radians(a);stock_instance(s,'rose',expr,(-.0135*math.sin(theta),.0135*math.cos(theta),0),'rocket_fin',(0,0,a))
 # circular bezel and blue curved window face are set proud of the hull
 outer='revolve([(0,0),(0.045,0),(0.054,0.006),(0.055,0.014),(0.046,0.019),(0,0.019)],segs=32)'
 stock_instance(s,'gold',outer,(0,-.098,.335),'rocket_window_bezel',(90,0,0))
 lens='revolve([(0,0),(0.04,0),(0.043,0.004),(0.038,0.011),(0.022,0.015),(0,0.016)],segs=32)'
 stock_instance(s,'blue',lens,(0,-.112,.335),'rocket_window_lens',(90,0,0))
 s.ball('ivory',(-.013,-.126,.347),.009,(1,.34,1),12,tag='rocket_glint')

for name,fn in [('bed',bed),('nightstand',nightstand),('toy-chest',toy_chest),('play-mat',play_mat),('stacking-toy',stacking),('toy-rocket',rocket)]:
 s=scene();fn(s);s.write(name)
