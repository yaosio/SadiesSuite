// Pure client-pixel placement for individual contextual touch targets.
// No DOM, camera, or application state: caller supplies the safe viewport,
// projected object rectangle and any already occupied touch targets.
function rect(value,half=0){
 if(!value||typeof value!=='object')throw Error('A screen rectangle is required.');
 const left=value.left??(value.width!=null?value.x:value.x-half);
 const top=value.top??(value.height!=null?value.y:value.y-half);
 const right=value.right??(value.width!=null?left+value.width:value.x+half);
 const bottom=value.bottom??(value.height!=null?top+value.height:value.y+half);
 if(![left,top,right,bottom].every(Number.isFinite)||right<left||bottom<top)throw Error('Invalid screen rectangle.');
 return {left,top,right,bottom};
}
const expand=(r,g)=>({left:r.left-g,top:r.top-g,right:r.right+g,bottom:r.bottom+g});
const intersects=(a,b)=>a.left<b.right-1e-6&&a.right>b.left+1e-6&&a.top<b.bottom-1e-6&&a.bottom>b.top+1e-6;
const area=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
const target=(p,h)=>({left:p.x-h,top:p.y-h,right:p.x+h,bottom:p.y+h});
const compare=(a,b)=>a.score-b.score||a.y-b.y||a.x-b.x;
function anchorPhases(values,step){
 const unique=new Map();
 for(const v of values){
  const phase=((v%step)+step)%step,key=Math.round(phase*1000);
  if(!unique.has(key))unique.set(key,v);
 }
 // At most twelve phases on each axis, regardless of the number of controls.
 return [...unique.values()].slice(0,12);
}
function gridAxis(min,max,anchor,step){
 const first=anchor+Math.ceil((min-anchor)/step-1e-8)*step,out=[];
 for(let x=first;x<=max+1e-6;x+=step)out.push(Math.min(max,Math.max(min,x)));
 return out;
}
function angleSort(points,cx,cy){
 const angle=p=>(Math.atan2(p.y-cy,p.x-cx)+2*Math.PI)%(2*Math.PI);
 return points.slice().sort((a,b)=>angle(a)-angle(b)||Math.hypot(a.x-cx,a.y-cy)-Math.hypot(b.x-cx,b.y-cy)||a.y-b.y||a.x-b.x)
  .map(({x,y})=>Object.freeze({x,y}));
}

export function layoutActions({object,viewport,count,occupied=[],size=44,gap=6}){
 if(!Number.isInteger(count)||count<0||count>100||!Number.isFinite(size)||size<=0||!Number.isFinite(gap)||gap<0||!Array.isArray(occupied))
  throw Error('Invalid contextual layout.');
 const box=rect(object),safe=rect(viewport),half=size/2,step=size+gap;
 const minX=safe.left+half,maxX=safe.right-half,minY=safe.top+half,maxY=safe.bottom-half;
 const cx=(box.left+box.right)/2,cy=(box.top+box.bottom)/2;
 if(count===0)return Object.freeze({mode:'outside',positions:Object.freeze([]),overflow:0});
 if(minX>maxX||minY>maxY)return Object.freeze({mode:'edge',positions:Object.freeze([]),overflow:count});
 const blocked=occupied.map(v=>expand(rect(v,half),gap));
 const paddedObject=expand(box,gap);
 // Try aligned grids anchored at viewport edges, object edges, and center.
 // Distinct grid phases find slots that a single fixed lattice would miss.
 const xPhases=anchorPhases([box.right+gap+half,box.left-gap-half,cx,minX,maxX,
  ...blocked.flatMap(r=>[r.left-half,r.right+half])],step);
 const yPhases=anchorPhases([box.bottom+gap+half,box.top-gap-half,cy,minY,maxY,
  ...blocked.flatMap(r=>[r.top-half,r.bottom+half])],step);
 function candidate(x,y){
  const p={x,y},r=target(p,half);
  if(blocked.some(b=>intersects(r,b)))return null;
  const dx=Math.max(box.left-r.right,r.left-box.right,0),dy=Math.max(box.top-r.bottom,r.top-box.bottom,0);
  const close=Math.hypot(dx,dy)+Math.hypot(x-cx,y-cy)*.045;
  const edge=Math.min(x-minX,maxX-x,y-minY,maxY-y);
  const outside=!intersects(r,paddedObject);
  // In a crowded view an outside target is still preferable. Otherwise
  // penalize overlap and favor the safe border over the center of the object.
  const overlap=area(r,box);
  return {x,y,outside,score:close,edgeScore:outside?close:1000+overlap*.7+edge*5+Math.hypot(x-cx,y-cy)*.04};
 }
 let bestOutside=null,bestEdge=null;
 function consider(points,outside){
  const sorted=points.slice().sort(outside?compare:(a,b)=>a.edgeScore-b.edgeScore||a.y-b.y||a.x-b.x);
  const take=sorted.slice(0,count);
  const total=take.reduce((sum,p)=>sum+(outside?p.score:p.edgeScore),0);
  const previous=outside?bestOutside:bestEdge;
  if(!previous||take.length>previous.points.length||take.length===previous.points.length&&total<previous.total-1e-6){
   const entry={points:take,total};
   if(outside)bestOutside=entry;else bestEdge=entry;
  }
 }
 // A zoomed object may cover the entire safe viewport. In that common
 // fallback case, try compact individual edge strips directly; avoid
 // constructing hundreds of grids that can never have an outside slot.
 const noOutsideStrip=paddedObject.left-safe.left<size&&safe.right-paddedObject.right<size&&paddedObject.top-safe.top<size&&safe.bottom-paddedObject.bottom<size;
 if(noOutsideStrip){
  const strips=[];
  for(const xp of [minX,maxX,cx])for(const y of [minY,maxY])
   strips.push(gridAxis(minX,maxX,xp,step).map(x=>candidate(x,y)).filter(Boolean));
  for(const yp of [minY,maxY,cy])for(const x of [minX,maxX])
   strips.push(gridAxis(minY,maxY,yp,step).map(y=>candidate(x,y)).filter(Boolean));
  for(const strip of strips)consider(strip,false);
  if(bestEdge?.points.length===count)return Object.freeze({mode:'edge',positions:Object.freeze(angleSort(bestEdge.points,cx,cy)),overflow:0});
  const edgePoints=[];
  for(const p of strips.flat().sort((a,b)=>a.edgeScore-b.edgeScore||a.y-b.y||a.x-b.x)){
   if(edgePoints.every(q=>Math.abs(p.x-q.x)>=step-1e-6||Math.abs(p.y-q.y)>=step-1e-6))edgePoints.push(p);
   if(edgePoints.length===count)break;
  }
  if(edgePoints.length===count)return Object.freeze({mode:'edge',positions:Object.freeze(angleSort(edgePoints,cx,cy)),overflow:0});
 }
 const grids=[],pool=new Map();let examined=0;
 searchGrids:for(const xp of xPhases)for(const yp of yPhases){
  const points=[];
  for(const x of gridAxis(minX,maxX,xp,step))for(const y of gridAxis(minY,maxY,yp,step)){
   const key=Math.round(x*1000)+':'+Math.round(y*1000);
   let p=pool.get(key);
   if(p===undefined){p=candidate(x,y);pool.set(key,p)}
   if(p)points.push(p);
  }
  // Targets on a single grid are inherently separated by at least the gap.
  consider(points.filter(p=>p.outside),true);
  grids.push(points);examined++;
  // A few phases are enough to find a compact layout for ordinary views.
  // Stop searching once there is a complete solution; only exhaust phases
  // for unusually cramped arrangements where packing is genuinely needed.
  if(examined>=4&&bestOutside?.points.length===count)break searchGrids;
 }
 // If several side strips are individually narrow, combine grid phases
 // greedily. Multiple deterministic orderings make a feasible arrangement
 // easier to find without an unbounded combinatorial packing search.
 if((bestOutside?.points.length??0)<count){
  const available=[...pool.values()].filter(p=>p?.outside);
  const orders=[compare,(a,b)=>a.x-b.x||a.y-b.y,(a,b)=>a.y-b.y||a.x-b.x,
   (a,b)=>b.x-a.x||b.y-a.y,(a,b)=>b.y-a.y||b.x-a.x];
  for(const order of orders){
   const points=[];
   for(const p of available.slice().sort(order)){
    if(points.every(q=>Math.abs(p.x-q.x)>=step-1e-6||Math.abs(p.y-q.y)>=step-1e-6))points.push(p);
    if(points.length===count)break;
   }
   consider(points,true);
  }
 }
 if(bestOutside?.points.length===count)return Object.freeze({mode:'outside',positions:Object.freeze(angleSort(bestOutside.points,cx,cy)),overflow:0});
 // Compact edge fallback: prefer a single outside-safe strip when the
 // object fills the viewport; then use multiple edges or other safe slots
 // where necessary. There is never a backing card/panel.
 for(const points of grids){
  consider(points,false);
  for(const strip of [
   points.filter(p=>Math.abs(p.x-minX)<1e-6),
   points.filter(p=>Math.abs(p.x-maxX)<1e-6),
   points.filter(p=>Math.abs(p.y-minY)<1e-6),
   points.filter(p=>Math.abs(p.y-maxY)<1e-6),
  ])consider(strip,false);
 }
 const chosen=bestEdge?.points??[];
 return Object.freeze({mode:'edge',positions:Object.freeze(angleSort(chosen,cx,cy)),overflow:count-chosen.length});
}
