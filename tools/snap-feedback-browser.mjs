// Focused actual phone touch regression for the 0.10.4 snap pulse.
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
 const fixture={version:3,nextId:2,nextGroupId:1,groups:[],pieces:[{id:'p1',shape:'block',color:'wood',material:'timber',tint:null,size:[2,1,2],position:[.3,.5,.3],rotation:0,tilt:0,art:[]}]};
 await page.addInitScript(doc=>{
  localStorage.setItem('sadies-suite-workshop-document-v3',JSON.stringify(doc));
  window.__bursts=0;
  window.addEventListener('DOMContentLoaded',()=>{
   const cue=document.querySelector('#snap-cue');if(!cue)return;
   new MutationObserver(records=>{
    for(const record of records)if(!(record.oldValue??'').includes('snap-burst')&&cue.classList.contains('snap-burst'))window.__bursts++;
   }).observe(cue,{attributes:true,attributeFilter:['class'],attributeOldValue:true});
  });
 },fixture);
 await page.goto(url+'/',{waitUntil:'load'});await page.waitForURL('**/apps/workshop/');
 assert.match(await page.locator('script[type=module]').getAttribute('src'),/v=0\.10\.0$/);
 assert.equal(await page.locator('.camera-cluster #camera-tools-toggle').count(),1);
 await page.locator('#camera-tools-toggle').click();
 const panel=await page.locator('#camera-advanced').boundingBox(),compass=await page.locator('.orientation').boundingBox(),fullscreen=await page.locator('#fullscreen').boundingBox();
 const overlaps=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
 assert.equal(overlaps(panel,compass),false);assert.equal(overlaps(panel,fullscreen),false);
 await page.screenshot({path:resolve(root,'test-results/phone-view-tools.png')});
 await page.locator('#camera-tools-toggle').click();
 await page.locator('#pieces-toggle').click();await page.locator('[data-shape=block]').click();
 const rect=await page.locator('#workbench').boundingBox();
 const span=13*Math.max(1,1.05/(rect.width/rect.height)),pixels=rect.height/span,a=Math.PI/4,b=Math.asin(1/Math.sqrt(3));
 const point=[.3,1,.3],x=rect.x+rect.width/2+(point[0]*Math.cos(a)-point[2]*Math.sin(a))*pixels;
 const y=rect.y+rect.height/2-(-point[0]*Math.sin(a)*Math.sin(b)+point[1]*Math.cos(b)-point[2]*Math.cos(a)*Math.sin(b))*pixels;
 const touch=await page.context().newCDPSession(page);
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
 const mark=page.locator('#snap-cue[data-magnet="true"][data-blocked="false"]');
 await mark.waitFor({state:'visible'});
 assert.equal(await mark.textContent(),'✦');
 await page.waitForFunction(()=>window.__bursts===1);
 await page.screenshot({path:resolve(root,'test-results/phone-magnet-pulse.png')});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+1,y,id:1}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+2,y,id:1}]});
 assert.equal(await page.evaluate(()=>window.__bursts),1,'holding the same magnetic face does not replay its burst');
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const model=await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')));
 assert.equal(model.pieces.length,2);
 assert.ok(Math.abs(model.pieces[1].position[0]-.3)<1e-6&&Math.abs(model.pieces[1].position[2]-.3)<1e-6);
 assert.equal(model.pieces[1].position[1],1.5);
 assert.deepEqual(errors,[]);console.log('Phone CDP touch: real off-grid magnetic placement, visible gold pulse at join, no held-contact replay, exact flush committed.');
 await page.close();
}finally{await browser.close();server.close()}
