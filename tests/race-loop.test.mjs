import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRaceLoop,racePose,raceCarPose,RACE_CARS,buildHouseholdObject} from '../packages/model/index.js';
test('closed race loop has a continuous pose across the seam and independent stable lane streams',()=>{
 const l=createRaceLoop();assert.ok(l.length>30);
 const a=racePose(l,0),b=racePose(l,l.length);assert.deepEqual(a,b);
 for(let t=0;t<240;t+=.37){
  const poses=RACE_CARS.map(c=>raceCarPose(l,c,t));
  for(const p of poses)assert.ok([p.x,p.z,p.yaw].every(Number.isFinite));
  for(let i=0;i<poses.length;i++)for(let j=i+1;j<poses.length;j++)assert.ok(Math.hypot(poses[i].x-poses[j].x,poses[i].z-poses[j].z)>.9,'visual cars must have clearance');
 }
 assert.equal(buildHouseholdObject('race-spectator').model.pieces.length,6);
});
