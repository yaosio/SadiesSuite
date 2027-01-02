// Pure camera geometry: no DOM, renderer, clock, or mutable shared state.
const HALF_TURN=Math.PI, QUARTER=HALF_TURN/2, BASE=HALF_TURN/4;
export const ISOMETRIC_PITCH=Math.asin(1/Math.sqrt(3));
export const TOY_ZOOM=Object.freeze({min:.15,max:8});
export const GROWTH_ZOOM=Object.freeze({min:.06,max:8});
export const DIRECT_ZOOM=Object.freeze({min:.015,max:8});
export const DIRECT_REVEAL=Object.freeze({start:.32,full:.78});
export function directRevealProgress(z){const t=Math.max(0,Math.min(1,(z-DIRECT_REVEAL.start)/(DIRECT_REVEAL.full-DIRECT_REVEAL.start)));return t*t*(3-2*t)}
export const LIMITS=Object.freeze({minZoom:.5,maxZoom:3.4,minPitch:Math.PI/12,maxPitch:Math.PI*5/12,maxTarget:60});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const angle=y=>((y+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
const quarter=y=>angle(BASE+Math.round((y-BASE)/QUARTER)*QUARTER);
const freeze=s=>Object.freeze({...s,target:Object.freeze([...s.target])});
const focusHeightLimit=range=>range==='direct'?100:20;
const targetLimit=range=>range==='direct'?256:LIMITS.maxTarget;
const zoomRange=range=>range==='direct'?DIRECT_ZOOM:range==='growth'?GROWTH_ZOOM:range==='toy'?TOY_ZOOM:{min:LIMITS.minZoom,max:LIMITS.maxZoom};
export function initialView(mode='restricted'){
 if(mode!=='restricted'&&mode!=='free')throw Error('Unknown camera mode');
 return freeze({mode,yaw:BASE,pitch:ISOMETRIC_PITCH,zoom:1,target:[0,0]});
}
export function viewCommand(s,c){
 if(!s||!c||typeof c.type!=='string')throw Error('Camera command required');
 const number=n=>{if(!Number.isFinite(n))throw Error('Camera command requires a finite number');return n};
 switch(c.type){
  case 'reset':return initialView(s.mode);
  case 'mode':{
    if(c.mode!=='restricted'&&c.mode!=='free')throw Error('Unknown camera mode');
    return freeze({...s,mode:c.mode,yaw:c.mode==='restricted'?quarter(s.yaw):s.yaw,pitch:c.mode==='restricted'?ISOMETRIC_PITCH:s.pitch});
  }
  case 'turn':{
    let step=number(c.steps);if(!Number.isInteger(step))throw Error('Turn requires whole steps');
    return freeze({...s,yaw:angle(s.yaw+QUARTER*step)});
  }
  case 'orbit':{
    if(s.mode!=='free')throw Error('Free orbit requires the free camera');
    return freeze({...s,yaw:angle(s.yaw+number(c.yaw)),pitch:clamp(s.pitch+number(c.pitch),LIMITS.minPitch,LIMITS.maxPitch)});
  }
  case 'zoom':{
    const factor=number(c.factor);if(factor<=0)throw Error('Zoom factor must be positive');
    if(c.range!==undefined&&!['toy','growth','direct'].includes(c.range))throw Error('Unknown zoom range');
    const range=c.range??s.range,limits=zoomRange(range);
    return freeze({...s,...(range?{range}:{}),zoom:clamp(s.zoom*factor,limits.min,limits.max)});
  }
  case 'focus':{
    const x=number(c.x),z=number(c.z),height=number(c.height),zoom=number(c.zoom);
    if(zoom<=0||height<0||height>focusHeightLimit(c.range??s.range))throw Error('Invalid focus');
    if(c.range!==undefined&&!['toy','growth','direct'].includes(c.range))throw Error('Unknown zoom range');
    const range=c.range??s.range,limits=zoomRange(range);
    return freeze({...s,...(range?{range}:{}),target:[clamp(x,-targetLimit(range),targetLimit(range)),clamp(z,-targetLimit(range),targetLimit(range))],targetHeight:height,zoom:clamp(zoom,limits.min,limits.max)});
  }
  case 'pan':{
    const right=number(c.right),back=number(c.back),cos=Math.cos(s.yaw),sin=Math.sin(s.yaw);
    return freeze({...s,target:[clamp(s.target[0]+right*cos+back*sin,-targetLimit(s.range),targetLimit(s.range)),clamp(s.target[1]-right*sin+back*cos,-targetLimit(s.range),targetLimit(s.range))]});
  }
  default:throw Error('Unknown camera command: '+c.type);
 }
}
export function cameraFrame(s,aspect){
 if(!Number.isFinite(aspect)||aspect<=0)throw Error('Invalid viewport aspect ratio');
 const verticalSpan=13/s.zoom*Math.max(1,1.05/aspect),fov=42;
 let distance=s.mode==='free'?verticalSpan/2/Math.tan(fov*Math.PI/360):(s.range==='toy'||s.range==='growth'||s.range==='direct')?Math.max(25,verticalSpan*.9):25;
 const targetHeight=s.targetHeight??0;
 let far;
 if(s.mode==='restricted'&&s.range==='direct'){
  // Orthographic projection does not depend on distance. For a visible
  // point at screen-up u, its depth toward the camera equals
  // (y-targetHeight)/sin(pitch) - u*cot(pitch). Cover the entire playable
  // height envelope and the ground for EVERY screen position, including
  // a tower whose top is in view while its footprint is far offscreen.
  const sp=Math.sin(s.pitch),halfDepth=verticalSpan/2*Math.cos(s.pitch)/sp,margin=2;
  distance=Math.max(distance,(focusHeightLimit('direct')-targetHeight)/sp+halfDepth+margin);
  far=distance+(targetHeight+1)/sp+halfDepth+margin;
 }
 const h=distance*Math.cos(s.pitch);
 return Object.freeze({projection:s.mode==='free'?'perspective':'orthographic',verticalSpan,fov,
  position:Object.freeze([s.target[0]+h*Math.sin(s.yaw),targetHeight+distance*Math.sin(s.pitch),s.target[1]+h*Math.cos(s.yaw)]),
  target:Object.freeze([s.target[0],targetHeight,s.target[1]]),aspect,distance,...(far!==undefined?{far}:{})});
}

// All app gestures use these same orthographic projection equations;
// the viewport includes its actual screen origin and the chosen plane
// height so camera motion never depends on a stale rendered frame.
function viewportInfo(view,r){if(view.mode!=='restricted')throw Error('Orthographic view required');if(!r||!Number.isFinite(r.width)||!Number.isFinite(r.height)||r.width<=0||r.height<=0)throw Error('Positive viewport required');const left=r.left??r.x??0,top=r.top??r.y??0;return {left,top,w:r.width,h:r.height,u:cameraFrame(view,r.width/r.height).verticalSpan/r.height}}
export function orthographicProjector(view,viewport){
 const {left,top,w,h,u}=viewportInfo(view,viewport),c=Math.cos(view.yaw),s=Math.sin(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch),height=view.targetHeight??0,[tx,tz]=view.target;
 return ([x,y,z])=>{
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))throw Error('Finite world point required');
  const dx=x-tx,dz=z-tz;return [left+w/2+(dx*c-dz*s)/u,top+h/2-((y-height)*cp-(dx*s+dz*c)*sp)/u]
 }
}
// Ground-only projector shares the exact orthographic equations and can
// write into a reusable pair for high-volume atlas edge/corner projection.
export function orthographicGroundProjector(view,viewport){
 const {left,top,w,h,u}=viewportInfo(view,viewport),c=Math.cos(view.yaw),s=Math.sin(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch),height=view.targetHeight??0,[tx,tz]=view.target;
 return ([x,z],out=[0,0])=>{if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('Finite world point required');const dx=x-tx,dz=z-tz;out[0]=left+w/2+(dx*c-dz*s)/u;out[1]=top+h/2-((0-height)*cp-(dx*s+dz*c)*sp)/u;return out}
}
export function projectWorldPoint(view,viewport,point){return orthographicProjector(view,viewport)(point)}
export function screenPlanePoint(view,viewport,x,y,height=0){
 if(![x,y,height].every(Number.isFinite))throw Error('Finite screen point required');
 const {left,top,w,h,u}=viewportInfo(view,viewport),right=(x-left-w/2)*u,up=(top+h/2-y)*u,back=((height-(view.targetHeight??0))*Math.cos(view.pitch)-up)/Math.sin(view.pitch),c=Math.cos(view.yaw),s=Math.sin(view.yaw);
 return [view.target[0]+right*c+back*s,view.target[1]-right*s+back*c];
}
export function preserveScreenAnchor(before,after,viewport,x,y,height=0){
 const a=screenPlanePoint(before,viewport,x,y,height),b=screenPlanePoint(after,viewport,x,y,height),dx=a[0]-b[0],dz=a[1]-b[1],c=Math.cos(after.yaw),s=Math.sin(after.yaw);
 return viewCommand(after,{type:'pan',right:dx*c-dz*s,back:dx*s+dz*c});
}

// Continuous town fit: use the actual projected conservative bounds and
// recompute the span after target/height clamping, so the same guarantee
// holds near the world edges and for narrow portrait screens.
export function fitGrowthPoints(view,points,aspect){
 if(!Number.isFinite(aspect)||aspect<=0||!Array.isArray(points)||!points.length||!points.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))throw Error('Finite fit points and aspect required.');
 const c=Math.cos(view.yaw),s=Math.sin(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch);
 const projected=points.map(([x,y,z])=>{const depth=x*s+z*c;return [x*c-z*s,y*cp-depth*sp,depth]});
 const bounds=axis=>projected.reduce(([lo,hi],p)=>[Math.min(lo,p[axis]),Math.max(hi,p[axis])],[Infinity,-Infinity]);
 const middle=axis=>{const [lo,hi]=bounds(axis);return (lo+hi)/2};
 const right=middle(0),up=middle(1),depth=middle(2),height=clamp((up+depth*sp)/cp,0,focusHeightLimit(view.range));
 // If the ideal height is negative, shift depth instead of clipping the fit.
 const adjustedDepth=(height*cp-up)/sp;
 const range=view.range==='direct'?'direct':'growth',focused=viewCommand(view,{type:'focus',x:right*c+adjustedDepth*s,z:-right*s+adjustedDepth*c,height,zoom:1,range});
 const [x,z]=focused.target,tr=x*c-z*s,tu=height*cp-(x*s+z*c)*sp;
 let halfX=0,halfY=0;
 for(const [r,u] of projected){halfX=Math.max(halfX,Math.abs(r-tr));halfY=Math.max(halfY,Math.abs(u-tu))}
 const span=Math.max((halfX+.3)*2/(.86*aspect),(halfY+.3)*2/.77);
 return viewCommand(focused,{type:'zoom',factor:13*Math.max(1,1.05/aspect)/span,range});
}

export {centralRoom,foregroundOccluders,floorFrame} from './toy-focus.js?v=0.17.35';
