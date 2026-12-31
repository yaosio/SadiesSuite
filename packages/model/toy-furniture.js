import {accentSpecs,roomFrame,floorAccentSupported} from './toy-interior.js?v=0.9.16';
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
 const X=c.x*cellSize,Y=c.y*story+floorHeight,Z=c.z*cellSize,{rotation,cos,sin,mirror}=roomFrame(entrance);
 const fabric=fabrics[(c.furnishSeed>>>3)%fabrics.length],anchors=new Map();
 const p=(part,shape,size,x,y,z,finish)=>{
  anchors.set(part,{size,x,y,z});return add(c,'furniture-'+part,shape,size,[X+mirror*x*cos+z*sin,Y+y,Z-mirror*x*sin+z*cos],finish,null,rotation);
 };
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
 for(const [i,a] of (c.accents??[]).entries()){
  if(a.anchor==='floor-space')continue;
  const spec=accentSpecs[a.kind],parent=a.anchor==='floor'?{size:[2.18,.16,2.18],x:0,y:-.08,z:0}:anchors.get(a.anchor);
  if(!parent)throw Error('This decoration needs its original furniture.');
  const [hx,hz]=spec.foot.map(n=>n/2),base=parent.y+parent.size[1]/2;
  if(Math.abs(a.x-parent.x)+hx>parent.size[0]/2+1e-6||Math.abs(a.z-parent.z)+hz>parent.size[2]/2+1e-6)throw Error('Decoration does not fit on its support.');
  if(a.anchor==='floor'&&entrance&&a.x+hx>-.45&&a.x-hx<.45&&a.z+hz>.40)throw Error('Leave a clear doorway.');
  emitAccent(a,i,base,p,paint);
 }

}

function emitAccent(a,i,base,p,paint){
  const accent=(name,shape,size,y,finish)=>p('accent-'+i+'-'+name,shape,size,a.x,base+y,a.z,finish),hue=fabrics[a.seed%fabrics.length];
  if(a.kind==='plant'){
   accent('pot','cylinder',[.26,.22,.26],.11,coral);
   accent('leaves','sphere',[.34,.28,.34],.36,sage);
  }else if(a.kind==='stool'){
   accent('leg','cylinder',[.25,.28,.25],.14,timber);
   accent('seat','slab',[.38,.125,.38],.3425,hue);
  }else if(a.kind==='cup'){
   const mug=accent('cup','cylinder',[.16,.18,.16],.09,hue);
   paint(mug,3,[[240,500],[280,320],[500,240],[720,320],[780,500],[720,700],[500,780],[280,700],[240,500]],'#f7eedb',68);
  }else if(a.kind==='book'){
   const book=accent('book','slab',[.22,.125,.28],.0625,hue);
   paint(book,3,[[120,160],[900,160],[900,860],[120,860],[120,160]],'#efe3c8',32);
   paint(book,3,[[270,410],[750,410]],'#efe3c8',45);
  }else if(a.kind==='cushion')accent('cushion','block',[.28,.15,.25],.075,hue);
}

// Floor-space accents are anchored to the contiguous storey, not an
// individual doorway or decorative cell. Their world-axis offset is
// preserved when adding rooms or moving the whole building.
export function floorAccentsRecipe(c,cells,add,paint,cellSize,story,floorHeight){
 const p=(part,shape,size,x,y,z,finish)=>add(c,'furniture-floor-'+part,shape,size,[c.x*cellSize+x,c.y*story+floorHeight+y,c.z*cellSize+z],finish,null,0);
 for(const [i,a] of (c.accents??[]).entries()){
  if(a.anchor!=='floor-space')continue;
  if(!floorAccentSupported(cells,c,a))throw Error('Decoration needs a clear supported floor.');
  emitAccent(a,i,0,p,paint);
 }
}
