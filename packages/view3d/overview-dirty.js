// Compare visual identity, not transient generated piece IDs. A later
// recipe may renumber thousands of geometrically unchanged pieces.
export function changedOverviewRecords(before,after){
 const old=new Map(),next=new Map();
 function insert(map,record){const list=map.get(record.signature)??[];list.push(record);map.set(record.signature,list)}
 for(const r of before??[])insert(old,r);for(const r of after??[])insert(next,r);
 const changed=[];
 for(const [key,records] of old){const n=next.get(key)?.length??0;if(records.length>n)changed.push(...records.slice(n))}
 for(const [key,records] of next){const n=old.get(key)?.length??0;if(records.length>n)changed.push(...records.slice(n))}
 return changed;
}
// Conservative projected geometry and entire directional shadow sweep,
// padded for the filtered shadow samples and raster boundaries.
export function dirtyOverviewRegion(records,state,{span=136,tiles=8,padding=1.5}={}){
 const sx=Math.sin(state.yaw),cx=Math.cos(state.yaw),sp=Math.sin(state.pitch),cp=Math.cos(state.pitch),axes=[[cx,0,-sx],[-sx*sp,cp,-cx*sp]];
 let lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
 const dot=(p,a)=>p[0]*a[0]+p[1]*a[1]+p[2]*a[2],radius=(h,a)=>Math.abs(a[0])*h[0]+Math.abs(a[1])*h[1]+Math.abs(a[2])*h[2];
 for(const {position:p,half:h} of records){
  const shadow=[p[0]+.5*p[1],0,p[2]-9*p[1]/14],sh=[h[0]+.5*h[1],0,h[2]+9*h[1]/14];
  for(let i=0;i<2;i++){const a=axes[i],v=dot(p,a),r=radius(h,a),sv=dot(shadow,a),sr=radius(sh,a);lo[i]=Math.min(lo[i],v-r-padding,sv-sr-padding);hi[i]=Math.max(hi[i],v+r+padding,sv+sr+padding)}
 }
 if(!records.length)return null;
 const clamp=n=>Math.min(tiles,Math.max(0,n)),toIndex=n=>(n/span+.5)*tiles;
 const x0=clamp(Math.floor(toIndex(lo[0]))),y0=clamp(Math.floor(toIndex(lo[1]))),x1=clamp(Math.ceil(toIndex(hi[0]))),y1=clamp(Math.ceil(toIndex(hi[1])));
 return x1>x0&&y1>y0?{x0,y0,x1,y1,tiles:(x1-x0)*(y1-y0)}:null;
}
