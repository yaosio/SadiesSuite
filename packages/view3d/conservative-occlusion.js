// Conservative low-resolution depth coverage for actual opaque convex,
// projected planar faces. Coordinates are pixel-space x/y and increasing
// depth away from camera. Caller must clip faces (or skip unsafe faces)
// and exclude transparent, cutaway, moving and uncertain geometry.
export function createConservativeOcclusion(width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0)throw Error('bad depth dimensions');
 const depth=new Float64Array(width*height);const eps=1e-7;
 function clear(){depth.fill(Infinity)}
 clear();
 function face(v){
  if(v.length<3||v.some(p=>p.length!==3||p.some(x=>!Number.isFinite(x))))return 0;
  let area=0;for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length];area+=a[0]*b[1]-a[1]*b[0]}
  if(Math.abs(area)<eps)return 0;
  const sign=Math.sign(area),edges=[];let x0=width,y0=height,x1=0,y1=0,maxDepth=-Infinity;
  for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length],x=sign*(a[1]-b[1]),y=sign*(b[0]-a[0]),w=-x*a[0]-y*a[1];
   // Worst-corner support gives complete coverage, not merely center sampling.
   edges.push([x,y,w+Math.min(0,x)+Math.min(0,y)]);x0=Math.min(x0,a[0]);x1=Math.max(x1,a[0]);y0=Math.min(y0,a[1]);y1=Math.max(y1,a[1]);maxDepth=Math.max(maxDepth,a[2]);
  }
  // Reject concave or degenerate input; no accidental filled-in holes.
  for(const [x,y,q] of edges){const w=q-Math.min(0,x)-Math.min(0,y);if(v.some(a=>x*a[0]+y*a[1]+w<-eps))return 0}
  // A planar projected face has affine screen-space depth. Use its
  // worst tile corner; nonplanar faces conservatively fall back to max depth.
  let dx=0,dy=0,d0=maxDepth;const a=v[0],b=v[1];
  for(let i=2;i<v.length;i++){const c=v[i],ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],den=ux*vy-uy*vx;if(Math.abs(den)<eps)continue;
   const sx=(uz*vy-uy*vz)/den,sy=(ux*vz-uz*vx)/den,sz=a[2]-sx*a[0]-sy*a[1];
   if(v.every(p=>Math.abs(sx*p[0]+sy*p[1]+sz-p[2])<eps)){dx=sx;dy=sy;d0=sz+Math.max(0,dx)+Math.max(0,dy)}break
  }
  let covered=0;const l=Math.max(0,Math.floor(x0)),r=Math.min(width,Math.ceil(x1)),t=Math.max(0,Math.floor(y0)),bottom=Math.min(height,Math.ceil(y1));
  for(let y=t;y<bottom;y++){outer:for(let x=l;x<r;x++){const j=y*width+x,far=dx*x+dy*y+d0+eps;if(depth[j]<=far)continue;
   for(let i=0;i<edges.length;i++){const e=edges[i];if(e[0]*x+e[1]*y+e[2]<eps)continue outer}
   depth[j]=far;covered++
  }}return covered
 }
 // Query projected conservative bbox, with nearest possible depth.
 function hidden(x0,y0,x1,y1,near){
  if(![x0,y0,x1,y1,near].every(Number.isFinite)||x1<=x0||y1<=y0)return false;
  const l=Math.max(0,Math.floor(x0)),r=Math.min(width,Math.ceil(x1)),t=Math.max(0,Math.floor(y0)),b=Math.min(height,Math.ceil(y1));if(l>=r||t>=b)return false;
  for(let y=t;y<b;y++)for(let x=l;x<r;x++)if(depth[y*width+x]>=near-eps)return false;return true
 }
 return {clear,face,hidden,width,height,depth}
}
