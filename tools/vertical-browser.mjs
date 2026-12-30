// Actual phone touch regression for world-linked vertical movement.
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
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 const a={id:'p1',shape:'block',color:'cream',material:'paint',tint:null,size:[1,1,1],position:[0,.5,0],rotation:0,tilt:0,art:[]};
 const b={...a,id:'p2',position:[0,3.5,0],color:'coral'};
 const fixture={version:3,nextId:3,nextGroupId:1,groups:[],pieces:[a,b]};
 await page.addInitScript(doc=>localStorage.setItem('sadies-suite-workshop-document-v3',JSON.stringify(doc)),fixture);
 await page.goto(url+'/',{waitUntil:'load'});await page.waitForURL('**/apps/workshop/');
 const rect=await page.locator('#workbench').boundingBox(),span=13*Math.max(1,1.05/(rect.width/rect.height)),pixels=rect.height/span,angle=Math.PI/4,elev=Math.asin(1/Math.sqrt(3));
 const screen=([x,y,z])=>({x:rect.x+rect.width/2+(x*Math.cos(angle)-z*Math.sin(angle))*pixels,y:rect.y+rect.height/2-(-x*Math.sin(angle)*Math.sin(elev)+y*Math.cos(elev)-z*Math.cos(angle)*Math.sin(elev))*pixels,id:1});
 await page.touchscreen.tap(...Object.values(screen(a.position)).slice(0,2));
 const handle=page.locator('#vertical-move');await handle.waitFor({state:'visible'});
 await page.screenshot({path:resolve(root,'test-results/phone-vertical-handle.png')});
 const touch=await page.context().newCDPSession(page);
 const box=await handle.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+45,y:y-170,id:1}]});
 const getDoc=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')));
 assert.deepEqual(await getDoc(),fixture,'movement is not committed before release');
 await page.screenshot({path:resolve(root,'test-results/phone-vertical-preview.png')});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.deepEqual((await getDoc()).pieces[0].position,[0,2.5,0],'large finger gesture stops at real ceiling and ignores horizontal component');
 await page.locator('#undo').click();assert.deepEqual(await getDoc(),fixture);
 await page.locator('#redo').click();assert.deepEqual((await getDoc()).pieces[0].position,[0,2.5,0]);
 // Main selected action strip stays fixed across rotation and tilt.
 await page.locator('#object-menu').click();
 const flip=page.locator('#flip-piece'),first=await flip.boundingBox();
 assert.ok((await page.locator('#edit-panel').boundingBox()).height<=56);await page.screenshot({path:resolve(root,'test-results/phone-stable-actions.png')});
 await flip.click();await flip.click();assert.deepEqual(await flip.boundingBox(),first,'flip stays put after repeated taps');
 // A flat group uses the same world handle and keeps its relative transforms.
 const grouped={...fixture,pieces:[a,{...b,position:[1,.5,0]}],nextGroupId:2,groups:[{id:'g1',ids:['p1','p2']}]};
 const gp=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 gp.on('pageerror',error=>errors.push(error.message));await gp.addInitScript(doc=>localStorage.setItem('sadies-suite-workshop-document-v3',JSON.stringify(doc)),grouped);
 await gp.goto(url+'/',{waitUntil:'load'});await gp.waitForURL('**/apps/workshop/');
 const pick=screen([0,1,0]);await gp.touchscreen.tap(pick.x,pick.y);
 const gh=gp.locator('#vertical-move');await gh.waitFor({state:'visible'});
 const gr=await gh.boundingBox(),gx=gr.x+gr.width/2,gy=gr.y+gr.height/2,gt=await gp.context().newCDPSession(gp);
 await gt.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gx,y:gy,id:1}]});
 await gt.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:gx,y:gy-30,id:1}]});
 await gt.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const savedGroup=await gp.evaluate(()=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')));
 assert.ok(savedGroup.pieces[0].position[1]>.5);assert.equal(savedGroup.pieces[0].position[1],savedGroup.pieces[1].position[1]);
 assert.deepEqual(savedGroup.groups,grouped.groups);await gp.locator('#undo').click();
 assert.deepEqual(await gp.evaluate(()=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3'))),grouped);
 assert.deepEqual(errors,[]);console.log('Phone CDP touch: vertical preview, exact ceiling stop, one undo/redo, stable repeated flip, rigid group lift.');
}finally{await browser.close();server.close()}
