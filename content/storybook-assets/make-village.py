"""Batch 11: vanilla village fixtures. Portable independent wall and counter
pieces, using the shared confectionery-style source component library."""
import math,sys
from pathlib import Path
from sculta_components import Scene,PALETTE,fmt,stock_instance,round_box,pillow,rounded_loft,round_annulus,applique,pull_handle
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/storybook-village');OUT.mkdir(parents=True,exist_ok=True)
VILLAGE={**PALETTE,'biscuit':(.83,.62,.39),'shortbread':(.96,.82,.61),'buttercream':(.99,.94,.82),'pistachio':(.66,.78,.57),'mint-deep':(.37,.62,.51),'glaze':(.56,.76,.72),'raspberry':(.78,.40,.48),'strawberry':(.94,.64,.67),'softgold':(.86,.64,.33),'espresso':(.36,.27,.20),'navy':(.29,.43,.55),'blueberry':(.49,.67,.78)}
def scene():return Scene(VILLAGE,True,OUT)
def tube(s,cat,points,r,tag,segments=8):
 return s.part(cat,'sweep(circle2d('+f'{r:.6f}'+f',segs={segments}),['+','.join(fmt(p) for p in points)+'])',tag=tag)
def sink(s):
 # Watertight deep ceramic, a real open cavity not a painted patch.
 outer=rounded_loft([(0,.30,.218),(.014,.342,.258),(.041,.379,.290),(.092,.389,.299),(.117,.385,.295),(.125,.365,.275)],.23,5)
 inner=rounded_loft([(.028,.222,.148),(.042,.254,.181),(.078,.308,.227),(.111,.335,.25),(.144,.342,.257)],.25,5)
 s.part('buttercream',outer+' | cut('+inner+')',tag='sink_shell')
 s.part('glaze',rounded_loft([(0,.30,.218),(.008,.329,.244),(.017,.345,.26),(.024,.344,.26)],.23,4),tag='sink_foot')
 round_annulus(s,'softgold',(0,0,.027),.025,.013,.008,'sink_drain',segments=18)
 s.lathe('espresso',(0,0,.027),[(0,0),(.012,0),(.012,.002),(0,.002)],12,tag='sink_drain_dark')
def tap(s):
 s.lathe('softgold',(0,.026,0),[(0,0),(.027,0),(.033,.006),(.034,.016),(.028,.025),(.020,.031),(0,.031)],20,tag='tap_base')
 pts=[(0,.026,.020),(0,.026,.134),(0,.026,.174)]
 for i in range(1,13):
  a=math.pi*i/12;pts.append((0,-.007+.033*math.cos(a),.174+.033*math.sin(a)))
 pts.append((0,-.04,.155))
 tube(s,'softgold',pts,.016,'tap_neck',12)
 round_annulus(s,'espresso',(0,-.04,.148),.019,.010,.015,'tap_outlet',segments=16)
 round_box(s,'pistachio',(.078,.025,.023),(0,.026,.082),.009,3,'tap_lever')
def plaque(s,cat,tag):
 # A softly domed cookie with a raised colored inset and clean finished back.
 round_box(s,'biscuit',(1,.065,.25),(0,.008,.125),.031,3,tag+'_cookie')
 round_box(s,'buttercream',(.934,.025,.210),(0,-.025,.125),.012,3,tag+'_icing')
 round_box(s,cat,(.867,.015,.167),(0,-.043,.125),.007,2,tag+'_field')
 for x in [-.428,.428]:
  stock_instance(s,'softgold','sphere(.008,segs=10,rings=5) | scale(1,.65,1)',(x,-.043,.125),tag+'_stud')
def cafe(s):
 plaque(s,'raspberry','cafe')
 # A recognizable demitasse silhouette, generous saucer, tiny steam curls.
 # Raised icing relief is seated into the sign rather than floating.
 pts=[(-.145,.166),(.088,.166),(.080,.117),(.059,.088),(.031,.081),(-.085,.081),(-.119,.095),(-.139,.125)]
 applique(s,'buttercream',pts,(0,-.047,0),.010,'cafe_cup',(90,0,0))
 # 2D component extruded facing forward: use sweep for the curved cup handle.
 tube(s,'buttercream',[(.085,-.054,.155),(.118,-.054,.156),(.132,-.054,.136),(.113,-.054,.114),(.074,-.054,.114)],.008,'cafe_handle')
 round_box(s,'shortbread',(.31,.015,.013),(-.015,-.054,.066),.006,2,'cafe_saucer')
 for x in [-.067,.018]:
  tube(s,'buttercream',[(x,-.054,.179),(x+.012,-.054,.193),(x-.003,-.054,.207)],.006,'cafe_steam',8)
 # Subtle paired coffee beans on the sides, with an embossed central crease.
 for x in [-.30,.30]:
  stock_instance(s,'shortbread','sphere(.032,segs=12,rings=6) | scale(1,.28,.67)',(x,-.049,.125),'cafe_bean',(0,15,0))
  tube(s,'espresso',[(x-.012,-.057,.112),(x+.001,-.059,.125),(x+.010,-.057,.138)],.003,'cafe_bean_crease',6)
def school(s):
 plaque(s,'blueberry','school')
 # Open book silhouette composed of two gently curved cream pages, with
 # berry binding underneath and pastel engraved-looking lines.
 for side in [-1,1]:
  pts=[(side*x,z) for x,z in [(0,.102),(.049,.122),(.19,.137),(.208,.144),(.208,.180),(.184,.190),(.055,.179),(0,.158)]]
  applique(s,'navy',[(x,z-.006) for x,z in pts],(0,-.046,0),.010,'school_binding',(90,0,0))
  applique(s,'buttercream',pts,(0,-.052,0),.008,'school_page',(90,0,0))
  for z in [.135,.155]:
   tube(s,'blueberry',[(side*.045,-.058,z),(side*.105,-.058,z+.010),(side*.167,-.058,z+.017)],.0035,'school_ink',6)
 tube(s,'softgold',[(0,-.058,.104),(0,-.058,.13),(0,-.058,.158)],.004,'school_spine',8)
 for side in [-1,1]:
  # A small star in the open space at either end.
  pts=[(side*.31+.025*(1 if i%2==0 else .46)*math.cos(math.pi/2+math.pi*i/5),.125+.025*(1 if i%2==0 else .46)*math.sin(math.pi/2+math.pi*i/5)) for i in range(10)]
  applique(s,'shortbread',pts,(0,-.048,0),.008,'school_star',(90,0,0))
def balcony(s):
 # Shortbread platform and buttercream edge: authentic open railing with
 # posts and repeated curved balusters, no panels pretending to be openings.
 round_box(s,'biscuit',(1.82,.36,.10),(0,0,.05),.044,3,'balcony_base')
 round_box(s,'buttercream',(1.79,.35,.063),(0,0,.1095),.025,3,'balcony_icing')
 for x in [-.79,-.395,0,.395,.79]:
  round_box(s,'mint-deep',(.064,.074,.33),(x,-.119,.303),.029,2,'balcony_post')
  stock_instance(s,'softgold','sphere(.024,segs=12,rings=6)',(x,-.119,.522),'balcony_finial')
 # Shared lathed candy-shaped balusters, plus side return rails.
 profile=[(r,z*1.19) for r,z in [(0,0),(.022,0),(.026,.015),(.023,.042),(.013,.10),(.018,.154),(.029,.195),(.022,.235),(.022,.272),(0,.272)]]
 for x in [-.5925,-.1975,.1975,.5925]:
  stock_instance(s,'pistachio','revolve(['+','.join(fmt(p) for p in profile)+'],segs=12)',(x,-.119,.139),'balcony_baluster')
 round_box(s,'mint-deep',(1.76,.087,.061),(0,-.119,.483),.029,3,'balcony_rail')
 for x in [-.79,.79]:
  round_box(s,'mint-deep',(.076,.287,.061),(x,-.009,.483),.028,3,'balcony_return')
  round_box(s,'mint-deep',(.064,.074,.324),(x,.107,.3),.028,2,'balcony_wall_post')
  # Same turned source at the side; rail bottom and railing are connected.
  stock_instance(s,'pistachio','revolve(['+','.join(fmt(p) for p in profile)+'],segs=12)',(x,-.006,.139),'balcony_baluster')
def mailboxes(s):
 # Mint confectionery cabinet, six independently raised door frames. Real
 # mail slots are openings through each door to shallow dark compartments.
 round_box(s,'biscuit',(.84,.38,.125),(0,0,.0625),.04,3,'locker_base')
 round_box(s,'mint-deep',(.82,.30,.818),(0,.016,.525),.035,3,'locker_body')
 round_box(s,'buttercream',(.88,.4,.125),(0,0,.9875),.048,3,'locker_top')
 # Keep the door facade on the front of the existing body; slot channels
 # have visible depth before they reach the dark locker body behind them.
 for i,z in enumerate([.267,.52,.773]):
  for j,x in enumerate([-.198,.198]):
   panel='box(.355,.055,.225) | bevel(all,.017,segs=2) | cut(box(.169,.070,.034) | move(0,0,.044))'
   stock_instance(s,'pistachio' if (i+j)%2 else 'glaze',panel,(x,-.154,z),'locker_door')
   stock_instance(s,'espresso','box(.163,.008,.028) | bevel(all,.003,segs=1)',(x,-.142,z+.044),'locker_slot_back')
   round_box(s,'buttercream',(.075,.018,.037),(x,-.183,z-.031),.008,2,'locker_label')
   pull_handle(s,'softgold',(x+.121,-.18,z-.047),.033,.018,.022,'locker_pull')
 # Finished rear inset and side pilasters rather than bare boxes.
 round_box(s,'pistachio',(.735,.025,.70),(0,.163,.521),.010,2,'locker_rear')
 for x in [-.407,.407]:
  round_box(s,'pistachio',(.016,.253,.676),(x,.017,.519),.007,2,'locker_side_inset')
for name,recipe in [('sink',sink),('tap',tap),('cafe-sign',cafe),('school-sign',school),('apartment-balcony',balcony),('apartment-mailboxes',mailboxes)]:
 s=scene();recipe(s);s.write(name)
