// Shared semantic object recipes: dimensions/parts are local to a support
// plane. Neither room nor furniture-specific code recreates a cup.
export const householdSpecs=Object.freeze({
 cup:Object.freeze({foot:Object.freeze([.16,.16]),height:.18}),
 book:Object.freeze({foot:Object.freeze([.22,.28]),height:.125}),
 lamp:Object.freeze({foot:Object.freeze([.32,.32]),height:.635}),
 desk:Object.freeze({foot:Object.freeze([1.20,.58]),height:.745}),
 chair:Object.freeze({foot:Object.freeze([.42,.46]),height:.84}),
 bookcase:Object.freeze({foot:Object.freeze([.66,.445]),height:1.16})
});
// A finite usable rectangle on a real horizontal supporting part.
// Named slots are a planning convenience, not a collision exception.
const numbers=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const validSurface=(center,foot,allows)=>numbers(center,3)&&numbers(foot,2)&&foot.every(v=>v>0)&&Array.isArray(allows)&&allows.every(k=>Object.hasOwn(householdSpecs,k));
export function householdSurface(center,foot,allows){
 if(!validSurface(center,foot,allows))throw Error('Invalid object support surface.');
 return Object.freeze({center:Object.freeze([...center]),foot:Object.freeze([...foot]),allows:Object.freeze([...allows])});
}
export function assetOnSurface(kind,surface,offset=[0,0]){
 const spec=householdSpecs[kind];
 if(!spec||!surface||!validSurface(surface.center,surface.foot,surface.allows)||!surface.allows.includes(kind)||!numbers(offset,2))return null;
 if(offset.some((n,i)=>Math.abs(n)+spec.foot[i]/2>surface.foot[i]/2+1e-7))return null;
 return [surface.center[0]+offset[0],surface.center[1],surface.center[2]+offset[1]];
}
export function emitHousehold(kind,origin,p,paint,finishes,prefix=''){
 if(!Object.hasOwn(householdSpecs,kind)||!numbers(origin,3))throw Error('Invalid household object placement.');
 const [x,y,z]=origin,{wood,light,hue,metal}=finishes;
 const add=(name,shape,size,dx,dy,dz,finish)=>p(prefix+name,shape,size,x+dx,y+dy,z+dz,finish);
 const surfaces={};
 const surface=(name,dx,dy,dz,foot,allows)=>surfaces[name]=householdSurface([x+dx,y+dy,z+dz],foot,allows);
 switch(kind){
 case 'cup':{
  const cup=add('cup','cylinder',[.16,.18,.16],0,.09,0,hue);
  paint(cup,3,[[240,500],[280,320],[500,240],[720,320],[780,500],[720,700],[500,780],[280,700],[240,500]],'#f7eedb',68);break;
 }
 case 'book':{
  const book=add('book','slab',[.22,.125,.28],0,.0625,0,hue);
  paint(book,3,[[120,160],[900,160],[900,860],[120,860],[120,160]],'#efe3c8',32);
  paint(book,3,[[270,410],[750,410]],'#efe3c8',45);break;
 }
 case 'lamp':
  add('lamp-base','cylinder',[.22,.125,.22],0,.0625,0,wood);
  add('lamp-stem','cylinder',[.125,.25,.125],0,.25,0,metal);
  add('lamp-shade','sphere',[.32,.26,.32],0,.505,0,light);break;
 case 'desk':
  for(const dx of [-.50,.50])add('desk-leg','block',[.14,.62,.49],dx,.31,0,wood);
  add('desk-top','slab',[1.20,.125,.58],0,.6825,0,light);
  surface('top',0,.745,0,[1.20,.58],['cup','book','lamp']);break;
 case 'chair':
  add('chair-base','cylinder',[.28,.35,.28],0,.175,0,wood);
  add('chair-seat','slab',[.42,.125,.40],0,.4125,0,hue);
  add('chair-back','block',[.42,.365,.125],0,.6575,.1675,hue);break;
 case 'bookcase':
  for(const dx of [-.2675,.2675])add('bookcase-side','block',[.125,1.16,.445],dx,.58,0,wood);
  add('bookcase-back','block',[.41,1.16,.125],0,.58,-.16,wood);
  for(const [i,h] of [.0625,.5625,1.0975].entries()){
   add('bookcase-shelf','slab',[.41,.125,.32],0,h,.0625,light);
   // Both books and cups fit this real shelf surface.
   surface('shelf'+i,0,h+.0625,.0625,[.41,.32],['cup','book']);
  }break;
 }
 return Object.freeze(surfaces);
}
