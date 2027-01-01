"""Shared, deterministic Sculta authoring helpers. Metres, Z up.
No runtime modeler or UI dependence.
"""
import math
from pathlib import Path
from collections import defaultdict
PALETTE={
 'cream':(.95,.89,.78),'ivory':(.98,.94,.85),'mint':(.51,.68,.56),'teal':(.30,.49,.44),
 'rose':(.80,.43,.49),'peach':(.94,.72,.59),'cushion':(.93,.76,.61),'berry':(.71,.32,.37),
 'wood':(.59,.42,.29),'honey':(.81,.62,.41),'gold':(.87,.64,.28),'blue':(.38,.53,.62),
 'slate':(.27,.37,.43),'dark':(.28,.23,.20),'pink':(.89,.48,.56),'stitch':(.78,.64,.49),'brass':(.87,.64,.28)
}
def fmt(v):return '('+','.join(f'{x:.6f}' for x in v)+')'
class Scene:
 def __init__(self,palette,soft,outdir):self.palette=palette;self.soft=soft;self.outdir=Path(outdir);self.lines=['units("m")'];self.n=defaultdict(int)
 def part(self,cat,expr,tag=None,alpha=1):
  tag=tag or cat;self.n[tag]+=1;name=f'{tag}_{self.n[tag]:03d}'
  roughness=0.24 if self.soft and cat=='water' else 0.68
  self.lines.append(f'{name} = {expr} | mat("{cat}",color={fmt(self.palette[cat])},roughness={roughness},alpha={alpha})')
  return name
 def box(self,cat,d,p,rot=None,bevel=0,tag=None):
  expr='box'+fmt(d)
  if self.soft:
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
  (self.outdir/(name+'.sculta')).write_text('\n'.join(self.lines)+'\n')

def stock_instance(s,cat,expr,p,tag,rotation=None):
 # Explicit source prototypes preserve local geometry through GLB export;
 # a transformed bespoke part may otherwise store its first world pose in
 # its vertices. The same parameterized recipe in independent assets now
 # produces the identical reusable source mesh and only separate poses.
 import hashlib
 key=hashlib.sha256((cat+'|'+expr).encode()).hexdigest()[:16]
 prototype='_stock_'+key
 if not hasattr(s,'stock'):s.stock=set()
 if key not in s.stock:
  s.stock.add(key)
  roughness=.24 if s.soft and cat=='water' else .68
  s.lines.append(f'{prototype} = {expr} | mat("{cat}",color={fmt(s.palette[cat])},roughness={roughness},alpha=1)')
 s.n[tag]+=1;name=f'{tag}_{s.n[tag]:03d}'
 rot=',rot=['+fmt(rotation)+']' if rotation else ''
 s.lines.append(f'inst({prototype},at=['+fmt(p)+']'+rot+f',name="{name}")')
 return name

def round_box(s,cat,d,p,r=None,segments=2,tag=None,rotation=None):
 """Family of soft tangible parts: chairs, handles, cases, tablets and seats.
 Radius constrained to physical shortest side. Unique geometry can be reused by
 dimension/material, while positions/rotations remain independent in the GLB.
 """
 if r is None:r=min(d)*.25
 assert 0<r<min(d)/2
 expr='box'+fmt(d)+f' | bevel(all,{r:.6f},segs={segments})'
 return stock_instance(s,cat,expr,p,tag or cat,rotation)

def rounded_rect(w,d,r,segments=5):
 assert 0<r<=min(w,d)/2
 pts=[]
 for sx,sy,angle in [(1,1,0),(-1,1,math.pi/2),(-1,-1,math.pi),(1,-1,3*math.pi/2)]:
  x=sx*(w/2-r);y=sy*(d/2-r)
  for j in range(segments+1):
   a=angle+j*math.pi/(2*segments);pts.append((x+r*math.cos(a),y+r*math.sin(a)))
 return pts

def pillow(s,cat,d,p,tag=None,rotation=None):
 """Inflated, flat-footed fondant-like cushion and seat pad.
 Exact authored envelope; continuous loft, not intersecting ellipsoids.
 """
 w,dep,h=d
 levels=[]
 for z,sx,sy in [(0,.78,.78),(.09,.89,.89),(.23,.98,.98),(.42,1,1),(.62,.99,.99),(.78,.93,.93),(.91,.85,.85),(1,.66,.66)]:
  xx=w*sx;yy=dep*sy;r=min(xx,yy)*.28
  levels.append('('+f'{(z-.5)*h:.6f}'+',['+','.join(fmt(q) for q in rounded_rect(xx,yy,r,4))+'])')
 e='loft(['+','.join(levels)+'])'
 return stock_instance(s,cat,e,p,tag or cat,rotation)

def piped_cream(s,p,h,cat='cream',radius=.018,tag='piped_cream'):
 # A continuous soft icing rope with subtle rounded flutes (not separate
 # beads). Ends can be buried in adjacent shelf moldings. Local mesh is
 # reused at each matching length and material.
 levels=[]
 for i in range(9):
  z=(i/8-.5)*h
  r=radius*(.91+.09*math.cos(math.tau*i/4))
  ring=[(r*math.cos(math.tau*j/12),r*math.sin(math.tau*j/12)) for j in range(12)]
  levels.append('('+f'{z:.6f}'+',['+','.join(fmt(q) for q in ring)+'])')
 return stock_instance(s,cat,'loft(['+','.join(levels)+'])',p,tag)


def turned_foot(s,x,y,z=0,cat='honey',tag='turned_foot'):
 # A universal .10 m furniture bun foot; identical profile/finish can
 # share one uploaded source mesh across sofas, cabinets and nightstands.
 return stock_instance(s,cat,'revolve(['+','.join(fmt(q) for q in [(0,0),(.039,0),(.046,.008),(.05,.022),(.047,.039),(.038,.061),(0,.061)])+'],segs=16)',(x,y,z),tag)

def book(s,x,y,z,w=.22,depth=.28,h=.125,cat='blue',yaw=0,standing=False):
 """A closed book assembled from transferable cover/page/spine pieces.
 z is the bottom in local coordinates. Standing books are rotated as an
 assembly, not separately modeled. Preserve the same source shape.
 """
 a=math.radians(yaw);co,si=math.cos(a),math.sin(a)
 def pose(dx,dy,dz):
  if standing:dy,dz=-dz,dy+depth/2
  return (x+co*dx-si*dy,y+si*dx+co*dy,z+dz)
 rot=(90 if standing else 0,0,yaw)
 # Cream page block sits inside overhanging rounded covers.
 cover_h=.022;page_h=h-2*cover_h
 # Leave the spine and covers genuinely joined, but never coplanar:
 # their formerly identical outer planes caused depth-buffer flicker.
 for zz in [cover_h/2,h-cover_h/2-.003]:
  round_box(s,cat,(w-.008,depth,cover_h),pose(.004,0,zz),.009,2,'book_cover',rot)
 round_box(s,'cream',(w-.023,depth-.020,page_h),pose(.006,0,h/2),.012,2,'book_pages',rot)
 round_box(s,cat,(.026,depth-.006,h-.002),pose(-w/2+.015,0,h/2),.011,2,'book_spine',rot)
 # A pair of restrained page edges. They sit on the exposed fore-edge
 # rather than extending the item's footprint.
 for zz in [h*.37,h*.60]:
  round_box(s,'stitch',(.004,depth-.039,.005),pose(w/2-.0045,0,zz),.0015,1,'book_page_line',rot)
 # One shallow cover label and two tactile spine bands.
 round_box(s,'cream',(w*.46,depth*.32,.003),pose(.015,.023,h-.0025),.001,1,'book_label',rot)
 # A tiny star emblem makes the closed book identifiable up close.
 pts=[]
 for j in range(10):
  a=math.pi/2+math.pi*j/5;r=.025 if j%2==0 else .011
  pts.append((r*math.cos(a),r*math.sin(a)))
 s.part('gold','extrude2d(['+','.join(fmt(q) for q in pts)+'],0,0.002) | rot'+fmt(rot)+' | move'+fmt(pose(.015,.023,h-.002)),tag='book_emblem')
 for dy in [-depth*.32,depth*.32]:
  round_box(s,'gold',(.031,.013,h*.73),pose(-w/2+.0155,dy,h/2),.004,1,'book_spine_band',rot)

def star_points(r,inner=.47):
 return [(r*(1 if i%2==0 else inner)*math.cos(math.pi/2+math.pi*i/5),
          r*(1 if i%2==0 else inner)*math.sin(math.pi/2+math.pi*i/5)) for i in range(10)]

def applique(s,cat,pts,p,thick=.003,tag='applique',rotation=None):
 # Thin raised embroidered or molded emblem, not a coplanar decal.
 return stock_instance(s,cat,'extrude2d(['+','.join(fmt(q) for q in pts)+'],0,'+f'{thick:.6f}'+')',p,tag,rotation)

def rounded_arch(s,cat,w,h,depth,p,tag='arch',bevel=.012,cloud=False):
 # A soft, high-shouldered arch with a shallow curved crown. The
 # stock profile works as a headboard, door, panel or cabinet inset.
 half=w/2;rise=h*.36
 pts=[(-half,0),(half,0),(half,h-rise)]
 for i in range(1,21):
  a=math.pi*i/20;shape=math.sin(a)*(1-.14*(1-math.cos(8*a))) if cloud else math.sin(a)
  pts.append((half*math.cos(a),h-rise+rise*shape))
 expr='extrude2d(['+','.join(fmt(q) for q in pts)+'],0,'+f'{depth:.6f}'+f') | bevel(all,{bevel:.6f},segs=2)'
 return stock_instance(s,cat,expr,p,tag,(90,0,0))

def candy_ring(s,cat,outer,inner,h,p,tag='candy_ring'):
 # Continuous gently rounded annulus with a real bore, unlike stacked disks.
 # Closed cross-section and shared local stock mesh.
 rr=(outer-inner)/2;mid=(outer+inner)/2
 points=[(mid+rr*math.cos(math.tau*i/12),h/2+h/2*math.sin(math.tau*i/12)) for i in range(12)]
 points.append(points[0])
 return stock_instance(s,cat,'revolve(['+','.join(fmt(q) for q in points)+'],segs=24)',p,tag)

def rounded_loft(levels,corner=.22,segments=4):
 """Solid rounded rectangle loft; useful for ceramic vessels and soft caps."""
 rings=[]
 for z,w,d in levels:
  rings.append('('+f'{z:.6f}'+',['+','.join(fmt(p) for p in rounded_rect(w,d,min(w,d)*corner,segments))+'])')
 return 'loft(['+','.join(rings)+'])'

def pull_handle(s,cat,p,width=.095,height=.024,depth=.025,tag='pull_handle',vertical=False):
 """Small raised soft grip, repeated as a cabinet, fridge or appliance part."""
 d=(height,depth,width) if vertical else (width,depth,height)
 return round_box(s,cat,d,p,min(height,depth)*.40,2,tag)

def round_annulus(s,cat,p,outer,inner,h,tag='annulus',segments=24):
 """Flat rounded ring with a real aperture; useful for drains and burners."""
 r=outer-inner
 pts=[(inner,0),(outer-r*.26,0),(outer,h*.27),(outer,h*.73),(outer-r*.26,h),(inner,h),(inner,0)]
 return stock_instance(s,cat,'revolve(['+','.join(fmt(q) for q in pts)+f'],segs={segments})',p,tag)

def ceramic_profile(s,cat,profile,p=(0,0,0),segments=40,tag='ceramic_profile'):
 """Named lathed ceramic used by actual hollow cups, bowls and plates.
 Profile starts and ends on axis for a solid concave vessel."""
 return stock_instance(s,cat,'revolve(['+','.join(fmt(q) for q in profile)+f'],segs={segments})',p,tag)

def curved_label(s,cat,inner,outer,height,z,angle=48,tag='curved_label'):
 """Raised label sector hugging a cylindrical surface. No flat floating
 decal or coincident outer face."""
 start=-math.pi/2-math.radians(angle);end=-math.pi/2+math.radians(angle)
 a=[start+(end-start)*i/16 for i in range(17)]
 pts=[(outer*math.cos(t),outer*math.sin(t)) for t in a]+[(inner*math.cos(t),inner*math.sin(t)) for t in reversed(a)]
 return stock_instance(s,cat,'extrude2d(['+','.join(fmt(q) for q in pts)+'],0,'+f'{height:.6f}'+')',(0,0,z),tag)

def turned_leg(s,cat,p,h,tag='turned_leg',width=1):
 """Same softly turned leg recipe for chairs and counter stools."""
 levels=[(0,0),(.018,0),(.022,h*.045),(.024,h*.14),(.020,h*.25),(.017,h*.70),(.022,h*.84),(.027,h*.91),(.026,h),(0,h)]
 if width!=1:levels=[(r*width,z) for r,z in levels]
 return stock_instance(s,cat,'revolve(['+','.join(fmt(q) for q in levels)+'],segs=16)',p,tag)

def soft_back(s,cat,w,h,depth,p,tag,reverse=False):
 # A shell with a plump, slightly domed back: rings expand from the
 # rear to the soft edge and contract over the front. Rounded corners
 # and gentle crown keep the biscuit silhouette instead of a flat cutout.
 pts=rounded_rect(w,h,min(w,h)*.35,5)
 levels=[]
 for t,scale in [(0,.85),(.14,.96),(.35,1),(.64,.98),(.87,.88),(1,.69)]:
  levels.append('('+f'{depth*t:.6f}'+',['+','.join(fmt((x*scale,y*scale)) for x,y in pts)+'])')
 return stock_instance(s,cat,'loft(['+','.join(levels)+'])',p,tag,(-90 if reverse else 90,0,0))

def flower_shape(r):
 return [(r*(.77+.23*math.cos(5*a))*math.cos(a),r*(.77+.23*math.cos(5*a))*math.sin(a)) for a in [math.tau*i/40 for i in range(40)]]

def leaf(s,cat,p,length,width,tilt,angle,tag='plant_leaf'):
 # One sculpted continuous leaf with an arched tip and raised center ridge.
 # Local geometry is stock: neighboring leaves share it and vary by pose.
 rings=[]
 for t,ww,th,bend in [(0,.18,.30,0),(.12,.51,.65,.0),(.34,.91,1,.045),(.59,1,1,.16),(.80,.85,.79,.27),(.94,.48,.47,.38),(1,.13,.16,.43)]:
  pts=[]
  for i in range(8):
   a=math.tau*i/8;pts.append((width*.5*ww*math.cos(a),-length*.19*bend+width*.24*th*math.sin(a)))
  rings.append('('+f'{length*t:.6f}'+',['+','.join(fmt(q) for q in pts)+'])')
 return stock_instance(s,cat,'loft(['+','.join(rings)+'])',p,tag,(tilt,0,angle))

def stem(s,a,b,r=.009,tag='flower_stem'):
 s.part('leaf-deep','tube(['+fmt(a)+','+fmt(tuple((a[i]+b[i])/2 for i in range(3)))+','+fmt(b)+'],r='+str(r)+')',tag=tag)

def blossom(s,p,r,tilt,angle,cat='petal',detail=True):
 # One rounded flower cookie with soft raised petal edge and a separate
 # domed center. The same loft is reused for other flowers of a size.
 edges=40 if detail else 25
 pts=[(r*(.82+.18*math.cos(5*a))*math.cos(a),r*(.82+.18*math.cos(5*a))*math.sin(a)) for a in [math.tau*i/edges for i in range(edges)]];rings=[]
 levels=[(-.019,.72),(-.014,.91),(-.005,1),(.007,.97),(.016,.80)] if detail else [(-.019,.72),(-.006,1),(.007,.97),(.016,.80)]
 for z,sc in levels:
  rings.append('('+f'{z*r/.085:.6f}'+',['+','.join(fmt((x*sc,y*sc)) for x,y in pts)+'])')
 stock_instance(s,cat,'loft(['+','.join(rings)+'])',p,'flower_corolla',(tilt,0,angle))
 a,t=math.radians(angle),math.radians(tilt);nn=(math.sin(a)*math.sin(t),-math.cos(a)*math.sin(t),math.cos(t))
 c=tuple(p[k]+nn[k]*.012*r/.085 for k in range(3))
 stock_instance(s,'pollen',f'sphere({r*.31:.6f},segs={14 if detail else 10},rings={6 if detail else 5}) | scale(1,1,.47)',c,'flower_center',(tilt,0,angle))
 # A small green calyx finishes the back and visibly joins the stem.
 rear=tuple(p[k]-nn[k]*.014*r/.085 for k in range(3))
 stock_instance(s,'leaf-deep',f'sphere({r*.26:.6f},segs={10 if detail else 8},rings=4) | scale(1,1,.65)',rear,'flower_calyx',(tilt,0,angle))
