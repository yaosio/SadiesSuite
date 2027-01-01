// Actual synthetic opaque box faces, not AABB proxy occluders. Project
// orthographically and reject only complete depth coverage. Independent
// reference samples every 4x finer raster cell and checks culled rectangles.
import {createConservativeOcclusion} from '../packages/view3d/conservative-occlusion.js';
import assert from 'node:assert/strict';
const W=128,H=128,faces=[[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]];
let seed=930;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
const boxes=[];for(let z=0;z<30;z++)for(let x=0;x<30;x++)boxes.push([x*3.2,0,z*3.2,2.6,2+random()*22,2.6]);
for(const [yaw,pitch] of [[.65,.64],[.2,.30],[.65,1.2]]){
 const co=Math.cos(yaw),si=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),scale=.85;
 const project=([x,y,z])=>[64+((x-48)*co-(z-48)*si)*scale,64-(-((x-48)*si+(z-48)*co)*sp+y*cp)*scale,-((x-48)*si+(z-48)*co)*cp-y*sp];
 const records=boxes.map(([x,y,z,w,h,d])=>{const v=[];for(let i=0;i<8;i++)v.push(project([x+(i&1?w:0),y+(i&2?h:0),z+(i&4?d:0)]));return {v,rect:[Math.min(...v.map(a=>a[0])),Math.min(...v.map(a=>a[1])),Math.max(...v.map(a=>a[0])),Math.max(...v.map(a=>a[1])),Math.min(...v.map(a=>a[2]))]}}).sort((a,b)=>a.rect[4]-b.rect[4]);
 const o=createConservativeOcclusion(W,H),t=performance.now(),culled=[],occluding=[];let submitted=0,occluders=0,coverage=0;
 for(const rec of records){if(o.hidden(...rec.rect)){culled.push(rec);continue}submitted++;if(occluders<160&&rec.rect[2]-rec.rect[0]>2&&rec.rect[3]-rec.rect[1]>3){for(const f of faces)coverage+=o.face(f.map(i=>rec.v[i]));occluders++;occluding.push(rec)}}
 const elapsed=performance.now()-t;
 // Validate coverage with an independent conservative fine grid: every
 // rejected rectangle's pixel samples must have a closer opaque face.
 const ref=new Float64Array(W*4*H*4);ref.fill(Infinity);
 for(const rec of occluding)for(const f of faces){const v=f.map(i=>rec.v[i]),depth=Math.max(...v.map(p=>p[2]));const minx=Math.max(0,Math.floor(Math.min(...v.map(p=>p[0]))*4)),maxx=Math.min(W*4,Math.ceil(Math.max(...v.map(p=>p[0]))*4)),miny=Math.max(0,Math.floor(Math.min(...v.map(p=>p[1]))*4)),maxy=Math.min(H*4,Math.ceil(Math.max(...v.map(p=>p[1]))*4));let area=0;for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length];area+=a[0]*b[1]-a[1]*b[0]}if(Math.abs(area)<1e-8)continue;
  for(let y=miny;y<maxy;y++)for(let x=minx;x<maxx;x++){const px=(x+.5)/4,py=(y+.5)/4;let ok=true;for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length];if(Math.sign(area)*((b[0]-a[0])*(py-a[1])-(b[1]-a[1])*(px-a[0]))<0){ok=false;break}}if(ok){let q=depth;for(let i=1;i<v.length-1;i++){const a=v[0],b=v[i],c=v[i+1],den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-9)continue;const u=((b[1]-c[1])*(px-c[0])+(c[0]-b[0])*(py-c[1]))/den,w=((c[1]-a[1])*(px-c[0])+(a[0]-c[0])*(py-c[1]))/den;if(u>=-1e-9&&w>=-1e-9&&u+w<=1+1e-9){q=u*a[2]+w*b[2]+(1-u-w)*c[2];break}}ref[y*W*4+x]=Math.min(ref[y*W*4+x],q)}}
 }
 for(const r of culled){const [x0,y0,x1,y1,d]=r.rect;for(let y=Math.max(0,Math.ceil(y0*4));y<Math.min(H*4,Math.floor(y1*4));y++)for(let x=Math.max(0,Math.ceil(x0*4));x<Math.min(W*4,Math.floor(x1*4));x++)assert.ok(ref[y*W*4+x]<d,'false occlusion')}
 console.log(JSON.stringify({yaw,pitch,boxes:records.length,culled:culled.length,submitted,occluders,coverage,elapsed:+elapsed.toFixed(3)}))
}
