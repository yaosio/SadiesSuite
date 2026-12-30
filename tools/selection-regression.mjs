// Focused regression for recovering fully enclosed legacy pieces.
// Run with the same Chromium configuration as tools/smoke-browser.mjs.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {loadDocument} from '../packages/model/index.js';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg'};
const server=createServer(async(req,res)=>{
 try{
  let path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(path!==root&&!path.startsWith(root+'/'))throw Error('invalid path');
  if(path===root||new URL(req.url,'http://localhost').pathname.endsWith('/'))path=resolve(path,'index.html');
  res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'});res.end(await readFile(path));
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
const args=process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[];
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args,headless:true});
try{
 // The sphere is entirely inside the block and far from the tap ray.
 // The third object touches the cube's face, but is not enclosed.
 const fixture={version:1,nextId:4,pieces:[
  {id:'p1',shape:'block',color:'wood',position:[0,1.5,0],size:[4,3,4],rotation:0,tilt:0},
  {id:'p2',shape:'sphere',color:'coral',position:[-1.3,1.15,-.8],size:[.35,.35,.35],rotation:0,tilt:0},
  {id:'p3',shape:'cylinder',color:'azure',position:[2.5,.5,0],size:[1,1,1],rotation:0,tilt:0}
 ]};
 const page=await browser.newPage({viewport:{width:1000,height:700}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(doc=>localStorage.setItem('sadies-suite-workshop-document-v1',JSON.stringify(doc)),fixture);
 await page.goto(url+'/apps/workshop/',{waitUntil:'load'});
 await page.locator('#workbench').waitFor();await page.waitForTimeout(150);
 const rect=await page.locator('#workbench').boundingBox();
 const scale=rect.height/13,cx=rect.x+rect.width/2,cy=rect.y+rect.height/2-1.5*Math.sqrt(2/3)*scale;
 const tap={x:cx+55,y:cy-18};
 await page.mouse.click(tap.x,tap.y);
 const cycle=page.locator('#cycle-piece');await cycle.waitFor({state:'visible'});
 assert.equal(await cycle.textContent(),'1/2','enclosed sphere, not merely touching cylinder, is included');
 // Repeat at almost the exact point: selecting inside the box is possible
 // without seeing or hitting any of the tiny sphere's triangles.
 await page.mouse.click(tap.x+2,tap.y);
 await page.waitForFunction(()=>document.querySelector('#cycle-piece').textContent==='2/2');
 assert.equal(await cycle.textContent(),'2/2');
 await page.locator('#object-menu').click();assert.equal(await page.locator('#piece-name').textContent(),'Sphere');
 await page.locator('#object-menu').click();await cycle.click();await page.waitForFunction(()=>document.querySelector('#cycle-piece').textContent==='1/2');assert.equal(await cycle.textContent(),'1/2');
 await page.locator('#object-menu').click();assert.equal(await page.locator('#piece-name').textContent(),'Block');
 // Selecting and cycling is not an authored edit.
 assert.deepEqual(await page.evaluate(()=>JSON.parse((localStorage.getItem('sadies-suite-workshop-document-v3')||localStorage.getItem('sadies-suite-workshop-document-v1')))),loadDocument(fixture));
 assert.deepEqual(errors,[]);
 console.log('Fully enclosed off-ray object: repeated taps and explicit cycle button both recover it. Touching neighbor excluded.');
 await page.close();
 // Reproduce the owner's reported swallowing: the pointer ray hits bare ground
 // next to the cylinder, but the large dragged cube would enclose it.
 // At z=.75 the cylinder also fits the rounded cube's visible bottom edge;
 // z=1 would only fit the old selection-box boundary.
 const guardFixture={version:1,nextId:3,pieces:[
  {id:'p1',shape:'block',color:'wood',position:[5,1.5,0],size:[3,3,3],rotation:0,tilt:0},
  {id:'p2',shape:'cylinder',color:'azure',position:[0,.5,0],size:[1,1,1],rotation:0,tilt:0}
 ]};
 const guard=await browser.newPage({viewport:{width:1000,height:700}});guard.on('pageerror',e=>errors.push(e.message));
 await guard.addInitScript(doc=>localStorage.setItem('sadies-suite-workshop-document-v1',JSON.stringify(doc)),guardFixture);
 await guard.goto(url+'/apps/workshop/',{waitUntil:'load'});await guard.waitForTimeout(180);
 const screen=([x,y,z])=>[500+(x-z)*Math.SQRT1_2*700/13,350-(-x/Math.sqrt(6)+y*Math.sqrt(2/3)-z/Math.sqrt(6))*700/13];
 const getDoc=()=>guard.evaluate(()=>JSON.parse((localStorage.getItem('sadies-suite-workshop-document-v3')||localStorage.getItem('sadies-suite-workshop-document-v1'))));
 const start=screen(guardFixture.pieces[0].position),blocked=screen([0,0,.75]),clear=screen([0,0,3]);
 await guard.mouse.move(...start);await guard.mouse.down();await guard.mouse.move(...blocked);
 await guard.locator('#edit-feedback').waitFor({state:'visible'});assert.match(await guard.locator('#edit-feedback').textContent(),/clear space|cannot hide/);
 await guard.mouse.up();assert.deepEqual(await getDoc(),loadDocument(guardFixture),'blocked drag cannot commit swallowing');
 await guard.mouse.move(...start);await guard.mouse.down();await guard.mouse.move(...clear);await guard.mouse.up();
 assert.notDeepEqual((await getDoc()).pieces[0].position,guardFixture.pieces[0].position,'valid adjacent drag remains possible');
 await guard.locator('#undo').click();
 assert.deepEqual((await getDoc()).pieces.map(p=>p.position),guardFixture.pieces.map(p=>p.position));
 assert.deepEqual(errors,[]);console.log('Invalid enclosure drag blocked; clear drag and undo work.');
 await guard.close();
 // Target-aware snapping aligns an off-grid top face, and lowering cannot
 // let a piece vanish through the floor even with snapping turned off.
 const magnetic=await browser.newPage({viewport:{width:1000,height:700}});magnetic.on('pageerror',e=>errors.push(e.message));
 const magneticFixture={version:1,nextId:2,pieces:[
  {id:'p1',shape:'block',color:'wood',position:[.12,.5,.12],size:[1,1,1],rotation:0,tilt:0}
 ]};
 await magnetic.addInitScript(doc=>localStorage.setItem('sadies-suite-workshop-document-v1',JSON.stringify(doc)),magneticFixture);
 await magnetic.goto(url+'/apps/workshop/',{waitUntil:'load'});await magnetic.waitForTimeout(160);
 await magnetic.locator('#pieces-toggle').click();await magnetic.locator('[data-shape=block]').click();
 const top=screen([.12,1,.12]);await magnetic.mouse.move(...top);await magnetic.mouse.down();
 await magnetic.locator('#snap-cue').waitFor({state:'visible'});await magnetic.mouse.up();
 const magneticSaved=()=>magnetic.evaluate(()=>JSON.parse((localStorage.getItem('sadies-suite-workshop-document-v3')||localStorage.getItem('sadies-suite-workshop-document-v1'))));
 const placed=await magneticSaved();assert.equal(placed.pieces.length,2);
 assert.ok(Math.abs(placed.pieces[1].position[0]-.12)<1e-5&&Math.abs(placed.pieces[1].position[2]-.12)<1e-5,'off-grid top face aligned');
 await magnetic.locator('#undo').click();
 await magnetic.mouse.click(...screen([.12,.7,.12]));
 await magnetic.locator('#object-menu').click();await magnetic.locator('#more-actions').click();await magnetic.locator('#snap').click();
 await magnetic.locator('#lower-piece').click();
 assert.ok(Math.abs((await magneticSaved()).pieces[0].position[1]-.5)<1e-5,'piece stays on floor');
 assert.deepEqual(errors,[]);console.log('Visible magnetic near-face alignment and floor stop verified.');
 await magnetic.close();
 // A slab's visible solid must not tunnel into a block even when the
 // pointer ray itself lands on clear ground. Nearby valid side contact snaps.
 const solid=await browser.newPage({viewport:{width:1000,height:700}});solid.on('pageerror',e=>errors.push(e.message));
 const solidFixture={version:1,nextId:3,pieces:[
  {id:'p1',shape:'block',color:'wood',position:[0,.5,0],size:[1,1,1],rotation:0,tilt:0},
  {id:'p2',shape:'slab',color:'azure',position:[4,.125,0],size:[2,.25,1],rotation:0,tilt:0}
 ]};
 await solid.addInitScript(doc=>localStorage.setItem('sadies-suite-workshop-document-v1',JSON.stringify(doc)),solidFixture);
 await solid.goto(url+'/apps/workshop/',{waitUntil:'load'});await solid.waitForTimeout(160);
 const readSolid=()=>solid.evaluate(()=>JSON.parse((localStorage.getItem('sadies-suite-workshop-document-v3')||localStorage.getItem('sadies-suite-workshop-document-v1'))));
 const slabGrab=screen([4,.125,0]),deepOverlap=screen([.75,0,.5]);
 await solid.mouse.move(...slabGrab);await solid.mouse.down();await solid.mouse.move(...deepOverlap);
 await solid.locator('#snap-cue[data-blocked=true]').waitFor({state:'visible'});await solid.mouse.up();
 assert.deepEqual(await readSolid(),loadDocument(solidFixture),'slab cannot penetrate block');
 const nearSide=screen([1.3,0,.6]);
 await solid.mouse.move(...slabGrab);await solid.mouse.down();await solid.mouse.move(...nearSide);
 await solid.locator('#snap-cue[data-blocked=false]').waitFor({state:'visible'});await solid.mouse.up();
 const side=await readSolid();
 assert.ok(Math.abs(side.pieces[1].position[0]-1.5)<.02||Math.abs(side.pieces[1].position[2]-1.0)<.02,'nearby slab catches a real side surface');
 await solid.close();console.log('Solid slab overlap blocked and nearby flush magnet verified.');
 // A child can pick up a shape directly from the tray and drop it instead
 // of understanding a separate placement tool. Exercise real mouse and touch.
 for(const touch of [false,true]){
  const page=await browser.newPage(touch?{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}:{viewport:{width:1000,height:700}});
  page.on('pageerror',e=>errors.push(e.message));await page.goto(url+'/apps/workshop/',{waitUntil:'load'});await page.waitForTimeout(150);
  await page.locator('#pieces-toggle').click();const b=await page.locator('[data-shape=cylinder]').boundingBox(),work=await page.locator('#workbench').boundingBox();
  const start={x:b.x+b.width/2,y:b.y+b.height/2},end={x:work.width*.60,y:work.height*.43};
  if(touch){
   const cdp=await page.context().newCDPSession(page);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...start,id:1}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x,y:start.y-30,id:1}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...end,id:1}]});
   await page.waitForFunction(()=>document.querySelector('#placement-text').textContent==='Release to place Cylinder');
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
   await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:9});
   await page.waitForFunction(()=>document.querySelector('#placement-text').textContent==='Release to place Cylinder');
   await page.mouse.up();
  }
  const saved=()=>page.evaluate(()=>JSON.parse((localStorage.getItem('sadies-suite-workshop-document-v3')||localStorage.getItem('sadies-suite-workshop-document-v1'))||'{"pieces":[]}'));
  await page.waitForFunction(()=>JSON.parse((localStorage.getItem('sadies-suite-workshop-document-v3')||localStorage.getItem('sadies-suite-workshop-document-v1'))||'{"pieces":[]}').pieces.length===1);
  assert.equal((await saved()).pieces[0].shape,'cylinder');
  await page.locator('#undo').click();assert.equal((await saved()).pieces.length,0);
  await page.locator('#pieces-toggle').click();
  const c=await page.locator('[data-shape=cylinder]').boundingBox(),dock=await page.locator('#restricted').boundingBox();
  const pick={x:c.x+c.width/2,y:c.y+c.height/2},invalid={x:dock.x+dock.width/2,y:dock.y+dock.height/2};
  if(touch){
   const cdp=await page.context().newCDPSession(page);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...pick,id:1}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:pick.x,y:pick.y-30,id:1}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...invalid,id:1}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{await page.mouse.move(pick.x,pick.y);await page.mouse.down();await page.mouse.move(invalid.x,invalid.y,{steps:9});await page.mouse.up()}
  assert.equal((await saved()).pieces.length,0,'dropping on a control does not place a hidden object');
  await page.close();
 }
 assert.deepEqual(errors,[]);console.log('Direct mouse and touch pickup from tray, drop, and undo passed.');
}finally{await browser.close();server.close();}
