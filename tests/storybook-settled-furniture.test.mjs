import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDirectAssetDetails,directFurnitureSupports,directWorld,loadDirectPlan,createDirectEditor,directStorybookPlacements} from '../packages/model/index.js';
import {straightJoints} from '../packages/model/direct-joints.js';
import {pullFlex} from '../packages/model/direct-flex.js';
import {cageField} from '../packages/model/direct-cage.js';
import {cageFurniturePose,settledFurniturePose} from '../packages/view3d/direct-warp.js';

const house={id:'p0',kind:'house',style:'cottage',color:'sage',variant:0,anchor:[1,2],yaw:.37,cells:Array.from({length:12},(_,i)=>[i,0])};
const town=p=>loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[p]});
test('settled legacy arc, joint and flex pose uses the checked local map, stays supported, and keeps one rigid pose for each furniture group',()=>{
 for(const p0 of [{...house,bend:.02},{...house,joints:straightJoints(house,0,0,.06)},{...house,flexNodes:pullFlex(undefined,[0,0],[.3,.7],5.5)}]){
  const p=town(p0).places[0],details=buildDirectAssetDetails(p,{furnished:true}),supports=directFurnitureSupports(details),unique=new Set(supports.values());
  assert.ok(unique.size>5);
  for(const support of unique){
   const pose=settledFurniturePose(p,support),local={...p,anchor:[0,0],yaw:0},expected=directWorld(local,support.x,support.z);
   assert.ok(Math.hypot(pose.a-expected[0],pose.b-expected[1])<1e-8);
   assert.ok(pose.scale>.5&&pose.scale<=1,JSON.stringify(pose));assert.ok(Math.abs(pose.c**2+pose.s**2-1)<1e-8);
   for(const x of [-1,-.5,0,.5,1])for(const z of [-1,-.5,0,.5,1]){
    const dx=support.half[0]*pose.scale*x,dz=support.half[1]*pose.scale*z;
    // Use the renderer's fitted footprint with a small inverse sampling
    // tolerance: floor strip triangles approximate the exact checked map.
    const [wx,wz]=[pose.a+pose.c*dx-pose.s*dz,pose.b+pose.s*dx+pose.c*dz];
    // Exact directLocal returns the checked local point.
    const localPoint = directLocalFor(local,[wx,wz]);
    assert.ok(support.rects.some(([l,r,t,u])=>localPoint[0]>=l-.015&&localPoint[0]<=r+.015&&localPoint[1]>=t-.015&&localPoint[1]<=u+.015),JSON.stringify({pose,localPoint,support}));
   }
  }
  assert.ok(directStorybookPlacements(details).every(q=>supports.has(q.ids[0])));
 }
});
import {directLocal as directLocalFor} from '../packages/model/index.js';

test('curved-pose generalization keeps actual cage path and rug support valid',()=>{
 const ed=createDirectEditor(town(house),{clayMesh:true}),p=ed.snapshot().places[0],at=directWorld(p,27.5,0);
 assert.ok(ed.begin('shape',at,{houseId:p.id,shapeMode:'move',localGrip:[27.5,0]}));
 for(let i=1;i<=18;i++)ed.extend([at[0]-i/18,at[1]+5*i/18],{clay:true});
 const checked=ed.end().places[0];assert.ok(checked.cage);
 const details=buildDirectAssetDetails(checked,{furnished:true}),supports=directFurnitureSupports(details),field=cageField(checked),placements=directStorybookPlacements(details);
 assert.ok(placements.some(q=>q.fitMode==='rug'));
 for(const q of placements){const support=supports.get(q.ids[0]);assert.ok(support&&q.ids.every(id=>supports.get(id)===support));const pose=cageFurniturePose(field,support);assert.ok(pose.scale>.5&&pose.scale<=1)}
});
