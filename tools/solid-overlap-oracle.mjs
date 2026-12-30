// Reproduce the independent randomized solid-contact audit.
// Optional tool, not a runtime or CI dependency:
//   node tools/solid-overlap-oracle.mjs | python3 tools/solid-overlap-oracle.py
import {piecesOverlap,localAxes,primitiveHull,pieceSupport} from '../packages/model/index.js';
const shapes=['block','slab','sphere','cylinder','wedge'];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const rng=initial=>{let seed=initial;return ()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)};
function worldPlanes(piece){
 const axes=localAxes(piece);
 return primitiveHull(piece.shape).planes.map(p=>{
  let n=[0,1,2].map(i=>axes[0][i]*p[0]/piece.size[0]+axes[1][i]*p[1]/piece.size[1]+axes[2][i]*p[2]/piece.size[2]);
  const len=Math.hypot(...n);n=n.map(v=>v/len);
  return [...n,p[3]/len+dot(n,piece.position)];
 });
}
function worldSupport(piece,d){
 const axes=localAxes(piece);let max=-Infinity,best;
 for(const v of primitiveHull(piece.shape).vertices){
  const w=[0,1,2].map(i=>axes[0][i]*piece.size[0]*v[0]+axes[1][i]*piece.size[1]*v[1]+axes[2][i]*piece.size[2]*v[2]);
  const s=dot(w,d);if(s>max){max=s;best=w}
 }
 return best;
}
const cases=[];
function record(a,b,kind,gap=null){
 cases.push({kind,gap,a,b,overlap:piecesOverlap(a,b),reverse:piecesOverlap(b,a),planes:[...worldPlanes(a),...worldPlanes(b)]});
}
// 240 generic randomly positioned pairs and 120 near directional-support
// separation pairs. This is the original audit seed.
{
 const rand=rng(8317),descriptor=position=>({shape:shapes[Math.floor(rand()*5)],size:Array.from({length:3},()=>.125+rand()*4),position,rotation:Math.floor(rand()*4),tilt:Math.floor(rand()*4)});
 for(let i=0;i<360;i++){
  const a=descriptor([0,0,0]),b=descriptor(Array.from({length:3},()=> (rand()-.5)*5));
  if(i>=240){
   let d=Array.from({length:3},()=>rand()-.5),len=Math.hypot(...d);d=d.map(v=>v/len);
   const distance=pieceSupport(a,d)+pieceSupport(b,d.map(v=>-v))+((i%3)-1)*.0001;
   b.position=d.map(v=>v*distance);
  }
  record(a,b,'random');
 }
}
// 80 pairs with mathematically shared support points, each exact-touch,
// +0.0001 outward and -0.0001 inward. Wider nonuniform scale range.
{
 const rand=rng(92347),descriptor=()=>({shape:shapes[Math.floor(rand()*5)],size:Array.from({length:3},()=>.125+rand()*9),position:[0,0,0],rotation:Math.floor(rand()*4),tilt:Math.floor(rand()*4)});
 for(let i=0;i<80;i++){
  const a=descriptor(),b=descriptor();
  let d=[rand()-.5,rand()-.5,rand()-.5],len=Math.hypot(...d);d=d.map(v=>v/len);
  const sa=worldSupport(a,d),sb=worldSupport(b,d.map(v=>-v)),contact=sa.map((v,j)=>v-sb[j]);
  for(const gap of [0,.0001,-.0001])record(a,{...b,position:contact.map((v,j)=>v+d[j]*gap)},'actual-support',gap);
 }
}
process.stdout.write(JSON.stringify(cases));
