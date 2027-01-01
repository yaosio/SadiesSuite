import {spatial} from '../packages/model/continuous-space.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createDirectEditor,emptyDirectPlan,loadDirectPlan,directPlacement,directDoor,DIRECT_LIMITS,directLevels,directTop,buildDirectAssetDetails} from '../packages/model/index.js';
import {initialView,viewCommand,fitGrowthPoints,cameraFrame} from '../packages/camera/index.js';
const stroke=(e,brush,a,b,opts)=>{assert.ok(e.begin(brush,a,opts));if(b)e.extend(b);return e.end({tap:!b})};
const tap=(e,brush,p)=>stroke(e,brush,p,null);
const near=(a,b,t=.00002)=>Math.hypot(a[0]-b[0],a[1]-b[1])<t;
test('player chooses a single building piece per gesture, continuous paths and garden anchors, no hidden population',()=>{
 const e=createDirectEditor(emptyDirectPlan(8)),blank=e.snapshot();assert.equal(blank.places.length+blank.roads.length,0);
 const house=stroke(e,'building',[1.37,-2.48],[8.37,-.48]);assert.equal(house.places.length,1);assert.equal(house.places[0].cells.length,1);assert.equal(house.roads.length,0);
 assert.deepEqual(house.places[0].anchor,[8.37,-.48]);assert.ok(Math.abs(house.places[0].yaw)>.05);
 const path=stroke(e,'path',[-10,10],[10,10]);assert.deepEqual(path.places,house.places);assert.ok(path.roads.length>=5);
 assert.deepEqual(path.roads[0].a,[-10,10]);assert.ok(path.roads.every(r=>r.a[1]===10&&r.b[1]===10));
 const garden=stroke(e,'garden',[-9,14],[6,14]);assert.deepEqual(garden.roads,path.roads);assert.deepEqual(garden.places[0],house.places[0]);
 assert.ok(garden.places.slice(1).every(p=>p.kind==='garden'&&p.anchor[1]===14));
 assert.deepEqual(loadDirectPlan(garden),garden);
});
test('buildings face arbitrary continuous path tangents and reserve a real doorway connection; stamps extend one room',()=>{
 const e=createDirectEditor(emptyDirectPlan(7)),path=stroke(e,'path',[-9,-3],[9,3]),first=tap(e,'building',[-2,3]);
 assert.equal(first.places.length,1);const p=first.places[0],t=directPlacement(p),door=directDoor(p);
 assert.ok(p.link&&first.roads.length>path.roads.length);assert.ok(Math.abs(p.yaw)>.05);assert.ok(door.front[1]<0);
 const road=first.roads.find(r=>r.id===p.link);assert.ok(near(road.a,door.approach,.002)||near(road.b,door.approach,.002));
 const stamp=[p.anchor[0]+t.right[0]*2.5,p.anchor[1]+t.right[1]*2.5],grown=tap(e,'building',stamp);
 assert.equal(grown.places.length,1);assert.equal(grown.places[0].cells.length,2);assert.equal(grown.places[0].id,p.id);assert.equal(grown.places[0].link,p.link);assert.deepEqual(grown.places[0].anchor,p.anchor);
 assert.ok(near(directDoor(grown.places[0]).approach,door.approach,.15), 'retains actual doorway when extending');
 const d=buildDirectAssetDetails(grown.places[0],{furnished:true});assert.ok(new Set(d.cells.map(c=>c.roomUse)).size>=2);assert.ok(d.cells.some(c=>c.dividers&&Object.values(c.dividers).includes('door')));
 e.replace(first);assert.deepEqual(e.snapshot(),first);assert.deepEqual(loadDirectPlan(grown),grown);
});
test('new path reorients only previously unconnected houses and builds real approaches; nearby houses connect',()=>{
 const e=createDirectEditor(emptyDirectPlan(12)),old=tap(e,'building',[0,0]);
 const after=stroke(e,'path',[3,-5],[3,5]);assert.notEqual(after.places[0].yaw,old.places[0].yaw);assert.equal(after.places[0].id,old.places[0].id);assert.deepEqual(after.places[0].anchor,old.places[0].anchor);assert.ok(after.places[0].link);
 const tied=after.places[0],more=stroke(e,'path',[-3,-5],[-3,5]);assert.deepEqual(more.places[0],tied,'do not reorient an already-linked house');assert.deepEqual(loadDirectPlan(more),more);
 assert.throws(()=>loadDirectPlan({...more,places:[{...more.places[0],link:'r999'}]}),/Invalid or overlapping town house/);
 e.replace(old);assert.deepEqual(e.snapshot(),old);
 const f=createDirectEditor(emptyDirectPlan(8));tap(f,'building',[0,0]);const two=tap(f,'building',[7,0]);
 assert.equal(two.places.length,2);assert.ok(two.roads.length&&two.places.every(p=>p.link));assert.ok(directDoor(two.places[0]).front[0]>.99&&directDoor(two.places[1]).front[0]<-.99);assert.deepEqual(loadDirectPlan(two),two);
 // A saved older direct house can face an earlier path without binding
 // metadata. Do not rotate it toward an unrelated later road.
 const prior=loadDirectPlan({type:'direct-town',version:1,seed:1,roads:[{id:'r0',a:[-1.5,3],b:[1.5,3]}],places:[{id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0]]}]});
 const legacy=createDirectEditor(prior),attached=stroke(legacy,'path',[3,-4],[3,4]);
 assert.equal(attached.places[0].yaw,0);assert.deepEqual(attached.places[0].anchor,[0,0]);assert.ok(attached.places[0].link);

});
test('direct collisions reject overlap, paths cannot cut through rooms, and canceled strokes restore exact saved world',()=>{
 const e=createDirectEditor(emptyDirectPlan(12)),p=tap(e,'building',[0,0]);
 assert.equal(p.places.length,1);assert.equal(tap(e,'garden',[0,0]).places.length,1);
 e.begin('path',[-4,0]);e.extend([4,0]);const partial=e.snapshot();assert.ok(partial.roads.length>0);
 assert.ok(partial.roads.every(r=>Math.min(r.a[0],r.b[0])>=1.75||Math.max(r.a[0],r.b[0])<=-1.75));
 assert.deepEqual(e.cancel(),p);
 assert.throws(()=>loadDirectPlan({...p,places:[p.places[0],{...p.places[0],id:'p1'}]}),/overlapping town house/);
 assert.throws(()=>loadDirectPlan({...p,roads:[{id:'r0',a:[-1,0],b:[1,0]}]}),/overlapping town house/);
 assert.ok(tap(e,'path',[8,8]).roads.length===1);
});
test('direct world is geographically larger and portrait Home fits distant houses',()=>{
 const e=createDirectEditor(emptyDirectPlan(11));tap(e,'building',[-220,-190]);const p=tap(e,'building',[212,230]);
 assert.equal(p.places.length,2);assert.equal(DIRECT_LIMITS.bound,256);assert.deepEqual(loadDirectPlan(p),p);
 const pts=[];for(const house of p.places){const t=directPlacement(house);for(const [x,z] of t.corners)pts.push([x,0,z],[x,t.height,z])}
 const v=fitGrowthPoints(viewCommand(initialView(),{type:'zoom',factor:1,range:'direct'}),pts,390/844),fr=cameraFrame(v,390/844),c=Math.cos(v.yaw),s=Math.sin(v.yaw),sp=Math.sin(v.pitch),cp=Math.cos(v.pitch);
 for(const [x,y,z] of pts){const right=(x-v.target[0])*c-(z-v.target[1])*s,up=(y-v.targetHeight)*cp-((x-v.target[0])*s+(z-v.target[1])*c)*sp;assert.ok(Math.abs(right)<=fr.verticalSpan*fr.aspect/2);assert.ok(Math.abs(up)<=fr.verticalSpan/2)}
 assert.equal(viewCommand(v,{type:'pan',right:1000,back:0}).range,'direct');
});

test('roof pieces are supported, independent columns stack, and erase removes the top before the ground',()=>{
 const e=createDirectEditor(emptyDirectPlan(42)),original=tap(e,'building',[0,0]),p=original.places[0];
 const roof=()=>stroke(e,'building',[0,0],null,{houseId:p.id,cell:[0,0],roof:true});
 for(let i=1;i<DIRECT_LIMITS.maxFloors;i++){const q=roof();assert.equal(directLevels(q.places[0]),i+1);assert.equal(directTop(q.places[0],[0,0]),i);assert.deepEqual(loadDirectPlan(q),q)}
 const full=e.snapshot();assert.equal(roof(),full);
 const d=buildDirectAssetDetails(full.places[0],{furnished:true});assert.ok(new Set(d.cells.map(c=>c.y??c.iy??c.cell?.[1])).size>=2);
 assert.throws(()=>loadDirectPlan({...original,places:[{...p,upper:[[0,0,2]]}]}),/Invalid or overlapping town house/);
 for(let i=DIRECT_LIMITS.maxFloors-1;i>0;i--){const q=stroke(e,'erase',[0,0],null,{houseId:p.id,cell:[0,0]});assert.equal(directLevels(q.places[0]),i)}
 assert.deepEqual(tap(e,'erase',[0,0]).places,[]);assert.equal(e.snapshot().nextPlace,1);assert.equal(tap(e,'building',[0,0]).places[0].id,'p1');
});
test('erase splits a straight home without reusing identities and retains supported floors',()=>{
 const e=createDirectEditor(emptyDirectPlan(3));tap(e,'building',[0,0]);stroke(e,'building',[0,0],[2.5,0],{houseId:'p0'});stroke(e,'building',[2.5,0],[5,0],{houseId:'p0'});
 const three=stroke(e,'building',[5,0],null,{houseId:'p0',cell:[2,0],roof:true});assert.equal(three.places[0].cells.length,3);
 const split=tap(e,'erase',[2.5,0]);assert.equal(split.places.length,2);assert.deepEqual(split.places.map(p=>p.id),['p0','p1']);assert.deepEqual(split.places[1].anchor,[5,0]);assert.equal(directLevels(split.places[1]),2);assert.deepEqual(loadDirectPlan(split),split);
 e.replace(three);assert.deepEqual(e.snapshot(),three);
 const sweep=stroke(e,'erase',[0,0],[5,0]);assert.equal(sweep.places.length,1);assert.equal(sweep.places[0].cells.length,1);assert.deepEqual(sweep.places[0].anchor,[5,0]);assert.equal(directLevels(sweep.places[0]),1,'one deletion per world column even after reanchor');
});
test('automatic approaches clean up without deleting drawn street; v1 migration preserves legacy records',()=>{
 const e=createDirectEditor(emptyDirectPlan(1)),street=stroke(e,'path',[-8,0],[8,0]),linked=tap(e,'building',[0,4]);assert.ok(linked.places[0].link&&linked.roads.some(r=>r.autoFor));
 const erased=tap(e,'erase',linked.places[0].anchor);assert.deepEqual(erased.roads,street.roads);assert.equal(erased.places.length,0);assert.ok(erased.nextRoad>street.nextRoad);
 const old={type:'direct-town',version:1,seed:street.seed,roads:street.roads,places:[]},migrated=loadDirectPlan(old);assert.equal(migrated.version,3);assert.deepEqual(migrated.roads,old.roads);assert.equal(migrated.nextRoad,street.roads.length);
 const g=tap(e,'garden',[8,8]);assert.equal(g.places.length,1);assert.equal(tap(e,'erase',[8,8]).places.length,0);assert.ok(tap(e,'erase',[-7,0]).roads.length<street.roads.length);
});
test('a curved street guides separate pieces while an explicit extension preserves the local frame',()=>{
 const e=createDirectEditor(emptyDirectPlan(19));e.begin('path',[-12,0]);for(const p of [[0,0],[6,3],[10,9],[10,16]])e.extend(p);e.end();
 for(const p of [[-7,-3.5],[5,-1.4],[13,9.5]])tap(e,'building',p);
 const homes=e.snapshot().places;assert.equal(homes.length,3);assert.ok(homes.every(p=>p.link));assert.ok(Math.abs(homes[0].yaw-homes[1].yaw)>.3);assert.ok(Math.abs(homes[1].yaw-homes[2].yaw)>.3);
 const a=homes[0],t=directPlacement(a),target=a.anchor.map((v,i)=>v+t.right[i]*-2.5);
 const extended=stroke(e,'building',a.anchor,target,{houseId:a.id});assert.equal(extended.places.length,3);assert.equal(extended.places[0].cells.length,2);assert.equal(extended.places[0].yaw,a.yaw);
});

test('an actual side wall tap and a touch near an occupied cell edge add one connected room',()=>{
 const e=createDirectEditor(emptyDirectPlan(1)),first=tap(e,'building',[0,0]),p=first.places[0];
 const a=stroke(e,'building',[1.24,0],null,{houseId:p.id,cell:[0,0],face:{axis:0,sign:1}});assert.equal(a.places[0].cells.length,2);assert.equal(a.places.length,1);
 e.replace(first);const b=tap(e,'building',[1.20,0]);assert.equal(b.places[0].cells.length,2);assert.equal(b.places.length,1);
});

test('road-only and garden-only snapshots reuse the untouched immutable collection',()=>{
 const e=createDirectEditor(emptyDirectPlan(5));e.begin('building',[0,0]);const home=e.end({tap:true});
 assert.ok(e.begin('path',[30,30]));const road=e.extend([45,30]);assert.equal(road.places,home.places);assert.notEqual(road.roads,home.roads);const path=e.end();
 assert.ok(e.begin('garden',[-30,-30]));const garden=e.extend([-35,-30]);assert.equal(garden.roads,path.roads);assert.notEqual(garden.places,path.places);assert.deepEqual(loadDirectPlan(e.end()),e.snapshot());
});

test('one street connects many nearby houses atomically while preserving unrelated houses and prior roads',()=>{
 const ps=[],styles=['cottage','townhouse','villa'],colors=['cream','sage','coral'];
 for(const z of [-5,5])for(let i=0;i<12;i++)ps.push({id:'p'+ps.length,kind:'house',anchor:[-35.75+i*6.5,z],yaw:0,style:styles[i%3],color:colors[i%3],variant:i%6,cells:[[0,0]]});
 ps.push({id:'p'+ps.length,kind:'house',anchor:[100,100],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0]]});
 const previousRoad={id:'r0',a:[95,70],b:[97,70]},initial=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:ps.length,nextRoad:1,places:ps,roads:[previousRoad]}),e=createDirectEditor(initial);
 assert.ok(e.begin('path',[-40,0]));e.extend([40,0]);const final=e.end();
 assert.equal(final.places.filter(p=>p.link).length,24);assert.deepEqual(final.places.at(-1),initial.places.at(-1));assert.deepEqual(final.roads[0],previousRoad);
 assert.deepEqual(loadDirectPlan(final),final);assert.deepEqual(e.replace(initial),initial);
});

test('spatial removal removes only that exact multi-bin item',()=>{const index=spatial(),a={id:'a'},b={id:'b'},handle=index.add(a,[-7,7,-7,7]);index.add(b,[0,9,0,9]);assert.deepEqual(index.query([-1,1,-1,1]),[a,b]);index.remove(handle);assert.deepEqual(index.query([-1,1,-1,1]),[b]);assert.deepEqual(index.query([-7,-6,-7,-6]),[]);index.remove(handle);assert.deepEqual(index.query([0,1,0,1]),[b])});

test('ordinary full replays validate the entire world but share unchanged certified record identities with Undo',()=>{
 const e=createDirectEditor(emptyDirectPlan(23));for(let i=0;i<40;i++){e.begin('building',[-45+i%10*9,-40+Math.floor(i/10)*10]);e.end({tap:true})}const before=loadDirectPlan(e.snapshot()),editor=createDirectEditor(before),again=loadDirectPlan(before);assert.deepEqual(again,before);for(let i=0;i<before.places.length;i++)assert.equal(again.places[i],before.places[i]);
 const h=before.places[0];editor.begin('shape',h.anchor,{houseId:h.id,shapeMode:'move'});editor.extend([h.anchor[0]+1,h.anchor[1]+1]);const after=editor.end();assert.notEqual(after.places[0],h);for(let i=1;i<before.places.length;i++)assert.equal(after.places[i],before.places[i]);assert.deepEqual(loadDirectPlan(after),after);
 const malformed={...after,places:[{...h,anchor:after.places[1].anchor},...after.places.slice(1)]};assert.throws(()=>loadDirectPlan(malformed));assert.deepEqual(editor.replace(before),before)
});

test('individually certified immutable rooms cannot bypass world collisions when combined',()=>{
 const h=(id,anchor)=>({id,kind:'house',anchor,yaw:0,style:'villa',color:'cream',variant:1,cells:[[0,0],[1,0]],upper:[[0,0,1]]});
 const a=loadDirectPlan({...emptyDirectPlan(4),nextPlace:1,places:[h('p0',[0,0])]}),b=loadDirectPlan({...emptyDirectPlan(4),nextPlace:2,places:[h('p1',[0,0])]});
 assert.throws(()=>loadDirectPlan({...a,nextPlace:2,places:[...a.places,...b.places]}),/Invalid or overlapping town house/);
 const c=loadDirectPlan({...emptyDirectPlan(4),nextPlace:2,places:[h('p1',[20,0])]});
 const joined=loadDirectPlan({...a,nextPlace:2,places:[...a.places,...c.places]});assert.equal(joined.places[0],a.places[0]);assert.equal(joined.places[1],c.places[0])
});
