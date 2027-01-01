import math,sys
from collections import defaultdict
passn=int(sys.argv[1])
s=[]
def out(l):s.append(l)
def pos(v):return '('+','.join(f'{x:.5f}' for x in v)+')'
def material(name,col,alpha=1):return f' | mat("{name}",color={pos(col)},roughness=0.68,alpha={alpha})'
colors={
'limestone':(.84,.78,.64),'stone':(.62,.61,.50),'mortar':(.7,.65,.54),
'frame':(.22,.42,.34),'frameLight':(.40,.62,.48),'brass':(.78,.59,.28),
'glass':(.74,.93,.89),'floor':(.72,.59,.40),'tile2':(.84,.69,.48),
'wood':(.47,.32,.20),'pot':(.79,.42,.27),'pot2':(.83,.63,.38),'soil':(.24,.19,.12),
'leaf':(.25,.48,.26),'leaf2':(.43,.64,.31),'flower':(.94,.72,.30),'pink':(.94,.43,.47),'white':(.96,.93,.81)}
count=defaultdict(int)
def shape(category, expr, alpha=1):
    count[category]+=1
    out(f'{category}_{count[category]:03d} = {expr}'+material(category,colors[category],alpha))
def box(cat,d,c,rot=None,bev=None,alpha=1):
    # bevel before rotation, all transforms local
    e=f'box{pos(d)}'
    if bev:e+= f' | bevel(vertical,{bev},segs=2)'
    if rot:e+=f' | rot{pos(rot)}'
    e+=f' | move{pos(c)}'
    shape(cat,e,alpha)
def batch(cat,d,coords,alpha=1):
    if coords:shape(cat,'box('+','.join(str(x) for x in d)+',at=['+','.join(map(pos,coords))+'])',alpha)
def ball(cat,c,r=.12,scale=(1,1,1),seg=10,rot=None):
    e=f'sphere({r},segs={seg},rings=6) | scale{pos(scale)}'
    if rot:e+=f' | rot{pos(rot)}'
    shape(cat,e+f' | move{pos(c)}')
def tube(cat,points,r=.025):
    shape(cat,f'tube([{",".join(map(pos,points))}],r={r})')
def beam(cat,a,b,w=.07,t=None):
    v=[b[k]-a[k] for k in range(3)]; L=math.sqrt(sum(x*x for x in v));c=tuple((a[k]+b[k])/2 for k in range(3))
    # native length along z, yaw and pitch via two ops; vector from z
    pitch=math.degrees(math.acos(v[2]/L));yaw=math.degrees(math.atan2(v[1],v[0]))
    e=f'box({w},{t or w},{L}) | rot(0,{pitch},0) | rot(0,0,{yaw}) | move{pos(c)}'
    shape(cat,e)
out('# Victorian greenhouse. Sculta v0.6 native Z-up, dimensions in meters.')
out('units("m")')
# Raised low plinth with floor
box('stone',(4.45,6.60,.12),(0,-.325,.06),bev=.12)
box('limestone',(4.2,6.35,.18),(0,-.325,.21),bev=.10)
box('stone',(3.86,5.35,.09),(0,0,.345),bev=.06)
X,Y,E,R=1.82,2.52,2.55,3.65
B=.39; sill=.87
# low masonry walls open entrance.
for x in [-X,X]:box('limestone',(.21,5.12,.45),(x,0,B+.225),bev=.03)
for y in [-Y,Y]:
    for x in [-1.24,1.24] if y<0 else [0]:
        box('limestone',(1.16 if y<0 else 3.68,.21,.45),(x,y,B+.225),bev=.028)
# entry stone step
box('limestone',(1.3,.53,.16),(0,-3.68,.08),bev=.07)
box('stone',(1.17,.34,.15),(0,-3.47,.225),bev=.05)
# pavers
for i in range(10):
    for j in range(6):
        box('floor' if (i+j)%2==0 else 'tile2',(.57,.47,.035),((j-2.5)*.60,(i-4.5)*.50,.40))
# wall glass and detailed frames
for x in [-X,X]:
    box('glass',(.024,4.96,E-sill),(x,0,(E+sill)/2),alpha=.23)
    for z in [sill,1.65,E]:box('frame',(0.10,5.18,.08),(x,0,z),bev=.012)
    for j in range(7):
        y=-Y+j*2*Y/6
        box('frame',(.11,.085,E-sill),(x,y,(sill+E)/2),bev=.012)
for y in [-Y,Y]:
    for x in [-1.25,1.25] if y<0 else [0]:
        w=1.15 if y<0 else 3.60
        box('glass',(w,.028,E-sill),(x,y,(E+sill)/2),alpha=.23)
        for z in [sill,1.65,E]:box('frame',(w+.08,.10,.075),(x,y,z))
    for x in ([-X,-1.24,-.66,.66,1.24,X] if y<0 else [-X,-.91,0,.91,X]):
        box('frame',(.08,.105,E-sill),(x,y,(sill+E)/2),bev=.012)
    # triangulated pane in both gables, made as real closed extrusion, rotate local XY plane into XZ
    e=f'extrude2d([(-{X},0),({X},0),(0,{R-E})],0,0.025) | rot(90,0,0) | move(0,{y}, {E})'
    shape('glass',e,.22)
    for fx in [-.91,0,.91]:
        ztop=R-abs(fx)/X*(R-E)
        box('frame',(.07,.105,ztop-E),(fx,y,(ztop+E)/2))
    for x in [-1,1]:beam('frame',(0,y,R),(x*X,y,E),.095)
# roof panes + glazing rafters.
ang=math.degrees(math.atan2(R-E,X)); sl=math.hypot(R-E,X)
for sign in [-1,1]:
    box('glass',(sl,5.17,.022),(sign*X/2,0,(E+R)/2),rot=(0,sign*ang,0),alpha=.22)
    for j in range(7):
        yy=-Y+j*2*Y/6
        beam('frame',(0,yy,R+.025),(sign*X,yy,E+.025),.078)
    for f in [.33,.66]:
        box('frame',(.052,5.18,.067),(sign*X*f,0,R-(R-E)*f+.03),rot=(0,sign*ang,0))
    box('frameLight',(.15,5.30,.12),(sign*X,0,E+.05),bev=.02)
box('frameLight',(.13,5.30,.14),(0,0,R+.04),bev=.025)
# door frame with arched transom; open middle actual entrance
for x in [-.66,.66]:box('frameLight',(.13,.15,2.10),(x,-Y,1.43),bev=.018)
box('frameLight',(1.42,.15,.105),(0,-Y,2.43),bev=.015)
# door swung open 25 degrees, built as independent rotated assembly (basic straight door)
def doorpt(x,z,dd=0):
    th=math.radians(32);return(-.61+x*math.cos(th)+dd*math.sin(th),-Y-x*math.sin(th)+dd*math.cos(th),z)
for x in [0,1.17]:box('frameLight',(.074,.10,1.91),doorpt(x,1.42),rot=(0,0,-32),bev=.012)
for z in [.475,1.13,2.36]:box('frameLight',(1.17,.10,.08),doorpt(.585,z),rot=(0,0,-32))
box('glass',(1.1,.025,1.80),doorpt(.585,1.42),rot=(0,0,-32),alpha=.24)
ball('brass',doorpt(1.09,1.37,-.08),.063)
# potting benches. 
for x in [-1.20,1.20]:
    box('wood',(.58,3.64,.105),(x,.15,1.09),bev=.025)
    box('wood',(.53,3.64,.065),(x,.15,.68),bev=.02)
    for y in [-1.54,1.84]:
        for dx in [-.21,.21]:box('frame',(.07,.07,.68),(x+dx,y,.73))
# actual terracotta pots, solid base and hollow lip via lathe; soil and planted foliage.
def pot(x,y,z,r,kind):
    h=r*1.50
    points=[(r*.58,0),(r*.69,h*.10),(r*.90,h*.82),(r*1.02,h*.86),(r*1.02,h),(r*.83,h),(r*.81,h*.84),(r*.60,h*.16),(r*.10,h*.16),(r*.10,.035),(r*.58,0)]
    shape('pot' if kind!=2 else 'pot2','revolve(['+','.join(pos(v) for v in points)+'],segs=18) | move'+pos((x,y,z)))
    shape('soil',f'cyl({r*.79},{.027},segs=16) | move'+pos((x,y,z+h*.85)))
    zz=z+h*.85
    for k in range(5 if passn>=2 else 3):
        a=k*math.tau/(5 if passn>=2 else 3) + kind*.7
        dx,dy=math.cos(a),math.sin(a)
        stem=[(x,y,zz),(x+dx*r*.43,y+dy*r*.43,zz+r*.66),(x+dx*r*.96,y+dy*r*.96,zz+r*1.35)]
        tube('leaf',stem,max(.011,r*.063))
        ball('leaf2' if k%2 else 'leaf',(x+dx*r*.75,y+dy*r*.75,zz+r*.87),r*.36,(1.85,.70,.32),rot=(0,-30,math.degrees(a)))
        ball('leaf',(x+dx*r*.39,y+dy*r*.39,zz+r*.51),r*.32,(1.7,.70,.32),rot=(0,-28,math.degrees(a+1.1)))
        if kind==1 or (kind==2 and k%2==0):
            cc=(x+dx*r*.95,y+dy*r*.95,zz+r*1.38)
            for k2 in range(5):
                b=k2*math.tau/5
                ball('pink' if kind==1 else 'white',(cc[0]+r*.27*math.cos(b),cc[1]+r*.27*math.sin(b),cc[2]),r*.16,(1.48,.74,.35),seg=8,rot=(0,0,math.degrees(b)))
            ball('flower',(cc[0],cc[1],cc[2]+r*.06),r*.14,(1,1,.58),seg=8)
for i,(x,y,r,k) in enumerate([(-1.2,-1.02,.20,1),(-1.20,-.26,.18,0),(-1.2,.48,.23,2),(-1.2,1.19,.18,0),(1.2,-1.00,.21,0),(1.2,-.20,.18,2),(1.2,.56,.2,1),(1.2,1.29,.21,0)]):pot(x,y,1.145,r,k)
# show Victorian character via iron finials, decorative crest and ornamental braces.
if passn>=2:
    for y in [-Y,Y]:
        # fanlight pattern around doorway, shallow curls
        for side in [-1,1]:
            # curved iron elbow braces under the roof
            pts=[(side*(.38+.88*t/12),y-.018,E+.05+.43*math.sin(math.pi*t/12)) for t in range(13)]
            tube('frameLight',pts,.029)
        for side in [-1,1]:
            for yy in [-1.84,1.84]:
                pts=[(side*X,yy+t*.38/12,E-.43+.40*math.sin(math.pi/2*t/12)) for t in range(13)]
                tube('frameLight',pts,.026)
    for j in range(9):
        yy=-2.5+j*.625
        shape('frameLight',f'cone(.085,.025,.23,segs=12) | move(0,{yy},{R+.18})')
        ball('brass',(0,yy,R+.31),.052,seg=10)
    # floral centerpieces in two exterior planters
    for x in [-1.40,1.40]:pot(x,-3.07,.30,.19,1 if x<0 else 2)
    # decorative foundation courses
    for x in [-X-.108,X+.108]:
        for j in range(9):
            y=-2.35+j*.59
            box('mortar',(.013,.50,.024),(x,y,.56))
    box('wood',(.54,.28,.07),(0,2.16,.47),bev=.03)
    # small watering can with actual spout/handle
    shape('brass','cyl(.12,.22,segs=16) | move(1.16,1.78,1.26)')
    tube('brass',[(1.05,1.78,1.26),(.91,1.78,1.34),(.87,1.78,1.53)],.028)
    tube('brass',[(1.26,1.78,1.22),(1.39,1.78,1.27),(1.43,1.78,1.39),(1.27,1.78,1.40)],.026)
if passn>=3:
    # more refined cornice, rich inset sill and base rails
    for sign in [-1,1]:
        box('frameLight',(.145,5.27,.047),(sign*X,0,sill+.035),bev=.012)
        for y in [-Y,Y]:
            box('frameLight',(1.13,.13,.045),(1.25*sign,y,sill+.035),bev=.012)
    # miniature label slate and drawer handles, visible through door
    for x in [-1.2,1.2]:
        for y in [-1.23,.54,1.43]:
            box('wood',(.20,.10,.04),(x,y,1.18))
            box('limestone',(.12,.07,.045),(x,y,1.202),rot=(24,0,0))
if passn>=4:
    # A tall fern at the rear, lush and recognizably different from the porch flowers.
    x,y,z=0,1.92,.43
    shape('pot2','revolve([(0,0),(.29,0),(.32,.10),(.39,.43),(.43,.46),(.43,.52),(.35,.52),(.34,.45),(.28,.10),(0,.10)],segs=24) | move'+pos((x,y,z)))
    shape('soil','cyl(.338,.025,segs=24) | move'+pos((x,y,z+.46)))
    for i in range(9):
        a=i*math.tau/9
        length=.60+.18*math.sin(i*3.1)
        pts=[]
        for j in range(9):
            t=j/8
            pts.append((x+math.cos(a)*length*t,y+math.sin(a)*length*t,z+.47+length*(1.55*t-1.1*t*t)))
        tube('leaf',pts,.015)
        for j in range(1,8):
            t=j/8; c=pts[j]
            for sign in [-1,1]:
                ang=a+sign*1.10
                l=(.19*(1-t)+.045)
                ball('leaf2' if j%3 else 'leaf',(c[0]+math.cos(ang)*l*.42,c[1]+math.sin(ang)*l*.42,c[2]+.02),l*.50,(1.3,.39,.15),seg=8,rot=(0,-15,math.degrees(ang)))

out('assert grounded(stone_001, 0)')
if passn>=2:
    out('assert clearance(pot_007, limestone_004) > 0.15')
    out('assert clearance(pot2_003, limestone_005) > 0.15')
    out('assert grounded(pot_007, z=0.30)')
    out('assert grounded(pot2_003, z=0.30)')
open(f'greenhouse-{passn}.sculta','w').write('\n'.join(s)+'\n')
print(len(s),'commands')
