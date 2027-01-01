import * as THREE from '../../vendor/three.module.min.js';
import {DIRECT_LIMITS,joinGeometry,deriveJoinState} from '../model/index.js?v=0.17.5';
export const entry=(geometry,material,matrix,cast=true,order=0)=>({geometry,material,matrix,cast,order});
// Compile exposed capsule surfaces independently of world/chunk state.
const visibleFaces=(g,groups)=>{const index=g.index.array,indices=g.groups.filter(v=>groups.includes(v.materialIndex)).flatMap(v=>Array.from(index.subarray(v.start,v.start+v.count)));g.setIndex(indices);g.clearGroups();return g};
export function createRoadGeometry(){return {roadStrip:visibleFaces(new THREE.BoxGeometry(1,.028,1),[2,4,5]),roadCap:visibleFaces(new THREE.CylinderGeometry(.5,.5,.028,12,1,false,0,Math.PI),[0,1]),roadJoin:visibleFaces(new THREE.CylinderGeometry(.5,.5,.028,16,1,false),[0,1])}}
export function buildPathEntries(r,mid,{edge,paving,roadStrip,roadCap,roadJoin,surfaceOffset=0}){
  const a=[r.a[0]-mid[0],r.a[1]-mid[1]],b=[r.b[0]-mid[0],r.b[1]-mid[1]],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),w=DIRECT_LIMITS.roadHalf*2,rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(-dz,dx));
  const strip=(width,y)=>new THREE.Matrix4().compose(new THREE.Vector3(0,y,0),rotation,new THREE.Vector3(len,1,width));
  const reverse=rotation.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI)),cap=(p,width,y,back)=>new THREE.Matrix4().compose(new THREE.Vector3(p[0],y,p[1]),back?reverse:rotation,new THREE.Vector3(width,1,width));
  const out=[];for(const [material,width,y] of [[edge,w+.1,.003],[paving,w,.018+surfaceOffset]]){out.push(entry(roadStrip,material,strip(width,y),false));
   for(const [pt,back,join] of [[a,true,r.joinA],[b,false,r.joinB]]){
    if(join===0)continue;out.push(entry(join===2&&roadJoin?roadJoin:roadCap,material,cap(pt,width,y+(join===2?.0009:0),back),false))
   }}
  return out;
 }

 const tinyFacadeParts=new Set(['window','sill','window-cap','window-box','shutter','pilaster','base-trim','trim','entry-lantern-cap','step']);
export const facadeRenderPiece=(piece,joins,owner)=>{const raw=joinGeometry(piece,joins);return owner&&tinyFacadeParts.has(owner.part)&&['block','slab'].includes(raw.shape)&&!raw.joinHull&&!raw.joinMask?{...raw,smallFacade:true}:raw};
export const sourceKey=p=>JSON.stringify([p.shape,p.size,p.position,p.rotation,p.tilt,p.color,p.material,p.tint,p.joinMask,p.joinHull?.key??null,p.art,!!p.smallFacade]);

// Generated modern shells already use exact flush structural panels.
// Automatic bevel melding is an authoring feature, not a requirement for
// every decoration. Retain structural/furniture joins only; the ordinary
// model still validates every original solid and candidate join collision.
const directJoins=new WeakMap();
export function directJoinState(details){
 let result=directJoins.get(details);if(result)return result;
 if(details.cells?.length&&details.cells.every(c=>c.appearance!==undefined)){
  const ids=new Set(details.model.pieces.filter(p=>{const o=details.owners[p.id];return o&&(['floor','wall','lintel','roof'].includes(o.part)||o.part.startsWith('furniture-'))&&['block','slab','sphere'].includes(p.shape)&&!p.art?.length}).map(p=>p.id));result=deriveJoinState(details.model,ids)
 }else result=deriveJoinState(details.model);
 directJoins.set(details,result);return result
}
