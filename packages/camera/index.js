// Pure camera geometry: no DOM, renderer, clock, or mutable shared state.
const HALF_TURN=Math.PI, QUARTER=HALF_TURN/2, BASE=HALF_TURN/4;
export const ISOMETRIC_PITCH=Math.asin(1/Math.sqrt(3));
export const LIMITS=Object.freeze({minZoom:.5,maxZoom:3.4,minPitch:Math.PI/12,maxPitch:Math.PI*5/12,maxTarget:60});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const angle=y=>((y+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
const quarter=y=>angle(BASE+Math.round((y-BASE)/QUARTER)*QUARTER);
const freeze=s=>Object.freeze({...s,target:Object.freeze([...s.target])});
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
    return freeze({...s,zoom:clamp(s.zoom*factor,LIMITS.minZoom,LIMITS.maxZoom)});
  }
  case 'pan':{
    const right=number(c.right),back=number(c.back),cos=Math.cos(s.yaw),sin=Math.sin(s.yaw);
    return freeze({...s,target:[clamp(s.target[0]+right*cos+back*sin,-LIMITS.maxTarget,LIMITS.maxTarget),clamp(s.target[1]-right*sin+back*cos,-LIMITS.maxTarget,LIMITS.maxTarget)]});
  }
  default:throw Error('Unknown camera command: '+c.type);
 }
}
export function cameraFrame(s,aspect){
 if(!Number.isFinite(aspect)||aspect<=0)throw Error('Invalid viewport aspect ratio');
 const verticalSpan=13/s.zoom*Math.max(1,1.05/aspect),fov=42;
 const distance=s.mode==='free'?verticalSpan/2/Math.tan(fov*Math.PI/360):25;
 const h=distance*Math.cos(s.pitch);
 return Object.freeze({projection:s.mode==='free'?'perspective':'orthographic',verticalSpan,fov,
  position:Object.freeze([s.target[0]+h*Math.sin(s.yaw),distance*Math.sin(s.pitch),s.target[1]+h*Math.cos(s.yaw)]),
  target:Object.freeze([s.target[0],0,s.target[1]]),aspect});
}
