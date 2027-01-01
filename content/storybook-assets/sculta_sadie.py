"""Reusable Sadie character recipe. Shared body, face and coat; persona = outfit.
Source reference: content/references/sadie-coat-reference.jpg.
The stylized model follows visible markings rather than copying unseen fur.
"""
from sculta_components import fmt,stock_instance,rounded_loft,applique,star_points
SADIE_COAT={'fur-white':(.98,.95,.89),'fur-gray':(.32,.34,.36),'fur-cream':(.88,.72,.53)}
def tube(s,cat,pts,r,tag):
 return s.part(cat,'tube(['+','.join(fmt(q) for q in pts)+f'],r={r:.6f})',tag=tag)
def loft(s,cat,levels,tag,p=(0,0,0),corner=.28,seg=4):
 return stock_instance(s,cat,rounded_loft(levels,corner,seg),p,tag)
def ball(s,cat,p,r,scale=(1,1,1),tag='ball',segs=12,rings=6):
 return stock_instance(s,cat,f'sphere({r},segs={segs},rings={rings}) | scale'+fmt(scale),p,tag)
def sadie_cat(s,jersey="mint-deep"):
 # Small seated mascot, separate from the grandstand. Dough-like forms
 # with a readable face at town scale, ears and soft feet, no thin planes.
 loft(s,jersey,[(0,.25,.25),(.04,.32,.34),(.16,.36,.34),(.29,.28,.28),(.38,.24,.25)],'spectator_jersey',corner=.38,seg=4)
 for x in [-.105,.105]:
  ball(s,'fur-white',(x,-.095,.054),.075,(1,.90,.72),'spectator_foot',14,6)
 for x in [-.221,.221]:
  ball(s,'fur-white',(x,-.027,.239),.071,(1,.82,1.13),'spectator_paw')
  ball(s,'fur-white',(x,-.064,.219),.052,(1,.75,.8),'spectator_paw_tip')
 # Broad cat head with soft cheek/lower jaw. The face looks toward +Z (local -Y).
 loft(s,'fur-white',[(.315,.27,.25),(.36,.375,.325),(.43,.444,.368),(.55,.448,.367),(.67,.410,.34),(.742,.31,.25),(.775,.17,.14)],'spectator_head',corner=.39,seg=5)
 # Shallow embedded color relief follows the white head and shares the
 # toy's fondant finish. The charcoal ear anchors the irregular crown spot.
 ball(s,'fur-gray',(-.043,-.008,.757),.110,(.98,.84,.20),'sadie_crown_patch',16,7)
 ball(s,'fur-cream',(.098,-.171,.504),.043,(1.10,.16,.98),'sadie_cream_cheek',12,6)
 for x in [-.134,.134]:
  # The ear is a plump triangular growth from head, not a sharp pyramid.
  loft(s,'fur-gray' if x<0 else 'fur-white',[(0,.180,.147),(.046,.159,.13),(.109,.090,.076),(.158,.025,.024)],'spectator_ear',(x,.016,.746),.38,3)
  loft(s,'pink',[(0,.117,.038),(.042,.096,.031),(.085,.048,.025),(.11,.016,.012)],'spectator_inner_ear',(x,-.057,.775),.36,3)
  ball(s,'dark',(x*.73,-.184,.553),.039,(.80,.47,1.0),'spectator_eye',12,6)
  ball(s,'white',(x*.73-.011,-.202,.565),.012,(1,.45,1),'spectator_eye_glint',10,4)
  ball(s,'pink',(x*.99,-.168,.480),.031,(1,.40,.68),'spectator_blush',10,5)
 for x in [-.039,.039]:
  ball(s,'fur-white',(x,-.177,.467),.043,(1,.57,.77),'spectator_muzzle',12,6)
 ball(s,'raspberry',(0,-.194,.495),.021,(1,.62,.76),'spectator_nose',10,5)
 # Curved icing smile under the nose; tiny and self-contained.
 tube(s,'cocoa',[(-.040,-.190,.454),(-.020,-.198,.443),(0,-.203,.455),(.020,-.198,.443),(.040,-.190,.454)],.0045,'spectator_smile')
 # Rear tail is tucked close to the back, so the silhouette fits the catalog seat.
 tube(s,'fur-gray',[(.09,.115,.08),(.146,.139,.16),(.151,.141,.24),(.119,.121,.304)],.039,'spectator_tail')
 applique(s,'buttercream',star_points(.052),(0,-.153,.246),.009,'spectator_star',(90,0,0))

