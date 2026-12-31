// Miniature furniture compositions. A room's entrance determines which way
// the furnishings face. All pieces fit within its real hollow cell and leave
// the doorway zone clear; the ordinary model still checks every solid.
const timber={color:'wood',material:'timber',tint:'#b79067'},
 ivory={color:'cream',material:'paint',tint:'#f5e6ce'},
 blue={color:'azure',material:'paint',tint:'#8abfca'},
 coral={color:'coral',material:'paint',tint:'#d99b8e'},
 sage={color:'sage',material:'paint',tint:'#a7bd92'},
 plum={color:'plum',material:'paint',tint:'#b9a0c4'},
 gold={color:'ochre',material:'paint',tint:'#e6c17b'};
const fabrics=[sage,blue,coral,plum,gold];
export function furnitureRecipe(c,entrance,add,paint,cellSize,story,floorHeight){
 const X=c.x*cellSize,Y=c.y*story+floorHeight,Z=c.z*cellSize,rotation=entrance?.axis===0?(entrance.sign===1?1:3):entrance?.sign===-1?2:0;
 const cos=[1,0,-1,0][rotation],sin=[0,1,0,-1][rotation];
 const fabric=fabrics[(c.furnishSeed>>>3)%fabrics.length],mirror=rotation===1||rotation===2?-1:1;
 const p=(part,shape,size,x,y,z,finish)=>add(c,'furniture-'+part,shape,size,[X+mirror*x*cos+z*sin,Y+y,Z-mirror*x*sin+z*cos],finish,null,rotation);
 function lamp(x,z,baseY){
  p('lamp-base','cylinder',[.22,.125,.22],x,baseY+.0625,z,timber);
  p('lamp-stem','cylinder',[.125,.25,.125],x,baseY+.25,z,gold);
  p('lamp-shade','sphere',[.32,.26,.32],x,baseY+.505,z,ivory);
 }
 function rug(x,z,w,d){
  const id=p('rug','slab',[w,.125,d],x,.0625,z,fabric);
  paint(id,3,[[100,100],[924,100],[924,924],[100,924],[100,100]],'#f6e6d4',42);
  paint(id,3,[[150,512],[874,512]],'#f6e6d4',27);
 }
 switch(c.furnishSeed%3){
  case 0: {
   // Bedroom: room for the front door, bed + soft mattress + bedding.
   p('bed-frame','block',[.87,.22,1.20],-.40,.11,-.36,timber);
   p('mattress','slab',[.84,.18,1.17],-.40,.31,-.36,ivory);
   p('blanket','slab',[.84,.125,.70],-.40,.4625,-.15,fabric);
   p('pillow','slab',[.62,.125,.25],-.40,.4625,-.76,ivory);
   p('headboard','block',[.87,.42,.125],-.40,.43,-1.0275,timber);
   p('nightstand','block',[.39,.48,.39],.66,.24,-.70,timber);
   lamp(.66,-.70,.48);rug(.62,.11,.56,.53);
   break;
  }
  case 1: {
   // Living area: sofa with separate rounded cushions, low table and rug.
   p('sofa-base','block',[1.3,.33,.6],0,.165,-.69,fabric);
   p('sofa-seat','slab',[1.04,.125,.43],0,.3925,-.57,ivory);
   p('sofa-back','block',[1.3,.5,.18],0,.58,-.90,fabric);
   for(const x of [-.585,.585])p('sofa-arm','block',[.13,.32,.43],x,.49,-.57,fabric);
   rug(.05,-.02,1.35,.50);
   p('table','cylinder',[.58,.32,.58],.25,.285,.10,timber);
   p('table-top','slab',[.65,.125,.65],.25,.5075,.10,ivory);
   p('book','slab',[.26,.125,.31],.25,.6325,.10,coral);
   break;
  }
  default: {
   // Kitchen: real cabinetry with painted drawer borders, countertop,
   // sink and a little refrigerator tucked safely beside it.
   const cab=p('cabinet','block',[1.32,.72,.46],-.05,.36,-.84,timber);
   paint(cab,5,[[60,110],[964,110],[964,910],[60,910],[60,110]],'#e9d9bf',35);
   paint(cab,5,[[512,110],[512,910]],'#e9d9bf',30);
   paint(cab,5,[[350,520],[430,520]],'#463b33',30);
   paint(cab,5,[[594,520],[674,520]],'#463b33',30);
   p('counter','slab',[1.36,.125,.48],-.05,.7825,-.84,ivory);
   p('sink','slab',[.39,.125,.3],-.25,.9075,-.84,blue);
   p('tap','cylinder',[.125,.24,.125],.17,.965,-.84,gold);
   const fridge=p('fridge','block',[.46,1.25,.49],.76,.625,-.23,ivory);
   paint(fridge,5,[[50,725],[974,725]],'#9c8b78',38);
   paint(fridge,5,[[725,400],[725,650]],'#9c8b78',65);
   p('stool','cylinder',[.32,.32,.32],.67,.16,.42,timber);
   p('stool-seat','slab',[.39,.125,.39],.67,.3825,.42,fabric);
  }
 }
}
