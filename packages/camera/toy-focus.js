// Camera-only room reveal. The ground target is a deliberate selection
// anchor, even if several floors project over it. No model mutation.
export function centralRoom(cells,view,previous=null,{cellSize=2.5,story=2,enter=3.15,exit=2.6}={}){
 if(view.zoom<(previous?exit:enter))return null;
 const [x,z]=view.target,level=view.targetHeight??0,s=Math.sin(view.yaw),c=Math.cos(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch);
 const ground=c=>Math.hypot(c.x*cellSize-x,c.z*cellSize-z);
 const projection=p=>{const dx=p.x*cellSize-x,dz=p.z*cellSize-z,dy=p.y*story+.8-level;return Math.hypot(dx*c-dz*s,-dx*s*sp+dy*cp-dz*c*sp)};
 const levelDistance=c=>Math.abs(c.y*story-level),rooms=cells.filter(c=>!c.kind);
 // A center anchor directly inside a ground footprint gets priority, even
 // if that small house is obscured by its taller neighbors.
 const direct=rooms.filter(c=>ground(c)<=cellSize*.57&&projection(c)<=cellSize*.75).sort((a,b)=>ground(a)-ground(b)||levelDistance(a)-levelDistance(b)||a.y-b.y||a.x-b.x||a.z-b.z);
 const projected=rooms.filter(c=>projection(c)<=cellSize*.82).sort((a,b)=>projection(a)-projection(b)||ground(a)-ground(b)||levelDistance(a)-levelDistance(b)||a.y-b.y);
 const candidates=direct.length?direct:projected,best=candidates[0];if(!best)return null;
 const last=previous&&candidates.find(c=>c.x===previous.x&&c.y===previous.y&&c.z===previous.z);
 if(last){if(direct.length&&ground(last)<=ground(best)+.18&&levelDistance(last)<=levelDistance(best)+.5)return last;if(!direct.length&&projection(last)<=projection(best)+.18)return last}
 return best;
}
// Orthographic broad-phase in screen right/up and camera-facing depth.
// Ignore unrelated objects unless their bounds intersect the selected room's
// actual viewing window and are in front of its center.
export function foregroundOccluders(pieces,owners,focus,view,halfExtents,{cellSize=2.5,story=2,protectedCells=null}={}){
 if(!focus)return [];
 const center=[focus.x*cellSize,focus.y*story+.8,focus.z*cellSize],s=Math.sin(view.yaw),c=Math.cos(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch);
 const right=[c,0,-s],up=[-s*sp,cp,-c*sp],depth=[s*cp,sp,c*cp],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const local=(p,axis)=>dot(p.position,axis)-dot(center,axis);
 const range=(h,axis)=>Math.abs(axis[0])*h[0]+Math.abs(axis[1])*h[1]+Math.abs(axis[2])*h[2];
 const ids=[];
 for(const p of pieces){
  const o=owners[p.id];if(!o||o.kind)continue;
  if(o.x===focus.x&&o.z===focus.z&&o.y===focus.y||protectedCells?.has([o.x,o.y,o.z].join(',')))continue;
  const h=halfExtents(p);
  if(local(p,depth)+range(h,depth)<.1)continue;
  if(Math.abs(local(p,right))<=range(h,right)+.65&&Math.abs(local(p,up))<=range(h,up)+.7)ids.push(p.id);
 }
 return ids;
}

// Fit the entire connected floor at the current isometric angle; small
// rooms retain the normal close-up scale, long rooms can be viewed whole.
export function floorFrame(rooms,view,aspect,{cellSize=2.5,story=2}={}){
 if(!rooms.length)return null;
 const xs=rooms.map(c=>c.x*cellSize),zs=rooms.map(c=>c.z*cellSize),x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2,height=rooms[0].y*story+.8;
 const yaw=view.yaw,pitch=view.pitch,s=Math.sin(yaw),c=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
 let w=0,h=0;for(const room of rooms)for(const dx of [-cellSize/2,cellSize/2])for(const dz of [-cellSize/2,cellSize/2])for(const dy of [-.8,story-.8]){const a=room.x*cellSize+dx-x,b=room.z*cellSize+dz-z;w=Math.max(w,Math.abs(a*c-b*s));h=Math.max(h,Math.abs(-a*s*sp+dy*cp-b*c*sp))}
 const need=Math.max((2*w+.8)/aspect,2*h+1.0),zoom=Math.max(.15,Math.min(2.7,13*Math.max(1,1.05/aspect)/need));
 return {x,z,height,zoom};
}
