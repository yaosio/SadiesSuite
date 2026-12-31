// Actual phone regression for continuous materials and partial-face melding.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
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
 }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port,args=process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[];
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args,headless:true});


try{
 const errors=[];
 const block=(id,color,material,size,position,art=[])=>({id,shape:'block',color,material,tint:null,size,position,rotation:0,tilt:0,art});
 const a=block('p1','wood','timber',[2,1,2],[-1,.5,-2]),b=block('p2','wood','timber',[2,1,2],[1,.5,-2]);
 const host=block('p3','stone','stone',[4,1,3],[0,.5,2]),top=block('p4','stone','stone',[1,1,1],[.85,1.5,2.3]);
 const plaster=block('p5','cream','plaster',[.75,1,.75],[-3,.5,2]);
 const painted=block('p6','coral','paint',[.75,1,.75],[3,.5,2],[{face:3,color:'#fff000',width:110,points:[[100,180],[850,700]]}]);
 const fixture={version:3,nextId:7,nextGroupId:2,groups:[{id:'g1',ids:['p1','p2']}],pieces:[a,b,host,top,plaster,painted]};
 const open=async(legacy=false)=>{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',msg=>{if(msg.type()==='error'&&/shader|WebGL|THREE/i.test(msg.text()))errors.push(msg.text())});
  await page.addInitScript(doc=>localStorage.setItem('sadies-suite-workshop-document-v3',JSON.stringify(doc)),fixture);
  if(legacy)await page.route('**/packages/view3d/pieces.js*',async route=>{
   const response=await route.fetch(),source=await response.text();await route.fulfill({response,body:source.replace('material.onBeforeCompile=shader=>{','material.onBeforeCompile=shader=>{return;')});
  });
  await page.goto(url+'/',{waitUntil:'load'});await page.waitForURL('**/apps/workshop/');
  await page.locator('#camera-tools-toggle').click();await page.locator('#zoom-in').click();await page.locator('#zoom-in').click();await page.locator('#camera-tools-toggle').click();
  await page.waitForTimeout(450);return page;
 };
 const legacy=await open(true);await legacy.screenshot({path:resolve(root,'test-results/phone-material-old-uv.png')});await legacy.close();
 const page=await open();await page.screenshot({path:resolve(root,'test-results/phone-material-continuous.png')});
 const rect=await page.locator('#workbench').boundingBox(),ratio=Number((await page.locator('#camera-status').textContent()).match(/(\d+)%/)[1])/100;
 const span=13*Math.max(1,1.05/(rect.width/rect.height)),pixels=rect.height/span*ratio,angle=Math.PI/4,elev=Math.asin(1/Math.sqrt(3));
 const screen=([x,y,z])=>({x:rect.x+rect.width/2+(x*Math.cos(angle)-z*Math.sin(angle))*pixels,y:rect.y+rect.height/2-(-x*Math.sin(angle)*Math.sin(elev)+y*Math.cos(elev)-z*Math.cos(angle)*Math.sin(elev))*pixels});
 // Pick the joined timber assembly by an exposed top face and lift it.
 const hit=screen([-1,1,-2]);await page.touchscreen.tap(hit.x,hit.y);
 const handle=page.locator('#vertical-move');await handle.waitFor({state:'visible'});
 const touch=await page.context().newCDPSession(page),box=await handle.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-61,id:1}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')));
 let doc=await saved();assert.ok(doc.pieces[0].position[1]>.5);assert.equal(doc.pieces[0].position[1],doc.pieces[1].position[1]);
 await page.touchscreen.tap(rect.x+10,rect.y+rect.height*.55);await page.screenshot({path:resolve(root,'test-results/phone-material-lifted.png')});
 assert.deepEqual(doc.pieces.slice(2),fixture.pieces.slice(2));
 await page.locator('#undo').click();assert.deepEqual(await saved(),fixture);
 // Detach off-center stone child, then undo restores actual joined cap.
 const point=screen([.85,2,2.3]),dest=screen([4,0,3]);
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...point,id:1}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...dest,id:1}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 doc=await saved();assert.notDeepEqual(doc.pieces[3].position,top.position);assert.deepEqual(doc.pieces[2],host);
 assert.deepEqual(doc.pieces[5].art,painted.art);await page.locator('#undo').click();assert.deepEqual(await saved(),fixture);
 assert.deepEqual(errors,[]);console.log('Phone: all four continuous finish shaders compiled, joined assembly lifted, off-center attachment detached, undo and local doodle preserved.');
}finally{await browser.close();server.close()}
