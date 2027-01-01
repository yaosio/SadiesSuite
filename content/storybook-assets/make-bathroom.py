"""Batch 5: marshmallow bathroom. Hollow ceramics, frosting-like trim,
soft enamel and interchangeable fittings. Metres, Z up; front is -Y."""
import math,sys
from pathlib import Path
from sculta_components import Scene,PALETTE,fmt,stock_instance,round_box,pillow,turned_foot,rounded_loft,round_annulus,pull_handle,rounded_arch,applique,star_points
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/storybook-bathroom');OUT.mkdir(parents=True,exist_ok=True)
BATH={**PALETTE,'porcelain':(.985,.945,.87),'jade':(.54,.74,.69),'seafoam':(.72,.86,.79),'warm-metal':(.79,.62,.35),'mirror':(.63,.78,.82),'mirror-glint':(.91,.96,.92),'shadow':(.25,.36,.37),'blush':(.89,.60,.57)}
def scene():return Scene(BATH,True,OUT)

def drain(s,p,r=.017):
 round_annulus(s,'warm-metal',p,r,r*.55,r*.24,'ceramic_drain',segments=16)
 s.lathe('shadow',(p[0],p[1],p[2]+r*.04),[(0,0),(r*.49,0),(r*.49,r*.09),(0,r*.09)],16,tag='drain_inner')

def little_spout(s,p,reach,height,r,tag='spout',direction=(0,-1)):
 # A short curved metal tube with a softened socket; same recipe for
 # tub, vanity and compact basin. Local endpoints remain in metres.
 x,y,z=p;u,v=direction
 s.lathe('warm-metal',p,[(0,0),(r*1.5,0),(r*1.7,r*.25),(r*1.7,r*.75),(r*1.2,r),(0,r)],16,tag='spout_socket')
 pts=[];a=(x,y,z+r*.7);b=(x,y,z+height*1.25);c=(x+u*reach,y+v*reach,z+height*1.25);d=(x+u*reach,y+v*reach,z+height*.72)
 for j in range(11):
  t=j/10;q=1-t;pts.append(tuple(q**3*a[k]+3*q*q*t*b[k]+3*q*t*t*c[k]+t**3*d[k] for k in range(3)))
 s.part('warm-metal','tube(['+','.join(fmt(q) for q in pts)+'],r='+f'{r:.6f}'+')',tag=tag)
 round_annulus(s,'gold',(d[0],d[1],d[2]-r),r*1.10,r*.51,r*.75,'spout_mouth',segments=16)
 s.lathe('rose',(x-u*r*2,y-v*r*2,z+r*.44),[(0,0),(r*.7,0),(r*.9,r*.20),(r*.72,r*.7),(0,r*.7)],12,tag='spout_lever')

def tub(s):
 for x in [-.55,.55]:
  for y in [-.25,.25]:turned_foot(s,x,y,cat='honey')
 outer=rounded_loft([(.11,1.318,.672),(.18,1.39,.74),(.34,1.46,.79),(.443,1.48,.80),(.468,1.47,.80)],.24,6)
 inner=rounded_loft([(.17,1.04,.41),(.21,1.12,.48),(.31,1.23,.57),(.42,1.30,.63),(.54,1.32,.65),(.61,1.34,.66)],.29,6)
 s.part('jade',outer+' | cut('+inner+')',tag='tub_ceramic')
 rim=rounded_loft([(.468,1.47,.80),(.480,1.50,.82),(.520,1.50,.82),(.546,1.46,.80),(.552,1.42,.77)],.24,6)
 s.part('porcelain',rim+' | cut('+inner+')',tag='tub_rim')
 drain(s,(-.33,0,.171),.025)
 # The mixer sits on the wide end of the rim, facing the cavity.
 little_spout(s,(-.676,0,.527),.24,.160,.020,'tub_spout',(1,0))
 for y in [-.12,.12]:
  s.lathe('porcelain',(-.655,y,.532),[(0,0),(.031,0),(.037,.009),(.032,.029),(.021,.040),(0,.040)],16,tag='tub_knob')
 # Low butter-cream band suggests a softly moulded bath, not a slab.
 band=rounded_loft([(.05,1.17,.58),(.070,1.25,.629),(.094,1.30,.665),(.110,1.318,.672)],.24,6)
 # Only the solid lower base, well below the bowl floor, is hidden by this trim.
 s.part('seafoam',band,tag='tub_base_icing')

def toilet(s):
 # All six modules stay within the original .48 × 1.0 × .84 m envelope.
 foot=rounded_loft([(0,.30,.65),(.024,.325,.68),(.075,.30,.65),(.155,.26,.55),(.232,.26,.55),(.301,.32,.62),(.36,.38,.65)],.40,6)
 s.part('porcelain',foot+' | move(0,.068,0)',tag='toilet_pedestal')
 outer=rounded_loft([(.305,.30,.36),(.35,.41,.50),(.44,.47,.57),(.50,.48,.58),(.53,.47,.57)],.36,6)+' | move(0,-0.087,0)'
 inner=rounded_loft([(.38,.18,.25),(.423,.24,.32),(.48,.315,.40),(.54,.335,.42),(.60,.34,.425)],.37,6)+' | move(0,-0.087,0)'
 s.part('porcelain',outer+' | cut('+inner+')',tag='toilet_bowl')
 seat=rounded_loft([(.530,.47,.57),(.539,.48,.58),(.56,.48,.58),(.575,.45,.55)],.36,6)+' | move(0,-0.087,0)'
 s.part('seafoam',seat+' | cut('+inner+')',tag='toilet_seat')
 drain(s,(0,-.087,.381),.015)
 # Separate, softly domed lid; closed at rest, with the actual bowl and
 # seat aperture retained beneath it for future independent animation.
 lid=rounded_loft([(.574,.435,.535),(.582,.455,.555),(.600,.465,.565),(.620,.453,.551),(.639,.414,.512),(.644,.374,.462)],.36,6)+' | move(0,-.087,0)'
 s.part('porcelain',lid,tag='toilet_lid')
 for x in [-.135,.135]:round_box(s,'porcelain',(.061,.049,.039),(x,.181,.574),.016,3,'lid_hinge')
 # Tank and lower rear throat connect visibly. The tank's cap is the
 # same broad frosting expression used by the cupboard's removable top.
 throat=rounded_loft([(.28,.23,.20),(.34,.26,.205),(.405,.29,.205),(.45,.30,.20)],.32,5)+' | move(0,.345,0)'
 s.part('porcelain',throat,tag='toilet_throat')
 round_box(s,'jade',(.445,.223,.372),(0,.374,.594),.078,4,'toilet_tank')
 round_box(s,'porcelain',(.46,.236,.060),(0,.374,.785),.027,3,'toilet_tank_cap')
 s.lathe('warm-metal',(0,.373,.813),[(0,0),(.027,0),(.031,.006),(.027,.018),(.016,.024),(0,.024)],16,tag='flush_button')
 # A tiny enamel bead at the bowl's rear covers the two hinge joins.
 for x in [-.135,.135]:round_box(s,'porcelain',(.060,.06,.040),(x,.179,.522),.015,2,'seat_hinge')

def vanity(s):
 for x in [-.28,.28]:
  for y in [-.172,.172]:turned_foot(s,x,y)
 round_box(s,'blush',(.69,.456,.487),(0,.008,.297),.055,4,'vanity_body')
 round_box(s,'cream',(.714,.474,.050),(0,0,.082),.022,3,'vanity_base_icing')
 # Recessed back panel and two rounded doors; their fronts remain within
 # the cabinet footprint. Shared cream grips and brass accent.
 for x in [-.169,.169]:
  round_box(s,'blush',(.324,.035,.405),(x,-.219,.296),.014,3,'vanity_door')
  round_box(s,'peach',(.263,.014,.312),(x,-.237,.294),.006,2,'vanity_inset')
 for x in [-.068,.068]:pull_handle(s,'gold',(x,-.246,.31),.088,.022,.020,'vanity_handle',True)
 round_box(s,'rose',(.586,.016,.404),(0,.239,.30),.007,2,'vanity_rear_panel')
 # Integral porcelain basin, complete actual bowl from visible rim to drain.
 counter=rounded_loft([(.53,.72,.49),(.55,.75,.52),(.635,.75,.52),(.665,.72,.49)],.12,5)
 sinkhole=rounded_loft([(.567,.25,.16),(.592,.29,.20),(.640,.36,.29),(.69,.395,.33),(.75,.4,.34)],.36,5)+' | move(-.045,-.045,0)'
 s.part('porcelain',counter+' | cut('+sinkhole+')',tag='vanity_porcelain')
 drain(s,(-.045,-.045,.568),.018)
 little_spout(s,(-.045,.184,.645),.142,.205,.018,'vanity_spout')
 # Rounded soap dish on the other corner, not an unsupported prop.
 s.lathe('seafoam',(.243,-.104,.647),[(0,0),(.052,0),(.059,.010),(.057,.016),(.038,.020),(0,.020)],16,tag='vanity_soap_tray')
 pillow(s,'cream',(.073,.043,.026),(.243,-.104,.680),'vanity_soap')

def mat(s):
 # Scalloped cream border hugs a soft pink center, like an iced cookie.
 # Exactly within catalog bounds; rounded intermediate rings remove flats.
 levels=[]
 for z,w,d,amp in [(0,.55,.29,.016),(.009,.60,.334,.016),(.020,.638,.369,.016),(.040,.638,.369,.016),(.057,.617,.350,.014),(.064,.590,.324,.012)]:
  pts=[]
  for i in range(90):
   a=math.tau*i/90;h=1+amp*math.cos(15*a)/2;pts.append((w*.5*h*math.cos(a),d*.5*h*math.sin(a)))
  levels.append('('+f'{z:.6f}'+',['+','.join(fmt(p) for p in pts)+'])')
 s.part('cream','loft(['+','.join(levels)+'])',tag='bath_mat_scallop')
 field=[]
 for z,w,d in [(.054,.574,.307),(.070,.579,.315),(.092,.554,.296),(.107,.515,.257),(.114,.458,.211)]:
  pts=[(w*.5*math.cos(math.tau*i/64),d*.5*math.sin(math.tau*i/64)) for i in range(64)]
  field.append('('+f'{z:.6f}'+',['+','.join(fmt(p) for p in pts)+'])')
 s.part('blush','loft(['+','.join(field)+'])',tag='bath_mat_field')
 # Three soft flower motifs are recognizable at the normal play scale;
 # relief lies flush with the domed top, with only a few dozen vertices.
 for x,scale in [(-.113,.85),(0,1.15),(.113,.85)]:
  for i in range(6):
   a=math.tau*i/6;cx=x+math.cos(a)*.022*scale;cy=math.sin(a)*.022*scale
   stock_instance(s,'cream',f'sphere({.015*scale:.6f},segs=8,rings=5) | scale(1,1,0.20)',(cx,cy,.115),'bath_mat_petals')
  stock_instance(s,'gold',f'sphere({.011*scale:.6f},segs=8,rings=5) | scale(1,1,0.24)',(x,0,.115),'bath_mat_flower_center')

def mirror(s):
 # Rounded arch nest, dairy-cream frame with a calm blue reflective insert.
 round_box(s,'jade',(.52,.32,.125),(0,-.01,.0625),.044,4,'mirror_base')
 rounded_arch(s,'cream',.46,.650,.083,(0,.045,.115),'mirror_frame',.009,False)
 rounded_arch(s,'mirror',.347,.532,.028,(0,-.030,.164),'mirror_inset',.005,False)
 # Long soft highlight lives on the face; back has an attached tapered stand.
 round_box(s,'mirror-glint',(.018,.008,.205),(-.107,-.058,.474),.003,2,'mirror_reflection',rotation=(0,18,0))
 round_box(s,'mirror-glint',(.011,.008,.099),(-.073,-.058,.526),.003,2,'mirror_reflection',rotation=(0,18,0))
 rounded_arch(s,'seafoam',.37,.511,.014,(0,.056,.167),'mirror_rear_panel',.005,False)
 s.beam('jade',(0,.024,.48),(0,.145,.122),.092,.05,'mirror_support')
 applique(s,'gold',star_points(.024),(0,-.039,.723),.008,'mirror_crown',(90,0,0))

def compact(s):
 pedestal=rounded_loft([(0,.22,.22),(.020,.24,.24),(.07,.20,.20),(.13,.16,.17),(.19,.13,.14),(.26,.125,.135),(.33,.14,.15),(.39,.19,.20),(.42,.24,.25),(.440,.27,.27)],.42,6)
 s.part('jade',pedestal,tag='compact_sink_stem')
 outer=rounded_loft([(.410,.27,.25),(.432,.32,.29),(.48,.365,.316),(.535,.37,.32),(.557,.348,.30)],.40,6)
 inner=rounded_loft([(.455,.14,.12),(.482,.21,.18),(.535,.27,.22),(.57,.285,.235)],.36,5)+' | move(0,-.020,0)'
 s.part('porcelain',outer+' | cut('+inner+')',tag='compact_sink_bowl')
 drain(s,(0,-.020,.456),.015)
 little_spout(s,(0,.119,.54),.072,.099,.013,'compact_sink_spout')
 s.lathe('cream',(0,0,.020),[(.083,0),(.114,0),(.122,.012),(.122,.022),(.113,.031),(.083,.031),(.083,0)],24,tag='compact_sink_base_icing')

for name,fn in [('bathtub',tub),('toilet',toilet),('bath-vanity',vanity),('bath-mat',mat),('standing-mirror',mirror),('compact-sink',compact)]:
 s=scene();fn(s);s.write(name)
