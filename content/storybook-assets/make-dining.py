"""Batch 06: tea-room furniture, soft biscuit silhouettes and piped cream.
Every master keeps the original nominal envelope and loose prop spots.
Sculta metres, Z up; front -Y."""
import math,sys
from pathlib import Path
from sculta_components import Scene,PALETTE,fmt,stock_instance,round_box,pillow,rounded_loft,applique,turned_leg,soft_back,flower_shape,leaf
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/storybook-dining');OUT.mkdir(parents=True,exist_ok=True)
DINING={**PALETTE,'biscuit':(.83,.62,.39),'shortbread':(.95,.82,.62),'buttercream':(.99,.94,.82),'raspberry':(.78,.40,.48),'strawberry':(.91,.60,.63),'pistachio':(.65,.78,.58),'leaf-light':(.46,.67,.39),'leaf-deep':(.27,.50,.34),'soil':(.45,.31,.23),'terracotta':(.83,.44,.38),'pear':(.86,.88,.66)}
def scene():return Scene(DINING,True,OUT)

def table_icing(levels):
 # Rounded, subtly scalloped skirt; the large flat working surface remains
 # a separate layer. One continuous soft trim rather than dozens of beads.
 rings=[]
 for z,w,d,amp in levels:
  pts=[]
  for i in range(80):
   a=math.tau*i/80;co,si=math.cos(a),math.sin(a)
   wave=1-amp*(1-math.cos(20*a))/2
   pts.append((w*.5*math.copysign(abs(co)**.72,co)*wave,d*.5*math.copysign(abs(si)**.88,si)*wave))
  rings.append('('+f'{z:.6f}'+',['+','.join(fmt(q) for q in pts)+'])')
 return 'loft(['+','.join(rings)+'])'

def tabletop(s):
 # A broad single pedestal leaves room for chairs to tuck underneath.
 s.lathe('biscuit',(0,0,0),[(0,0),(.18,0),(.220,.018),(.235,.042),(.227,.073),(.189,.092),(.128,.11),(.098,.155),(.082,.235),(.091,.315),(.125,.385),(.146,.42),(.153,.48),(.146,.515),(0,.515)],32,tag='table_pedestal')
 s.lathe('buttercream',(0,0,.057),[(.205,0),(.225,0),(.236,.009),(.236,.019),(.221,.028),(.185,.028),(.205,0)],32,tag='table_base_icing')
 s.part('biscuit',rounded_loft([(.497,.88,.45),(.509,.95,.49),(.535,1.00,.53),(.553,1.00,.53)],.45,7),tag='table_biscuit')
 s.part('shortbread',table_icing([(.549,.980,.531,.0),(.563,1.020,.560,.012),(.582,1.020,.560,.012),(.596,.988,.535,0)]),tag='table_cream_edge')
 s.part('buttercream',rounded_loft([(.59,1.004,.546),(.603,1.008,.552),(.618,.987,.535),(.625,.956,.507)],.45,7),tag='table_top')
 # Soft little carved collar under the wide top, visible from the rear too.
 s.lathe('shortbread',(0,0,.425),[(.135,0),(.15,0),(.166,.010),(.166,.026),(.15,.040),(.137,.036),(.135,0)],24,tag='table_collar')

def chair(s):
 for x in [-.145,.145]:
  for y in [-.138,.158]:turned_leg(s,'biscuit',(x,y,0),.351)
 # A joined rounded biscuit shell, rose cushion and softly upholstered back.
 round_box(s,'biscuit',(.399,.382,.068),(0,-.005,.345),.027,3,'chair_seat_base')
 pillow(s,'buttercream',(.414,.397,.050),(0,-.006,.385),'chair_cream_welt')
 pillow(s,'strawberry',(.398,.381,.095),(0,-.006,.4275),'chair_seat')
 # The complete wooden frame forms an arched silhouette; padding is inside
 # the front, leaving the complete glazed rear shell visible.
 soft_back(s,'biscuit',.414,.355,.070,(0,.212,.662),'chair_back_shell')
 soft_back(s,'buttercream',.374,.316,.040,(0,.181,.661),'chair_back_welt')
 soft_back(s,'strawberry',.335,.281,.052,(0,.148,.661),'chair_back_pad')
 # Finished rear inset with a tiny embossed blossom in the same visual
 # language as the rug. Both faces are intended to be seen.
 soft_back(s,'shortbread',.346,.286,.014,(0,.211,.662),'chair_rear_inset',True)
 applique(s,'buttercream',flower_shape(.040),(0,.2245,.662),.0035,'chair_rear_blossom',(-90,0,0))
 s.ball('strawberry',(0,.2276,.662),.010,(1,.22,1),10,tag='chair_rear_center')
 # Front shallow embossed fabric buttons.
 for x in [-.073,.073]:
  s.ball('raspberry',(x,.097,.661),.014,(1,.40,1),10,tag='chair_tuft')
 for x in [-.145,.145]:
  round_box(s,'biscuit',(.045,.052,.174),(x,.174,.456),.018,3,'chair_back_upright')

def macaron(s):
 # A strawberry macaron on a tiny carved pedestal. Three soft tiers, not
 # a stack of raw flat cylinders. A low cream collar gives playful character.
 s.lathe('biscuit',(0,0,0),[(0,0),(.112,0),(.131,.011),(.139,.032),(.128,.051),(.086,.068),(.054,.10),(.053,.19),(.079,.242),(.107,.278),(0,.278)],24,tag='macaron_pedestal')
 s.lathe('raspberry',(0,0,.263),[(0,0),(.113,0),(.145,.011),(.158,.028),(.158,.051),(.146,.065),(0,.065)],32,tag='macaron_bottom')
 s.lathe('buttercream',(0,0,.316),[(0,0),(.132,0),(.156,.007),(.159,.018),(.148,.028),(0,.028)],32,tag='macaron_filling')
 s.lathe('strawberry',(0,0,.337),[(0,0),(.139,0),(.158,.008),(.160,.022),(.157,.042),(.147,.055),(.127,.065),(.109,.068),(0,.068)],32,tag='macaron_seat')

def counter_stool(s):
 # A taller mint stool with four leg openings and stable foot rails; warm
 # wooden legs and soft green upholstery tie the different stools together.
 for x in [-.116,.116]:
  for y in [-.116,.116]:turned_leg(s,'biscuit',(x,y,0),.342)
 for y in [-.116,.116]:
  round_box(s,'shortbread',(.232,.037,.037),(0,y,.155),.015,2,'stool_footrail')
 for x in [-.116,.116]:
  round_box(s,'shortbread',(.037,.232,.037),(x,0,.155),.015,2,'stool_footrail')
 s.lathe('biscuit',(0,0,.321),[(0,0),(.143,0),(.167,.009),(.178,.023),(.173,.044),(0,.044)],32,tag='stool_base')
 s.lathe('buttercream',(0,0,.355),[(0,0),(.165,0),(.191,.013),(.195,.027),(.184,.042),(0,.042)],32,tag='stool_icing')
 s.lathe('pistachio',(0,0,.385),[(0,0),(.174,0),(.190,.013),(.194,.025),(.186,.043),(.163,.055),(.133,.060),(0,.060)],36,tag='stool_seat')

def rug_ring(w,d,n=72):
 points=[]
 for i in range(n):
  a=math.tau*i/n;co,si=math.cos(a),math.sin(a);wave=1-.018*(1-math.cos(16*a))
  points.append((w*.5*math.copysign(abs(co)**.64,co)*wave,d*.5*math.copysign(abs(si)**.64,si)*wave))
 return points

def rug_loft(levels):
 return 'loft(['+','.join('('+f'{z:.6f}'+',['+','.join(fmt(q) for q in rug_ring(w,d))+'])' for z,w,d in levels)+'])'

def rug(s):
 # A soft scalloped woven mat with calm large color shapes; the corner
 # flowers invite close inspection without drowning the actual tea set.
 s.part('raspberry',rug_loft([(0,1.48,1.34),(.008,1.56,1.42),(.018,1.56,1.42),(.024,1.51,1.37)]),tag='rug_binding')
 s.part('buttercream',rug_loft([(.020,1.49,1.35),(.025,1.50,1.36),(.031,1.47,1.33)]),tag='rug_cream_border')
 s.part('pistachio',rug_loft([(.029,1.32,1.19),(.035,1.31,1.18)]),tag='rug_center')
 for x in [-.49,.49]:
  for y in [-.42,.42]:
   applique(s,'strawberry',flower_shape(.075),(x,y,.035),.003,'rug_flower')
   s.lathe('buttercream',(x,y,.037),[(0,0),(.023,0),(.025,.002),(.020,.005),(0,.005)],16,tag='rug_flower_eye')
   for k in [-1,1]:
    # Embroidered green leaves arranged inward from the blossoms.
    pts=[(0,-.025),(.014,-.020),(.021,0),(.012,.024),(0,.035),(-.012,.024),(-.021,0),(-.014,-.02)]
    applique(s,'leaf-light',pts,(x-math.copysign(.091,x),y+k*.046,.035),.003,'rug_leaf',(0,0,k*48*(1 if x>0 else -1)))

def plant(s):
 # Real ceramic hollow with a short frosting collar, visible soil and a
 # compact rosette of thick, individually expressive leaves.
 s.lathe('terracotta',(0,0,0),[(0,0),(.083,0),(.097,.012),(.102,.037),(.119,.145),(.13,.194),(.13,.210),(.116,.216),(.103,.200),(.095,.158),(.079,.032),(0,.032)],32,tag='plant_pot')
 s.lathe('buttercream',(0,0,.177),[(.110,0),(.126,0),(.136,.008),(.136,.023),(.128,.035),(.113,.034),(.110,.024),(.110,0)],32,tag='plant_icing')
 s.lathe('soil',(0,0,.181),[(0,0),(.108,0),(.112,.009),(.104,.014),(0,.014)],24,tag='plant_soil')
 for i in range(7):
  a=i*360/7
  leaf(s,'leaf-deep' if i%2==0 else 'leaf-light',(0,0,.194),.151,.086,53,a)
 for i in range(5):
  leaf(s,'leaf-light' if i%2==0 else 'pistachio',(0,0,.206),.196,.077,32,36+i*72)
 leaf(s,'pistachio',(0,0,.218),.249,.070,7,10,'plant_crown_leaf')

for name,fn in [('dining-table',tabletop),('chair',chair),('dining-stool',macaron),('kitchen-stool',counter_stool),('dining-rug',rug),('plant',plant)]:
 s=scene();fn(s);s.write(name)
