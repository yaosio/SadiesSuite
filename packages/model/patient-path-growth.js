// Pure geometry proposal registry for contextual path wishes. No clocks,
// randomness, world mutation, simulation tick or per-frame computation.
import {add,sub,mul,norm,dist,q,segmentDistance} from './continuous-space.js?v=0.17.30';
const WIDTH=1.04,MAX_EDGES=16,MAX_PROBES=192;
const same=(a,b)=>dist(a,b)<1e-5;
const sharesEnd=(a,b)=>same(a.a,b.a)||same(a.a,b.b)||same(a.b,b.a)||same(a.b,b.b);
const rot=(p,a)=>[Math.cos(a)*p[0]-Math.sin(a)*p[1],Math.sin(a)*p[0]+Math.cos(a)*p[1]];
function* sideLoop(intent){
 const points=intent.points??[];if(points.length<3)return;
 const middle=[Math.floor((points.length-1)*.25),Math.floor((points.length-1)*.50),Math.floor((points.length-1)*.75)],center=intent.center??points.reduce((a,p)=>add(a,mul(p,1/points.length)),[0,0]);
 for(const i of [...new Set([0,points.length-1,...middle])]){
  const origin=points[i],neighbor=points[i===0?1:i-1],delta=i===0||i===points.length-1?sub(origin,neighbor):sub(origin,center),length=norm(delta);if(length<.01)continue;
  const outward=mul(delta,1/length);
  // A short branch, then an independently closed oval in a vacant pocket.
  // Start with a continuation, then alternate the two sides.
  for(const angle of [0,Math.PI/3,-Math.PI/3,Math.PI*.67,-Math.PI*.67]){
   const dir=rot(outward,angle),normal=[-dir[1],dir[0]];
   for(const radius of [2.65,3.05]){
    const join=q(add(origin,mul(dir,2.1))),center=add(join,mul(dir,radius)),ring=[join];
    const N=12;
    for(let k=1;k<N;k++){const theta=Math.PI*2*k/N;ring.push(q(add(center,add(mul(dir,-radius*Math.cos(theta)),mul(normal,radius*.88*Math.sin(theta))))))}
    ring.push(join);
    const edges=[{a:origin,b:join},...ring.slice(1).map((p,k)=>({a:ring[k],b:p}))];
    yield {edges,ring,center,kind:'grow-side-loop'}
   }
  }
 }
}
const registry=Object.freeze({'grow-side-loop':sideLoop});
export function patientGrowthProposal(intent,{canEdge,clearInterior,maxRecords=MAX_EDGES}){
 const generate=registry[intent.action];if(!generate)return null;
 let probes=0;
 for(const c of generate(intent)){
  if(c.edges.length>Math.min(maxRecords,MAX_EDGES)||c.edges.reduce((n,e)=>n+dist(e.a,e.b),0)>18||!clearInterior(c.ring))continue;
  let valid=true;const accepted=[];
  for(const edge of c.edges){
   if(probes++>=MAX_PROBES)return null;
   if(!canEdge(edge,intent)||accepted.some(v=>!sharesEnd(edge,v)&&segmentDistance(edge.a,edge.b,v.a,v.b)<WIDTH)){valid=false;break}
   accepted.push(edge)
  }
  if(valid)return Object.freeze({...c,edges:Object.freeze(c.edges.map(e=>Object.freeze({a:Object.freeze([...e.a]),b:Object.freeze([...e.b])}))),ring:Object.freeze(c.ring.map(p=>Object.freeze([...p]))),center:Object.freeze([...c.center]),probes});
 }
 return null
}
