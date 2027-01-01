"""Batch 09: fondant park. Adapt accepted hero silhouettes to the catalog
envelopes, with real water, airy furniture and reusable ceramic components.
Metres, Z up; front -Y."""
import math,sys
from pathlib import Path
from sculta_components import Scene,PALETTE,fmt,stock_instance,round_box,pillow,rounded_loft,soft_back,flower_shape,applique,blossom,round_annulus
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/storybook-park');OUT.mkdir(parents=True,exist_ok=True)
PARK={**PALETTE,'biscuit':(.83,.62,.39),'shortbread':(.95,.82,.62),'buttercream':(.99,.94,.82),'strawberry':(.91,.60,.63),'raspberry':(.78,.40,.48),'pistachio':(.65,.78,.58),'mint-deep':(.42,.66,.54),'glaze':(.56,.76,.72),'blue-water':(.40,.76,.80),'water-glint':(.57,.83,.82),'stone':(.81,.79,.70),'softgold':(.85,.64,.33),'glow':(.99,.83,.47),'petal':(.98,.68,.75),'pollen':(.97,.78,.32),'leaf-deep':(.27,.50,.34),'stone-shadow':(.66,.63,.54),'wood-dark':(.54,.39,.26)}
def scene():return Scene(PARK,True,OUT)
def tube(s,cat,pts,r,tag):
 return s.part(cat,'tube(['+','.join(fmt(q) for q in pts)+'],r='+f'{r:.6f}'+')',tag=tag)

def bench(s):
 # Miniature version of the approved frosting-seat hero bench, not the
 # old planks. Curved side frames and arms join the puffy cushion.
 for x in [-.43,.43]:
  for y in [-.183,.183]:
   round_box(s,'mint-deep',(.115,.118,.067),(x,y,.0335),.025,2,'bench_foot')
  pts=[(x,y,z) for y,z in [(-.183,.05),(-.178,.19),(-.122,.32),(-.04,.39),(.065,.39),(.154,.29),(.183,.05)]]
  tube(s,'mint-deep',pts,.050,'bench_curved_frame')
  tube(s,'mint-deep',[(x,y,z) for y,z in [(.161,.31),(.185,.48),(.204,.68),(.207,.876)]],.036,'bench_back_support')
 for x in [-.506,.506]:
  tube(s,'shortbread',[(x,y,z) for y,z in [(-.13,.451),(-.17,.55),(-.14,.64),(-.06,.687),(.072,.686),(.173,.655),(.205,.608)]],.038,'bench_arm')
 round_box(s,'biscuit',(1.145,.474,.115),(0,-.004,.4195),.047,3,'bench_seat')
 pillow(s,'buttercream',(1.102,.408,.051),(0,-.025,.4935),'bench_icing')
 pillow(s,'strawberry',(1.054,.373,.108),(0,-.035,.554),'bench_cushion')
 # Sculpted soft back with finished rear inset, as with approved chairs.
 soft_back(s,'mint-deep',1.128,.373,.080,(0,.237,.752),'bench_back_shell')
 soft_back(s,'buttercream',1.053,.321,.026,(0,.171,.751),'bench_back_welt')
 soft_back(s,'pistachio',.990,.287,.038,(0,.150,.751),'bench_back_pad')
 soft_back(s,'mint-deep',.965,.277,.026,(0,.235,.751),'bench_rear_inset',True)
 for x in [-.28,.28]:
  stock_instance(s,'softgold','sphere(.018,segs=10,rings=5) | scale(1,.4,1)',(x,.257,.751),'bench_rear_button')

def pedestal(s,cat,r,z,h,tag,segments=28):
 """Soft turned ceramic stand, reusable for birdbath and fountain."""
 levels=[(0,0),(r*.72,0),(r*.98,.055*h),(r,.14*h),(r*.83,.23*h),(r*.50,.34*h),(r*.40,.52*h),(r*.48,.71*h),(r*.70,.89*h),(r*.73,h),(0,h)]
 return stock_instance(s,cat,'revolve(['+','.join(fmt(p) for p in levels)+f'],segs={segments})',(0,0,z),tag)

FOUNTAIN_BASIN=[(0,.05),(.455,.05),(.503,.064),(.528,.095),(.530,.15),(.541,.205),(.556,.237),(.559,.265),(.549,.293),(.511,.303),(.475,.292),(.464,.253),(.452,.216),(.425,.122),(0,.122)]
UPPER_BOWL=[(0,.608),(.087,.608),(.121,.622),(.163,.644),(.191,.674),(.208,.712),(.204,.744),(.182,.754),(.163,.739),(.156,.711),(.139,.670),(.102,.65),(0,.65)]
def flow_clear(fn,rad,polys,start=.05,end=.95):
 # Authoring-time analytic meridian clearance. Streams can touch the
 # water/nozzle endpoints, never a ceramic profile in between.
 for i in range(121):
  t=start+(end-start)*i/120;p=fn(t)
  for poly in polys:
   inside=False;distance=1e9
   for q,r in zip(poly,poly[1:]+poly[:1]):
    dx,dy=r[0]-q[0],r[1]-q[1];dd=dx*dx+dy*dy
    a=0 if not dd else max(0,min(1,((p[0]-q[0])*dx+(p[1]-q[1])*dy)/dd))
    distance=min(distance,math.hypot(p[0]-q[0]-a*dx,p[1]-q[1]-a*dy))
    if (q[1]>p[1])!=(r[1]>p[1]) and p[0]<(r[0]-q[0])*(p[1]-q[1])/(r[1]-q[1])+q[0]:inside=not inside
   assert not inside and distance>rad+.001,('stream touches ceramic',t,p,distance)

def fountain(s):
 # Scaled-down version of the approved tiered hero fountain. Water planes
 # sit below real ceramic rims; primary and secondary jets are separate.
 s.lathe('stone',(0,0,0),[(0,0),(.49,0),(.541,.018),(.559,.04),(.55,.068),(.51,.083),(0,.083)],20,tag='fountain_foot')
 s.lathe('buttercream',(0,0,0),FOUNTAIN_BASIN,28,tag='fountain_basin')
 s.lathe('glaze',(0,0,.155),[(.523,0),(.535,0),(.544,.015),(.544,.039),(.531,.055),(.525,.042),(.523,0)],24,tag='fountain_band')
 s.lathe('blue-water',(0,0,0),[(0,.229),(.449,.229),(.457,.236),(.457,.243),(0,.243)],24,tag='fountain_lower_water')
 pedestal(s,'glaze',.122,.122,.512,'fountain_pedestal',20)
 s.lathe('buttercream',(0,0,0),UPPER_BOWL,20,tag='fountain_upper_bowl')
 s.lathe('blue-water',(0,0,0),[(0,.719),(.159,.719),(.163,.724),(.162,.729),(0,.729)],20,tag='fountain_upper_water')
 s.lathe('glaze',(0,0,.680),[(0,0),(.058,0),(.060,.019),(.042,.070),(.035,.140),(.049,.181),(.062,.197),(0,.197)],20,tag='fountain_spire')
 s.lathe('softgold',(0,0,.874),[(0,0),(.058,0),(.080,.015),(.080,.027),(.062,.041),(0,.041)],14,tag='fountain_nozzle')
 blossom(s,(0,0,.944),.079,0,0,'petal',False)
 # Primary jets land in the small upper pool; secondary rise from that
 # pool over its rim and fall into the large basin. Checked meridian.
 primary=lambda t:(.077+.064*t,.895+.061*math.sin(math.pi*t)-.166*t)
 secondary=lambda t:(.135+.275*t,.729+.275*math.sin(math.pi*t)-.486*t)
 flow_clear(primary,.008,[UPPER_BOWL])
 flow_clear(secondary,.009,[UPPER_BOWL,FOUNTAIN_BASIN],.045,.96)
 for j in range(3):
  for fn,rad,n,offset,tag in [(primary,.008,10,0,'fountain_primary_jet'),(secondary,.009,12,60,'fountain_secondary_jet')]:
   a=math.radians(j*120+offset);pts=[]
   for i in range(n):
    r,z=fn(i/(n-1));pts.append((r*math.cos(a),r*math.sin(a),z))
   # Make the same curve on an eight-sided cross-section; a 9 mm water
   # strand does not need the default thick handrail tessellation.
   def chord(t):
    i=min(n-2,int(t*(n-1)));f=t*(n-1)-i;a0=fn(i/(n-1));a1=fn((i+1)/(n-1));return tuple(a0[k]+f*(a1[k]-a0[k]) for k in range(2))
   flow_clear(chord,rad,[UPPER_BOWL,FOUNTAIN_BASIN],.05,.95)
   s.part('blue-water','sweep(circle2d('+f'{rad:.6f}'+',segs=8),['+','.join(fmt(q) for q in pts)+'])',tag=tag)

def birdbath(s):
 # Shallow scalloped ceramic flower dish with real recessed water.
 s.lathe('stone',(0,0,0),[(0,0),(.190,0),(.224,.018),(.23,.046),(.222,.085),(.186,.125),(0,.15)],28,tag='birdbath_foot')
 pedestal(s,'glaze',.114,.13,.486,'birdbath_pedestal')
 profile=[(0,.61),(.118,.61),(.176,.632),(.235,.670),(.31,.724),(.378,.778),(.412,.835),(.416,.869),(.400,.894),(.366,.900),(.344,.867),(.33,.817),(.292,.780),(.224,.741),(.145,.706),(0,.706)]
 s.lathe('glaze',(0,0,0),profile,36,tag='birdbath_bowl')
 # A continuous flower-shaped cream edging hugs the basin (not floating
 # beads or overlapping flat cylinders).
 rings=[]
 for z,r,wave in [(.861,.409,.025),(.874,.42,.055),(.897,.415,.055),(.914,.398,.045),(.920,.379,.028)]:
  pts=[]
  for i in range(48):
   a=math.tau*i/48;rr=r*(1-wave*(1-math.cos(8*a))/2);pts.append((rr*math.cos(a),rr*math.sin(a)))
  rings.append('('+f'{z:.6f}'+',['+','.join(fmt(p) for p in pts)+'])')
 inner='revolve([(0,.845),(.335,.845),(.354,.875),(.358,.925),(.358,.950),(0,.950)],segs=36)'
 s.part('buttercream','loft(['+','.join(rings)+']) | cut('+inner+')',tag='birdbath_scalloped_rim')
 s.lathe('blue-water',(0,0,0),[(0,.837),(.331,.837),(.338,.842),(.338,.850),(0,.850)],32,tag='birdbath_water')
 # Two subtle surface ripples: sculpted geometry, no dynamic water cost.
 for r in [.110,.207]:
  s.lathe('water-glint',(.025,-.015,.849),[(r-.0045,0),(r-.002,.003),(r+.002,.003),(r+.0045,0),(r-.0045,0)],28,tag='birdbath_ripple')

def lantern(s):
 # Grounded sugar-stone foot and turned stem share the same design
 # vocabulary as the street clock. Opaque golden glass, no costly alpha.
 s.lathe('stone',(0,0,0),[(0,0),(.19,0),(.22,.018),(.22,.065),(.207,.105),(.166,.14),(0,.14)],24,tag='lantern_foot')
 pedestal(s,'mint-deep',.123,.125,1.174,'lantern_post')
 s.lathe('softgold',(0,0,1.22),[(0,0),(.091,0),(.124,.036),(.124,.055),(.091,.088),(0,.088)],24,tag='lantern_neck')
 s.part('mint-deep',rounded_loft([(1.29,.31,.31),(1.31,.36,.36),(1.365,.36,.36),(1.392,.32,.32)],.22,5),tag='lantern_bottom')
 s.part('glow',rounded_loft([(1.386,.265,.265),(1.405,.286,.286),(1.603,.286,.286),(1.625,.265,.265)],.18,4),tag='lantern_golden_glass')
 for x in [-.143,.143]:
  for y in [-.143,.143]:
   round_box(s,'mint-deep',(.033,.033,.260),(x,y,1.506),.013,2,'lantern_corner')
 for v in [-.147,.147]:
  for z in [1.405,1.603]:
   round_box(s,'softgold',(.29,.023,.022),(0,v,z),.008,1,'lantern_rail')
   round_box(s,'softgold',(.023,.29,.022),(v,0,z),.008,1,'lantern_rail')
  round_box(s,'mint-deep',(.016,.019,.204),(0,v,1.505),.006,1,'lantern_mullion')
  round_box(s,'mint-deep',(.019,.016,.204),(v,0,1.505),.006,1,'lantern_mullion')
 s.part('buttercream',rounded_loft([(1.621,.325,.325),(1.635,.432,.432),(1.653,.44,.44),(1.665,.418,.418)],.28,5),tag='lantern_icing')
 s.part('mint-deep',rounded_loft([(1.654,.422,.422),(1.676,.429,.429),(1.704,.34,.34),(1.738,.215,.215),(1.752,.10,.10)],.38,5),tag='lantern_roof')
 s.lathe('softgold',(0,0,1.746),[(0,0),(.034,0),(.043,.013),(.040,.026),(.022,.037),(0,.044)],20,tag='lantern_finial')

def well(s):
 # True well chamber and independent hanging bucket. The rounded cream
 # coping and strawberry canopy evoke a tiny glazed dessert.
 s.lathe('stone',(0,0,0),[(0,0),(.44,0),(.484,.019),(.49,.049),(.484,.094),(.449,.125),(0,.125)],28,tag='well_plinth')
 profile=[(0,.115),(.398,.115),(.429,.142),(.437,.190),(.436,.42),(.445,.46),(.452,.482),(.431,.515),(.355,.515),(.329,.485),(.320,.43),(.320,.165),(0,.165)]
 s.lathe('shortbread',(0,0,0),profile,28,tag='well_hollow')
 for z in [.225,.365]:
  s.lathe('stone-shadow',(0,0,z),[(.423,0),(.449,0),(.451,.006),(.449,.014),(.426,.016),(.423,0)],20,tag='well_masonry_band')
 # Actual open circular rim with broad icing layer.
 s.lathe('buttercream',(0,0,0),[(.343,.475),(.432,.475),(.457,.485),(.462,.508),(.451,.535),(.420,.546),(.354,.546),(.343,.532),(.339,.50),(.343,.475)],28,tag='well_cream_rim')
 s.lathe('blue-water',(0,0,0),[(0,.242),(.314,.242),(.314,.255),(0,.255)],24,tag='well_water')
 for x in [-.357,.357]:
  round_box(s,'biscuit',(.115,.115,.715),(x,0,.8795),.040,3,'well_post')
  round_box(s,'shortbread',(.141,.14,.069),(x,0,.556),.027,2,'well_post_base')
 round_box(s,'biscuit',(.782,.089,.074),(0,0,1.172),.025,2,'well_crossbeam')
 # Suspended open bucket, distinct stock parts and rope.
 s.lathe('biscuit',(0,0,.575),[(0,0),(.071,0),(.082,.012),(.096,.135),(.096,.148),(.082,.154),(.071,.141),(.062,.027),(0,.027)],20,tag='well_bucket')
 s.lathe('softgold',(0,0,.590),[(.075,0),(.084,0),(.086,.014),(.084,.023),(.077,.025),(.075,0)],16,tag='well_bucket_hoop')
 pts=[(.089*math.cos(math.pi*i/8),0,.723+.081*math.sin(math.pi*i/8)) for i in range(9)]
 tube(s,'softgold',pts,.009,'well_bucket_handle')
 s.lathe('wood-dark',(0,0,.804),[(0,0),(.009,0),(.009,.368),(0,.368)],12,tag='well_rope')
 # Small gabled-looking hip roof with softened icing edge rather than
 # hard planar pyramid. Within nominal .98 metre perimeter.
 s.part('buttercream',rounded_loft([(1.207,.875,.875),(1.218,.96,.96),(1.247,.98,.98),(1.259,.95,.95)],.20,5),tag='well_eaves')
 s.part('raspberry',rounded_loft([(1.25,.955,.955),(1.277,.975,.975),(1.298,.956,.929),(1.319,.922,.873)],.30,5),tag='well_roof_skirt')
 s.part('strawberry',rounded_loft([(1.316,.922,.873),(1.416,.708,.56),(1.492,.49,.273),(1.542,.32,.095)],.30,5),tag='well_roof')
 round_box(s,'buttercream',(.320,.076,.037),(0,0,1.5465),.017,3,'well_ridge_icing')

def stone_seat(s):
 # A backless little butterstone seat, distinct from the upholstered
 # garden bench. Rounded carved supports and honey-colored slab.
 for x in [-.37,.37]:
  s.part('stone',rounded_loft([(0,.19,.335),(.025,.239,.388),(.074,.23,.374),(.119,.198,.340),(.217,.180,.31),(.282,.219,.36),(.320,.239,.385)],.28,5)+' | move'+fmt((x,0,0)),tag='stone_seat_support')
  for side in [-1,1]:
   stock_instance(s,'buttercream','extrude2d(['+','.join(fmt(q) for q in flower_shape(.047))+'],0,.009)',(x,side*.174,.176),'stone_seat_blossom',(-90 if side>0 else 90,0,0))
 s.part('shortbread',rounded_loft([(.313,1.075,.43),(.330,1.14,.49),(.377,1.14,.49),(.392,1.115,.474)],.31,6),tag='stone_seat_biscuit')
 s.part('buttercream',rounded_loft([(.386,1.11,.48),(.402,1.14,.50),(.452,1.14,.50),(.477,1.11,.475),(.490,1.06,.428)],.31,6),tag='stone_seat_top')

for name,fn in [('garden-bench',bench),('garden-fountain',fountain),('garden-lantern',lantern),('birdbath',birdbath),('wishing-well',well),('stone-seat',stone_seat)]:
 s=scene();fn(s);s.write(name)
