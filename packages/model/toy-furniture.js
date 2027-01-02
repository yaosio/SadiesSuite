import {emitHousehold,assetOnSurface} from './household-objects.js?v=0.17.34';
import {accentSpecs,roomFrame,floorAccentSupported} from './toy-interior.js?v=0.17.34';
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
export function furnitureRecipe(c,entrance,add,paint,cellSize,story,floorHeight,version=1,observe=null){
 const X=c.x*cellSize,Y=c.y*story+floorHeight,Z=c.z*cellSize,{rotation,cos,sin,mirror}=roomFrame(entrance);
 const fabric=fabrics[(c.furnishSeed>>>3)%fabrics.length],anchors=new Map(),finishes={wood:timber,light:ivory,hue:fabric,metal:gold,blue,coral,sage,glaze:{color:'azure',material:'ceramic',tint:'#c1e2e7'}};
 const p=(part,shape,size,x,y,z,finish)=>{
  anchors.set(part,{size,x,y,z});return add(c,'furniture-'+part,shape,size,[X+mirror*x*cos+z*sin,Y+y,Z-mirror*x*sin+z*cos],finish,null,rotation);
 };
 const object=(kind,x,y,z)=>emitHousehold(kind,[x,y,z],p,paint,finishes,'',observe);
 function rug(x,z,w,d){
  const id=p('rug','slab',[w,.125,d],x,.0625,z,fabric);
  paint(id,3,[[100,100],[924,100],[924,924],[100,924],[100,100]],'#f6e6d4',42);
  paint(id,3,[[150,512],[874,512]],'#f6e6d4',27);
 }
 switch(c.furnishSeed%3){
  case 0: {
   // Bedroom: room for the front door, bed + soft mattress + bedding.
   object('bed',-.40,0,-.36);
   object('nightstand',.66,0,-.70);
   object('lamp',.66,.48,-.70);rug(.62,.11,.56,.53);
   break;
  }
  case 1: {
   // Living area: sofa with separate rounded cushions, low table and rug.
   object('sofa',0,0,-.69);
   rug(.05,-.02,1.35,.50);
   object('coffee-table',.25,.125,.10);
   object('book-wide',.25,.57,.10);
   break;
  }
  default: {
   // Kitchen: real cabinetry with painted drawer borders, countertop,
   // sink and a little refrigerator tucked safely beside it.
   const cabinet=object('kitchen-cabinet',-.05,0,-.84);
   if(version>=3){
    for(const [id,offset] of [['counter-basin',[-.15,0]],['counter-faucet',[.07,0]]]){
     const origin=assetOnSurface(id,cabinet.top,offset);if(!origin)throw Error('Fixture does not fit its countertop.');
     emitHousehold(id,origin,p,paint,finishes,'',observe);
    }
   }else{object('sink',-.25,.845,-.84);object('tap',.17,.845,-.84)}
   object('fridge',.76,0,-.23);
   object('kitchen-stool',.67,0,.42);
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
 return anchors;
}

function emitAccent(a,i,base,p,paint){
  const hue=fabrics[a.seed%fabrics.length];
  emitHousehold(a.kind,[a.x,base,a.z],p,paint,{hue,wood:timber,light:ivory,metal:gold,blue,coral,sage},'accent-'+i+'-');
}

// Floor-space accents are anchored to the contiguous storey, not an
// individual doorway or decorative cell. Their world-axis offset is
// preserved when adding rooms or moving the whole building.
export function floorAccentsRecipe(c,cells,add,paint,cellSize,story,floorHeight,space){
 const p=(part,shape,size,x,y,z,finish)=>add(c,'furniture-floor-'+part,shape,size,[c.x*cellSize+x,c.y*story+floorHeight+y,c.z*cellSize+z],finish,null,0);
 for(const [i,a] of (c.accents??[]).entries()){
  if(a.anchor!=='floor-space')continue;
  if(!floorAccentSupported(cells,c,a,space))throw Error('Decoration needs a clear supported floor.');
  emitAccent(a,i,0,p,paint);
 }
}
