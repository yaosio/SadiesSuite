"""Reusable Sadie character. Persona outfits wrap one sculpted base.
Coat reference: content/references/sadie-coat-reference.jpg.
Authoring axes: Z up, front -Y. Two-toned solid regions are embedded in the
base shape; all separate toy parts have an actual overlap/attachment.
"""
from sculta_components import fmt,stock_instance,applique,star_points,round_annulus
import math
SADIE_COAT={'fur-white':(.98,.96,.91),'fur-gray':(.34,.36,.39),'fur-cream':(.91,.77,.59),'fur-pink':(.90,.62,.62),'fur-nose':(.54,.40,.41),'eye-ink':(.20,.215,.23),'eye-honey':(.83,.65,.38)}
def tube(s,cat,pts,r,tag):
 return s.part(cat,'tube(['+','.join(fmt(q) for q in pts)+f'],r={r:.6f})',tag=tag)
def ring(z,x,y,w,d,n=24):
 return [ (x+w*.5*math.cos(math.tau*i/n),y+d*.5*math.sin(math.tau*i/n)) for i in range(n)]
def swell(s,cat,levels,tag,segments=24):
 # smoothly changing oval rings. Unlike a box loft, the cross-section is
 # circular/elliptical and the offset shifts independently at each height.
 rings=['('+f'{z:.6f}'+',['+','.join(fmt(q) for q in ring(z,x,y,w,d,segments))+'])' for z,x,y,w,d in levels]
 return stock_instance(s,cat,'loft(['+','.join(rings)+'])',(0,0,0),tag)
def ball(s,cat,p,r,scale=(1,1,1),tag='ball',segs=12,rings=6):
 return stock_instance(s,cat,f'sphere({r},segs={segs},rings={rings}) | scale'+fmt(scale),p,tag)
HEAD=[(.320,0,.003,.180,.154),(.355,0,.003,.324,.260),(.395,0,.002,.432,.331),(.427,0,.001,.459,.358),(.46,0,0,.481,.376),(.495,0,0,.486,.381),(.53,0,0,.484,.380),(.565,0,.003,.471,.368),(.60,0,.008,.450,.349),(.625,0,.011,.423,.322),(.65,0,.014,.376,.285),(.690,0,.018,.262,.192),(.711,0,.020,.113,.090)]

def sadie_cat(s,jersey="mint-deep"):
 # Wide curled-up plush body and short sleeves. The large inviting feline
 # head sits directly on the torso; its ears emerge from broad cheeks.
 swell(s,jersey,[(0,0,.012,.245,.235),(.032,0,.008,.32,.300),(.096,0,.008,.355,.323),(.183,0,.010,.355,.320),(.256,0,.012,.321,.285),(.315,0,.016,.257,.239),(.348,0,.017,.199,.180)],'spectator_jersey',20)
 for x in [-.103,.103]:
  ball(s,'fur-white',(x,-.093,.057),.076,(1.02,1.06,.75),'spectator_foot',16,7)
  # Soft paws extend from the upper torso and remain supported by sleeves.
  side=1 if x>0 else -1
  ball(s,jersey,(side*.143,-.005,.225),.089,(.72,.80,.95),'spectator_sleeve',10,5)
  ball(s,'fur-white',(side*.183,-.061,.193),.064,(.92,1.0,1.04),'spectator_paw',14,6)
 # Collar curve sits on the shirt even when viewed from behind.
 swell(s,'buttercream',[(.316,0,.014,.200,.180),(.324,0,.014,.237,.223),(.341,0,.014,.235,.218),(.348,0,.014,.201,.181)],'spectator_collar',12)
 swell(s,'fur-white',HEAD,'spectator_head',28)
 # Charcoal crown and cream cheek are surface material regions applied
 # by paint_sadie_coat.py. They share the actual head mesh and normals.
 for side in [-1,1]:
  # Actual broad base is entirely embedded deep in head; outer ears
  # curve outward and end in a rounded tip, not suspended cones.
  outer=[(.585,side*.123,.025,.182,.151),(.637,side*.139,.023,.181,.144),(.695,side*.155,.020,.156,.124),(.748,side*.170,.016,.111,.095),(.791,side*.185,.011,.052,.056),(.815,side*.189,.008,.019,.019)]
  swell(s,'fur-gray' if side<0 else 'fur-white',outer,'spectator_ear',16)
  inner=[(.648,side*.143,-.039,.080,.028),(.680,side*.151,-.042,.108,.030),(.726,side*.164,-.035,.083,.029),(.768,side*.177,-.023,.047,.025),(.798,side*.187,-.008,.014,.012)]
  swell(s,'fur-pink',inner,'spectator_inner_ear',12)
  # Eye features are inset into the cheeks, with the pale glints inside
  # the dark surface instead of floating. Slight almond-like oval.
  x=side*.102
  ball(s,'eye-ink',(x,-.171,.534),.046,(.89,.33,1.04),'spectator_eye',14,7)
  ball(s,'white',(x-.011,-.184,.550),.011,(1,.40,1),'spectator_eye_glint',8,3)
 # Small integrated muzzle, with the whisker line resting on the cheeks.
 for x in [-.034,.034]:
  ball(s,'fur-white',(x,-.177,.448),.039,(1,.51,.72),'spectator_muzzle',12,6)
 ball(s,'fur-nose',(0,-.190,.465),.018,(1.15,.60,.70),'spectator_nose',10,5)
 tube(s,'eye-ink',[(-.044,-.195,.431),(-.020,-.202,.424),(0,-.203,.440),(.020,-.202,.424),(.044,-.195,.431)],.0037,'spectator_smile')
 # Two fine whiskers each side, molded almost flush, complete the cat face.
 for side in [-1,1]:
  for z,dy in [(.445,0),(.430,.007)]:
   tube(s,'ivory',[(side*.075,-.179,z),(side*.139,-.153,z+dy+.006)],.0019,'spectator_whisker')
 # Tail curls upward along rear of jersey; base and tip overlap the body.
 swell(s,'fur-gray',[(.05,.079,.095,.030,.031),(.08,.116,.121,.060,.059),(.117,.142,.137,.075,.071),(.16,.151,.140,.078,.072),(.203,.143,.131,.071,.067),(.238,.123,.115,.059,.057),(.260,.103,.104,.035,.035),(.267,.095,.101,.014,.015)],'spectator_tail',12)
 applique(s,'buttercream',star_points(.052),(0,-.153,.188),.008,'spectator_star',(90,0,0))
 # A little jersey crest on the rear completes the outfit in every view.
 applique(s,'buttercream',star_points(.041),(0,.165,.194),.007,'spectator_rear_star',(-90,0,0))
