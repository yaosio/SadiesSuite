// Camera-only room reveal. The ground target is a deliberate selection
// anchor, even if several floors project over it. No model mutation.
export function centralRoom(cells,view,previous=null,{cellSize=2.5,story=2,enter=3.15,exit=2.6}={}){
 if(view.zoom<(previous?exit:enter))return null;
 const [x,z]=view.target,level=view.targetHeight??0;
 const distance=c=>Math.hypot(c.x*cellSize-x,c.z*cellSize-z);
 const candidates=cells.filter(c=>!c.kind&&distance(c)<=cellSize*.82);
 if(!candidates.length)return null;
 const levelDistance=c=>Math.abs(c.y*story-level);
 candidates.sort((a,b)=>distance(a)-distance(b)||levelDistance(a)-levelDistance(b)||a.y-b.y||a.x-b.x||a.z-b.z);
 const best=candidates[0],last=previous&&candidates.find(c=>c.x===previous.x&&c.y===previous.y&&c.z===previous.z);
 return last&&distance(last)<=distance(best)+.18&&levelDistance(last)<=levelDistance(best)+.5?last:best;
}
// Orthographic broad-phase in screen right/up and camera-facing depth.
// Ignore unrelated objects unless their bounds intersect the selected room's
// actual viewing window and are in front of its center.
export function foregroundOccluders(pieces,owners,focus,view,halfExtents,{cellSize=2.5,story=2}={}){
 if(!focus)return [];
 const center=[focus.x*cellSize,focus.y*story+.8,focus.z*cellSize],s=Math.sin(view.yaw),c=Math.cos(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch);
 const right=[c,0,-s],up=[-s*sp,cp,-c*sp],depth=[s*cp,sp,c*cp],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const local=(p,axis)=>dot(p.position,axis)-dot(center,axis);
 const range=(h,axis)=>Math.abs(axis[0])*h[0]+Math.abs(axis[1])*h[1]+Math.abs(axis[2])*h[2];
 const ids=[];
 for(const p of pieces){
  const o=owners[p.id];if(!o||o.kind)continue;
  if(o.x===focus.x&&o.z===focus.z&&o.y===focus.y)continue;
  const h=halfExtents(p);
  if(local(p,depth)+range(h,depth)<.1)continue;
  if(Math.abs(local(p,right))<=range(h,right)+.65&&Math.abs(local(p,up))<=range(h,up)+.7)ids.push(p.id);
 }
 return ids;
}
