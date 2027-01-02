// Extreme zoom is a deliberately simplified cartographic view of actual
// authored places and paths, not invented buildings or substitute model data.
import {cameraFrame,orthographicGroundProjector} from '../camera/index.js?v=0.17.33';
import {directWorld,directPlacement,directLevels,directTop,DIRECT_LIMITS,NATURE_ROAD_STYLES,NATURE_GROUND_COLORS} from '../model/index.js?v=0.17.33';
const START=.105,FULL=.035,clamp=t=>Math.max(0,Math.min(1,t));
export function atlasAmount(zoom){const t=clamp((START-zoom)/(START-FULL));return t*t*(3-2*t)}
const colors={cream:'#ad8051',coral:'#be6c61',sage:'#688e58',azure:'#568da1',plum:'#9272b4',ochre:'#c48d38'};
const cache=new WeakMap(),R=DIRECT_LIMITS.room/2;
function footprint(p){
 let value=cache.get(p);if(value)return value;
 if(p.kind!=='house'){const t=directPlacement(p);value={cells:[],center:p.anchor,corners:t.corners};cache.set(p,value);return value}
 const cells=p.cells.map(([x,z])=>{const a=x*DIRECT_LIMITS.room,b=z*DIRECT_LIMITS.room,poly=[];
  for(let i=0;i<=3;i++)poly.push(directWorld(p,a-R+2*R*i/3,b-R));
  poly.push(directWorld(p,a+R,b+R));
  for(let i=2;i>=0;i--)poly.push(directWorld(p,a-R+2*R*i/3,b+R));
  return poly;
 });
 const t=directPlacement(p);value={cells,center:t.center,corners:t.corners};cache.set(p,value);return value
}
const visible=(b,w,h,pad=8)=>b[1]>=-pad&&b[0]<=w+pad&&b[3]>=-pad&&b[2]<=h+pad;
function path(ctx,vertices){ctx.moveTo(...vertices[0]);for(const v of vertices.slice(1))ctx.lineTo(...v);ctx.closePath()}
export function createDirectAtlas(canvas){
 const ctx=canvas.getContext('2d',{alpha:false});let previous=null,signature='',visibleHouses=0,lastMs=0,projectedMarkers=null;
 const marker=(p,project)=>{
  const t=footprint(p),center=project(t.center),b=[Infinity,-Infinity,Infinity,-Infinity],scratch=[0,0];for(const point of t.corners){project(point,scratch);b[0]=Math.min(b[0],scratch[0]);b[1]=Math.max(b[1],scratch[0]);b[2]=Math.min(b[2],scratch[1]);b[3]=Math.max(b[3],scratch[1])}
  return {center,b,t,project,r:Math.max(p.kind==='house'?3.4:1.8,(b[1]-b[0])/2,(b[3]-b[2])/2)};
 };
 function draw(view,plan,selected=null){
  const opacity=ctx?atlasAmount(view.zoom):0;if(!opacity){canvas.hidden=true;projectedMarkers=null;return {opacity,full:false,visibleHouses:0,ms:0}}
  canvas.hidden=false;canvas.style.opacity=String(opacity);const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height,dpr=Math.min(1.5,devicePixelRatio||1),key=JSON.stringify([view,selected,rect.left,rect.top,w,h,dpr]);
  if(previous===plan&&signature===key)return {opacity,full:opacity>=.99,visibleHouses,ms:0};
  const start=performance.now();if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
  ctx.setTransform(dpr,0,0,dpr,-rect.left*dpr,-rect.top*dpr);ctx.fillStyle='#dce7cc';ctx.fillRect(rect.left,rect.top,w,h);
  ctx.lineCap='round';ctx.lineJoin='round';const fr=cameraFrame(view,w/h),project=orthographicGroundProjector(view,rect),scale=h/fr.verticalSpan;
  // One actual path network stroke, gently emphasized so isolated places
  // and the choices to connect them remain visible from a distance.
  // Reuse the projection of each visible endpoint across both the base
  // paving and contextual material strokes; preserve material encounter order.
  const themed=new Map(),a=[0,0],b=[0,0];ctx.beginPath();for(const r of plan.roads){
   let styled=null;if(r.surface&&NATURE_ROAD_STYLES[r.surface]){styled=themed.get(r.surface);if(!styled)themed.set(r.surface,styled=[])}
   project(r.a,a);project(r.b,b);if(Math.max(a[0],b[0])< -12||Math.min(a[0],b[0])>w+12||Math.max(a[1],b[1])< -12||Math.min(a[1],b[1])>h+12)continue;
   ctx.moveTo(...a);ctx.lineTo(...b);if(styled)styled.push(a[0],a[1],b[0],b[1])
  }
  ctx.strokeStyle='#c6ac83';ctx.lineWidth=Math.max(3.2,DIRECT_LIMITS.roadHalf*2*scale+1.25);ctx.stroke();
  ctx.strokeStyle='#f7e6be';ctx.lineWidth=Math.max(2.0,DIRECT_LIMITS.roadHalf*2*scale);ctx.stroke();
  for(const [style,list] of themed){ctx.strokeStyle=NATURE_ROAD_STYLES[style].paving;ctx.beginPath();for(let i=0;i<list.length;i+=4){ctx.moveTo(list[i],list[i+1]);ctx.lineTo(list[i+2],list[i+3])}ctx.stroke()}
  visibleHouses=0;const markers=projectedMarkers?.markers?.length===plan.places.length*3?projectedMarkers.markers:new Float64Array(plan.places.length*3);let index=0;
  for(const p of plan.places){
   const m=marker(p,project);markers[index++]=m.center[0];markers[index++]=m.center[1];markers[index++]=m.r;
   const {center,b,t,project:proj,r}=m;if(!visible(b,w,h,10))continue;
   if(p.kind==='garden'){ctx.fillStyle=NATURE_GROUND_COLORS[p.natureGround]??(p.asset==='flower-pot'?'#ba8d8d':'#86a275');ctx.beginPath();ctx.arc(...center,Math.min(3.5,Math.max(1.5,r*.55)),0,Math.PI*2);ctx.fill();continue}
   visibleHouses++;
   ctx.fillStyle=colors[p.color]??'#bfaa82';ctx.strokeStyle=p.link?'#766b56':'#fff9e6';ctx.lineWidth=p.link?.85:1.15;
   const bw=b[1]-b[0],bh=b[3]-b[2];
   if(bw<7||bh<6){
    const size=Math.max(5.8,Math.min(7,Math.max(bw,bh)*.7)),[x,y]=center,q=size/2;ctx.beginPath();ctx.moveTo(x-q,y+q*.75);ctx.lineTo(x-q,y-q*.1);ctx.lineTo(x,y-q);ctx.lineTo(x+q,y-q*.1);ctx.lineTo(x+q,y+q*.75);ctx.closePath();ctx.fill();ctx.stroke();
   }else{
    ctx.beginPath();for(const poly of t.cells)path(ctx,poly.map(p=>proj(p)));ctx.fill();ctx.stroke();
   }
   if(directLevels(p)>1){ctx.fillStyle='#fff7d8';ctx.beginPath();ctx.arc(...center,1.15,0,Math.PI*2);ctx.fill()}
   if(p.id===selected){ctx.strokeStyle='#456e60';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(...center,Math.max(6,Math.min(14,r+3)),0,Math.PI*2);ctx.stroke()}
  }
  projectedMarkers={plan,view:JSON.stringify(view),rect:[rect.left,rect.top,w,h].join(':'),markers};previous=plan;signature=key;lastMs=performance.now()-start;return {opacity,full:opacity>=.99,visibleHouses,ms:lastMs}
 }
 function hit(view,plan,x,y,includeGarden=false){
  if(!ctx||atlasAmount(view.zoom)<.6)return null;const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return null;
  let best=null,d=Infinity;const project=orthographicGroundProjector(view,rect),cached=projectedMarkers?.plan===plan&&projectedMarkers.view===JSON.stringify(view)&&projectedMarkers.rect===[rect.left,rect.top,rect.width,rect.height].join(':')?projectedMarkers.markers:null;
  for(let i=0;i<plan.places.length;i++){const p=plan.places[i];if(p.kind!=='house'&&!includeGarden)continue;const m=cached?null:marker(p,project),at=i*3,cx=cached?cached[at]:m.center[0],cy=cached?cached[at+1]:m.center[1],radius=cached?cached[at+2]:m.r,dist=Math.hypot(x-cx,y-cy);if(dist>Math.max(6,radius+2)||dist>=d)continue;d=dist;best=p}
  if(!best)return null;const p=best;if(p.kind==='garden')return {place:p,point:p.anchor,part:'map'};
  // Resolve the actual room only for the final nearest marker, preserving
  // the same tie order without repeatedly scanning provisional winners.
  const cell=p.cells.reduce((a,b)=>{const pa=project(directWorld(p,a[0]*DIRECT_LIMITS.room,a[1]*DIRECT_LIMITS.room)),pb=project(directWorld(p,b[0]*DIRECT_LIMITS.room,b[1]*DIRECT_LIMITS.room));return Math.hypot(pa[0]-x,pa[1]-y)<=Math.hypot(pb[0]-x,pb[1]-y)?a:b});
  return {place:p,cell,point:directWorld(p,cell[0]*DIRECT_LIMITS.room,cell[1]*DIRECT_LIMITS.room),level:directTop(p,cell),face:null,roof:false,part:'map'}
 }
 return Object.freeze({draw,hit})
}
