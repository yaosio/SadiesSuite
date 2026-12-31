// Optional maintainer tool: regenerate canonical primitive geometry data.
// Requires Python 3 with numpy and scipy; normal build/tests do not need them.
// Run from repo root: node tools/generate-shape-hulls.mjs
import * as THREE from '../vendor/three.module.min.js';
import {PRIMITIVE_PROFILES} from '../packages/model/primitive-profiles.js';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

function blockSeed(){
 const radius=.075,core=.5-radius,steps=6,geometry=new THREE.BoxGeometry(1,1,1,steps,steps,steps);
 const pos=geometry.attributes.position,point=new THREE.Vector3(),center=new THREE.Vector3(),normal=new THREE.Vector3();
 const sample=[-.5,-.477,-core,0,core,.477,.5],map=x=>sample[Math.max(0,Math.min(steps,Math.round((x+.5)*steps)))];
 for(let i=0;i<pos.count;i++){
  point.fromBufferAttribute(pos,i);point.set(map(point.x),map(point.y),map(point.z));
  center.copy(point).clampScalar(-core,core);normal.copy(point).sub(center).normalize();
  point.copy(center).addScaledVector(normal,radius);pos.setXYZ(i,point.x,point.y,point.z);
 }
 return geometry;
}
function latheSeed(name){return new THREE.LatheGeometry(PRIMITIVE_PROFILES[name].map(([r,y])=>new THREE.Vector2(r,y)),24);}
function wedgeSeed(){
 const shape=new THREE.Shape();shape.moveTo(-.405,-.4);shape.lineTo(.405,-.4);shape.lineTo(0,.395);shape.closePath();
 const geometry=new THREE.ExtrudeGeometry(shape,{depth:.86,bevelEnabled:true,bevelThickness:.07,bevelSize:.065,bevelSegments:3,curveSegments:1,steps:1});
 geometry.computeBoundingBox();const center=geometry.boundingBox.getCenter(new THREE.Vector3()),size=geometry.boundingBox.getSize(new THREE.Vector3());
 geometry.translate(-center.x,-center.y,-center.z);geometry.scale(1/size.x,1/size.y,1/size.z);return geometry;
}
const shapes={block:blockSeed(),panel:new THREE.BoxGeometry(1,1,1),cylinder:latheSeed('cylinder'),sphere:new THREE.SphereGeometry(.5,24,16),wedge:wedgeSeed(),cone:latheSeed('cone'),dome:latheSeed('dome')};
// A four-sided chamfered pyramid. Rings of identical octagonal shape
// with concave half-width profile define a convex solid. No runtime
// approximation: both rendering and collision use its canonical hull.
function pyramidVertices(){
 const rows=[[-.5,.43],[-.43,.5],[.46,.025],[.5,0]],out=[];
 for(const [y,r] of rows)for(const x of [-1,1])for(const z of [-1,1]){
  out.push([x*r,y,z*r*.88],[x*r*.88,y,z*r]);
 }
 return out;
}
const data={};for(const [name,g] of Object.entries(shapes)){
 const p=g.attributes.position;data[name]=Array.from({length:p.count},(_,i)=>[p.getX(i),p.getY(i),p.getZ(i)]);g.dispose();
}
data.pyramid=pyramidVertices();
// Straight aligned block joins: extend the full rounded-rectangle
// cross-section to a flush end plane. The resulting convex hull stays inside
// the same normalized box and removes only the end bevel; the opposite end
// and longitudinal corner roundings are unchanged. One axis at a time.
for(let axis=0;axis<3;axis++)for(let ends=1;ends<=3;ends++){
 const mask=ends<<(axis*2);
 data['block'+mask]=data.block.map(point=>{
  const v=[...point];
  if((ends&1)&&v[axis]<=-.425+1e-6)v[axis]=-.5;
  if((ends&2)&&v[axis]>=.425-1e-6)v[axis]=.5;
  return v;
 });
}
const script=fileURLToPath(new URL('./generate-shape-hulls.py',import.meta.url));
const job=spawnSync('python3',[script],{input:JSON.stringify(data),encoding:'utf8'});
if(job.stdout)process.stdout.write(job.stdout);if(job.stderr)process.stderr.write(job.stderr);
if(job.status!==0)process.exit(job.status??1);
