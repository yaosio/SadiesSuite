// Extreme zoom is a deliberately simplified cartographic view of actual
// authored places and paths, not invented buildings or substitute model data.
import {cameraFrame,orthographicGroundProjector} from '../camera/index.js?v=0.17.39';
import {directWorld,directPlacement,directLevels,directTop,DIRECT_LIMITS,NATURE_ROAD_STYLES,NATURE_GROUND_COLORS} from '../model/index.js?v=0.17.39';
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
function path(ctx,vertices,project,scratch){project(vertices[0],scratch);ctx.moveTo(scratch[0],scratch[1]);for(let i=1;i<vertices.length;i++){project(vertices[i],scratch);ctx.lineTo(scratch[0],scratch[1])}ctx.closePath()}
export function createDirectAtlas(canvas,{panCache=false}={}){
 const ctx=canvas.getContext('2d',{alpha:false});let previous=null,signature='',visibleHouses=0,lastMs=0,projectedMarkers=null,bitmap=null;
 const markerCenter=[0,0],markerBounds=[0,0,0,0],scratch=[0,0],markerResult={center:markerCenter,b:markerBounds,t:null,r:0};
 const marker=(p,project)=>{
  const t=footprint(p),b=markerBounds;project(t.center,markerCenter);b[0]=b[2]=Infinity;b[1]=b[3]=-Infinity;for(const point of t.corners){project(point,scratch);b[0]=Math.min(b[0],scratch[0]);b[1]=Math.max(b[1],scratch[0]);b[2]=Math.min(b[2],scratch[1]);b[3]=Math.max(b[3],scratch[1])}
  markerResult.t=t;markerResult.r=Math.max(p.kind==='house'?3.4:1.8,(b[1]-b[0])/2,(b[3]-b[2])/2);return markerResult;
 };
 // One bounded raster window for the fully cartographic view only.
 // It reuses the exact authored map art on translations; recapture on
 // content, scale, angle, viewport or selected marker changes.
 const cacheKey=(view,rect,dpr,selected)=>JSON.stringify([view.mode,view.yaw,view.pitch,view.zoom,view.targetHeight??0,rect.width,rect.height,dpr,selected]);
 function paint(ctx,view,plan,selected,rect,dpr,guard=0,saveBounds=false){
  const w=rect.width,h=rect.height;ctx.setTransform(dpr,0,0,dpr,guard-rect.left*dpr,guard-rect.top*dpr);ctx.fillStyle='#dce7cc';const pad=guard/dpr;
  ctx.fillRect(rect.left-pad,rect.top-pad,w+pad*2,h+pad*2);
  ctx.lineCap='round';ctx.lineJoin='round';const fr=cameraFrame(view,w/h),project=orthographicGroundProjector(view,rect),scale=h/fr.verticalSpan;
  // One actual path network stroke, gently emphasized so isolated places
  // and the choices to connect them remain visible from a distance.
  // Reuse the projection of each visible endpoint across both the base
  // paving and contextual material strokes; preserve material encounter order.
  const themed=new Map(),a=[0,0],b=[0,0];ctx.beginPath();for(const r of plan.roads){
   let styled=null;if(r.surface&&NATURE_ROAD_STYLES[r.surface]){styled=themed.get(r.surface);if(!styled)themed.set(r.surface,styled=[])}
   project(r.a,a);project(r.b,b);if(Math.max(a[0],b[0])< -12-pad||Math.min(a[0],b[0])>w+12+pad||Math.max(a[1],b[1])< -12-pad||Math.min(a[1],b[1])>h+12+pad)continue;
   ctx.moveTo(...a);ctx.lineTo(...b);if(styled)styled.push(a[0],a[1],b[0],b[1])
  }
  ctx.strokeStyle='#c6ac83';ctx.lineWidth=Math.max(3.2,DIRECT_LIMITS.roadHalf*2*scale+1.25);ctx.stroke();
  ctx.strokeStyle='#f7e6be';ctx.lineWidth=Math.max(2.0,DIRECT_LIMITS.roadHalf*2*scale);ctx.stroke();
  for(const [style,list] of themed){ctx.strokeStyle=NATURE_ROAD_STYLES[style].paving;ctx.beginPath();for(let i=0;i<list.length;i+=4){ctx.moveTo(list[i],list[i+1]);ctx.lineTo(list[i+2],list[i+3])}ctx.stroke()}
  let count=0;const markers=!saveBounds&&projectedMarkers?.markers?.length===plan.places.length*3?projectedMarkers.markers:new Float64Array(plan.places.length*3),bounds=saveBounds?new Float64Array(plan.places.length*4):null;let index=0,boundIndex=0;
  for(const p of plan.places){
   const m=marker(p,project);markers[index++]=m.center[0];markers[index++]=m.center[1];markers[index++]=m.r;
   const {center,b,t,r}=m;if(bounds){bounds.set(b,boundIndex);boundIndex+=4}if(!visible(b,w,h,10+pad))continue;
   if(p.kind==='garden'){ctx.fillStyle=NATURE_GROUND_COLORS[p.natureGround]??(p.asset==='flower-pot'?'#ba8d8d':'#86a275');ctx.beginPath();ctx.arc(...center,Math.min(3.5,Math.max(1.5,r*.55)),0,Math.PI*2);ctx.fill();continue}
   count++;
   ctx.fillStyle=colors[p.color]??'#bfaa82';ctx.strokeStyle=p.link?'#766b56':'#fff9e6';ctx.lineWidth=p.link?.85:1.15;
   const bw=b[1]-b[0],bh=b[3]-b[2];
   if(bw<7||bh<6){
    const size=Math.max(5.8,Math.min(7,Math.max(bw,bh)*.7)),[x,y]=center,q=size/2;ctx.beginPath();ctx.moveTo(x-q,y+q*.75);ctx.lineTo(x-q,y-q*.1);ctx.lineTo(x,y-q);ctx.lineTo(x+q,y-q*.1);ctx.lineTo(x+q,y+q*.75);ctx.closePath();ctx.fill();ctx.stroke();
   }else{
    ctx.beginPath();for(const poly of t.cells)path(ctx,poly,project,scratch);ctx.fill();ctx.stroke();
   }
   if(directLevels(p)>1){ctx.fillStyle='#fff7d8';ctx.beginPath();ctx.arc(...center,1.15,0,Math.PI*2);ctx.fill()}
   if(p.id===selected){ctx.strokeStyle='#456e60';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(...center,Math.max(6,Math.min(14,r+3)),0,Math.PI*2);ctx.stroke()}
  }
  return {markers,bounds,count}
 }
 function draw(view,plan,selected=null){
  const opacity=ctx?atlasAmount(view.zoom):0;if(!opacity){canvas.hidden=true;projectedMarkers=null;bitmap=null;return {opacity,full:false,visibleHouses:0,ms:0}}
  canvas.hidden=false;canvas.style.opacity=String(opacity);const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height,dpr=Math.min(1.5,devicePixelRatio||1),key=JSON.stringify([view,selected,rect.left,rect.top,w,h,dpr]);
  if(previous===plan&&signature===key)return {opacity,full:opacity>=.99,visibleHouses,ms:0,cachedPan:!!bitmap,cacheBytes:bitmap?bitmap.image.width*bitmap.image.height*4:0};
  const start=performance.now(),pw=Math.round(w*dpr),ph=Math.round(h*dpr);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}
  const guard=Math.ceil(72*dpr),cacheBytes=(pw+2*guard)*(ph+2*guard)*4,eligible=panCache&&opacity>=.99&&plan.places.length>=600&&rect.left===0&&rect.top===0&&cacheBytes<=8*1024*1024;
  let cachedPan=false;
  if(eligible){
   const stamp=cacheKey(view,rect,dpr,selected),origin=orthographicGroundProjector(view,rect)([0,0]);let dx=0,dy=0;
   if(bitmap?.plan===plan&&bitmap.stamp===stamp){dx=origin[0]-bitmap.origin[0];dy=origin[1]-bitmap.origin[1]}
   if(!bitmap||bitmap.plan!==plan||bitmap.stamp!==stamp||Math.abs(dx*dpr)>guard-2||Math.abs(dy*dpr)>guard-2){
    const image=bitmap?.image??document.createElement('canvas'),bw=pw+2*guard,bh=ph+2*guard;if(image.width!==bw||image.height!==bh){image.width=bw;image.height=bh}
    const art=paint(image.getContext('2d',{alpha:false}),view,plan,selected,rect,dpr,guard,true);bitmap={image,plan,stamp,selected,origin,markers:art.markers,bounds:art.bounds,guard,dpr};dx=dy=0
   }else cachedPan=true;
   // Integer physical-pixel crop prevents repeated texture filtering.
   // The displayed translation is quantized by at most half a device
   // pixel; all picking uses the exact requested camera, never the crop.
   ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(bitmap.image,guard-Math.round(dx*dpr),guard-Math.round(dy*dpr),pw,ph,0,0,pw,ph);
   visibleHouses=0;for(let i=0;i<plan.places.length;i++){if(plan.places[i].kind!=='house')continue;const b=bitmap.bounds,k=i*4;if(b[k+1]+dx>=-10&&b[k]+dx<=w+10&&b[k+3]+dy>=-10&&b[k+2]+dy<=h+10)visibleHouses++}
   projectedMarkers=null;
  }else{
   bitmap=null;const art=paint(ctx,view,plan,selected,rect,dpr);visibleHouses=art.count;projectedMarkers={plan,view:JSON.stringify(view),rect:[rect.left,rect.top,w,h].join(':'),markers:art.markers}
  }
  previous=plan;signature=key;lastMs=performance.now()-start;return {opacity,full:opacity>=.99,visibleHouses,ms:lastMs,cachedPan,cacheBytes:bitmap?cacheBytes:0}
 }
 function hit(view,plan,x,y,includeGarden=false){
  if(!ctx||atlasAmount(view.zoom)<.6)return null;const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return null;
  let best=null,d=Infinity;const project=orthographicGroundProjector(view,rect),cached=projectedMarkers?.plan===plan&&projectedMarkers.view===JSON.stringify(view)&&projectedMarkers.rect===[rect.left,rect.top,rect.width,rect.height].join(':')?projectedMarkers.markers:null;
  const reusable=bitmap?.plan===plan&&bitmap.stamp===cacheKey(view,rect,bitmap.dpr,bitmap.selected),shift=reusable?project([0,0]):null,deltaX=shift?shift[0]-bitmap.origin[0]:0,deltaY=shift?shift[1]-bitmap.origin[1]:0;
  for(let i=0;i<plan.places.length;i++){const p=plan.places[i];if(p.kind!=='house'&&!includeGarden)continue;const at=i*3;if(reusable){const r=bitmap.markers[at+2],limit=Math.min(d,Math.max(6,r+2))+1e-6;if(Math.abs(x-bitmap.markers[at]-deltaX)>limit||Math.abs(y-bitmap.markers[at+1]-deltaY)>limit)continue}const m=cached?null:marker(p,project),cx=cached?cached[at]:m.center[0],cy=cached?cached[at+1]:m.center[1],radius=cached?cached[at+2]:m.r,dx=x-cx,dy=y-cy,limit=Math.min(d,Math.max(6,radius+2));if(Math.abs(dx)>limit||Math.abs(dy)>limit)continue;const dist=Math.hypot(dx,dy);if(dist>Math.max(6,radius+2)||dist>=d)continue;d=dist;best=p}
  if(!best)return null;const p=best;if(p.kind==='garden')return {place:p,point:p.anchor,part:'map'};
  // Resolve the actual room only for the final nearest marker, preserving
  // the same tie order without repeatedly scanning provisional winners.
  const cell=p.cells.reduce((a,b)=>{const pa=project(directWorld(p,a[0]*DIRECT_LIMITS.room,a[1]*DIRECT_LIMITS.room)),pb=project(directWorld(p,b[0]*DIRECT_LIMITS.room,b[1]*DIRECT_LIMITS.room));return Math.hypot(pa[0]-x,pa[1]-y)<=Math.hypot(pb[0]-x,pb[1]-y)?a:b});
  return {place:p,cell,point:directWorld(p,cell[0]*DIRECT_LIMITS.room,cell[1]*DIRECT_LIMITS.room),level:directTop(p,cell),face:null,roof:false,part:'map'}
 }
 return Object.freeze({draw,hit})
}
