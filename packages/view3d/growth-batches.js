// Conservative projected bounding-box coverage. Coarse batches reduce
// submission overhead but can submit offscreen instances; only prefer
// them when the real camera contains a substantial part of the town.
export function growthBatchCoverage(bounds,view,frame){
 if(!bounds)return 0;
 const [minX,maxX,minZ,maxZ,maxY]=bounds,c=Math.cos(view.yaw),s=Math.sin(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch),[tx,ty,tz]=frame.target;
 const tr=tx*c-tz*s,tu=ty*cp-(tx*s+tz*c)*sp,rx=frame.verticalSpan*frame.aspect/2,ry=frame.verticalSpan/2;
 let loX=Infinity,hiX=-Infinity,loY=Infinity,hiY=-Infinity;
 for(const x of [minX,maxX])for(const z of [minZ,maxZ])for(const y of [0,maxY]){
  const r=x*c-z*s,u=y*cp-(x*s+z*c)*sp;
  loX=Math.min(loX,r);hiX=Math.max(hiX,r);loY=Math.min(loY,u);hiY=Math.max(hiY,u)
 }
 const overlap=(a,b,lo,hi)=>Math.max(0,Math.min(b,hi)-Math.max(a,lo))/Math.max(1e-9,b-a);
 return overlap(loX,hiX,tr-rx,tr+rx)*overlap(loY,hiY,tu-ry,tu+ry);
}
