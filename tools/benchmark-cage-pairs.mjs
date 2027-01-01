import {makeBuildingCage,beginCagePull,cageGrip,cagePoint,advanceCagePull,validCage} from '../packages/model/direct-graph-lab.js';
import assert from 'node:assert/strict';
const fixtures=[
 ['strip',Array.from({length:120},(_,i)=>[i,0])],
 ['branch',[...Array.from({length:100},(_,i)=>[i,0]),...Array.from({length:20},(_,i)=>[30,i+1]),...Array.from({length:20},(_,i)=>[70,-i-1])]],
 ['square',Array.from({length:144},(_,i)=>[i%12,Math.floor(i/12)])],
 ['hook',[...Array.from({length:12},(_,i)=>[i,0]),[11,1],[11,2],...Array.from({length:11},(_,i)=>[10-i,2])]]
];
const percentile=(x,p)=>[...x].sort((a,b)=>a-b)[Math.floor(x.length*p)];
for(const [name,cells] of fixtures){const cage=makeBuildingCage(cells),grip=cageGrip(cage,cells.length-1),at=cagePoint(cage.initial,grip),a=beginCagePull(cage,cage.initial,grip),b=beginCagePull(cage,cage.initial,grip);a.contactCache=null;const times=[[],[]];let contacts=0,blocked=0;
 for(let i=1;i<=100;i++){const point=name==='hook'?[at[0]+(i>40?(i-40)*.14:0),at[1]-Math.min(i,40)*.13]:[at[0]+Math.sin(i*.09)*8,at[1]+(1-Math.cos(i*.09))*8];const q=[];for(const [j,s] of [[0,a],[1,b]]){let t=performance.now();q.push(advanceCagePull(s,point));times[j].push(performance.now()-t)}assert.deepEqual(q[0],q[1]);assert.ok(validCage(cage,q[1].positions));contacts+=q[1].contacts;blocked+=+q[1].blocked}
 console.log(JSON.stringify({name,rooms:cells.length,contacts,blocked,oldMedian:percentile(times[0],.5),newMedian:percentile(times[1],.5),oldP95:percentile(times[0],.95),newP95:percentile(times[1],.95),...b.contactCache.stats()}));
}
