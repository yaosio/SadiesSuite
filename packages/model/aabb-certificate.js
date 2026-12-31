// Exact broad-phase certificate for validated, bounded solids. A positive
// overlap on all axes requires the outward-padded X/Z rectangles to share
// at least one unit grid square, including grid-boundary contacts. We test
// the very same broad predicate as ordinary edits for each such pair.
// Padding exceeds the rounding error of the bounded model by many orders
// of magnitude; it adds candidates, never removes them.
export function aabbGridSeparated(pieces,halfOf,broadOverlap,epsilon){
 if(pieces.length<2)return true;
 const entries=pieces.map(p=>({p,h:halfOf(p)}));
 const bounds=entries.map(({p,h})=>[
  Math.floor(p.position[0]-h[0]-epsilon),Math.floor(p.position[0]+h[0]+epsilon),
  Math.floor(p.position[2]-h[2]-epsilon),Math.floor(p.position[2]+h[2]+epsilon)
 ]);
 // Numeric packing based on the actual bounded coordinates. Distinct rows
 // have distinct keys, including negative indices; no fixed world-size cap.
 let zmin=Infinity,zmax=-Infinity;
 for(const b of bounds){zmin=Math.min(zmin,b[2]);zmax=Math.max(zmax,b[3])}
 const stride=zmax-zmin+1,buckets=new Map(),seen=new Int32Array(entries.length);
 for(let i=0;i<entries.length;i++){
  const q=entries[i],[x0,x1,z0,z1]=bounds[i],stamp=i+1;
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
   const key=x*stride+z-zmin,list=buckets.get(key);
   if(!list){buckets.set(key,[i]);continue}
   for(const j of list){
    // A wide piece may cover multiple squares; evaluate a pair only once.
    if(seen[j]===stamp)continue;seen[j]=stamp;
    if(broadOverlap(q.p,entries[j].p,q.h))return false;
   }
   list.push(i);
  }
 }
 return true;
}
