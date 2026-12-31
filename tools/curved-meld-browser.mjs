// Actual phone regression for sphere contact collars.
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
 const piece=(id,shape,size,position)=>({id,shape,color:'coral',material:'paint',tint:null,size,position,rotation:0,tilt:0,art:[]});
 const a=piece('p1','sphere',[1.2,1.2,1.2],[-.7,.6,-1.7]),b=piece('p2','sphere',[1.2,1.2,1.2],[.5,.6,-1.7]);
 const c=piece('p3','sphere',[1,1,1],[-.9,.8,.5]),d=piece('p4','sphere',[1.6,1.6,1.6],[.4,.8,.5]);
 const host=piece('p5','block',[1.5,.6,1.5],[0,.3,2.7]),top=piece('p6','sphere',[1,1,1],[0,1.1,2.7]);
 const fixture={version:3,nextId:7,nextGroupId:1,groups:[],pieces:[a,b,c,d,host,top]};
 const open=async(raw=false)=>{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|THREE/i.test(m.text()))errors.push(m.text())});
  await page.addInitScript(doc=>localStorage.setItem('sadies-suite-workshop-document-v3',JSON.stringify(doc)),fixture);
  if(raw)await page.route('**/packages/model/index.js*',async route=>{
   const response=await route.fetch(),source=await response.text();await route.fulfill({response,body:source.replace('function curvedCandidates(pieces){','function curvedCandidates(pieces){return [];')});
  });
  await page.goto(url+'/',{waitUntil:'load'});await page.waitForURL('**/apps/workshop/');
  await page.locator('#camera-tools-toggle').click();for(let i=0;i<2;i++)await page.locator('#zoom-in').click();await page.locator('#camera-tools-toggle').click();
  await page.waitForTimeout(350);return page;
 };
 const raw=await open(true);await raw.screenshot({path:resolve(root,'test-results/phone-curved-before.png')});await raw.close();
 const page=await open();await page.screenshot({path:resolve(root,'test-results/phone-curved-melded.png')});
 const rect=await page.locator('#workbench').boundingBox(),ratio=Number((await page.locator('#camera-status').textContent()).match(/(\d+)%/)[1])/100;
 const span=13*Math.max(1,1.05/(rect.width/rect.height)),pixels=rect.height/span*ratio,angle=Math.PI/4,elev=Math.asin(1/Math.sqrt(3));
 const screen=([x,y,z])=>({x:rect.x+rect.width/2+(x*Math.cos(angle)-z*Math.sin(angle))*pixels,y:rect.y+rect.height/2-(-x*Math.sin(angle)*Math.sin(elev)+y*Math.cos(elev)-z*Math.cos(angle)*Math.sin(elev))*pixels});
 const touch=await page.context().newCDPSession(page),point=screen([b.position[0],b.position[1]+b.size[1]/2,b.position[2]]),dest=screen([3,0,-1.5]);
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...point,id:1}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...dest,id:1}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')));
 let doc=await saved();assert.deepEqual(doc.pieces[0],a);assert.notDeepEqual(doc.pieces[1].position,b.position);assert.deepEqual(doc.pieces.slice(2),fixture.pieces.slice(2));
 await page.screenshot({path:resolve(root,'test-results/phone-curved-detached.png')});
 await page.locator('#undo').click();assert.deepEqual(await saved(),fixture);
 await page.locator('#paint-tool').click();if(await page.locator('#brush-mode').getAttribute('aria-pressed')!=='true')await page.locator('#brush-mode').click();
 await page.locator('[data-color=azure]').click();await page.touchscreen.tap(point.x,point.y);
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')).pieces[1].art.length>0);
 doc=await saved();assert.deepEqual(doc.pieces[0],a);assert.equal(doc.pieces[1].material,b.material);
 await page.screenshot({path:resolve(root,'test-results/phone-curved-painted.png')});
 await page.locator('#undo').click();assert.deepEqual(await saved(),fixture);assert.deepEqual(errors,[]);
 console.log('Phone: equal/unequal sphere and sphere-on-block collars render, touch detaches one, undo restores, local art preserved.');
}finally{await browser.close();server.close()}
