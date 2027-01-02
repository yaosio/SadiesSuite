import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {resolve,extname} from 'node:path';
import {emptyDirectPlan,loadDirectPlan,unpackDirectSave,directDoor,roadLoopFacts} from '../packages/model/index.js';import {projectWorldPoint} from '../packages/camera/index.js';import {dist,segmentDistance} from '../packages/model/continuous-space.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'},server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),base='http://127.0.0.1:'+server.address().port+'/apps/workshop/';
const old='ordinary-town-must-not-change';
async function setup({name='toy.html',width=390,height=824,touch=true,plan=emptyDirectPlan(9)}={}){
 const nature=name==='nature-town.html',key=nature?'sadies-direct-nature-ribbon-v3':'sadies-direct-test-ribbon-v3',other=nature?'sadies-direct-nature-v3':'sadies-direct-test-v3';
 const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(({key,other,plan,old})=>{localStorage.setItem(key,JSON.stringify(plan));localStorage.setItem(other,old)},{key,other,plan,old});
 await page.goto(base+name+'?ribbon=1&direct-test=1&clay=1&storybook=1'+(nature?'&nature-test=1':''));await page.waitForFunction(()=>document.querySelector('#town').dataset.view);
 assert.ok((await page.locator('#app-version').getAttribute('data-profile-version')).includes('Ribbon paths'));
 await page.mouse.move(width/2,height/2);await page.mouse.wheel(0,580);await page.waitForTimeout(250);await page.locator('[data-brush=path]')[touch?'tap':'click']();
 const cdp=touch?await page.context().newCDPSession(page):null,rect={left:0,top:0,width,height};
 const read=async()=>loadDirectPlan(unpackDirectSave(JSON.parse(await page.evaluate(key=>localStorage.getItem(key),key))));
 const project=async p=>projectWorldPoint(JSON.parse(await page.locator('#town').getAttribute('data-view')),rect,[p[0],0,p[1]]);
 async function gesture(points,subdiv=8,delay=9){
  const positions=[];for(const p of points){const xy=await project(p);assert.ok(xy[0]>5&&xy[0]<width-5&&xy[1]>65&&xy[1]<height-85,JSON.stringify({p,xy,width,height}));positions.push(xy)}
  const start=positions[0];if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start[0],y:start[1],id:1}]});else{await page.mouse.move(...start);await page.mouse.down()}
  for(let i=1;i<positions.length;i++){const a=positions[i-1],b=positions[i];for(let j=1;j<=subdiv;j++){const x=a[0]+(b[0]-a[0])*j/subdiv,y=a[1]+(b[1]-a[1])*j/subdiv;if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y,id:1}]});else await page.mouse.move(x,y);if(delay)await page.waitForTimeout(delay)}}
  if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.mouse.up();await page.waitForTimeout(200);return read()
 }
 return {page,errors,read,gesture,check:async()=>{assert.equal(await page.evaluate(k=>localStorage.getItem(k),other),old);assert.deepEqual(errors,[]);await page.close()},rect};
}
try{
 // Real portrait Nature brush: one continuous rounded loop, fast reverse
 // retrace, crossing and branch, then exact undo in isolated storage.
 const m=await setup({name:'nature-town.html'}),loop=await m.gesture([[-5,-3],[5,-3],[5,3],[-5,3],[-5,-3]],10);
 assert.ok(loop.roads.length>15);assert.equal(roadLoopFacts(loop.roads).cycleCount,1);assert.ok(loop.roads.every((r,i)=>i===0||dist(r.a,loop.roads[i-1].b)<1e-5));
 const reverse=await m.gesture([[5,-3],[-5,-3]],2,0);assert.deepEqual(reverse,loop,'fast reversed stroke adds no duplicate strip');
 const crossed=await m.gesture([[0,-5],[0,5]],12);assert.ok(crossed.roads.length>loop.roads.length);assert.ok(roadLoopFacts(crossed.roads).cycleCount>=2);assert.deepEqual(crossed.roads.slice(0,loop.roads.length),loop.roads);
 await m.page.screenshot({path:resolve(root,'test-results/ribbon-phone-loop.png')});await m.page.evaluate(()=>{window.undoEvents=[];for(const type of ['pointerdown','pointerup','click'])document.querySelector('#undo').addEventListener(type,e=>window.undoEvents.push({type,at:performance.now(),pointerType:e.pointerType,id:e.pointerId,detail:e.detail,fires:e.sourceCapabilities?.firesTouchEvents}),true)});await m.page.locator('#undo').tap();const afterUndo=await m.read();if(JSON.stringify(afterUndo)!==JSON.stringify(loop))console.log('undo events',await m.page.evaluate(()=>window.undoEvents));assert.deepEqual(afterUndo,loop);
 console.log(JSON.stringify({portrait:true,roads:loop.roads.length,loops:roadLoopFacts(loop.roads).cycleCount,crossed:crossed.roads.length,undo:true}));await m.check();
 // Actual mouse S-shape and long straight. Cancel and redo via current UI.
 const d=await setup({width:1180,height:800,touch:false}),s=await d.gesture([[-12,-5],[-6,-5],[-2,0],[3,0],[7,-5],[12,-5]],6);
 assert.ok(s.roads.length>15);assert.ok(s.roads.some(r=>dist(r.a,r.b)<.75));assert.ok(s.roads.every((r,i)=>i===0||dist(r.a,s.roads[i-1].b)<1e-5));
 const long=await d.gesture([[-12,5],[12,5]],16);assert.ok(long.roads.length>s.roads.length+10);const added=long.roads.slice(s.roads.length);assert.ok(added.every(r=>Math.abs(r.a[1]-5)<.1&&Math.abs(r.b[1]-5)<.1));
 await d.page.screenshot({path:resolve(root,'test-results/ribbon-desktop-s.png')});await d.page.locator('#undo').click();assert.deepEqual(await d.read(),s);console.log(JSON.stringify({desktop:true,curved:s.roads.length,straight:added.length,undo:true}));await d.check();
 // A real existing checked house blocks the stroke; then start actual
 // road from its door and confirm the original anchor is attached.
 const h={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0]]},plan=loadDirectPlan({...emptyDirectPlan(9),nextPlace:1,places:[h]}),o=await setup({plan}),blocked=await o.gesture([[-6,0],[6,0]],12);
 assert.ok(blocked.roads.length>0);assert.ok(blocked.roads.every(r=>r.a[0]<-1.5&&r.b[0]<-1.5));await o.page.locator('#undo').tap();assert.deepEqual(await o.read(),plan);
 const door=directDoor(plan.places[0]),from=door.approach,to=[from[0]+door.front[0]*5,from[1]+door.front[1]*5],linked=await o.gesture([from,to],10);assert.ok(linked.places[0].link);assert.ok(linked.roads.some(r=>r.id===linked.places[0].link));assert.equal(linked.places[0].id,'p0');
 await o.page.screenshot({path:resolve(root,'test-results/ribbon-phone-door.png')});console.log(JSON.stringify({obstacleRoads:blocked.roads.length,door:linked.places[0].link,roads:linked.roads.length}));await o.check();
 // Actual ordinary (not diagnostic) URL starts separate from a populated
 // existing save, creates a tap path, packs and reloads it normally.
 const live=await browser.newPage({viewport:{width:390,height:824},hasTouch:true,isMobile:true,deviceScaleFactor:1}),errors=[];
 live.on('pageerror',e=>errors.push(e.message));live.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await live.addInitScript(plan=>localStorage.setItem('sadies-direct-cage-v3',JSON.stringify(plan)),plan);
 await live.goto(base+'toy.html?clay=1&ribbon=1');await live.waitForFunction(()=>document.querySelector('#town').dataset.houses==='0');await live.locator('[data-brush=path]').tap();await live.touchscreen.tap(195,412);await live.waitForFunction(()=>document.querySelector('#town').dataset.roads==='1');
 const save=await live.evaluate(()=>({ribbon:localStorage.getItem('sadies-direct-cage-ribbon-v3'),normal:localStorage.getItem('sadies-direct-cage-v3')}));assert.equal(loadDirectPlan(unpackDirectSave(JSON.parse(save.ribbon))).roads.length,1);assert.deepEqual(JSON.parse(save.normal),plan);
 await live.reload();await live.waitForFunction(()=>document.querySelector('#town').dataset.roads==='1');assert.deepEqual(errors,[]);await live.close();console.log(JSON.stringify({ordinaryEntry:true,isolatedSave:true,reloaded:true}));
}finally{await browser.close();server.close()}
