import test from 'node:test';import assert from 'node:assert/strict';
import {loadDirectPlan,emptyDirectPlan,createDirectEditor,directDoor} from '../packages/model/index.js';
import {closest,dist} from '../packages/model/continuous-space.js';
import {createHerdController} from '../packages/model/herd-controller.js';
const event=(kind,fingerprint,origin='player')=>({origin,kind,fingerprint,meaningful:true,point:[0,0]});
function fixture(){const places=[[-4,-3],[4,-3]].map((anchor,i)=>({id:'p'+i,kind:'house',anchor,yaw:0,style:'cottage',color:'cream',variant:i,cells:[[0,0]]})),p=loadDirectPlan({...emptyDirectPlan(13),places,nextPlace:2}),e=createDirectEditor(p,{natureMode:true,pathPull:true,ribbonPath:true});e.begin('path',[-7,0]);e.extend([7,0]);const a=e.end(),b=loadDirectPlan({...a,nextPlace:3,places:[...a.places,{id:'p2',kind:'garden',anchor:[5,1.8],yaw:0,scale:1,asset:'nature-patch'}]});return {a,b}}
test('quiet until two distinct meaningful committed changes; actual linked source, garden sink, one supported group, finite exit',()=>{
 const {a,b}=fixture(),h=createHerdController(),before=JSON.stringify(b);
 h.setTown(a);for(let i=0;i<100;i++)assert.equal(h.tick(i*1000),null);assert.equal(h.stats().plans,0);
 assert.equal(h.observe(a,event('road','r')).status,'armed');
 assert.equal(h.observe(a,event('decorate','fake')).status,'unchanged');
 assert.equal(h.observe(b,event('decorate','d','automatic')).status,'ignored');
 const started=h.observe(b,event('decorate','d'));assert.equal(started.status,'started');const s=started.herd;
 assert.equal(s.source.kind,'door');assert.equal(s.sink.id,'p2');assert.equal(s.sink.kind,'garden');assert.equal(s.count,12);
 assert.ok(dist([s.x,s.z],directDoor(b.places.find(p=>p.id===s.source.id)).approach)<=.46);
 const byId=new Map(b.roads.map(r=>[r.id,r]));let last=null,n=0;
 for(let t=0;t<20000;t+=50){const v=h.tick(t);if(!v)break;n++;last=v;assert.ok(h.supports(id=>byId.get(id)));assert.ok(b.roads.some(r=>closest([v.x,v.z],r.a,r.b).distance<=.52));}
 assert.ok(n>20);assert.ok(last.progress>.95);assert.ok(dist([last.x,last.z],s.sink.point)<.3);assert.equal(h.stats().exits,1);assert.equal(h.tick(999999),null);assert.equal(JSON.stringify(b),before);
 const restored=createHerdController({restore:h.save()});assert.equal(restored.observe(b,event('house','new')).status,'spent')
});
test('route edit invalidates herd; race lanes and disconnected origins cannot establish a route',()=>{
 const {a,b}=fixture(),h=createHerdController();h.observe(a,event('road','r'));assert.equal(h.observe(b,event('garden','g')).status,'started');
 const s=h.snapshot(),link=b.places.find(p=>p.id===s.source.id).link,removed={...b,roads:b.roads.filter(r=>r.id!==link)};h.setTown(removed);assert.equal(h.snapshot(),null);assert.equal(h.stats().invalidated,1);
 const race={...b,roads:b.roads.map(r=>({...r,surface:'raceway'}))},quiet=createHerdController();quiet.observe(a,event('road','r'));assert.equal(quiet.observe(race,event('garden','g')).status,'no-route');
});
test('near-limit distant roads are not graph-expanded; same event does not repeat',()=>{
 const {a,b}=fixture(),roads=[...b.roads];for(let i=0;i<3980;i++){const x=-150+(i%100)*3,z=40+Math.floor(i/100)*3;roads.push({id:'r'+roads.length,a:[x,z],b:[x+3,z]})}
 const large=loadDirectPlan({...b,roads,nextRoad:roads.length}),h=createHerdController();h.observe(a,event('road','r'));assert.equal(h.observe(large,event('garden','g')).status,'started');assert.equal(h.stats().graphRoads,b.roads.length);assert.equal(h.stats().plans,1);assert.equal(h.observe(large,event('garden','g')).status,'unchanged');
});
