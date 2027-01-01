"""Hero-first reusable Sculta components. All geometry built in metres, Z up.
Run with Python 3; compile the emitted recipes using Sculta 0.6.0 --scene.
"""
import math, sys
from pathlib import Path
from collections import defaultdict
outdir=Path(sys.argv[1] if len(sys.argv)>1 else '.')
outdir.mkdir(parents=True,exist_ok=True)
C={
 'cream':(.91,.83,.66),'stone':(.69,.68,.59),'plinth':(.55,.58,.51),'teal':(.24,.46,.42),
 'mint':(.43,.64,.51),'dark':(.19,.27,.25),'wood':(.46,.32,.21),'honey':(.76,.54,.29),
 'brass':(.87,.64,.28),'roof':(.71,.31,.24),'rooflight':(.83,.43,.31),'slate':(.29,.42,.49),
 'glass':(.45,.74,.80),'white':(.97,.94,.82),'pink':(.89,.36,.44),'gold':(.95,.72,.28),
 'leaf':(.25,.48,.29),'leaf2':(.49,.69,.31),'soil':(.25,.20,.14),'pot':(.83,.44,.30),
 'water':(.32,.72,.75),'blue':(.39,.57,.79),'peach':(.94,.64,.43),'rose':(.76,.34,.39)
}
def fmt(v):return '('+','.join(f'{x:.6f}' for x in v)+')'
class Scene:
 def __init__(self):self.lines=['units("m")'];self.n=defaultdict(int)
 def part(self,cat,expr,tag=None,alpha=1):
  tag=tag or cat;self.n[tag]+=1;name=f'{tag}_{self.n[tag]:03d}'
  self.lines.append(f'{name} = {expr} | mat("{cat}",color={fmt(C[cat])},roughness=0.68,alpha={alpha})')
  return name
 def box(self,cat,d,p,rot=None,bevel=0,tag=None):
  expr='box'+fmt(d)
  if bevel:expr+=f' | bevel(vertical,{bevel},segs=2)'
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
 for a in [-.66,.66]:
  s.box('teal',(.09,.43,.43),(x+a,y,z+.215),bevel=.015,tag='bench_leg')
  s.box('teal',(.09,.075,.48),(x+a,y+.17,z+.57),bevel=.01,tag='bench_back_support')
  s.box('teal',(.105,.49,.075),(x+a,y,z+.61),bevel=.02,tag='bench_arm')
 for i in range(4):s.box('honey',(1.55,.102,.068),(x,y+(i-1.5)*.108,z+.45),bevel=.011,tag='bench_seat')
 for i in range(3):s.box('honey',(1.55,.065,.115),(x,y+.20,z+.58+i*.122),bevel=.011,tag='bench_back')
def window(s,x,y,z,w=.78,h=1.02,angle=0):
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
 s.box('cream' if not shop else 'peach',(w,d,h),(0,0,.18+h/2),bevel=.045,tag='house_wall')
 door(s,0,-y-.02,.18,'teal')
 for a in [-1,1]:window(s,a*1.32,-y-.02,1.43)
 if shop:
  for a in [-1,0,1]:window(s,a*1.28,-y-.02,3.48)
  s.box('cream',(w+.20,.15,.15),(0,-y-.07,2.67),bevel=.024,tag='cornice')
  s.box('teal',(3.55,.13,.36),(0,-y-.12,2.43),bevel=.05,tag='shop_sign')
  for a in [-1,1]:s.ball('brass',(a*1.55,-y-.20,2.43),.055,seg=12,tag='sign_stud')
 else:
  for a in [-1,1]:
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
 for a in [-1,1]:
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
  for a in [-1,1]:
   s.box('wood',(.95,.23,.14),(a*1.32,-y-.13,.74),bevel=.028,tag='window_box')
   for j in range(5):
    s.ball('leaf2',(a*1.32+(j-2)*.16,-y-.14,.86),.105,(1,.65,.8),9,tag='window_box_leaf')
    s.ball('pink',(a*1.32+(j-2)*.16,-y-.18,.94),.06,(1,.8,.6),9,tag='window_box_blossom')
 e=.18+h;r=e+1.05
 # Real gable ends, roof panels and eaves. Panel and hardware reused across heights.
 s.extrude('cream' if not shop else 'peach',[(-x,0),(x,0),(0,1.05)],-.04,.04,(0,-y,e),rot=(90,0,0),tag='gable')
 s.extrude('cream' if not shop else 'peach',[(-x,0),(x,0),(0,1.05)],-.04,.04,(0,y,e),rot=(90,0,0),tag='gable')
 angle=math.degrees(math.atan2(1.05,x+.18));sl=math.hypot(x+.18,1.05)
 for sign in [-1,1]:
  s.box('slate' if shop else 'roof',(sl,d+.44,.14),(sign*(x+.18)/2,0,(e+r)/2),rot=(0,sign*angle,0),bevel=.025,tag='roof_panel')
  # eaves and distinct raised ribs, not thousands of roof tiles.
  for j in range(11):
   yy=(j-5)*(d+.28)/11
   s.box('slate' if shop else 'rooflight',(sl,.036,.037),(sign*(x+.18)/2,yy,(e+r)/2+.087),rot=(0,sign*angle,0),tag='roof_seam')
  s.box('cream',(.13,d+.45,.14),(sign*(x+.18),0,e+.015),bevel=.015,tag='eave')
 s.box('slate' if shop else 'rooflight',(.17,d+.48,.14),(0,0,r+.04),bevel=.025,tag='ridge')
 s.box('stone',(.47,.48,.94),(.94,.76,r-.10),bevel=.025,tag='chimney')
 s.box('cream',(.60,.61,.12),(.94,.76,r+.41),bevel=.025,tag='chimney_cap')
 s.box('dark',(.32,.32,.025),(.94,.76,r+.486),tag='chimney_opening')
 s.box('stone',(1.22,.48,.16),(0,-y-.28,.08),bevel=.045,tag='doorstep')
 for a in [-1,1]:pot(s,a*1.63,-y-.67,0,'pink' if shop else 'gold')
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
s.lathe('slate',(0,0,z+2.35),[(0,0),(1.99,0),(1.99,.10),(1.81,.19),(.37,1.05),(.16,1.16),(0,1.16)],8,tag='gazebo_roof')
for i in range(8):
 a=math.tau*i/8;s.beam('mint',(1.91*math.cos(a),1.91*math.sin(a),z+2.48),(.19*math.cos(a),.19*math.sin(a),z+3.50),.055,tag='roof_rib')
s.ball('brass',(0,0,z+3.55),.16,scale=(.7,.7,1.25),tag='finial')
s.beam('brass',(0,0,z+2.35),(0,0,z+1.93),.045,tag='lantern_chain')
s.box('gold',(.23,.23,.32),(0,0,z+1.78),bevel=.035,tag='lantern')
for a in [-1,1]:pot(s,a*1.35,-2.05,0,'pink')
s.box('stone',(1.15,.48,.14),(0,-2.04,.07),bevel=.05,tag='doorstep')
s.write('park-gazebo')
# Tiered stone fountain. Water is sculpted, not a transparency or simulation dependency.
s=Scene()
s.cyl('plinth',(0,0,0),1.64,.14,32,tag='fountain_base')
s.lathe('cream',(0,0,.14),[(0,0),(1.51,0),(1.52,.10),(1.43,.16),(1.44,.40),(1.62,.42),(1.68,.49),(1.64,.55),(1.45,.55),(1.39,.46),(1.30,.16),(0,.16)],40,tag='fountain_basin')
s.cyl('water',(0,0,.54),1.37,.025,40,tag='water_surface')
s.lathe('stone',(0,0,.30),[(0,0),(.44,0),(.44,.10),(.26,.20),(.22,.55),(.30,.87),(.42,.94),(0,.94)],32,tag='pedestal')
s.lathe('cream',(0,0,1.14),[(0,0),(.36,0),(.63,.20),(.79,.24),(.80,.33),(.70,.33),(.67,.26),(.42,.15),(0,.15)],32,tag='fountain_bowl')
s.cyl('water',(0,0,1.44),.69,.025,32,tag='water_surface')
s.lathe('cream',(0,0,1.43),[(0,0),(.18,0),(.15,.09),(.11,.27),(.16,.43),(0,.43)],24,tag='fountain_spire')
s.ball('brass',(0,0,1.94),.11,seg=16,tag='finial')
for i in range(8):
 a=i*math.tau/8;pts=[]
 for j in range(10):
  t=j/9;r=.11+1.02*t;pts.append((r*math.cos(a),r*math.sin(a),1.80+.35*math.sin(math.pi*t)-1.04*t))
 s.part('water','tube(['+','.join(fmt(q) for q in pts)+'],r=0.024)',tag='water_jet')
 for k in [-1,1]:s.ball('white',((1.15+k*.045)*math.cos(a),(1.15+k*.045)*math.sin(a),.60),.045,(1,1,.37),9,tag='splash')
s.write('garden-fountain')
# Market flower stand with striped canopy, grouped flowers and real shelf.
s=Scene()
s.box('stone',(3.0,2.0,.15),(0,0,.075),bevel=.09,tag='market_base')
for x in [-1.33,1.33]:
 for y in [-.83,.83]:post(s,x,y,.15,1.98)
s.box('teal',(2.67,.93,.79),(0,.43,.56),bevel=.05,tag='counter')
s.box('honey',(2.80,1.04,.11),(0,.43,1.01),bevel=.025,tag='countertop')
for a in [-1,0,1]:s.box('mint',(.78,.045,.52),(a*.85,-.06,.58),bevel=.03,tag='counter_panel')
for i in range(12):
 x=(i-5.5)*.265;cat='cream' if i%2==0 else 'rose'
 s.box(cat,(.266,1.22,.07),(x,-.55,2.38),rot=(10,0,0),tag='awning_stripe')
 s.box(cat,(.266,1.16,.07),(x,.62,2.38),rot=(-10,0,0),tag='awning_stripe')
 s.box(cat,(.266,.065,.21),(x,-1.16,2.18),bevel=.015,tag='awning_valance')
s.box('teal',(3.23,.12,.12),(0,0,2.53),bevel=.02,tag='ridge')
for x,f in [(-.87,'gold'),(0,'pink'),(.87,'white')]:pot(s,x,.38,1.065,f)
for x in [-1.05,1.05]:pot(s,x,-1.24,0,'pink')
s.write('flower-stall')
s=Scene();building(s);s.write('storybook-cottage')
s=Scene();building(s,True);s.write('storybook-shop')
s=Scene();bench(s,0,0);s.write('garden-bench')
