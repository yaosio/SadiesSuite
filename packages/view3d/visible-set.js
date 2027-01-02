import {halfExtents} from '../model/index.js?v=0.17.31';

// Conservative orthographic projection of the same canonical world-aligned
// bounds used by collision. Add a world-space margin for smooth panning.
// Include the entire projected sweep toward the floor shadow: an object
// just beyond the screen can cast visible shade into it.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// One angle record per immutable pieces array. Pan, zoom, viewport resizing
// and cutaway changes leave the projected world centers/radii unchanged.
// Mutable external snapshots still recompute; no stale geometry can leak.
const projectionCache=new WeakMap();
function projectionRecord(pieces,yaw,pitch){
 const prior=projectionCache.get(pieces);
 if(prior&&prior.yaw===yaw&&prior.pitch===pitch)return prior;
 const sx=Math.sin(yaw),cx=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
 const axes=[[cx,0,-sx],[-sx*sp,cp,-cx*sp]],bounds=new Float64Array(pieces.length*8);
 const radius=(h,axis)=>Math.abs(axis[0])*h[0]+Math.abs(axis[1])*h[1]+Math.abs(axis[2])*h[2];
 for(let i=0;i<pieces.length;i++){
  const piece=pieces[i],h=halfExtents(piece),p=piece.position;
  // Direction of the single directional light from (-7,14,9), fixed.
  const shadow=[p[0]+.5*p[1],0,p[2]-9*p[1]/14],sh=[h[0]+.5*h[1],0,h[2]+9*h[1]/14];
  for(let a=0;a<2;a++){
   const axis=axes[a],j=8*i+4*a;
   bounds[j]=dot(p,axis);bounds[j+1]=radius(h,axis);
   bounds[j+2]=dot(shadow,axis);bounds[j+3]=radius(sh,axis);
  }
 }
 const record={yaw,pitch,axes,bounds};
 if(Object.isFrozen(pieces)&&pieces.every(p=>Object.isFrozen(p)&&Object.isFrozen(p.position)&&Object.isFrozen(p.size)))projectionCache.set(pieces,record);
 return record;
}
export function visibleToyIds(snapshot,state,frame,{padding=2.5,hidden=[],force=[]}={}){
 const omitted=new Set(hidden??[]),forced=new Set(force??[]),pieces=snapshot.pieces;
 if(frame.projection!=='orthographic')return pieces.filter(p=>!omitted.has(p.id)||forced.has(p.id)).map(p=>p.id);
 const {axes,bounds}=projectionRecord(pieces,state.yaw,state.pitch),targets=axes.map(a=>dot(frame.target,a)),limits=[frame.verticalSpan*frame.aspect/2+padding,frame.verticalSpan/2+padding];
 const ids=[];
 for(let i=0;i<pieces.length;i++){
  const id=pieces[i].id;if(forced.has(id)){ids.push(id);continue}if(omitted.has(id))continue;
  let on=true;
  for(let a=0;a<2;a++){
   const j=8*i+4*a,c=bounds[j]-targets[a],s=bounds[j+2]-targets[a],r=bounds[j+1],sr=bounds[j+3];
   // Keep arithmetic order identical to the original conservative test.
   if(!(Math.max(c+r,s+sr)>=-limits[a]&&Math.min(c-r,s-sr)<=limits[a])){on=false;break}
  }
  if(on)ids.push(id);
 }
 return ids;
}
