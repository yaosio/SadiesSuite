"""Batch 1: cozy living room masters, matching catalog envelopes.
Design output is reusable named components; no human modeling UI is needed.
"""
import math,sys
from pathlib import Path
from sculta_components import Scene, fmt, round_box, pillow, turned_foot, book, rounded_rect, piped_cream
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/storybook-furniture');OUT.mkdir(parents=True,exist_ok=True)
PALETTE={
 'cream':(.95,.89,.78),'ivory':(.98,.94,.85),'mint':(.51,.68,.56),'teal':(.30,.49,.44),
 'rose':(.80,.43,.49),'peach':(.94,.72,.59),'cushion':(.93,.76,.61),'berry':(.71,.32,.37),
 'wood':(.59,.42,.29),'honey':(.81,.62,.41),'gold':(.87,.64,.28),'blue':(.38,.53,.62),
 'slate':(.27,.37,.43),'dark':(.28,.23,.20),'pink':(.89,.48,.56),'stitch':(.78,.64,.49),'brass':(.87,.64,.28)
}
def scene():return Scene(PALETTE,True,OUT)
def sofa(s):
 # Bounds 1.30 x .67 x .83; front -Y in Sculta (+Z in game). Existing seat attachment top .455.
 for x in [-.51,.51]:
  for y in [-.22,.22]:turned_foot(s,x,y)
 round_box(s,'rose',(1.30,.60,.29),(0,0,.196),.105,3,'sofa_base')
 # Continuous upholstered back shell with two softer pillows, so the
 # rear of the sofa is one coherent piece instead of separate blocks.
 round_box(s,'rose',(1.25,.125,.51),(0,.235,.565),.055,3,'sofa_back_shell')
 for x in [-.27,.27]:
  pillow(s,'rose',(.54,.145,.45),(x,.15,.56),'sofa_back_cushion',(5,0,0))
 # Seats are visually soft, but level so an additional scatter cushion fits.
 for x in [-.262,.262]:pillow(s,'cream',(.518,.42,.135),(x,-.105,.3875),'sofa_seat_cushion')
 # Soft rounded arm bolsters, continuous volume rather than wood planks.
 for x in [-.585,.585]:
  pillow(s,'rose',(.13,.51,.32),(x,-.062,.49),'sofa_arm')
  # Tiny same-tone button; not an exposed bolt or hard mechanical part.
  s.ball('berry',(x,-.317,.485),.027,(1,.30,1),12,tag='upholstery_button')
def coffee_table(s):
 # Bounds .65 x .65 x .445; top flat at .445 for reusable cups/books.
 # Lathed spring-like pedestal and a layered rounded tabletop.
 s.lathe('wood',(0,0,0),[(0,0),(.235,0),(.265,.017),(.275,.048),(.255,.081),(.20,.112),(.148,.165),(.132,.212),(.146,.26),(.19,.30),(.235,.31),(0,.31)],32,tag='table_pedestal')
 s.lathe('honey',(0,0,.306),[(0,0),(.270,0),(.304,.022),(.316,.042),(.31,.068),(.28,.096),(0,.096)],40,tag='table_edge')
 s.lathe('cream',(0,0,.378),[(0,0),(.29,0),(.318,.010),(.325,.028),(.322,.047),(.305,.061),(.282,.067),(0,.067)],48,tag='table_top')
def lamp(s):
 # Small turned candy ceramic base and an actual scalloped shade, not a sphere.
 s.lathe('mint',(0,0,0),[(0,0),(.091,0),(.108,.012),(.110,.035),(.09,.064),(.063,.085),(.050,.12),(.035,.15),(0,.15)],32,tag='lamp_foot')
 s.lathe('brass' if 'brass' in PALETTE else 'gold',(0,0,.145),[(0,0),(.027,0),(.034,.025),(.023,.04),(.021,.225),(.04,.245),(.04,.26),(0,.26)],24,tag='lamp_stem')
 # The lamp has a real hollow shade and visible small warm bulb.
 # A rounded cream hem is part of the shade silhouette; keep it simple.
 def shade_profile(spec):
  levels=[]
  for z,r,amp in spec:
   ps=[]
   for i in range(40):
    a=math.tau*i/40;rr=r+amp*math.cos(8*a);ps.append((rr*math.cos(a),rr*math.sin(a)))
   levels.append('('+f'{z:.6f}'+',['+','.join(fmt(q) for q in ps)+'])')
  return 'loft(['+','.join(levels)+'])'
 outer=shade_profile([(0,.143,.007),(.011,.153,.006),(.030,.158,.002),(.066,.151,.006),(.112,.131,.005),(.156,.100,.004),(.188,.078,.003),(.206,.071,.002)])
 inner=shade_profile([(-.015,.129,.006),(.015,.137,.005),(.045,.140,.005),(.078,.130,.005),(.122,.104,.004),(.160,.080,.003),(.185,.055,.002)])
 s.part('cream',outer+' | cut('+inner+') | move'+fmt((0,0,.405)),tag='lamp_shade')
 s.ball('gold',(0,0,.478),.040,(1,1,1.15),14,tag='lamp_bulb')
 # A warm rose line follows the scalloped low rim and a tiny finial crowns it.
 pts=[]
 for j in range(49):
  a=math.tau*j/48;r=.149+.006*math.cos(8*a);pts.append((r*math.cos(a),r*math.sin(a),.416))
 s.part('rose','tube(['+','.join(fmt(q) for q in pts)+'],r=.004)',tag='lamp_hem')
 s.ball('rose',(0,0,.616),.019,(1,1,.75),16,tag='lamp_cap')
def bookcase(s):
 # Bounds .66 x .445 x 1.16. Keep all three support surfaces at
 # original semantic heights .125, .625 and 1.16, with an open front -Y in Sculta (+Z in game).
 for x in [-.25,.25]:
  for y in [-.145,.145]:turned_foot(s,x,y)
 round_box(s,'wood',(.642,.415,.047),(0,0,.0795),.021,2,'bookcase_bottom')
 round_box(s,'cream',(.66,.445,.054),(0,0,.098),.024,3,'bookcase_bottom_icing')
 # Soft painted cabinet sides; same corner family repeated on both sides.
 for x in [-.272,.272]:
  round_box(s,'mint',(.104,.412,1.015),(x,0,.6175),.043,3,'bookcase_side')
  # Piped cream in the two recessed front uprights, clear of shelf surfaces.
  # The ends disappear into the horizontal rounded layers.
  for z,h in [(.336,.44),(.852,.49)]:
   piped_cream(s,(x,-.196,z),h,radius=.024,tag='bookcase_piped_upright')
 # Rear back panel stays fully finished and avoids see-through furniture.
 round_box(s,'mint',(.47,.09,1.015),(0,.165,.6175),.034,2,'bookcase_back')
 # A recessed-looking warm panel on the closed rear; nothing protrudes
 # beyond the old depth envelope. It reads as a genuine cabinet back.
 round_box(s,'wood',(.414,.028,.896),(0,.203,.6175),.012,2,'bookcase_rear_panel')
 for z in [.586,1.121]:
  round_box(s,'cream',(.66,.445,.078),(0,.0,z),.035,3,'bookcase_shelf')
 # Small ornament beneath top, not an extra shelf obstruction.
 lower=[(.215-.43*i/10,.010+.061*(1-((.215-.43*i/10)/.215)**2)) for i in range(11)]
 s.extrude('honey',[(-.215,.10),(.215,.10)]+lower,-.025,.025,(0,-.178,1.0),rot=(90,0,0),tag='bookcase_arch_fascia')
 s.ball('gold',(0,-.210,1.086),.014,(1,.38,1),12,tag='cabinet_stud')
def cushion(s):
 pillow(s,'peach',(.274,.244,.15),(0,0,.075),'scatter_cushion')
 pts=[(x,y,.063) for x,y in rounded_rect(.274,.244,.244*.28,4)]
 pts.append(pts[0]);s.part('cream','tube(['+','.join(fmt(q) for q in pts)+'],r=.003)',tag='cushion_piping')
def closed_book(s):book(s,0,0,0,cat='blue')
for name,fn in [('sofa',sofa),('coffee-table',coffee_table),('lamp',lamp),('bookcase',bookcase),('cushion',cushion),('book',closed_book)]:
 s=scene();fn(s);s.write(name)
