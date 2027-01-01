"""Hero-first reusable Sculta components. All geometry built in metres, Z up.
Run with Python 3; compile the emitted recipes using Sculta 0.6.0 --scene.
"""
import math, sys
from pathlib import Path
from collections import defaultdict
outdir=Path(sys.argv[1] if len(sys.argv)>1 else '.')
outdir.mkdir(parents=True,exist_ok=True)
SOFT='--soft' in sys.argv or '--simple' in sys.argv
SIMPLE='--simple' in sys.argv
C={
 'cream':(.91,.83,.66),'stone':(.69,.68,.59),'plinth':(.55,.58,.51),'teal':(.24,.46,.42),
 'mint':(.43,.64,.51),'dark':(.19,.27,.25),'wood':(.46,.32,.21),'honey':(.76,.54,.29),
 'brass':(.87,.64,.28),'roof':(.71,.31,.24),'rooflight':(.83,.43,.31),'slate':(.29,.42,.49),
 'glass':(.45,.74,.80),'white':(.97,.94,.82),'pink':(.89,.36,.44),'gold':(.95,.72,.28),
 'leaf':(.25,.48,.29),'leaf2':(.49,.69,.31),'soil':(.25,.20,.14),'pot':(.83,.44,.30),
 'water':(.32,.72,.75),'blue':(.39,.57,.79),'peach':(.94,.64,.43),'rose':(.76,.34,.39),
 'cushion':(.93,.76,.61),'stitch':(.82,.59,.44),'cherry':(.73,.19,.28)
}
if SOFT:C.update({'cream':(.95,.89,.78),'stone':(.75,.74,.68),'plinth':(.64,.67,.60),'teal':(.30,.49,.44),'mint':(.51,.68,.56),'wood':(.59,.42,.29),'honey':(.81,.62,.41),'roof':(.80,.45,.36),'rooflight':(.88,.55,.44),'slate':(.38,.53,.62),'glass':(.52,.75,.78),'peach':(.94,.72,.59),'rose':(.80,.43,.49)})
def fmt(v):return '('+','.join(f'{x:.6f}' for x in v)+')'
class Scene:
 def __init__(self):self.lines=['units("m")'];self.n=defaultdict(int)
 def part(self,cat,expr,tag=None,alpha=1):
  tag=tag or cat;self.n[tag]+=1;name=f'{tag}_{self.n[tag]:03d}'
  roughness=0.24 if SOFT and cat=='water' else 0.68
  self.lines.append(f'{name} = {expr} | mat("{cat}",color={fmt(C[cat])},roughness={roughness},alpha={alpha})')
  return name
 def box(self,cat,d,p,rot=None,bevel=0,tag=None):
  expr='box'+fmt(d)
  if SOFT:
   # Softness belongs to the tangible surfaces, not every micro detail.
   # Keep the width below the shortest dimension so adjoining parts remain
   # predictable. Rounded all-edge blocks give plaster and wood soft edges.
   r=min(min(d)*.38,max(bevel,min(d)*.20))
   if tag in ('house_wall','bench_cushion','bench_back','counter','roof_panel'):r=min(min(d)*.45,max(r,min(d)*.32))
   if r>=.009:
    # Spend roundness on broad, touchable surfaces. Tiny trim doesn't need
    # 3x3 corner grids, and invisible back edges need no ornate tessellation.
    if tag in ('bench_cushion','bench_back','bench_arm','bench_seat','bench_leg'):seg=3
    elif min(d)>=.09:seg=2
    else:seg=1
    expr+=f' | bevel(all,{r:.5f},segs={seg})'
  elif bevel:expr+=f' | bevel(vertical,{bevel},segs=2)'
  if rot:expr+=' | rot'+fmt(rot)
  return self.part(cat,expr+' | move'+fmt(p),tag)
 def ball(self,cat,p,r,scale=(1,1,1),seg=12,rot=None,tag=None):
  expr=f'sphere({r},segs={seg},rings=7) | scale'+fmt(scale)
  if rot:expr+=' | rot'+fmt(rot)
  return self.part(cat,expr+' | move'+fmt(p),tag)
 def cyl(self,cat,p,r,h,seg=24,tag=None):
  return self.part(cat,f'cyl({r},{h},segs={seg}) | move'+fmt(p),tag)
 def lathe(self,cat,p,profile,seg=32,tag=None):
  return self.part(cat,'revolve(['+','.join(fmt(q) for q in profile)+f'],segs={seg}) | move'+fmt(p),tag)
 def beam(self,cat,a,b,w=.07,t=None,tag=None):
  d=[b[k]-a[k] for k in range(3)];L=math.sqrt(sum(x*x for x in d));p=tuple((a[k]+b[k])/2 for k in range(3));pitch=math.degrees(math.acos(d[2]/L));yaw=math.degrees(math.atan2(d[1],d[0]))
  return self.part(cat,f'box({w},{t or w},{L}) | rot(0,{pitch},0) | rot(0,0,{yaw}) | move'+fmt(p),tag)
 def extrude(self,cat,pts,lo,hi,p=(0,0,0),rot=None,tag=None):
  e='extrude2d(['+','.join(fmt(q) for q in pts)+f'],{lo},{hi})'
  if rot:e+=' | rot'+fmt(rot)
  return self.part(cat,e+' | move'+fmt(p),tag)
 def write(self,name):
  (outdir/(name+'.sculta')).write_text('\n'.join(self.lines)+'\n')
# Shared components: named geometry and identical material/dimensions reused in distinct heroes.
def post(s,x,y,z=0,h=2.25,cat='teal'):
 s.box('stone',(.30,.30,.13),(x,y,z+.065),bevel=.035,tag='post_foot')
 s.box(cat,(.15,.15,h),(x,y,z+.13+h/2),bevel=.022,tag='post')
 s.box('cream',(.23,.23,.12),(x,y,z+.13+h),bevel=.02,tag='post_cap')
def pot(s,x,y,z=0,flower='pink'):
 s.lathe('pot',(x,y,z),[(0,0),(.18,0),(.21,.06),(.28,.32),(.30,.34),(.30,.40),(.25,.40),(.24,.33),(.16,.075),(0,.075)],24,tag='planter')
 s.cyl('soil',(x,y,z+.34),.247,.022,24,tag='pot_soil')
 for i in range(5):
  a=i*math.tau/5;dx=.13*math.cos(a);dy=.13*math.sin(a);h=.30+.06*math.sin(i*2.4)
  s.beam('leaf',(x,y,z+.35),(x+dx,y+dy,z+.35+h),.024,tag='flower_stem')
  for side in [-1,1]:
   s.ball('leaf2',(x+dx*.7,y+dy*.7,z+.47),.10,(1,.45,.17),9,rot=(0,25,math.degrees(a)+side*42),tag='flower_leaf')
  for j in range(5):
   b=j*math.tau/5
   s.ball(flower,(x+dx+.052*math.cos(b),y+dy+.052*math.sin(b),z+.35+h),.064,(1,.75,.33),9,tag='flower_petal')
  s.ball('gold',(x+dx,y+dy,z+.37+h),.04,(1,1,.45),9,tag='flower_center')
def bench(s,x,y,z=0):
 if SOFT or SIMPLE:
  # A single frosting-like padded seat rather than a stack of hard boards.
  # The low-ornament take keeps the same footprint and function.
  for a in [-.64,.64]:
   # Broad painted side supports curve like a soft toy rather than box feet.
   pts=[(x+a,y+dy,z+zz) for dy,zz in [(-.20,.085),(-.18,.21),(-.12,.33),(-.03,.38),(.10,.37),(.18,.28),(.22,.085)]]
   s.part('teal','tube(['+','.join(fmt(q) for q in pts)+'],r=0.085)',tag='bench_leg')
   pts=[(x+a,y+dy,z+zz) for dy,zz in [(.18,.31),(.21,.47),(.22,.64),(.25,.86)]]
   s.part('teal','tube(['+','.join(fmt(q) for q in pts)+'],r=0.075)',tag='bench_back_support')
   if not SIMPLE:
    pts=[(x+a,y+dy,z+zz) for dy,zz in [(-.17,.45),(-.22,.53),(-.20,.62),(-.13,.67),(.04,.68),(.16,.66),(.23,.61)]]
    s.part('honey','tube(['+','.join(fmt(q) for q in pts)+'],r=0.058)',tag='bench_arm')
  s.box('wood',(1.55,.55,.14),(x,y,z+.42),bevel=.048,tag='bench_seat')
  s.box('cushion',(1.42,.48,.18),(x,y-.02,z+.54),bevel=.079,tag='bench_cushion')
  s.box('mint',(1.50,.16,.40),(x,y+.20,z+.79),rot=(-7,0,0),bevel=.070,tag='bench_back')
  if not SIMPLE:
   for a in [-.54,.54]:s.ball('brass',(x+a,y+.106,z+.80),.035,(1,.45,1),10,tag='bench_button')
  return
 for a in [-.66,.66]:
  s.box('teal',(.09,.43,.43),(x+a,y,z+.215),bevel=.015,tag='bench_leg')
  s.box('teal',(.09,.075,.48),(x+a,y+.17,z+.57),bevel=.01,tag='bench_back_support')
  s.box('teal',(.105,.49,.075),(x+a,y,z+.61),bevel=.02,tag='bench_arm')
 for i in range(4):s.box('honey',(1.55,.102,.068),(x,y+(i-1.5)*.108,z+.45),bevel=.011,tag='bench_seat')
 for i in range(3):s.box('honey',(1.55,.065,.115),(x,y+.20,z+.58+i*.122),bevel=.011,tag='bench_back')
def window(s,x,y,z,w=.78,h=1.02,angle=0):
 # Unified frame; a single rounded exterior ring replaces four
 # separate mitred strips. Stock primitive geometry rotates to any wall.
 if SOFT:
  theta=math.radians(angle);co,si=math.cos(theta),math.sin(theta)
  def point(dx,dy,dz):return(x+dx*co-dy*si,y+dx*si+dy*co,z+dz)
  rot=(0,0,angle)
  s.box('dark',(w+.05,.055,h+.05),point(0,0,0),rot=rot,bevel=.012,tag='window_recess')
  s.box('glass',(w-.07,.064,h-.07),point(0,-.036,0),rot=rot,tag='window_glazing')
  shape=f'box({w+.11},0.14,{h+.11}) | bevel(all,0.024,segs=2) | cut(box({w-.13},0.30,{h-.13}) | bevel(all,0.025,segs=2))'
  s.part('cream',shape+' | rot'+fmt(rot)+' | move'+fmt(point(0,-.085,0)),tag='window_ring')
  s.box('cream',(.055,.10,h-.10),point(0,-.09,0),rot=rot,tag='window_mullion')
  if not SIMPLE:s.box('cream',(w-.10,.10,.055),point(0,-.09,0),rot=rot,tag='window_mullion')
  s.box('stone',(w+.24,.22,.105),point(0,-.09,-h/2-.09),rot=rot,bevel=.035,tag='window_sill')
  return
 # Rotate the same reusable facade component about its center for side/rear walls.
 if angle:
  original=s.box;theta=math.radians(angle);co,si=math.cos(theta),math.sin(theta)
  def rotated(cat,d,p,rot=None,bevel=0,tag=None):
   dx,dy=p[0]-x,p[1]-y
   return original(cat,d,(x+dx*co-dy*si,y+dx*si+dy*co,p[2]),(0,0,angle+(rot[2] if rot else 0)),bevel,tag)
  s.box=rotated
  try:window(s,x,y,z,w,h)
  finally:s.box=original
  return
 # Axes: window on facade facing negative Y. Same frame and mullion stock on houses and stores.
 s.box('dark',(w+.05,.055,h+.05),(x,y,z),bevel=.018,tag='window_recess')
 s.box('glass',(w-.07,.064,h-.07),(x,y-.036,z),tag='window_glazing')
 for side in [-1,1]:
  s.box('cream',(.074,.10,h+.05),(x+side*w/2,y-.075,z),bevel=.012,tag='window_stile')
  s.box('cream',(w+.09,.10,.074),(x,y-.075,z+side*h/2),bevel=.012,tag='window_rail')
 s.box('cream',(.045,.10,h),(x,y-.08,z),tag='window_mullion')
 s.box('cream',(w,.10,.045),(x,y-.08,z),tag='window_mullion')
 s.box('stone',(w+.24,.22,.105),(x,y-.09,z-h/2-.09),bevel=.02,tag='window_sill')
def door(s,x,y,z=0,cat='teal'):
 s.box('dark',(1.02,.045,1.88),(x,y,z+.94),tag='door_recess')
 s.box(cat,(.84,.087,1.76),(x,y-.05,z+.89),bevel=.025,tag='door')
 for a in [-1,1]:
  s.box('cream',(.10,.14,1.95),(x+a*.49,y-.09,z+.975),bevel=.015,tag='door_jamb')
 s.box('cream',(1.1,.14,.12),(x,y-.09,z+1.96),bevel=.015,tag='door_header')
 for a in [-1,1]:
  s.box('mint',(.31,.035,.53),(x+a*.19,y-.11,z+.46),bevel=.023,tag='door_panel')
  s.box('glass',(.30,.035,.58),(x+a*.19,y-.11,z+1.38),bevel=.02,tag='door_glass')
 s.ball('brass',(x+.31,y-.16,z+.93),.049,seg=12,tag='door_knob')
def building(s,shop=False):
 w,d,h=(4.1,3.3,4.35) if shop else (4.1,3.3,2.65)
 x=w/2;y=d/2
 s.box('stone',(w+.22,d+.26,.18),(0,0,.09),bevel=.05,tag='house_foundation')
 if SOFT:
  # One continuous softened plaster volume rather than a separate gable line.
  poly=[(-x,0),(x,0),(x,h),(0,h+1.05),(-x,h)]
  s.part('cream' if not shop else 'peach','extrude2d(['+','.join(fmt(q) for q in poly)+f'],{-d/2},{d/2}) | bevel(all,0.115,segs=2) | rot(90,0,0) | move(0,0,0.18)',tag='house_wall')
 else:s.box('cream' if not shop else 'peach',(w,d,h),(0,0,.18+h/2),bevel=.045,tag='house_wall')
 door(s,0,-y-.02,.18,'teal')
 for a in [-1,1]:window(s,a*1.32,-y-.02,1.43)
 if shop:
  for a in [-1,0,1]:window(s,a*1.28,-y-.02,3.48)
  s.box('cream',(w+.20,.15,.15),(0,-y-.07,2.67),bevel=.024,tag='cornice')
  s.box('teal',(3.55,.13,.36),(0,-y-.12,2.43),bevel=.05,tag='shop_sign')
  for a in [-1,1]:s.ball('brass',(a*1.55,-y-.20,2.43),.055,seg=12,tag='sign_stud')
 else:
  for a in ([] if SIMPLE else [-1,1]):
   s.box('mint',(.24,.10,1.02),(a*1.32-.56,-y-.08,1.43),bevel=.025,tag='shutter')
   s.box('mint',(.24,.10,1.02),(a*1.32+.56,-y-.08,1.43),bevel=.025,tag='shutter')
 # The same windows turn to the other three walls. Their continuous facade
 # trim also works as a portable storey panel for future Sculpt buildings.
 for sign in [-1,1]:
  for yy in [-.77,.77]:
   window(s,sign*(x+.02),yy,1.43,angle=sign*90)
   if shop:window(s,sign*(x+.02),yy,3.48,angle=sign*90)
 for xx in [-1.04,1.04]:
  window(s,xx,y+.02,1.43,angle=180)
  if shop:window(s,xx,y+.02,3.48,angle=180)
 for a in ([] if SOFT else [-1,1]):
  for b in [-1,1]:
   s.box('cream',(.13,.13,h+.04),(a*(x-.035),b*(y-.035),.18+h/2),bevel=.015,tag='corner_pilaster')
 if shop:
  for sign in [-1,1]:
   s.box('cream',(.15,d+.07,.15),(sign*x,0,2.67),bevel=.02,tag='cornice')
  s.box('cream',(w+.20,.15,.15),(0,y+.07,2.67),bevel=.02,tag='cornice')
  # A small sculpted flower emblem identifies the shop without text or a texture.
  for j in range(6):
   a=j*math.tau/6
   s.ball('cream',(.10*math.cos(a),-y-.205,2.43+.10*math.sin(a)),.069,(1,.32,1),12,tag='shop_emblem_petal')
  s.ball('gold',(0,-y-.23,2.43),.07,(1,.4,1),12,tag='shop_emblem_center')
 else:
  for a in ([-1] if SIMPLE else [-1,1]):
   s.box('wood',(.95,.23,.14),(a*1.32,-y-.13,.74),bevel=.028,tag='window_box')
   for j in range(5):
    s.ball('leaf2',(a*1.32+(j-2)*.16,-y-.14,.86),.105,(1,.65,.8),9,tag='window_box_leaf')
    s.ball('pink',(a*1.32+(j-2)*.16,-y-.18,.94),.06,(1,.8,.6),9,tag='window_box_blossom')
 e=.18+h;r=e+1.05
 # Real gable ends, roof panels and eaves. Panel and hardware reused across heights.
 if not SOFT:
  s.extrude('cream' if not shop else 'peach',[(-x,0),(x,0),(0,1.05)],-.04,.04,(0,-y,e),rot=(90,0,0),tag='gable')
  s.extrude('cream' if not shop else 'peach',[(-x,0),(x,0),(0,1.05)],-.04,.04,(0,y,e),rot=(90,0,0),tag='gable')
 angle=math.degrees(math.atan2(1.05,x+.18));sl=math.hypot(x+.18,1.05)
 for sign in [-1,1]:
  s.box('slate' if shop else 'roof',(sl,d+.44,.22 if SOFT else .14),(sign*(x+.18)/2,0,(e+r)/2+(.025 if SOFT else 0)),rot=(0,sign*angle,0),bevel=.025,tag='roof_panel')
  # eaves and distinct raised ribs, not thousands of roof tiles.
  for j in range(0 if SIMPLE else 5 if SOFT else 11):
   n=5 if SOFT else 11;yy=(j-(n-1)/2)*(d+.28)/n
   s.box('slate' if shop else 'rooflight',(sl-.12 if SOFT else sl,.056 if SOFT else .036,.042 if SOFT else .037),(sign*(x+.18)/2,yy,(e+r)/2+(.137 if SOFT else .087)),rot=(0,sign*angle,0),tag='roof_seam')
  s.box('cream',(.13,d+.45,.14),(sign*(x+.18),0,e+.015),bevel=.015,tag='eave')
 s.box('slate' if shop else 'rooflight',(.17,d+.48,.14),(0,0,r+.04),bevel=.025,tag='ridge')
 s.box('stone',(.47,.48,.94),(.94,.76,r-.10),bevel=.025,tag='chimney')
 s.box('cream',(.60,.61,.12),(.94,.76,r+.41),bevel=.025,tag='chimney_cap')
 s.box('dark',(.32,.32,.025),(.94,.76,r+.486),tag='chimney_opening')
 s.box('stone',(1.22,.48,.16),(0,-y-.28,.08),bevel=.045,tag='doorstep')
 for a in ([1] if SIMPLE else [-1,1]):pot(s,a*1.63,-y-.67,0,'pink' if shop else 'gold')
# The storybook finish is a design variant, not a distance-dependent LOD.
# Its deliberately shaped silhouettes are assembled from the same types of
# reusable components as the crisp collection.
def arch_shape(w,h,n=12):
 r=w/2
 return [(-r,0),(r,0),(r,h-r)]+[(r*math.cos(math.pi*i/n),h-r+r*math.sin(math.pi*i/n)) for i in range(1,n+1)]
def face_profile(s,cat,pts,x,y,z,th=.075,tag='facade_part',angle=0):
 if not angle:s.extrude(cat,pts,0,th,(x,y,z),rot=(90,0,0),tag=tag)
 else:s.part(cat,'extrude2d(['+','.join(fmt(q) for q in pts)+f'],0,{th}) | rot(90,0,0) | rot(0,0,{angle}) | move'+fmt((x,y,z)),tag=tag)
def facade_frame(x,y,z,angle):
 theta=math.radians(angle);co,si=math.cos(theta),math.sin(theta)
 return lambda dx,dy,dz:(x+dx*co-dy*si,y+dx*si+dy*co,z+dz)

def arched_window(s,x,y,z,w,h,display=False):
 face_profile(s,'cream',arch_shape(w+.17,h+.13),x,y,z-.06,.13,'arched_window_frame')
 face_profile(s,'glass',arch_shape(w,h),x,y-.133,z,.045,'arched_window_glass')
 s.box('cream',(.067,.09,h-.14),(x,y-.185,z+(h-.14)/2),bevel=.025,tag='arched_window_mullion')
 if not SIMPLE:s.box('cream',(w-.05,.09,.065),(x,y-.185,z+h*.55),bevel=.026,tag='arched_window_mullion')
 s.box('stone',(w+.26,.27,.13),(x,y-.13,z-.08),bevel=.047,tag='window_sill')
 if display:
  s.box('wood',(w+.13,.27,.08),(x,y-.17,z+.30),bevel=.025,tag='display_shelf')
  for j in range(3):
   xx=x+(j-1)*w*.29
   s.ball('leaf2',(xx,y-.235,z+.43),.13,(1,.68,.8),10,tag='display_leaves')
   s.ball(['gold','pink','white'][j],(xx,y-.29,z+.54),.088,(1,.65,.9),12,tag='display_bloom')
def arched_door(s,x,y,z,w=1.03,h=1.92):
 face_profile(s,'cream',arch_shape(w+.22,h+.17),x,y,z,.13,'arched_door_frame')
 face_profile(s,'teal',arch_shape(w,h),x,y-.14,z,.075,'arched_door')
 face_profile(s,'glass',arch_shape(w*.65,.57),x,y-.22,z+h-.72,.035,'door_glazing')
 if not SIMPLE:
  s.box('mint',(w*.64,.06,.63),(x,y-.225,z+.51),bevel=.025,tag='door_panel')
 s.ball('brass',(x+w*.31,y-.29,z+.88),.054,seg=16,tag='door_knob')
 s.box('stone',(w+.31,.47,.14),(x,y-.23,z-.07),bevel=.05,tag='doorstep')
def rear_arch(s,x,y,z,w,h,doorway=False):
 point=facade_frame(x,y,z,180)
 def profile(cat,ww,hh,dy,dz,th,tag):
  xx,yy,zz=point(0,dy,dz);face_profile(s,cat,arch_shape(ww,hh),xx,yy,zz,th,tag,180)
 if doorway:
  profile('cream',w+.22,h+.17,0,0,.13,'arched_door_frame')
  profile('teal',w,h,-.14,0,.075,'arched_door')
  profile('glass',w*.65,.57,-.22,h-.72,.035,'door_glazing')
  if not SIMPLE:s.box('mint',(w*.64,.06,.63),point(0,-.225,.51),bevel=.025,tag='door_panel')
  s.ball('brass',point(w*.31,-.29,.88),.054,seg=16,tag='door_knob')
  s.box('stone',(w+.31,.47,.14),point(0,-.23,-.07),bevel=.05,tag='doorstep')
 else:
  profile('cream',w+.17,h+.13,0,-.06,.13,'arched_window_frame')
  profile('glass',w,h,-.133,0,.045,'arched_window_glass')
  s.box('cream',(.067,.09,h-.14),point(0,-.185,(h-.14)/2),bevel=.025,tag='arched_window_mullion')
  if not SIMPLE:s.box('cream',(w-.05,.09,.065),point(0,-.185,h*.55),bevel=.026,tag='arched_window_mullion')
  s.box('stone',(w+.26,.27,.13),point(0,-.13,-.08),bevel=.047,tag='window_sill')
def wall_lantern(s,x,y,z,angle=180):
 point=facade_frame(x,y,z,angle)
 s.box('teal',(.13,.08,.24),point(0,0,0),bevel=.025,tag='lantern_mount')
 s.beam('brass',point(0,-.024,.08),point(0,-.22,.08),.055,tag='lantern_bracket')
 s.box('gold',(.19,.17,.24),point(0,-.22,-.07),bevel=.048,tag='lantern_glaze')
 s.box('teal',(.24,.22,.055),point(0,-.22,.078),bevel=.02,tag='lantern_cap')
 s.box('teal',(.22,.20,.055),point(0,-.22,-.217),bevel=.02,tag='lantern_foot')
def curved_roof(s,outer,depth,e,cat='roof',ribs=5):
 # Closed swept cross-section, continuous eaves and ridge; the roof is a
 # silhouette rather than a pair of independent sharp slabs.
 inner=[(x,z-.20) for x,z in reversed(outer)]
 s.part(cat,'extrude2d(['+','.join(fmt(q) for q in outer+inner)+f'],{-depth/2},{depth/2}) | bevel(all,0.027,segs=2) | rot(90,0,0) | move(0,0,{e})',tag='curved_roof')
 if ribs:
  for j in range(ribs):
   y=(j-(ribs-1)/2)*depth/(ribs+.45)
   pts=[(x,y,e+z+.023) for x,z in outer[1:-1]]
   s.part('rooflight' if cat=='roof' else 'mint','tube(['+','.join(fmt(q) for q in pts)+'],r=0.025)',tag='roof_tile_rib')
def planter_box(s,x,y,z,w=.96):
 s.box('wood',(w,.32,.22),(x,y,z+.11),bevel=.07,tag='window_box')
 for j in range(5):
  xx=x+(j-2)*w/5
  s.ball('leaf2',(xx,y,z+.27),.13,(1,.75,.7),10,tag='window_box_leaf')
  for k in range(4):
   a=math.tau*k/4;s.ball('pink',(xx+.044*math.cos(a),y+.044*math.sin(a),z+.36),.054,(1,1,.55),8,tag='window_box_blossom')
  s.ball('gold',(xx,y,z+.38),.032,(1,1,.5),8,tag='flower_center')
def cottage(s):
 # A compact storybook cottage: oversize crooked cap, off-center doorway,
 # tiny attic window and a visible garden at the threshold.
 w,d,h=3.35,3.05,2.12;x=w/2;y=d/2;e=.18+h
 outer=[(-1.99,0),(-1.85,.10),(-1.63,.32),(-1.39,.73),(-1.12,1.22),(-.81,1.66),(-.47,1.96),(-.10,2.08),(.28,1.96),(.65,1.67),(1.00,1.20),(1.30,.69),(1.57,.31),(1.83,.11),(1.98,0)]
 # Gable solid follows the roof interior, leaving broad rounded overhang.
 wall=[(-x,0),(x,0),(x,h+.22),(1.30,h+.49),(1.00,h+1.00),(.65,h+1.47),(.28,h+1.76),(-.10,h+1.88),(-.47,h+1.76),(-.81,h+1.46),(-1.12,h+1.02),(-1.39,h+.53),(-x,h+.19)]
 s.box('stone',(w+.28,d+.26,.20),(0,0,.10),bevel=.075,tag='cottage_plinth')
 s.part('cream','extrude2d(['+','.join(fmt(q) for q in wall)+f'],{-d/2},{d/2}) | bevel(all,0.06,segs=2) | rot(90,0,0) | move(0,0,0.18)',tag='cottage_plaster')
 curved_roof(s,outer,d+.56,e,'roof',0 if SIMPLE else 5)
 arched_door(s,-.74,-y-.015,.20,.91,1.73)
 arched_window(s,.72,-y-.015,.91,.86,1.08)
 arched_window(s,-.09,-y-.015,2.91,.45,.57)
 for sign in [-1,1]:window(s,sign*(x+.012),0,1.36,.86,.98,angle=sign*90)
 rear_arch(s,.72,y+.015,.20,.86,1.68,True)
 rear_arch(s,-.72,y+.015,.91,.86,1.08)
 rear_arch(s,-.09,y+.015,2.91,.45,.57)
 if not SIMPLE:
  planter_box(s,-.72,y+.34,.68,1.02)
  wall_lantern(s,1.34,y+.025,1.72)
 if not SIMPLE:
  planter_box(s,.72,-y-.34,.68,1.02)
  for side in [-1,1]:
   s.box('mint',(.22,.095,.79),(.72+side*.63,-y-.08,1.38),bevel=.05,tag='shutter')
 # Rounded chimney emerges above the roof, with one sculpted cap.
 s.box('stone',(.53,.55,1.31),(.69,.60,e+1.44),bevel=.055,tag='chimney')
 s.box('cream',(.68,.70,.17),(.69,.60,e+2.11),bevel=.06,tag='chimney_cap')
 s.box('dark',(.31,.33,.025),(.69,.60,e+2.203),tag='chimney_opening')
 for a in ([-1] if SIMPLE else [-1,1]):pot(s,a*1.45,-y-.65,0,'gold' if a<0 else 'pink')
def florist(s):
 # A low, wide florist rather than a generic tall residence. Cream bay
 # windows, a striped awning, raised flower display and a sculpted sign.
 w,d,h=4.55,3.0,2.66; x=w/2;y=d/2;e=.18+h
 s.box('stone',(w+.25,d+.26,.18),(0,0,.09),bevel=.07,tag='shop_foundation')
 s.box('peach',(w,d,h),(0,0,.18+h/2),bevel=.135,tag='shop_body')
 outer=[(-2.58,0),(-2.45,.16),(-2.14,.35),(-1.70,.55),(-1.10,.68),(-.44,.76),(0,.78),(.44,.76),(1.10,.68),(1.70,.55),(2.14,.35),(2.45,.16),(2.58,0)]
 top=[(-x,0),(x,0),(x,.25),(1.70,.35),(1.10,.48),(.44,.56),(0,.58),(-.44,.56),(-1.10,.48),(-1.70,.35),(-x,.25)]
 s.extrude('peach',top,-d/2,d/2,(0,0,e),rot=(90,0,0),tag='shop_arched_attic')
 curved_roof(s,outer,d+.53,e,'slate',4)
 # Rounded cornice supports both the fabric and an arched sign plaque.
 s.box('cream',(w+.16,.23,.19),(0,-y-.035,e-.07),bevel=.06,tag='shop_cornice')
 arched_door(s,1.38,-y-.02,.18,.94,1.86)
 arched_window(s,-.77,-y-.02,.54,2.03,1.53,True)
 # Deep front awning has five alternating broad stripes and scalloped drops.
 for i in range(7):
  dx=4.14/7;xx=(i-3)*dx;cat='cream' if i%2==0 else 'rose'
  s.box(cat,(dx+.004,.94,.135),(xx,-y-.46,2.50),rot=(17,0,0),bevel=.035,tag='florist_awning')
  valance=[(-dx/2,.24),(dx/2,.24)]+[(dx/2*math.cos(a*math.pi/10),.145-.125*math.sin(a*math.pi/10)) for a in range(11)]
  face_profile(s,cat,valance,xx,-y-.92,2.14,.08,'awning_drop')
 s.box('teal',(2.11,.18,.38),(0,-y-.12,2.92),bevel=.09,tag='florist_sign')
 for i in range(5):
  a=math.tau*i/5;s.ball('cream',(.10*math.cos(a),-y-.23,2.92+.10*math.sin(a)),.073,(1,.38,1),12,tag='florist_emblem')
 s.ball('gold',(0,-y-.25,2.92),.065,(1,.38,1),12,tag='flower_center')
 for sign in [-1,1]:
  for yy in [-.65,.65]:window(s,sign*(x+.012),yy,1.47,.79,1.10,angle=sign*90)
 # A practical rear florist entrance and a flower-preparation counter;
 # the rear wall is functional rather than another copy of the front.
 rear_arch(s,-1.13,y+.02,.18,.90,1.85,True)
 window(s,.80,y+.02,1.47,1.05,1.10,angle=180)
 s.box('cream',(w+.16,.23,.19),(0,y+.035,e-.07),bevel=.06,tag='shop_cornice')
 s.box('teal',(1.60,.46,.48),(.80,y+.43,.24),bevel=.074,tag='flower_preparation_counter')
 s.box('honey',(1.70,.57,.11),(.80,y+.43,.535),bevel=.046,tag='flower_display_top')
 for xx,f in [(.42,'white'),(1.15,'pink')]:pot(s,xx,y+.43,.59,f)
 wall_lantern(s,-1.85,y+.025,1.78)
 # Distinct outdoor display with three floral buckets and a low shelf.
 s.box('teal',(2.08,.53,.54),(-.66,-y-.61,.27),bevel=.08,tag='flower_display')
 s.box('honey',(2.18,.63,.125),(-.66,-y-.61,.59),bevel=.048,tag='flower_display_top')
 for j,flower in enumerate(['pink','gold','white']):pot(s,-1.37+j*.70,-y-.61,.655,flower)
 pot(s,2.0,-y-.71,0,'pink')
def story_gazebo(s):
 # One circular pavilion language: rounded stone and painted fluted
 # columns, repeating arches and a layered sculpted confection canopy.
 R=1.56;z=.29;count=6
 s.lathe('stone',(0,0,0),[(0,0),(1.90,0),(2.01,.04),(2.04,.10),(2.00,.16),(1.94,.19),(1.88,.19),(1.84,.22),(0,.22)],48,tag='gazebo_stone_base')
 s.lathe('cream',(0,0,.18),[(0,0),(1.93,0),(1.98,.035),(1.98,.075),(1.92,.11),(0,.11)],48,tag='gazebo_floor')
 for i in range(count):
  a=math.tau*i/count+math.pi/6;x=R*math.cos(a);y=R*math.sin(a)
  s.lathe('mint',(x,y,z),[(0,0),(.19,0),(.22,.045),(.22,.13),(.15,.19),(.12,.29),(.107,.50),(.11,1.70),(.14,1.88),(.19,1.95),(.22,1.99),(.22,2.09),(0,2.09)],20,tag='gazebo_column')
  b=a+math.tau/count;xx=R*math.cos(b);yy=R*math.sin(b)
  # A true gently curved structural span reaches both column capitals.
  pts=[]
  for j in range(13):
   t=j/12;pts.append((x+(xx-x)*t,y+(yy-y)*t,z+1.76+.24*math.sin(math.pi*t)))
  s.part('cream','tube(['+','.join(fmt(q) for q in pts)+'],r=0.085)',tag='gazebo_arch')
 # A sculpted petit-four roof, not an umbrella with applied ornament.
 # Monotone cubic interpolation gives the ring profile round transitions
 # without extra sculpting parts or overshooting the authored silhouette.
 def pastry(cat,rings,tag,lobes=12):
  def smooth_column(k):
   ys=[r[k] for r in rings];xs=[r[0] for r in rings]
   slopes=[(b-a)/(xb-xa) for a,b,xa,xb in zip(ys,ys[1:],xs,xs[1:])]
   ms=[0]+[2/(1/a+1/b) if a*b>0 else 0 for a,b in zip(slopes,slopes[1:])]+[0]
   return ys,ms
  cols=[smooth_column(k) for k in range(1,5)];dense=[]
  for j in range(len(rings)-1):
   za,zb=rings[j][0],rings[j+1][0];h=zb-za
   for sub in range(3):
    t=sub/3;t2=t*t;t3=t2*t
    vals=[(2*t3-3*t2+1)*ys[j]+(t3-2*t2+t)*h*ms[j]+(-2*t3+3*t2)*ys[j+1]+(t3-t2)*h*ms[j+1] for ys,ms in cols]
    dense.append((za+h*t,*vals))
  dense.append(rings[-1]);levels=[]
  for level,r,amplitude,phase,offset in dense:
   pts=[]
   for k in range(96):
    angle=math.tau*k/96;rr=r+amplitude*math.cos(lobes*(angle-phase))
    pts.append((offset+rr*math.cos(angle),rr*math.sin(angle)))
   levels.append('('+f'{level:.6f}'+',['+','.join(fmt(v) for v in pts)+'])')
  s.part(cat,'loft(['+','.join(levels)+']) | move'+fmt((0,0,z+2.16)),tag=tag)
 # Rose cake-like rounded scalloped layer, crowned by a pillowy ivory icing
 # mass with the scallops made out of the actual surface. The compact
 # silhouette is readable at town distance and elegant from every direction.
 s.lathe('cream',(0,0,z+2.03),[(0,0),(1.96,0),(2.06,.06),(2.07,.13),(2.01,.18),(1.95,.20),(0,.20)],48,tag='gazebo_cornice')
 pastry('rose',[(0,1.91,.052,0,0),(.06,2.00,.070,0,0),(.16,2.02,.080,0,0),(.28,2.00,.080,0,0),(.40,1.96,.075,0,0),(.49,1.87,.065,0,0),(.54,1.80,.050,0,0)],'gazebo_cake_roof')
 pastry('cream',[(.44,1.75,.050,0,0),(.51,1.89,.075,0,0),(.61,1.91,.090,0,0),(.72,1.85,.103,0,0),(.86,1.69,.105,0,0),(1.02,1.44,.094,0,0),(1.18,1.14,.076,0,0),(1.34,.79,.052,0,0),(1.47,.43,.028,0,0),(1.53,.19,.013,0,0),(1.54,.07,.003,0,0)],'gazebo_icing_roof')
 s.ball('cherry',(0,0,z+3.83),.15,(1,1,.95),20,tag='finial')
 s.part('teal','tube(['+','.join(fmt(p) for p in [(0,0,z+3.95),(.02,0,z+4.05),(.07,.03,z+4.12),(.14,.04,z+4.14)])+'],r=0.018)',tag='finial_stem')
 s.ball('mint',(.09,.04,z+4.09),.082,(1,.5,.25),12,rot=(0,-20,20),tag='finial_leaf')
 # One indoor bench, rather than unrelated railing panels.
 bench(s,0,.68,z)
 # Raised entrance step, flowers frame the opening.
 s.box('stone',(1.20,.50,.14),(0,-2.05,.07),bevel=.05,tag='doorstep')
 for side in [-1,1]:pot(s,side*1.60,-1.65,0,'gold' if side<0 else 'pink')
def story_fountain(s):
 # A softly rounded ceramic fountain with a flower-shaped finial. Its
 # layered rims, sculpted flower medallions and actual water arcs reward
 # inspection, while the broad tiered silhouette reads from a distance.
 s.lathe('plinth',(0,0,0),[(0,0),(1.61,0),(1.69,.04),(1.71,.10),(1.68,.15),(1.57,.19),(0,.19)],48,tag='fountain_foot')
 s.lathe('cream',(0,0,.16),[(0,0),(1.45,0),(1.50,.04),(1.52,.12),(1.48,.22),(1.47,.36),(1.55,.43),(1.65,.46),(1.70,.51),(1.68,.57),(1.61,.61),(1.49,.61),(1.42,.56),(1.37,.44),(1.30,.14),(0,.14)],64,tag='fountain_basin')
 s.cyl('water',(0,0,.63),1.39,.018,64,tag='water_surface')
 # Mint band around the outside is ornamental ceramic, not another loose object.
 s.lathe('mint',(0,0,.37),[(1.47,0),(1.49,.02),(1.50,.05),(1.49,.08),(1.47,.10),(1.46,.07),(1.46,.02)],48,tag='fountain_tile_band')
 s.lathe('cream',(0,0,.30),[(0,0),(.44,0),(.48,.05),(.45,.13),(.34,.20),(.27,.32),(.24,.55),(.28,.76),(.40,.87),(.46,.91),(0,.91)],40,tag='fountain_pedestal')
 s.lathe('mint',(0,0,1.16),[(0,0),(.29,0),(.39,.07),(.53,.16),(.67,.22),(.74,.26),(.77,.32),(.74,.37),(.66,.39),(.58,.34),(.55,.28),(.36,.14),(0,.14)],48,tag='fountain_upper_bowl')
 s.cyl('water',(0,0,1.53),.63,.016,48,tag='water_surface')
 s.lathe('cream',(0,0,1.45),[(0,0),(.17,0),(.19,.05),(.13,.14),(.12,.31),(.18,.37),(0,.37)],32,tag='fountain_spire')
 for i in range(7):
  a=i*math.tau/7
  s.ball('cream',(.12*math.cos(a),.12*math.sin(a),1.85),.12,(1.05,.63,.35),16,rot=(0,12,math.degrees(a)),tag='fountain_flower_petal')
 s.ball('brass',(0,0,1.91),.085,(1,1,.65),16,tag='fountain_flower_center')
 # Water runs in two separate stages: the floral nozzle into the
 # upper bowl, then a second arc from the upper pool over the rim.
 # The previous single long arc sliced through the upper ceramic bowl.
 upper=[(r,1.16+v) for r,v in [(0,0),(.29,0),(.39,.07),(.53,.16),(.67,.22),(.74,.26),(.77,.32),(.74,.37),(.66,.39),(.58,.34),(.55,.28),(.36,.14),(0,.14)]]
 spire=[(r,1.45+v) for r,v in [(0,0),(.17,0),(.19,.05),(.13,.14),(.12,.31),(.18,.37),(0,.37)]]
 basin=[(r,.16+v) for r,v in [(0,0),(1.45,0),(1.50,.04),(1.52,.12),(1.48,.22),(1.47,.36),(1.55,.43),(1.65,.46),(1.70,.51),(1.68,.57),(1.61,.61),(1.49,.61),(1.42,.56),(1.37,.44),(1.30,.14),(0,.14)]]
 def distance(p,q,r):
  dx,dy=r[0]-q[0],r[1]-q[1];dd=dx*dx+dy*dy;t=0 if dd==0 else max(0,min(1,((p[0]-q[0])*dx+(p[1]-q[1])*dy)/dd))
  return math.hypot(p[0]-q[0]-dx*t,p[1]-q[1]-dy*t)
 def clear_profile(path,rad,poly):
  # Dense sampling and a small safety margin test the entire stream against
  # the actual radial section, including the rim crossed by the old jet.
  for j in range(401):
   r,z=path(j/400);inside=False
   for a,b in zip(poly,poly[1:]+poly[:1]):
    if (a[1]>z)!=(b[1]>z) and r<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]:inside=not inside
   assert not inside and min(distance((r,z),a,b) for a,b in zip(poly,poly[1:]+poly[:1]))>rad+.004,('water/ceramic contact',j,r,z)
 def upper_flow(t):return .232+.31*t,1.805+.09*math.sin(math.pi*t)-.253*t
 def lower_flow(t):
  r=.60+.55*t
  z=1.55+.125*math.sin(t/.34*math.pi/2) if t<=.34 else 1.675-1.021*((t-.34)/.66)**2
  return r,z
 def chord_path(path):
  centers=[path(j/24) for j in range(25)]
  def line(t):
   j=min(23,int(t*24));fraction=t*24-j;a,b=centers[j],centers[j+1]
   return tuple(x+(y-x)*fraction for x,y in zip(a,b))
  return line
 for profile in [upper,spire,basin]:
  clear_profile(chord_path(upper_flow),.014,profile);clear_profile(chord_path(lower_flow),.019,profile)
 def jet(path,angle,rad,tag):
  pts=[]
  for j in range(25):
   r,z=path(j/24);pts.append((r*math.cos(angle),r*math.sin(angle),z))
  s.part('water','tube(['+','.join(fmt(q) for q in pts)+f'],r={rad})',tag=tag)
 for i in range(5):jet(upper_flow,math.tau*(i+.5)/5,.014,'upper_water_jet')
 for i in range(6):
  a=math.tau*i/6;jet(lower_flow,a,.019,'lower_water_jet')
  # Thin concentric splash rings land at the lower pool's surface.
  cx,cy=1.15*math.cos(a),1.15*math.sin(a)
  for rr in [.075,.13]:
   pts=[(cx+rr*math.cos(math.tau*j/20),cy+rr*math.sin(math.tau*j/20),.654) for j in range(21)]
   s.part('white','tube(['+','.join(fmt(q) for q in pts)+'],r=0.009)',tag='water_ripple')
 for i in range(10):
  a=math.tau*i/10
  for j in range(5):
   b=j*math.tau/5;rad=1.50;u=.048*math.cos(b);zz=.42+.048*math.sin(b)
   s.ball('cream',(rad*math.cos(a)-u*math.sin(a),rad*math.sin(a)+u*math.cos(a),zz),.040,(.75,1,.85),10,rot=(0,0,math.degrees(a)),tag='fountain_medallion_petal')
  s.ball('brass',(1.526*math.cos(a),1.526*math.sin(a),.42),.033,(.7,1,1),10,rot=(0,0,math.degrees(a)),tag='fountain_medallion_center')

# A gazebo with open railing bays, lantern, octagonal segmented roof.
s=Scene()
s.cyl('plinth',(0,0,0),2.05,.14,8,tag='gazebo_base')
s.cyl('cream',(0,0,.14),1.95,.15,8,tag='gazebo_floor')
R=1.55;z=.29
for i in range(8):
 a=math.tau*i/8;x=R*math.cos(a);y=R*math.sin(a);post(s,x,y,z,2.05)
 b=math.tau*(i+1)/8;xx=R*math.cos(b);yy=R*math.sin(b)
 s.beam('teal',(x,y,z+2.31),(xx,yy,z+2.31),.13,tag='gazebo_header')
 if i not in [5,6]:
  for zz in [.57,1.19]:s.beam('teal',(x,y,zz),(xx,yy,zz),.08,tag='rail')
  for q in [.23,.5,.77]:
   s.box('cream',(.073,.073,.61),(x+(xx-x)*q,y+(yy-y)*q,.88),bevel=.01,tag='baluster')
s.lathe('slate',(0,0,z+2.35),([(0,0),(1.90,0),(1.98,.04),(2.00,.105),(1.94,.18),(1.75,.28),(1.39,.51),(.95,.79),(.51,1.01),(.24,1.14),(.10,1.17),(0,1.17)] if SOFT else [(0,0),(1.99,0),(1.99,.10),(1.81,.19),(.37,1.05),(.16,1.16),(0,1.16)]),8,tag='gazebo_roof')
for i in ([] if SOFT else range(8)):
 a=math.tau*i/8;s.beam('mint',(1.91*math.cos(a),1.91*math.sin(a),z+2.48),(.19*math.cos(a),.19*math.sin(a),z+3.50),.055,tag='roof_rib')
s.ball('brass',(0,0,z+3.55),.16,scale=(.7,.7,1.25),tag='finial')
s.beam('brass',(0,0,z+2.35),(0,0,z+1.93),.045,tag='lantern_chain')
s.box('gold',(.23,.23,.32),(0,0,z+1.78),bevel=.035,tag='lantern')
for a in [-1,1]:pot(s,a*1.35,-2.05,0,'pink')
s.box('stone',(1.15,.48,.14),(0,-2.04,.07),bevel=.05,tag='doorstep')
if SOFT:s=Scene();story_gazebo(s)
s.write('park-gazebo')
# Tiered stone fountain. Water is sculpted, not a transparency or simulation dependency.
s=Scene()
s.cyl('plinth',(0,0,0),1.64,.14,32,tag='fountain_base')
s.lathe('cream',(0,0,.14),([(0,0),(1.50,0),(1.55,.04),(1.56,.10),(1.49,.17),(1.47,.34),(1.51,.41),(1.62,.44),(1.66,.49),(1.64,.55),(1.58,.58),(1.46,.57),(1.40,.52),(1.36,.42),(1.30,.16),(0,.16)] if SOFT else [(0,0),(1.51,0),(1.52,.10),(1.43,.16),(1.44,.40),(1.62,.42),(1.68,.49),(1.64,.55),(1.45,.55),(1.39,.46),(1.30,.16),(0,.16)]),40,tag='fountain_basin')
s.cyl('water',(0,0,.54),1.37,.025,40,tag='water_surface')
s.lathe('stone',(0,0,.30),[(0,0),(.44,0),(.44,.10),(.26,.20),(.22,.55),(.30,.87),(.42,.94),(0,.94)],32,tag='pedestal')
s.lathe('cream',(0,0,1.14),([(0,0),(.36,0),(.48,.10),(.60,.19),(.73,.23),(.80,.28),(.79,.33),(.75,.35),(.69,.33),(.65,.27),(.42,.15),(0,.15)] if SOFT else [(0,0),(.36,0),(.63,.20),(.79,.24),(.80,.33),(.70,.33),(.67,.26),(.42,.15),(0,.15)]),32,tag='fountain_bowl')
s.cyl('water',(0,0,1.44),.69,.025,32,tag='water_surface')
s.lathe('cream',(0,0,1.43),[(0,0),(.18,0),(.15,.09),(.11,.27),(.16,.43),(0,.43)],24,tag='fountain_spire')
s.ball('brass',(0,0,1.94),.11,seg=16,tag='finial')
for i in range(8):
 a=i*math.tau/8;pts=[]
 for j in range(10):
  t=j/9;r=.11+1.02*t;pts.append((r*math.cos(a),r*math.sin(a),1.80+.35*math.sin(math.pi*t)-1.04*t))
 s.part('water','tube(['+','.join(fmt(q) for q in pts)+'],r=0.024)',tag='water_jet')
 for k in [-1,1]:s.ball('white',((1.15+k*.045)*math.cos(a),(1.15+k*.045)*math.sin(a),.60),.045,(1,1,.37),9,tag='splash')
if SOFT:s=Scene();story_fountain(s)
s.write('garden-fountain')
# Market flower stand with striped canopy, grouped flowers and real shelf.
s=Scene()
s.box('stone',(3.0,2.0,.15),(0,0,.075),bevel=.09,tag='market_base')
for x in [-1.33,1.33]:
 for y in [-.83,.83]:post(s,x,y,.15,1.98)
s.box('teal',(2.67,.93,.79),(0,.43,.56),bevel=.05,tag='counter')
s.box('honey',(2.80,1.04,.11),(0,.43,1.01),bevel=.025,tag='countertop')
for a in [-1,0,1]:s.box('mint',(.78,.045,.52),(a*.85,-.06,.58),bevel=.03,tag='counter_panel')
if SOFT:
 for a in [-1,1]:
  s.box('mint',(1.12,.05,.53),(a*.61,.92,.57),bevel=.045,tag='counter_rear_panel')
  s.ball('brass',(a*.15,.961,.62),.042,(1,.55,1),12,tag='counter_rear_knob')
for i in range(8 if SOFT else 12):
 n=8 if SOFT else 12;dx=3.18/n;x=(i-(n-1)/2)*dx;cat='cream' if i%2==0 else 'rose'
 s.box(cat,(dx+.001,1.22,.105 if SOFT else .07),(x,-.55,2.38),rot=(10,0,0),tag='awning_stripe')
 s.box(cat,(dx+.001,1.16,.105 if SOFT else .07),(x,.62,2.38),rot=(-10,0,0),tag='awning_stripe')
 if SOFT:
  v=[(-dx/2,.25),(dx/2,.25)]+[(dx/2*math.cos(a*math.pi/10),.15-.12*math.sin(a*math.pi/10)) for a in range(11)]
  face_profile(s,cat,v,x,-1.14,2.05,.08,'awning_valance')
 else:s.box(cat,(dx+.001,.065,.21),(x,-1.16,2.18),bevel=.015,tag='awning_valance')
s.box('teal',(3.23,.12,.12),(0,0,2.53),bevel=.02,tag='ridge')
for x,f in [(-.87,'gold'),(0,'pink'),(.87,'white')]:pot(s,x,.38,1.065,f)
for x in [-1.05,1.05]:pot(s,x,-1.24,0,'pink')
s.write('flower-stall')
s=Scene();cottage(s) if SOFT else building(s);s.write('storybook-cottage')
s=Scene();florist(s) if SOFT else building(s,True);s.write('storybook-shop')
s=Scene();bench(s,0,0);s.write('garden-bench')
