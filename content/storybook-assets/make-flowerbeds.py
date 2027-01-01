"""Batch 13: buttercream flowerbeds. Reuse previous approved botanical
stepping stones verbatim via export-botanical-gltf.mjs, not a new sculpt."""
import math,sys
from pathlib import Path
from sculta_components import Scene,PALETTE,fmt,stock_instance,round_box,rounded_loft,leaf,blossom,round_annulus
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/storybook-flowerbeds');OUT.mkdir(parents=True,exist_ok=True)
GARDEN={**PALETTE,'biscuit':(.81,.59,.35),'wood-dark':(.58,.39,.25),'shortbread':(.96,.83,.62),'buttercream':(.99,.94,.82),'strawberry':(.92,.57,.64),'raspberry':(.83,.39,.50),'mint-deep':(.38,.63,.48),'glaze':(.54,.75,.68),'pistachio':(.68,.80,.53),'leaf-deep':(.30,.52,.33),'leaf-light':(.54,.73,.43),'sage':(.50,.68,.40),'soil':(.43,.31,.22),'petal':(.98,.69,.76),'pollen':(.99,.80,.38),'lavender':(.71,.57,.81),'apricot':(.98,.70,.46)}
def scene():return Scene(GARDEN,True,OUT)
def tube(s,cat,pts,r,tag,segments=8):
 return s.part(cat,'sweep(circle2d('+f'{r:.6f}'+f',segs={segments}),['+','.join(fmt(p) for p in pts)+'])',tag=tag)
def cast(s,cat,p,rx,ry,rz,tag):
 return stock_instance(s,cat,'sphere(1,segs=12,rings=6) | scale'+fmt((rx,ry,rz)),p,tag)
def flower(s,base,p,r,cat,tilt=38,yaw=0,leaves=2):
 # Root the curved stem below soil, tilt bloom toward the viewer, then
 # attach paired sculpted leaves at points on the same physical stem.
 x,y,z=base;X,Y,Z=p
 pts=[base,((x+X)/2,(y+Y)/2,z+(Z-z)*.50),p]
 # Shape is nearly straight to guarantee leaves touch stem, no fake gaps.
 tube(s,'leaf-deep',pts,.015 if Z-z>.25 else .011,'garden_stem',8)
 for i in range(leaves):
  t=.37+i*.20;root=tuple(base[k]*(1-t)+p[k]*t for k in range(3))
  leaf(s,'leaf-light' if i else 'pistachio',root,min(.148,(Z-z)*.5),.064,60,yaw+(-63 if i else 67),'garden_leaf')
 blossom(s,p,r,tilt,yaw,cat,False)
def barrel(s):
 # Soft curved staved barrel, genuine ceramic/wooden open rim and a soil
 # plug recessed into the pot. No opaque plate over the open top.
 profile=[(0,0),(.27,0),(.30,.018),(.343,.085),(.369,.205),(.367,.31),(.342,.420),(.384,.440),(.397,.462),(.396,.483),(.374,.503),(.333,.503),(.317,.472),(.310,.386),(.29,.10),(0,.08)]
 s.lathe('biscuit',(0,0,0),profile,32,tag='barrel_shell')
 for z,r in [(.10,.352),(.33,.367)]:
  s.lathe('mint-deep',(0,0,z),[(r-.035,0),(r,.004),(r+.007,.016),(r+.004,.040),(r-.020,.044),(r-.035,0)],24,tag='barrel_band')
 s.lathe('soil',(0,0,0),[(0,.40),(.312,.40),(.317,.422),(.313,.441),(0,.441)],24,tag='barrel_soil')
 # A handful of staves readable at town scale, following the lathed wall.
 for i in range(8):
  t=i*math.tau/8
  pts=[(r*math.cos(t),r*math.sin(t),z) for r,z in [(.345,.091),(.369,.205),(.367,.31),(.343,.414)]]
  tube(s,'wood-dark',pts,.006,'barrel_stave',6)
 for base,p,c,yaw in [((-.15,-.10,.425),(-.21,-.14,.91),'strawberry',-16),((.16,-.09,.425),(.22,-.13,1.08),'buttercream',15),((0,.13,.425),(.02,.19,1.02),'lavender',160),((-.12,.14,.425),(-.15,.18,.78),'apricot',-140)]:
  flower(s,base,p,.104,c,43,yaw,1)
def bed_shell(s,w,d,h,c,tag):
 outer=rounded_loft([(0,w*.90,d*.90),(.018,w*.94,d*.94),(h*.32,w*.97,d*.97),(h*.74,w*.96,d*.96),(h*.87,w*.94,d*.94)],.23,4)
 inner=rounded_loft([(h*.18,w*.68,d*.49),(h*.68,w*.83,d*.74),(h+.03,w*.86,d*.78)],.26,4)
 s.part(c,outer+' | cut('+inner+')',tag=tag+'_shell')
 rim=rounded_loft([(h*.76,w*.945,d*.945),(h*.84,w*.988,d*.988),(h*.93,w,d),(h,w*.98,d*.98)],.23,4)
 rim_hole=rounded_loft([(h*.70,w*.785,d*.66),(h*.92,w*.805,d*.70),(h+.03,w*.82,d*.72)],.26,4)
 s.part('buttercream',rim+' | cut('+rim_hole+')',tag=tag+'_rim')
 s.part('soil',rounded_loft([(h*.47,w*.77,d*.66),(h*.65,w*.82,d*.71),(h*.66,w*.80,d*.70)],.23,4),tag=tag+'_soil')
def border(s):
 bed_shell(s,1.12,.48,.125,'biscuit','border')
 for i,(x,h,c) in enumerate([(-.39,.39,'strawberry'),(-.13,.47,'buttercream'),(.13,.40,'apricot'),(.39,.47,'lavender')]):
  flower(s,(x,.0,.072),(x,.015 if i%2 else -.018,h),.104,c,37,(-10 if i%2 else 20),2)
def trough(s):
 bed_shell(s,1.1,.48,.30,'glaze','trough')
 # Distinct shape from border: high ceramic body and delicate embossed
 # icing strip, foliage rises from a recessed soil bed.
 for p in [-.37,0,.37]:
  stock_instance(s,'shortbread','sphere(.028,segs=12,rings=6) | scale(1,.32,1)',(p,-.226,.145),'trough_bead')
 for x,h,c,yaw in [(-.35,.68,'strawberry',-25),(-.12,.82,'buttercream',15),(.15,.71,'lavender',20),(.36,.80,'apricot',-12)]:
  flower(s,(x*.9,0,.19),(x,0,h),.096,c,47,yaw,2)
def patch(s):
 # The base is actual contiguous low grass tufts, no rectangular slab.
 for x,y,rx,ry,h,c in [(-.20,-.08,.26,.26,.10,'sage'),(.20,-.11,.22,.22,.09,'pistachio'),(.02,.21,.26,.20,.10,'leaf-light'),(-.23,.19,.17,.16,.074,'leaf-light')]:
  cast(s,c,(x,y,h*.5),rx,ry,h*.5,'patch_mound')
 for x,y,a in [(-.20,-.1,15),(.2,-.12,118),(.02,.2,230),(-.23,.19,290)]:
  for side in [-1,1]:leaf(s,'pistachio',(x,y,.066),.13,.047,66,a+side*54,'patch_leaf')
 for x,y,z in [(-.20,-.16,.132),(.16,-.1,.132),(.02,.21,.142)]:
  flower(s,(x,y,.048),(x,y,z),.039,'buttercream',21,0,0)
def wild(s):
 # Wildflowers have no planter; low mound anchors the bouquet. Each
 # stem and attached leaf uses the same reusable flower construction.
 for x,y,rx,ry in [(-.23,.01,.22,.18),(.03,-.18,.22,.21),(.19,.12,.22,.18),(-.05,.20,.22,.19)]:
  cast(s,'sage',(x,y,.023),rx,ry,.023,'wild_grass')
 for x,y,h,r,c,a in [(-.27,.02,.34,.092,'apricot',-20),(.01,-.21,.47,.099,'lavender',5),(.25,.11,.32,.084,'strawberry',27),(-.06,.23,.28,.078,'buttercream',155),(.13,-.02,.39,.074,'petal',-20)]:
  flower(s,(x,y,.027),(x,y,h),r,c,40,a,1)
for name,recipe in [('flower-barrel',barrel),('flower-border',border),('nature-patch',patch),('planter-trough',trough),('wildflower-clump',wild)]:
 s=scene();recipe(s);s.write(name)
