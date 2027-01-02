// Exact join candidate predicates, preserving the original stable X-sweep
// orientation and ordering while avoiding pairs in distant X/Z squares.
import {visitGridPairs} from './aabb-certificate.js?v=0.17.20';
const orderedBoxes=(pieces,halfOf)=>pieces.map(p=>{
 const h=halfOf(p);
 return {p,min:p.position.map((v,i)=>v-h[i]),max:p.position.map((v,i)=>v+h[i])};
}).sort((a,b)=>a.min[0]-b.min[0]);
export function potentialNeighbors(pieces,halfOf,epsilon){
 const list=orderedBoxes(pieces,halfOf),neighbors=new Map(pieces.map(p=>[p.id,[]])),pairs=Array.from({length:list.length},()=>[]);
 visitGridPairs(list.map(e=>[e.min,e.max]),epsilon,(i,j)=>{
  const a=list[i],b=list[j];
  if(b.max[0]-a.min[0]>epsilon&&Math.min(a.max[1],b.max[1])-Math.max(a.min[1],b.min[1])>epsilon&&Math.min(a.max[2],b.max[2])-Math.max(a.min[2],b.min[2])>epsilon)pairs[i].push(j);
 });
 for(let i=0;i<list.length;i++)for(const j of pairs[i].sort((a,b)=>a-b)){
  neighbors.get(list[i].p.id).push(list[j].p);neighbors.get(list[j].p.id).push(list[i].p);
 }
 return neighbors;
}
export function curvedCandidates(pieces,halfOf,eligible,finishOf,epsilon){
 const list=orderedBoxes(pieces.filter(eligible),halfOf).map(e=>({...e,finish:finishOf(e.p)})),pairs=[];
 visitGridPairs(list.map(e=>[e.min,e.max]),epsilon,(i,j)=>{
  const a=list[i],b=list[j];
  if(b.max[0]+epsilon>=a.min[0]&&(a.p.shape==='sphere'||b.p.shape==='sphere')&&a.finish===b.finish&&Math.min(a.max[1],b.max[1])+epsilon>=Math.max(a.min[1],b.min[1])&&Math.min(a.max[2],b.max[2])+epsilon>=Math.max(a.min[2],b.min[2]))pairs.push([b.p,a.p]);
 });
 return pairs.sort((a,b)=>a[0].id.localeCompare(b[0].id)||a[1].id.localeCompare(b[1].id));
}
