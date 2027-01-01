import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import * as T from '../vendor/three.module.min.js';
const base=new URL('../content/character-lab/',import.meta.url),b=await readFile(new URL('sadie-walk.glb',base)),meta=JSON.parse(await readFile(new URL('sadie-walk.json',base))),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=28+n;
function accessor(i){
 const a=g.accessors[i],v=g.bufferViews[a.bufferView],count={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type],type={5121:[1,'readUInt8'],5123:[2,'readUInt16LE'],5125:[4,'readUInt32LE'],5126:[4,'readFloatLE']}[a.componentType],stride=v.byteStride??(count*type[0]),off=bin+(v.byteOffset??0)+(a.byteOffset??0);
 return Array.from({length:a.count},(_,k)=>Array.from({length:count},(_,j)=>b[type[1]](off+k*stride+j*type[0])))
}
const prim=g.meshes[0].primitives[0],position=accessor(prim.attributes.POSITION),joints=accessor(prim.attributes.JOINTS_0),weights=accessor(prim.attributes.WEIGHTS_0),uv=accessor(prim.attributes.TEXCOORD_0),skin=g.skins[0],inverse=accessor(skin.inverseBindMatrices).map(v=>new T.Matrix4().fromArray(v)),clip=g.animations.find(a=>a.name==='Sadie Walk'),idle=g.animations.find(a=>a.name==='Sadie Idle');
function channelsFor(clip){const channels=new Map();for(const c of clip.channels){const s=clip.samplers[c.sampler];channels.set(c.target.node+':'+c.target.path,{time:accessor(s.input).map(v=>v[0]),values:accessor(s.output),interpolation:s.interpolation})}return channels}const channels=channelsFor(clip),idleChannels=channelsFor(idle);
const times=[...channels.values()].find(c=>c.time.length>2).time;
function sample(node,path,t,def,ch){const tr=ch.get(node+':'+path);if(!tr)return def;let i=tr.time.findIndex(v=>v>=t-1e-8);if(i<0)i=tr.time.length-1;if(i===0||tr.interpolation==='STEP'||Math.abs(tr.time[i]-t)<1e-7)return tr.values[i];const u=(t-tr.time[i-1])/(tr.time[i]-tr.time[i-1]);if(path==='rotation')return new T.Quaternion().fromArray(tr.values[i-1]).slerp(new T.Quaternion().fromArray(tr.values[i]),u).toArray();return tr.values[i-1].map((v,k)=>v+u*(tr.values[i][k]-v))}
function matrices(t,ch=channels){const world=[],visit=(i,parent)=>{const v=g.nodes[i],m=new T.Matrix4().compose(new T.Vector3().fromArray(sample(i,'translation',t,v.translation??[0,0,0],ch)),new T.Quaternion().fromArray(sample(i,'rotation',t,v.rotation??[0,0,0,1],ch)),new T.Vector3().fromArray(sample(i,'scale',t,v.scale??[1,1,1],ch)));world[i]=parent.clone().multiply(m);for(const child of v.children??[])visit(child,world[i])};for(const i of g.scenes[g.scene??0].nodes)visit(i,new T.Matrix4());return skin.joints.map((j,i)=>world[j].clone().multiply(inverse[i]))}
function deformed(i,ms){const p=new T.Vector3(),v=new T.Vector3().fromArray(position[i]);for(let k=0;k<4;k++)if(weights[i][k])p.addScaledVector(v.clone().applyMatrix4(ms[joints[i][k]]),weights[i][k]);return p}
test('Sadie export has one real skinned mesh, 28 normalized joints, authentic colors and cyclic motion',()=>{
 assert.equal(g.meshes.length,1);assert.equal(g.meshes[0].primitives.length,1);assert.equal(g.skins.length,1);assert.equal(skin.joints.length,28);assert.equal(prim.mode??4,4);assert.equal(g.accessors[prim.indices].count/3,meta.triangles);assert.equal(clip.name,'Sadie Walk');assert.ok(idle&&idle.channels.length>0);assert.ok(position.length>5000&&position.length<14000);const img=g.images[g.textures[g.materials[0].pbrMetallicRoughness.baseColorTexture.index].source],iv=g.bufferViews[img.bufferView],png=b.subarray(bin+(iv.byteOffset??0),bin+(iv.byteOffset??0)+iv.byteLength);assert.equal(img.mimeType,'image/png');assert.equal(png.readUInt32BE(16),meta.coatTextureSize);assert.equal(png.readUInt32BE(20),meta.coatTextureSize);assert.ok(png.length>1000&&png.length<512*512*4);
 assert.ok(Math.abs(times[0])<1e-6&&Math.abs(times.at(-1)-meta.periodSeconds)<1e-6);
 for(let i=0;i<position.length;i++){assert.ok(weights[i].every(w=>Number.isFinite(w)&&w>=0));assert.ok(Math.abs(weights[i].reduce((s,w)=>s+w,0)-1)<1e-5);assert.ok(joints[i].every(j=>j>=0&&j<28));assert.ok(uv[i].every(c=>Number.isFinite(c)&&c>=-.00001&&c<=1.00001))}
 const a=matrices(0),z=matrices(times.at(-1)),mid=matrices(meta.periodSeconds*.25);let change=0;
 for(let i=0;i<position.length;i++){const p=deformed(i,a),q=deformed(i,z),r=deformed(i,mid);assert.ok(q.distanceTo(p)<.0001,'loop seam');assert.ok(r.toArray().every(Number.isFinite));change=Math.max(change,p.distanceTo(r))}
 assert.ok(change>.05,'actual visible limb displacement');
});
test('actual exported skinned paws plant on the ground with four-beat contact timing and tiny slip',()=>{
 const tags={BR:0,FR:.205,BL:.50,FL:.705},feet=new Map();
 for(const tag of Object.keys(tags)){const j=skin.joints.findIndex(i=>g.nodes[i].name==='paw_'+tag),ids=position.map((p,i)=>({p,i})).filter(({p,i})=>p[1]<.052&&joints[i].some((x,k)=>x===j&&weights[i][k]>.95)).map(({i})=>i);assert.ok(ids.length>=5,tag+' sole samples');feet.set(tag,ids)}
 let minSupport=4,slip=0,minHeight=Infinity,maxLift=0,last=new Map();
 for(const t of times.slice(0,-1)){
  const m=matrices(t);let support=0;
  for(const [tag,ids] of feet){const j=skin.joints.findIndex(i=>g.nodes[i].name==='paw_'+tag),center=new T.Vector3().setFromMatrixPosition(inverse[j].clone().invert()).applyMatrix4(m[j]),points=ids.map(i=>deformed(i,m)),height=Math.min(...points.map(p=>p.y));minHeight=Math.min(minHeight,height);
   const phase=((t/meta.periodSeconds-tags[tag])%1+1)%1,contact=phase<meta.stanceFraction-1e-5;
   if(contact){support++;assert.ok(height<.025,tag+' no floor contact '+height);const prev=last.get(tag);if(prev?.contact)slip=Math.max(slip,Math.abs(center.x-prev.x+meta.speedMps*(t-prev.t)))}
   else maxLift=Math.max(maxLift,height);
   last.set(tag,{contact,x:center.x,t});
  }
  minSupport=Math.min(minSupport,support);
 }
 console.log('Sadie actual skin contacts:',{minSupport,slipM:slip,minHeightM:minHeight,maxLiftM:maxLift});
 assert.ok(minSupport>=2);assert.ok(slip<.003,'toe pivot stance slip '+slip);assert.ok(minHeight>-.018,'floor penetration '+minHeight);assert.ok(maxLift>.04,'feet do not lift');
});

test('relaxed idle moves body and tail while all four actual soles remain planted',()=>{
 const times=[...idleChannels.values()].find(c=>c.time.length>2).time;assert.ok(Math.abs(times.at(-1)-meta.idleSeconds)<1e-6);
 const a=matrices(0,idleChannels),z=matrices(times.at(-1),idleChannels),m=matrices(.73,idleChannels);
 let change=0;for(let i=0;i<position.length;i++){const p=deformed(i,a),q=deformed(i,z),r=deformed(i,m);assert.ok(q.distanceTo(p)<.0001);change=Math.max(change,p.distanceTo(r));if(position[i][1]<.035&&joints[i].some((j,k)=>g.nodes[skin.joints[j]].name.startsWith('paw_')&&weights[i][k]>.98))assert.ok(r.distanceTo(p)<.002)}
 assert.ok(change>.01,'idle tail/body motion');
});

test('walking paw prints directly register on a narrow track, with continuous hind swing and responsive body and tail',()=>{
 const joint=(name,t)=>{const j=skin.joints.findIndex(i=>g.nodes[i].name===name);assert.ok(j>=0);return new T.Vector3().setFromMatrixPosition(inverse[j].clone().invert()).applyMatrix4(matrices(t)[j])};
 const per=meta.periodSeconds,stride=meta.speedMps*per;
 for(const [side,phase] of [['R',0],['L',.5]]){
  const h=joint('paw_B'+side,phase*per),f=joint('paw_F'+side,(phase+.205)*per);
  const prevFrontX=f.x+stride*(.205-1);
  assert.ok(Math.abs(h.x-prevFrontX)<.009,side+' direct-register error '+Math.abs(h.x-prevFrontX));
  assert.ok(Math.abs(h.z-f.z)<.009,side+' lateral footprint mismatch');
 }
 const lf=joint('paw_FL',.705*per),rf=joint('paw_FR',.205*per),track=Math.abs(lf.z-rf.z);
 assert.ok(track>.035&&track<.075,'walking stance width '+track);
 let maxHindStep=0,maxHindJerk=0,tailMin=Infinity,tailMax=-Infinity,pelvisMin=Infinity,pelvisMax=-Infinity;
 for(let i=0;i<times.length;i++){
  const t=times[i],tail=joint('tail_5',t),hips=joint('pelvis',t);tailMin=Math.min(tailMin,tail.z);tailMax=Math.max(tailMax,tail.z);pelvisMin=Math.min(pelvisMin,hips.z);pelvisMax=Math.max(pelvisMax,hips.z);
  if(i>0)for(const side of ['L','R']){
   const a=joint('paw_B'+side,times[i-1]),b=joint('paw_B'+side,t);maxHindStep=Math.max(maxHindStep,a.distanceTo(b));
   if(i>1){const c=joint('paw_B'+side,times[i-2]);maxHindJerk=Math.max(maxHindJerk,b.clone().sub(a).sub(a.clone().sub(c)).length())}
  }
 }
 console.log('Sadie direct-register, motion:',{track,tailExcursion:tailMax-tailMin,pelvisExcursion:pelvisMax-pelvisMin,maxHindStep,maxHindJerk});
 assert.ok(maxHindStep<.065,'hind paw teleports '+maxHindStep);
 assert.ok(maxHindJerk<.025,'hind paw velocity discontinuity '+maxHindJerk);
 assert.ok(tailMax-tailMin>.16,'tail does not visibly swing');
 assert.ok(pelvisMax-pelvisMin>.035,'pelvis does not shift weight');
});
