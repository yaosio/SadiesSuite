import * as THREE from '../../vendor/three.module.min.js';
import {DIRECT_LIMITS,joinGeometry,deriveJoinState} from '../model/index.js?v=0.17.37';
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
// A render-only cottage treatment occupies the original checked owner
// envelope. Exact room/entry/roof solids and the save are untouched.
const archPaint=new Map();
function archedArt(face){
 const key=face.axis+':'+face.sign;if(archPaint.has(key))return archPaint.get(key);
 const f=face.axis*2+(face.sign===1?1:0),xy=pts=>face.axis===0?pts.map(([x,y])=>[y,x]):pts;
 const outline=[[104,92],[920,92],[920,522],...Array.from({length:13},(_,i)=>[Math.round(512+408*Math.cos(i*Math.PI/12)),Math.round(522+408*Math.sin(i*Math.PI/12))]),[104,92]];
 const result=[{face:f,points:xy(outline),color:'#fff2d8',width:78},{face:f,points:xy([[512,105],[512,915]]),color:'#fff2d8',width:53},{face:f,points:xy([[110,525],[914,525]]),color:'#fff2d8',width:53}];
 archPaint.set(key,result);return result;
}
export function storybookFacade(piece,joins,owner,house){
 const raw=facadeRenderPiece(piece,joins,owner);
 if(!['cottage','villa','townhouse'].includes(house?.style)||!owner||owner.kind||owner.part.startsWith('furniture-'))return raw;
 const part=owner.part;
 // The existing eave panel joins the roof without a bevel gap.
 if(part==='roof'&&raw.shape==='panel')return {...raw,material:'paint',tint:'#fff0ce'};
 if(part==='roof'&&['wedge','pyramid','dome'].includes(raw.shape))return {...raw,material:'storybook-roof',softRoof:true,tint:({'azure':'#669f9f','coral':'#d38e79','sage':'#82a47d','plum':'#ae92ba','ochre':'#d4ad72','stone':'#91a7b0'})[raw.color]??raw.tint};
 if(part==='wall'||part==='lintel')return {...raw,material:'storybook-plaster'};
 if(part==='window'&&house.style!=='townhouse'&&[0,1].includes(house.variant)&&raw.art?.length&&owner.face&&raw.size[1]>.65&&raw.size[2-owner.face.axis]>.75&&!raw.joinHull&&!raw.joinMask)
  return {...raw,archAxis:owner.face.axis,art:archedArt(owner.face),material:'paint',tint:'#77acb5'};
 if(['sill','window-cap','shutter','awning','base-trim','window-box','step'].includes(part))return {...raw,material:'paint',tint:part==='shutter'?'#83a6a0':part==='awning'&&raw.color!=='wood'&&raw.color!=='cream'?({'azure':'#8bb9b6','coral':'#dc9a88','sage':'#a2b88a','plum':'#b4a0c1','ochre':'#ddb97d','stone':'#a4b5bd'})[raw.color]??'#fff0ce':'#fff0ce',...(['slab','block'].includes(raw.shape)&&!raw.joinHull&&!raw.joinMask?{smallFacade:true}:{})};
 return raw;
}
// Dense instance ownership filter, used only while a whole replacement
// household is active. No source geometry or live GPU buffer dimensions
// change, and the original ordering returns exactly when art is hidden.
export function compactStorybookBatch(b){
 if(!b.storyDirty)return false;b.storyDirty=false;
 const a=b.mesh.instanceMatrix.array,hidden=b.items.some(item=>item.mesh.userData.storybookHidden);
 if(!hidden){if(b.fullMatrices){a.set(b.fullMatrices);b.fullMatrices=null}b.mesh.count=b.items.length}
 else{b.fullMatrices??=a.slice();let n=0;for(let i=0;i<b.items.length;i++)if(!b.items[i].mesh.userData.storybookHidden){a.set(b.fullMatrices.subarray(i*16,i*16+16),n*16);n++}b.mesh.count=n}
 b.mesh.instanceMatrix.needsUpdate=true;return true
}
export const sourceKey=p=>JSON.stringify([p.shape,p.size,p.position,p.rotation,p.tilt,p.color,p.material,p.tint,p.joinMask,p.joinHull?.key??null,p.art,!!p.smallFacade,p.archAxis??null,!!p.softRoof]);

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

// Only exactly coincident, exactly collinear endpoints with two incident
// segments can omit their two buried caps. At forks, turns, short strokes,
// or nonidentical endpoints, preserve the original geometry. Render-only:
// no save/model connectivity or collision rule is changed.
export function createStraightRoadJoinProjector({roundTurns=false}={}){
 const ends=new Map(),records=new Map(),projected=new Map();let previous=null,output=null;
 const minLength=DIRECT_LIMITS.roadHalf+.06;
 const key=p=>p.join(',');
 const straight=(k)=>{
  const list=ends.get(k);if(list?.size!==2)return false;const [a,b]=list.values();
  return a.r!==b.r&&a.length>=minLength&&b.length>=minLength&&a.x*b.x+a.z*b.z<0&&Math.abs(a.x*b.z-a.z*b.x)<=1e-10*a.length*b.length
 };
 // A ribbon bend owns exactly one full round join at each shared
 // endpoint. The ordinary straight/legacy projector is unchanged.
 const join=(point,id)=>{const k=key(point);if(straight(k))return 0;const list=ends.get(k);if(!roundTurns||!list||list.size<2)return 1;return [...list.keys()].sort()[0]===id?2:0};
 function project(roads){
  if(roads===previous)return output;const next=new Map(roads.map(r=>[r.id,r])),dirty=new Set(),affected=new Set();
  const touch=k=>{dirty.add(k);for(const id of ends.get(k)?.keys()??[])affected.add(id)};
  for(const [id,r] of records)if(next.get(id)!==r){
   for(const end of ['a','b']){const k=key(r[end]);touch(k);const list=ends.get(k);list?.delete(id);if(!list?.size)ends.delete(k)}
   projected.delete(id)
  }
  for(const [id,r] of next)if(records.get(id)!==r){
   affected.add(id);
   for(const [end,other] of [['a','b'],['b','a']]){
    const p=r[end],q=r[other],x=q[0]-p[0],z=q[1]-p[1],k=key(p),list=ends.get(k)??new Map();
    touch(k);list.set(id,{r,x,z,length:Math.hypot(x,z)});ends.set(k,list)
   }
  }
  for(const k of dirty)for(const id of ends.get(k)?.keys()??[])affected.add(id);
  for(const id of affected){const r=next.get(id);if(!r)continue;const a=join(r.a,id),b=join(r.b,id),old=projected.get(id);if(old?.raw===r&&old.a===a&&old.b===b)continue;
   projected.set(id,{raw:r,a,b,record:a!==1||b!==1?{...r,...(a!==1?{joinA:a}:{}),...(b!==1?{joinB:b}:{})}:r})
  }
  records.clear();for(const [id,r] of next)records.set(id,r);previous=roads;output=roads.map(r=>projected.get(r.id).record);return output
 }
 return Object.freeze({project});
}
export const deriveStraightRoadJoins=roads=>createStraightRoadJoinProjector().project(roads);
