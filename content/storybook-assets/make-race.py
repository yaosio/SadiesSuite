"""Strawberry speedway: six independent game-scale, candy-soft race props."""
import sys,math
from pathlib import Path
from sculta_sadie import SADIE_COAT,sadie_cat
from sculta_components import Scene,PALETTE,fmt,stock_instance,round_box,pillow,rounded_loft,rounded_arch,applique,star_points,round_annulus
OUT=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/storybook-race')
OUT.mkdir(parents=True,exist_ok=True)
RACE={**PALETTE,**SADIE_COAT,'biscuit':(.83,.62,.39),'shortbread':(.95,.82,.62),'buttercream':(.99,.94,.82),'strawberry':(.91,.52,.57),'raspberry':(.73,.29,.39),'pistachio':(.65,.78,.58),'mint-deep':(.32,.55,.47),'glaze':(.56,.76,.72),'sky':(.53,.77,.85),'sky-dark':(.24,.44,.52),'softgold':(.85,.64,.33),'cocoa':(.29,.22,.20),'charcoal':(.26,.29,.29),'ginger':(.83,.58,.38),'pink':(.99,.66,.72),'glow':(.99,.77,.32),'green':(.48,.76,.41),'red':(.96,.42,.37),'white':(.99,.97,.90)}
def scene():return Scene(RACE,True,OUT)
def tube(s,cat,pts,r,tag):
 return s.part(cat,'tube(['+','.join(fmt(q) for q in pts)+f'],r={r:.6f})',tag=tag)
def loft(s,cat,levels,tag,p=(0,0,0),corner=.28,seg=4):
 return stock_instance(s,cat,rounded_loft(levels,corner,seg),p,tag)
def ball(s,cat,p,r,scale=(1,1,1),tag='ball',segs=12,rings=6):
 return stock_instance(s,cat,f'sphere({r},segs={segs},rings={rings}) | scale'+fmt(scale),p,tag)
def badge(s,cat,p,r,tag,reverse=False):
 return stock_instance(s,cat,f'cyl({r},.008,segs=20) | bevel(all,.003,segs=1)',p,tag,(90 if not reverse else -90,0,0))

def barrier(s):
 round_box(s,'shortbread',(1.24,.34,.107),(0,0,.0535),.038,3,'barrier_base')
 # Raised icing on the crown, alternating solid candy blocks; no flat decals.
 for i in range(7):
  x=(i-3)*.163;cat='strawberry' if i%2==0 else 'buttercream'
  round_box(s,cat,(.161,.205,.302),(x,0,.248),.046,2,'barrier_segment')
 loft(s,'raspberry',[(.378,1.13,.198),(.388,1.17,.229),(.407,1.17,.229),(.425,1.10,.185)],'barrier_rail_icing',corner=.44,seg=4)
 for x in [-.53,.53]:
  for side in [-1,1]:
   ball(s,'softgold',(x,side*.164,.058),.022,(1,.26,1),'barrier_reflector',10,5)

def spectator(s):sadie_cat(s)

def totem(s):
 s.lathe('shortbread',(0,0,0),[(0,0),(.21,0),(.24,.018),(.25,.055),(.245,.104),(.217,.145),(0,.145)],24,tag='start_base')
 s.lathe('mint-deep',(0,0,.125),[(0,0),(.07,0),(.087,.035),(.065,.137),(.059,.72),(.077,.81),(0,.81)],20,tag='start_post')
 round_box(s,'buttercream',(.397,.285,.711),(0,0,1.285),.083,3,'start_case')
 round_box(s,'mint-deep',(.318,.046,.605),(0,-.139,1.285),.020,2,'start_front')
 for z,cat in [(1.084,'green'),(1.285,'glow'),(1.486,'red')]:
  # Bezels with actual depth: bright candy lens supported inside.
  stock_instance(s,'shortbread','revolve(['+','.join(fmt(q) for q in [(0,0),(.087,0),(.100,.009),(.101,.025),(.092,.045),(.075,.046),(0,.046)])+'],segs=20)',(0,-.151,z),'start_bezel',(90,0,0))
  ball(s,cat,(0,-.193,z),.075,(1,.36,1),'start_lens',18,7)
  ball(s,'white',(-.023,-.217,z+.027),.013,(1,.40,1),'start_glint',10,5)
 round_box(s,'strawberry',(.43,.343,.106),(0,-.010,1.690),.047,3,'start_crown')
 round_box(s,'buttercream',(.31,.284,.037),(0,-.006,1.7615),.015,2,'start_top')
 # Finished rear panel and screws.
 round_box(s,'mint-deep',(.264,.025,.518),(0,.141,1.285),.011,2,'start_rear')
 for z in [1.087,1.48]:
  ball(s,'softgold',(0,.154,z),.016,(1,.40,1),'start_rear_fastener',10,5)

def stand(s):
 round_box(s,'shortbread',(1.55,1.2,.12),(0,0,.06),.045,3,'stand_base')
 # Three independent bleachers with usable, flat-topped broad fondant seats.
 for y,h in [(-.4,.24),(0,.48),(.4,.72)]:
  round_box(s,'biscuit',(1.50,.354 if y>0 else .39,h),(0,y-.008 if y>0 else y,.12+h/2),.052,2,'stand_terrace')
  round_box(s,'buttercream',(1.484,.387,.060),(0,y,.12+h+.025),.026,2,'stand_cream_edge')
  loft(s,'strawberry',[(0,1.36,.30),(.012,1.43,.335),(.042,1.435,.337),(.071,1.4,.324),(.088,1.36,.309)],'stand_seat',(0,y,.12+h+.056),.36,4)
  # A dark recessed-like riser band breaks up the cake layers, both ends.
  for x in [-.748,.748]:
   round_box(s,'shortbread',(.026,.264,.095),(x,y,.12+h-.069),.011,2,'stand_end_cap')
 # Rounded rear decoration and inset panels make orbit views complete.
 round_box(s,'mint-deep',(1.37,.045,.43),(0,.572,.46),.018,2,'stand_rear_panel')
 for x in [-.47,0,.47]:
  applique(s,'buttercream',star_points(.061),(x,.595,.46),.004,'stand_rear_star',(-90,0,0))
 # The rear trim has no structural role and does not exceed the seat height.

def racer(s):
 # Gummy-drop race car, taper the actual body in plan rather than piling
 # boxes on the chassis. Tires and hubs share four independent stock meshes.
 levels=[(.14,.43,.75),(.176,.54,.87),(.224,.62,.954),(.305,.62,.974),(.365,.57,.953),(.411,.48,.854),(.434,.36,.71)]
 loft(s,'strawberry',levels,'racer_body',(0,0,0),.36,5)
 loft(s,'raspberry',[(.127,.42,.70),(.139,.54,.82),(.17,.563,.85),(.181,.52,.79)],'racer_skirt',corner=.33,seg=4)
 # Curved cockpit dome and cream racing ribbon on bonnet. Distinct outside planes.
 loft(s,'buttercream',[(.400,.35,.50),(.424,.38,.515),(.453,.36,.485)],'racer_cockpit_rim',(0,.12,0),.43,5)
 loft(s,'sky',[(.442,.34,.46),(.472,.35,.455),(.542,.275,.344),(.582,.196,.209),(.598,.085,.092)],'racer_canopy',(0,.12,0),.42,5)
 # A fully raised plaque on the bonnet; the strip and 7 are flat relief,
 # not decals buried in a curved surface.
 round_box(s,'buttercream',(.054,.090,.015),(0,-.307,.431),.006,2,'racer_racing_stripe')
 stock_instance(s,'buttercream','cyl(.076,.014,segs=20) | bevel(all,.004,segs=1)',(0,-.220,.435),'racer_number_badge')
 round_box(s,'sky-dark',(.076,.014,.010),(0,-.248,.447),.004,1,'racer_number_top')
 tube(s,'sky-dark',[(.033,-.245,.449),(.004,-.218,.449),(-.024,-.188,.449)],.007,'racer_number')
 # Four rounded rubber donut forms, with flattened tread and convex hubcaps.
 tire='revolve(['+','.join(fmt(q) for q in [(0,0),(.087,0),(.111,.017),(.125,.040),(.125,.159),(.113,.191),(.087,.207),(0,.207)])+'],segs=18)'
 hub='revolve(['+','.join(fmt(q) for q in [(0,0),(.061,0),(.079,.008),(.080,.020),(.058,.032),(0,.035)])+'],segs=16)'
 for y in [-.309,.309]:
  stock_instance(s,'charcoal','cyl(.034,.624,segs=14)',(0,y,.125),'racer_axle',(0,90,0))
 for side in [-1,1]:
  for y in [-.309,.309]:
   stock_instance(s,'charcoal',tire,(side*.286,y,.125),'racer_tire',(0,side*90,0))
   stock_instance(s,'shortbread',hub,(side*.477,y,.125),'racer_hub',(0,side*90,0))
   stock_instance(s,'raspberry','sphere(.027,segs=10,rings=5) | scale(.44,1,1)',(side*.510,y,.125),'racer_hub_button')
 # Rear spoiler, brake lights, and twin soft front lamps, wholly attached.
 for x in [-.185,.185]:
  round_box(s,'buttercream',(.040,.098,.120),(x,.329,.426),.017,2,'racer_spoiler_post')
 round_box(s,'strawberry',(.49,.142,.075),(0,.337,.486),.031,3,'racer_spoiler')
 for x in [-.187,.187]:
  ball(s,'glow',(x,-.449,.296),.039,(1,.53,.77),'racer_headlamp',12,6)
  ball(s,'raspberry',(x,.451,.268),.033,(1,.58,.79),'racer_tail_lamp',12,6)

def kiosk(s):
 round_box(s,'shortbread',(.99,.87,.12),(0,0,.06),.045,3,'kiosk_base')
 # A solid lower counter, open front ticket window and a proper rear wall.
 round_box(s,'glaze',(.85,.70,.510),(0,0,.371),.045,3,'kiosk_lower')
 round_box(s,'buttercream',(.91,.74,.069),(0,0,.636),.027,2,'kiosk_waist_icing')
 for x in [-.37,.37]:
  round_box(s,'mint-deep',(.113,.679,.585),(x,0,.946),.039,3,'kiosk_side')
 round_box(s,'mint-deep',(.67,.114,.585),(0,.285,.946),.038,2,'kiosk_back')
 # Front opening remains clear above the actual counter.
 round_box(s,'shortbread',(.69,.279,.093),(0,-.405,.661),.036,3,'kiosk_counter')
 for x in [-.31,.31]:
  round_box(s,'buttercream',(.062,.062,.528),(x,-.344,.947),.026,2,'kiosk_window_column')
 round_box(s,'buttercream',(.677,.071,.069),(0,-.344,1.217),.026,2,'kiosk_window_header')
 # Inside ticket drawer visible through aperture, never protrudes into window.
 round_box(s,'biscuit',(.35,.22,.10),(0,.10,.720),.026,2,'kiosk_drawer')
 # Striped scalloped canopy with shared stock icing beads on its front.
 loft(s,'buttercream',[(1.242,.88,.739),(1.266,1.03,.925),(1.309,1.046,.96),(1.333,1.02,.94)],'kiosk_eave',corner=.27,seg=4)
 loft(s,'raspberry',[(1.325,1.03,.946),(1.352,1.03,.944),(1.392,.978,.90)],'kiosk_frieze',corner=.27,seg=4)
 for i in range(6):
  ball(s,'buttercream',((i-2.5)*.143,-.449,1.349),.054,(1,.52,.8),'kiosk_icing_scallop',12,6)
 loft(s,'strawberry',[(1.386,.978,.90),(1.469,.813,.663),(1.54,.59,.44),(1.606,.35,.186),(1.629,.245,.116)],'kiosk_roof',corner=.31,seg=5)
 round_box(s,'buttercream',(.292,.100,.046),(0,0,1.643),.019,3,'kiosk_ridge')
 # Ticket-shaped badge on front fascia: gold with raspberry pip.
 round_box(s,'shortbread',(.29,.042,.13),(0,-.465,1.405),.019,2,'kiosk_ticket_sign')
 applique(s,'raspberry',star_points(.044),(0,-.488,1.407),.005,'kiosk_ticket_star',(90,0,0))
 for side in [-1,1]:
  stock_instance(s,'shortbread','cyl(.094,.012,segs=16)',(side*.426,0,.41),'kiosk_side_medallion',(0,side*90,0))
  applique(s,'raspberry',star_points(.055),(side*.433,0,.41),.006,'kiosk_side_star',(0,side*90,0))
 # Finished rear door, inset pillowy surface and tactile brass knob.
 rounded_arch(s,'buttercream',.39,.78,.028,(0,.369,.133),'kiosk_back_door',.010)
 # rounded_arch extrudes toward -Y; position so the relief remains visible on the rear.
 round_box(s,'glaze',(.295,.030,.50),(0,.379,.448),.013,2,'kiosk_door_inset')
 ball(s,'softgold',(.115,.404,.48),.026,(1,.68,1),'kiosk_door_knob',12,6)

for name,fn in [('race-barrier',barrier),('race-spectator',spectator),('race-start-totem',totem),('spectator-stand',stand),('storybook-racer',racer),('ticket-kiosk',kiosk)]:
 s=scene();fn(s);s.write(name)
