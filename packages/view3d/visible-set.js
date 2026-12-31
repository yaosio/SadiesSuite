import {halfExtents} from '../model/index.js?v=0.9.34';

// Conservative orthographic projection of the same canonical world-aligned
// bounds used by collision. Add a world-space margin for smooth panning.
// Include the entire projected sweep toward the floor shadow: an object
// just beyond the screen can cast visible shade into it.
export function visibleToyIds(snapshot,state,frame,{padding=2.5,hidden=[],force=[]}={}){
 const omitted=new Set(hidden??[]),forced=new Set(force??[]);
 if(frame.projection!=='orthographic')return snapshot.pieces.filter(p=>!omitted.has(p.id)||forced.has(p.id)).map(p=>p.id);
 const sx=Math.sin(state.yaw),cx=Math.cos(state.yaw),sp=Math.sin(state.pitch),cp=Math.cos(state.pitch);
 const right=[cx,0,-sx],up=[-sx*sp,cp,-cx*sp],limits=[frame.verticalSpan*frame.aspect/2+padding,frame.verticalSpan/2+padding];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const project=(pos,h,axis)=>{
  const center=dot(pos,axis)-dot(frame.target,axis);
  const radius=Math.abs(axis[0])*h[0]+Math.abs(axis[1])*h[1]+Math.abs(axis[2])*h[2];
  return [center-radius,center+radius];
 };
 const ids=[];
 for(const piece of snapshot.pieces){
  if(forced.has(piece.id)){ids.push(piece.id);continue}
  if(omitted.has(piece.id))continue;
  const h=halfExtents(piece),p=piece.position;
  // Direction of the single directional light from (-7,14,9), fixed.
  const shadow=[p[0]+.5*p[1],0,p[2]-9*p[1]/14],sh=[h[0]+.5*h[1],0,h[2]+9*h[1]/14];
  if([right,up].every((axis,i)=>{
   const a=project(p,h,axis),b=project(shadow,sh,axis);
   return Math.max(a[1],b[1])>=-limits[i]&&Math.min(a[0],b[0])<=limits[i];
  }))ids.push(piece.id);
 }
 return ids;
}
