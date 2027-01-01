// Exact conservative 3D grid certificate for bounded solids. Any pair
// overlapping or touching within epsilon must share a padded grid cell.
// The two-unit height band matches ordinary stories; a tall tower no
// longer compares every window to every vertically remote window.
const Y_BAND=2;
const gridBounds=(min,max,epsilon)=>[
 Math.floor(min[0]-epsilon),Math.floor(max[0]+epsilon),
 Math.floor((min[1]-epsilon)/Y_BAND),Math.floor((max[1]+epsilon)/Y_BAND),
 Math.floor(min[2]-epsilon),Math.floor(max[2]+epsilon)
];
export function aabbGridSeparated(pieces,halfOf,broadOverlap,epsilon){
 if(pieces.length<2)return true;
 const entries=pieces.map(p=>({p,h:halfOf(p)}));
 const bounds=entries.map(({p,h})=>gridBounds(p.position.map((v,i)=>v-h[i]),p.position.map((v,i)=>v+h[i]),epsilon));
 return visitGridBounds(bounds,(i,j)=>!broadOverlap(entries[i].p,entries[j].p,entries[i].h));
}
export function visitGridPairs(boxes,epsilon,visit){
 if(boxes.length<2)return true;
 return visitGridBounds(boxes.map(([min,max])=>gridBounds(min,max,epsilon)),visit);
}
function visitGridBounds(bounds,visit){
 let ymin=Infinity,ymax=-Infinity,zmin=Infinity,zmax=-Infinity;
 for(const b of bounds){ymin=Math.min(ymin,b[2]);ymax=Math.max(ymax,b[3]);zmin=Math.min(zmin,b[4]);zmax=Math.max(zmax,b[5])}
 const strideZ=zmax-zmin+1,strideX=(ymax-ymin+1)*strideZ,buckets=new Map(),seen=new Int32Array(bounds.length);
 for(let i=0;i<bounds.length;i++){
  const [x0,x1,y0,y1,z0,z1]=bounds[i],stamp=i+1;
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++){
   const key=x*strideX+(y-ymin)*strideZ+z-zmin,list=buckets.get(key);
   if(!list){buckets.set(key,[i]);continue}
   for(const j of list){if(seen[j]===stamp)continue;seen[j]=stamp;if(visit(i,j)===false)return false}
   list.push(i)
  }
 }
 return true
}
