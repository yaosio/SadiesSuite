import test from 'node:test';import assert from 'node:assert/strict';
import {createDirectEditor,emptyDirectPlan,loadDirectPlan,directDoor,roadLoopFacts,DIRECT_LIMITS,directPlacement} from '../packages/model/index.js';
import {RIBBON_SETTINGS,ribbonArc} from '../packages/model/ribbon-path.js';
import {dist,dot,norm,sub,roadRectDistance,segmentDistance} from '../packages/model/continuous-space.js';
import {createStraightRoadJoinProjector} from '../packages/view3d/direct-render-parts.js';
const editor=plan=>createDirectEditor(plan??emptyDirectPlan(1),{ribbonPath:true});
const stroke=(e,points,divide=1,brush='path',opts={})=>{
 assert.ok(e.begin(brush,points[0],opts));
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];for(let k=1;k<=divide;k++)e.extend([a[0]+(b[0]-a[0])*k/divide,a[1]+(b[1]-a[1])*k/divide])}
 return e.end({tap:points.length===1})
};
const roundtrip=p=>assert.deepEqual(loadDirectPlan(p),p);
function curvature(roads){let max=0;for(let i=1;i<roads.length;i++){const a=roads[i-1],b=roads[i],x=sub(a.b,a.a),y=sub(b.b,b.a);if(dist(a.b,b.a)>1e-5)continue;const turn=Math.acos(Math.max(-1,Math.min(1,dot(x,y)/norm(x)/norm(y))));max=Math.max(max,2*Math.sin(turn/2)/((norm(x)+norm(y))/2))}return max}
function connected(roads){for(let i=1;i<roads.length;i++)assert.deepEqual(roads[i-1].b,roads[i].a,'accepted ribbon segments share exact endpoint')}
test('gridless S ribbon is invariant to coalesced sample subdivision and only tessellates actual turns',()=>{
 const points=[[-18,0],[-9,0],[-4,5],[1,5],[6,0],[13,0]],a=stroke(editor(),points),b=stroke(editor(),points,8);
 assert.deepEqual(a,b);connected(a.roads);roundtrip(a);assert.ok(dist(a.roads.at(-1).b,points.at(-1))<.08);
 assert.ok(curvature(a.roads)<=1/RIBBON_SETTINGS.radius+.002);assert.ok(a.roads.some(r=>dist(r.a,r.b)<.7));
 const straight=stroke(editor(),[[-40,-8],[40,-8]]);assert.equal(straight.roads.length,52);assert.deepEqual(straight.roads.at(-1).b,[40,-8]);assert.ok(straight.roads.every(r=>r.a[1]===-8&&r.b[1]===-8));connected(straight.roads);
});
test('sharp corners are rounding arcs, small steps still satisfy checked road length, fast reverse retraces',()=>{
 const e=editor(),corner=stroke(e,[[0,0],[8,0],[8,8]]);connected(corner.roads);roundtrip(corner);
 assert.ok(curvature(corner.roads)<=1/RIBBON_SETTINGS.radius+.002);assert.ok(corner.roads.every(r=>dist(r.a,r.b)>=.32-1e-6));
 assert.ok(corner.roads.some(r=>r.a[0]>8&&r.a[1]>0)); // rounded end, not a painted right-angle gap
 assert.equal(ribbonArc([0,0],0,[-2,0]).length,0,'no U-turn loop from a reverse sample');
 const e2=editor(),base=stroke(e2,[[-10,-2],[10,-2]]),reverse=stroke(e2,[[10,-2],[-10,-2]],1);assert.deepEqual(reverse,base);
 const reverseFine=stroke(e2,[[-10,-2],[10,-2]],12);assert.deepEqual(reverseFine,base);
 const parallel=stroke(e2,[[-10,-1.12],[10,-1.12]],12);assert.deepEqual(parallel,base,'no overlapping nearly parallel paint');
 const slightlyOverlapping=stroke(e2,[[-10,-.98],[10,-.98]],12);assert.deepEqual(slightlyOverlapping,base,'exact road width prevents even slight parallel overlap');
 const separate=stroke(e2,[[-10,-.7],[10,-.7]]);assert.ok(separate.roads.length>base.roads.length,'separate paths with legal clearance remain possible');roundtrip(separate)
});
test('rounded closed ribbon creates graph loop and exact endpoint join, T/crossing graph reuse without rewriting roads',()=>{
 const e=editor(),loop=stroke(e,[[-8,0],[8,0],[8,8],[-8,8],[-8,0]]);
 connected(loop.roads);roundtrip(loop);assert.equal(roadLoopFacts(loop.roads).cycleCount,1);assert.deepEqual(loop.roads.at(-1).b,loop.roads[0].a);
 const graph=roadLoopFacts(loop.roads);assert.ok(graph.inside([0,4]));
 const crossed=stroke(e,[[0,-4],[0,12]]);assert.ok(crossed.roads.length>loop.roads.length);assert.deepEqual(crossed.roads.slice(0,loop.roads.length),loop.roads);
 assert.ok(roadLoopFacts(crossed.roads).junctionNear([0,0]));assert.ok(roadLoopFacts(crossed.roads).cycleCount>=2);roundtrip(crossed);
 const join=stroke(e,[[3,11],[3.03,8.4]]);assert.ok(join.roads.length>crossed.roads.length);assert.ok(join.roads.slice(crossed.roads.length).some(r=>crossed.roads.some(s=>segmentDistance(r.a,r.b,s.a,s.b)<1e-5)));roundtrip(join);
});
test('accepted ribbon cannot tunnel through locked obstacles; cancel and undo restore exact old record and door link',()=>{
 const house={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0]]},doc=loadDirectPlan({...emptyDirectPlan(7),nextPlace:1,places:[house]}),e=editor(doc),partial=stroke(e,[[-8,0],[8,0]]);
 assert.ok(partial.roads.length>0);assert.ok(partial.roads.every(r=>r.a[0]<-1.5&&r.b[0]<-1.5),'no continuation on far side of blocked house');connected(partial.roads);roundtrip(partial);
 const prior=e.snapshot();assert.ok(e.begin('path',[-10,-8]));e.extend([10,-8]);assert.ok(e.snapshot().roads.length>prior.roads.length);assert.deepEqual(e.cancel(),prior);
 const d=directDoor(doc.places[0]),path=stroke(editor(doc),[d.approach,[d.approach[0]+d.front[0]*6,d.approach[1]+d.front[1]*6]],1,'path',{houseId:'p0'});assert.ok(path.places[0].link);assert.ok(path.roads.some(r=>r.id===path.places[0].link));roundtrip(path);
 const undo=editor(path);assert.deepEqual(undo.replace(doc),doc);roundtrip(undo.snapshot())
});
test('exact round ribbon joints own one shared disc, ordinary projector and immutable records unchanged',()=>{
 const roads=[{id:'r0',a:[0,0],b:[2,0]},{id:'r1',a:[2,0],b:[3,1]},{id:'r2',a:[3,1],b:[4,2]}],old=JSON.stringify(roads),ordinary=createStraightRoadJoinProjector().project(roads),ribbon=createStraightRoadJoinProjector({roundTurns:true}),p=ribbon.project(roads);
 assert.equal(ordinary[0].joinB,undefined);assert.equal(p[0].joinB,2);assert.equal(p[1].joinA,0);assert.equal(p[1].joinB,0);assert.equal(p[2].joinA,0);
 const next=roads.slice(1),after=ribbon.project(next);assert.equal(after[0].joinA,undefined);assert.equal(after[0].joinB,0);assert.equal(JSON.stringify(roads),old)
});
