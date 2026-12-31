import test from 'node:test';import assert from 'node:assert/strict';
import {emptyGrowthPlan,createGrowthEditor,loadGrowthPlan,growthPlacement,growthCanAppend,buildGrowthAsset,GROWTH_STYLES,GROWTH_COLORS,GROWTH_ASSETS,GROWTH_LIMITS,halfExtents} from '../packages/model/index.js';
function swipe(e,points){assert.equal(e.begin(points[0]),true);for(const p of points.slice(1))e.extend(p);return e.end()}
const line=(a,b,n)=>Array.from({length:n+1},(_,i)=>a.map((x,j)=>x+(b[j]-x)*i/n));
test('continuous placement is deterministic across subdivisions of a gesture and not quarter-turn constrained',()=>{
 const plans=[2,10,80].map(n=>swipe(createGrowthEditor(emptyGrowthPlan(6)),line([-9.1,1.2],[9.2,6.9],n)));
 assert.deepEqual(plans[0],plans[1]);assert.deepEqual(plans[1],plans[2]);assert.ok(plans[0].roads.length>=4);
 const p=plans[0],roads=new Map(p.roads.map(r=>[r.id,r]));assert.deepEqual(loadGrowthPlan(p),p);
 const houses=p.places.filter(v=>v.kind==='house');assert.ok(houses.length>=5);assert.ok(new Set(houses.map(v=>v.color)).size>=3);
 for(const v of houses){const t=growthPlacement(v,roads.get(v.road)),d=[t.anchor[0]-t.center[0],t.anchor[1]-t.center[1]],n=Math.hypot(...d);assert.ok(Math.abs(d[0]/n-t.front[0])<1e-9&&Math.abs(d[1]/n-t.front[1])<1e-9);assert.ok(Math.abs(t.yaw/(Math.PI/2)-Math.round(t.yaw/(Math.PI/2)))>.05);assert.ok(t.access&&t.step)}
});
test('whole strokes are append-only, cancel/undo invalidate lineage, reload maintains exact plan',()=>{
 const e=createGrowthEditor(emptyGrowthPlan(1)),base=e.snapshot();e.begin([-10,0]);e.extend([0,-2]);const mid=e.snapshot();assert.ok(growthCanAppend(base,mid));e.extend([10,0]);const final=e.end();assert.ok(growthCanAppend(mid,final));assert.deepEqual(loadGrowthPlan(JSON.parse(JSON.stringify(final))),final);
 assert.ok(!growthCanAppend(final,base));e.replace(base);assert.ok(!growthCanAppend(final,e.snapshot()));const existing=e.snapshot();e.begin([0,0]);e.extend([7,2]);assert.ok(e.snapshot().roads.length);assert.deepEqual(e.cancel(),existing);
});
test('invalid imported town records cannot bypass exact street, footprint, access or asset rules',()=>{
 const p=swipe(createGrowthEditor(emptyGrowthPlan(3)),line([-10,-2],[10,2],20)),r=p.roads[0],house=p.places.find(x=>x.kind==='house');
 assert.throws(()=>loadGrowthPlan({...p,seed:undefined}),/growth plan/);
 assert.throws(()=>loadGrowthPlan({...p,roads:[...p.roads,{...r,id:'r'+p.roads.length}]}),/street/);
 assert.throws(()=>loadGrowthPlan({...p,places:[...p.places,{...house,id:'p'+p.places.length}]}),/overlapping place/);
 assert.throws(()=>loadGrowthPlan({...p,places:p.places.map(v=>v===house?{...v,variant:99}:v)}),/asset/);
 assert.throws(()=>loadGrowthPlan({...p,places:p.places.map(v=>v===house?{...v,road:'missing'}:v)}),/frontage/);
 assert.throws(()=>loadGrowthPlan({...p,roads:[{id:'r0',a:[0,0],b:[100,100]}],places:[]}),/street/);
});
test('all reusable model templates are ordinary validated solids inside their promised continuous envelope',()=>{
 for(const style of GROWTH_STYLES)for(const color of GROWTH_COLORS)for(let variant=0;variant<6;variant++){
  const model=buildGrowthAsset({kind:'house',style,color,variant});assert.ok(model.pieces.length>=20);assert.ok(model.pieces.some(p=>p.art.length),'paint preserved');
  for(const piece of model.pieces){const h=halfExtents(piece);for(const [i,axis] of [0,2].entries())assert.ok(Math.abs(piece.position[axis])+h[axis]<=GROWTH_LIMITS.houseHalf[i]+1e-6)}
 }
 for(const asset of GROWTH_ASSETS)assert.ok(buildGrowthAsset({kind:'garden',asset}).pieces.length>=2);
});
test('larger locally varied town replays exactly, local index eliminates most hypothetical whole-town candidates',()=>{
 const e=createGrowthEditor(emptyGrowthPlan(2));
 for(let j=0;j<12;j++)swipe(e,Array.from({length:61},(_,i)=>[-25+i*.8,-32+j*6+3*Math.sin(i*.12)]));
 const p=e.snapshot(),s=e.statistics();assert.ok(p.roads.length>40&&p.places.length>65);assert.deepEqual(loadGrowthPlan(p),p);
 assert.ok(new Set(p.places.filter(v=>v.kind==='house').map(v=>v.style)).size>=2);
 assert.ok(s.roadCandidates+s.placeCandidates<s.allPairCandidates*.35,JSON.stringify(s));
 console.log('Growth index:',p.roads.length,'streets,',p.places.length,'places',s);
});

test('revisiting developed streets finds real small gaps without adding repeated streets or endlessly adding pots',()=>{
 const e=createGrowthEditor(emptyGrowthPlan(123)),points=Array.from({length:61},(_,i)=>[-22+i*.7,-5+5*Math.sin(i/60*Math.PI)]);
 const first=swipe(e,points),later=swipe(e,points);assert.deepEqual(later.roads,first.roads);
 assert.ok(later.places.length>first.places.length);
 assert.ok(later.places.slice(first.places.length).every(p=>p.asset==='flower-pot'));
 assert.deepEqual(swipe(e,points),later);assert.deepEqual(loadGrowthPlan(later),later);
});

test('showcase is a valid, intentionally varied town using every house family',async()=>{
 const {readFileSync}=await import('node:fs'),p=JSON.parse(readFileSync(new URL('../content/examples/little-town-growth.json',import.meta.url),'utf8'));
 assert.deepEqual(loadGrowthPlan(p),p);
 const homes=p.places.filter(v=>v.kind==='house');assert.ok(homes.length>=25);
 for(const style of GROWTH_STYLES){const count=homes.filter(p=>p.style===style).length;assert.ok(count>=3&&count<homes.length*.60,style)}
 assert.ok(homes.some(p=>p.style==='townhouse'&&p.variant>=4));
 assert.ok(p.places.some(p=>p.asset==='flower-pot'));
});

test('reserved local green openings permit the second stroke to join both sides at one continuous junction',()=>{
 for(const angle of [0,.37,.92,1.37])for(let seed=1;seed<=12;seed++){
  const c=Math.cos(angle),s=Math.sin(angle),map=([x,z])=>[4+x*c-z*s,-3+x*s+z*c],inverse=([x,z])=>[(x-4)*c+(z+3)*s,-(x-4)*s+(z+3)*c];
  const e=createGrowthEditor(emptyGrowthPlan(seed)),first=swipe(e,line([-20,0],[20,0],60).map(map));
  // Reloading before the cross stroke must preserve all latent planning opportunities.
  const replay=createGrowthEditor(first),stroke=line([0,-18],[0,18],60).map(map);
  const p=swipe(e,stroke);assert.deepEqual(swipe(replay,stroke),p);assert.deepEqual(loadGrowthPlan(p),p);
  assert.deepEqual(p.roads.slice(0,first.roads.length),first.roads);assert.deepEqual(p.places.slice(0,first.places.length),first.places);
  const branches=p.roads.slice(first.roads.length).map(r=>({r,a:inverse(r.a),b:inverse(r.b)}));
  const up=branches.find(({a,b})=>Math.abs(a[1])<.02&&b[1]>.8),down=branches.find(({a,b})=>Math.abs(a[1])<.02&&b[1]<-.8);
  assert.ok(up&&down,`missing crossing at ${angle}, seed ${seed}`);assert.deepEqual(up.r.a,down.r.a,'both branches meet at the same actual point');
 }
});
