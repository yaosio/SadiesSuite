// A closed, sampled, arc-length curve; independent of renderer, clock and input.
// This is a diorama, not a race simulator. Cars hold lane-separated streams.
const wrap=(x,m)=>((x%m)+m)%m;
const cat=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
export const RACE_LOOP_POINTS=Object.freeze([[-6.5,-3.6],[-1.5,-4.2],[4.6,-4.1],[7.8,-2.3],[8.1,1.2],[5.5,3.8],[1.1,3.65],[-3.4,3.25],[-6.8,3.9],[-8.4,1],[-8.4,-1.4]].map(Object.freeze));
export function createRaceLoop(points=RACE_LOOP_POINTS,steps=20){
 if(!Array.isArray(points)||points.length<4||!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!Number.isInteger(steps)||steps<4||steps>100)throw Error('A closed loop requires finite points.');
 const samples=[],dist=[0],n=points.length;
 for(let i=0;i<n;i++)for(let j=0;j<steps;j++){
  const t=j/steps,a=points[wrap(i-1,n)],b=points[i],c=points[(i+1)%n],d=points[(i+2)%n],p=[cat(a[0],b[0],c[0],d[0],t),cat(a[1],b[1],c[1],d[1],t)];
  samples.push(p);
 }
 samples.push([...samples[0]]);
 for(let i=1;i<samples.length;i++){const d=Math.hypot(samples[i][0]-samples[i-1][0],samples[i][1]-samples[i-1][1]);if(d<1e-7)throw Error('Degenerate track segment');dist.push(dist.at(-1)+d)}
 return Object.freeze({samples:Object.freeze(samples.map(Object.freeze)),dist:Object.freeze(dist),length:dist.at(-1)});
}
function point(loop,s){
 const d=wrap(s,loop.length);let lo=0,hi=loop.dist.length-1;
 while(hi-lo>1){const mid=(hi+lo)>>1;if(loop.dist[mid]<=d)lo=mid;else hi=mid}
 const t=(d-loop.dist[lo])/(loop.dist[hi]-loop.dist[lo]),a=loop.samples[lo],b=loop.samples[hi];return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
}
export function racePose(loop,distance,lane=0){
 const [x,z]=point(loop,distance),a=point(loop,distance-.09),b=point(loop,distance+.09),dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
 const tx=dx/len,tz=dz/len;return {x:x+tz*lane,z:z-tx*lane,yaw:Math.atan2(tx,tz),tx,tz};
}
export const RACE_CARS=Object.freeze([
 {color:'#d87064',lane:-.69,phase:.02,speed:3.35},{color:'#619fac',lane:-.69,phase:.35,speed:3.35},{color:'#e5b75c',lane:-.69,phase:.69,speed:3.35},
 {color:'#8fae74',lane:.69,phase:.16,speed:3.92},{color:'#b789b3',lane:.69,phase:.49,speed:3.92},{color:'#f2c6a4',lane:.69,phase:.83,speed:3.92}
].map(Object.freeze));
export function raceCarPose(loop,car,time){
 if(!Number.isFinite(time))throw Error('Finite race time required');
 // All cars on a lane share the same speed envelope, keeping a safe gap.
 const phase=car.lane>0?1.7:0,travel=car.speed*time+.29*Math.sin(.8*time+phase),distance=car.phase*loop.length+travel;
 return racePose(loop,distance,car.lane+.045*Math.sin(time*1.8+car.phase*17));
}
