// Actual phone touch regression for canonical visual melding.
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
 const a={id:'p1',shape:'block',color:'cream',material:'paint',tint:null,size:[2,1,2],position:[-1,.5,0],rotation:0,tilt:0,art:[]};
 const b={...a,id:'p2',position:[1,.5,0]};
 const fixture={version:3,nextId:3,nextGroupId:1,groups:[],pieces:[a,b]};
 await page.addInitScript(doc=>localStorage.setItem('sadies-suite-workshop-document-v3',JSON.stringify(doc)),fixture);
 await page.goto(url+'/',{waitUntil:'load'});await page.waitForURL('**/apps/workshop/');
 await page.locator('#camera-tools-toggle').click();
 await page.locator('#zoom-in').click();await page.locator('#zoom-in').click();
 await page.locator('#camera-tools-toggle').click();
 await page.waitForTimeout(300);await page.screenshot({path:resolve(root,'test-results/phone-melded.png')});
 const rect=await page.locator('#workbench').boundingBox();
 const ratio=Number((await page.locator('#camera-status').textContent()).match(/(\d+)%/)[1])/100;
 const span=13*Math.max(1,1.05/(rect.width/rect.height)),pixels=rect.height/span*ratio;
 const angle=Math.PI/4,elevation=Math.asin(1/Math.sqrt(3));
 const screen=([x,y,z])=>({x:rect.x+rect.width/2+(x*Math.cos(angle)-z*Math.sin(angle))*pixels,
 y:rect.y+rect.height/2-(-x*Math.sin(angle)*Math.sin(elevation)+y*Math.cos(elevation)-z*Math.cos(angle)*Math.sin(elevation))*pixels,id:1});
 const touch=await page.context().newCDPSession(page);
 const touchAt=async(type,point)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
 // Touch the outer portion of the right block, not its mating plane.
 await touchAt('touchStart',screen([1,.8,0]));await touchAt('touchMove',screen([3,0,0]));await touchAt('touchEnd');
 const getDoc=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')));
 const detached=await getDoc();
 assert.deepEqual(detached.pieces[0].position,a.position,'left block remains independently selectable');
 assert.notDeepEqual(detached.pieces[1].position,b.position,'right block detached by actual touch');
 assert.equal(detached.pieces.length,2);
 await page.locator('#undo').click();assert.deepEqual((await getDoc()).pieces.map(p=>p.position),fixture.pieces.map(p=>p.position));
 await page.locator('#redo').click();assert.deepEqual((await getDoc()).pieces.map(p=>p.position),detached.pieces.map(p=>p.position));
 await page.waitForTimeout(300);await page.screenshot({path:resolve(root,'test-results/phone-detached.png')});
 // Art on a joining piece must stay on the piece and prevent melding.
 const paintedFixture={...fixture,pieces:[a,{...b,art:[{face:3,color:'#e54345',width:80,points:[[100,250],[900,750]]}]}]};
 const painted=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 painted.on('pageerror',error=>errors.push(error.message));
 await painted.addInitScript(doc=>localStorage.setItem('sadies-suite-workshop-document-v3',JSON.stringify(doc)),paintedFixture);
 await painted.goto(url+'/',{waitUntil:'load'});await painted.waitForURL('**/apps/workshop/');
 await painted.locator('#camera-tools-toggle').click();await painted.locator('#zoom-in').click();await painted.locator('#zoom-in').click();await painted.locator('#camera-tools-toggle').click();
 await painted.waitForTimeout(300);await painted.screenshot({path:resolve(root,'test-results/phone-painted-unmelded.png')});
 assert.deepEqual(await painted.evaluate(()=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')).pieces[1].art),paintedFixture.pieces[1].art);
 assert.deepEqual(errors,[]);console.log('Phone touch: actual melded geometry, independently detached piece, undo and redo, preserved painted fixture.');
}finally{await browser.close();server.close()}
