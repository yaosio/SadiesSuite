import {runtimeBrowserVersion} from './direct-browser-version.mjs';
// Actual phone regression for four-plus slabs, turns, and tall resize.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),version=await runtimeBrowserVersion(root);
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
 const open=async()=>{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|THREE/i.test(m.text()))errors.push(m.text())});
  await page.goto(url+'/',{waitUntil:'load'});await page.waitForURL('**/apps/workshop/');return page;
 };
 for(const direct of [false,true]){
  const page=await open(),rect=await page.locator('#workbench').boundingBox(),span=13*Math.max(1,1.05/(rect.width/rect.height)),pixels=rect.height/span,angle=Math.PI/4,elev=Math.asin(1/Math.sqrt(3));
  const screen=([x,y,z])=>({x:rect.x+rect.width/2+(x*Math.cos(angle)-z*Math.sin(angle))*pixels,y:rect.y+rect.height/2-(-x*Math.sin(angle)*Math.sin(elev)+y*Math.cos(elev)-z*Math.cos(angle)*Math.sin(elev))*pixels});
  const touch=await page.context().newCDPSession(page),saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')));
  const state=()=>page.evaluate(async version=>{const {deriveJoinState}=await import('/packages/model/index.js?v='+version);const d=JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')),s=deriveJoinState(d);return {masks:s.masks,hulls:Object.keys(s.hulls),components:s.components}},version);
  async function place(point){
   await page.locator('#pieces-toggle').click();
   const tile=page.locator('[data-shape=slab]');
   if(direct){const b=await tile.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
    await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-30,id:1}]});
    await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...point,id:1}]});
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   }else {await tile.tap();await page.touchscreen.tap(point.x,point.y)}
  }
  await place(screen([-4,0,0]));
  for(let i=1;i<5;i++){
   const prev=(await saved()).pieces.at(-1);
   await place(screen([prev.position[0]+1,prev.position[1],prev.position[2]]));
   const doc=await saved();assert.equal(doc.pieces.length,i+1,JSON.stringify(doc));
   assert.ok(doc.pieces.every(p=>p.shape==='slab'&&p.size.join(',')==='2,0.25,1'&&p.rotation===0&&p.tilt===0));
   assert.ok(doc.pieces.at(-1).position.every((v,k)=>Math.abs(v-[-4+2*i,.125,0][k])<1e-7),JSON.stringify(doc.pieces.at(-1)));
   assert.equal(new Set(Object.values((await state()).components)).size,1);assert.equal(Object.keys((await state()).components).length,i+1);
  }
  await page.screenshot({path:resolve(root,'test-results/phone-slab-chain-'+(direct?'drag':'tap')+'.png')});
  if(!direct){
   const last=(await saved()).pieces.at(-1);await place(screen([last.position[0],last.position[1],last.position[2]+.5]));
   let doc=await saved();assert.equal(doc.pieces.length,6);assert.equal(Object.keys((await state()).components).length,6);assert.ok((await state()).hulls.includes(last.id));
   await page.screenshot({path:resolve(root,'test-results/phone-slab-turn.png')});
   // Select the first slab top, pull the height resize handle upward, keep
   // the floor and all substantive flush connections intact.
   const first=doc.pieces[0],hit=screen([first.position[0],.25,0]);await page.touchscreen.tap(hit.x,hit.y);
   const handle=page.locator('#resize-handles button[data-axis="1"]');await handle.waitFor({state:'visible'});
   await page.waitForFunction(x=>{const r=document.querySelector('#resize-handles button[data-axis="1"]').getBoundingClientRect();return Math.abs(r.x+r.width/2-x)<40},hit.x);
   const box=await handle.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
   await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-120,id:1}]});
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   doc=await saved();assert.ok(doc.pieces[0].size[1]>=3.25,JSON.stringify(doc.pieces[0]));assert.equal(Object.keys((await state()).components).length,6);
   await page.screenshot({path:resolve(root,'test-results/phone-slab-tall.png')});
   await page.locator('#undo').click();assert.equal((await saved()).pieces[0].size[1],.25);
  }
  await page.close();
 }

 // Real short-face placement after joining the long sides, and a bridge
 // over the seam. Verify the derived shared solid at the T point.
 const page=await open(),rect=await page.locator('#workbench').boundingBox(),span=13*Math.max(1,1.05/(rect.width/rect.height)),pixels=rect.height/span,angle=Math.PI/4,elev=Math.asin(1/Math.sqrt(3));
 const screen=([x,y,z])=>({x:rect.x+rect.width/2+(x*Math.cos(angle)-z*Math.sin(angle))*pixels,y:rect.y+rect.height/2-(-x*Math.sin(angle)*Math.sin(elev)+y*Math.cos(elev)-z*Math.cos(angle)*Math.sin(elev))*pixels});
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')));
 const state=()=>page.evaluate(async version=>{const {deriveJoinState}=await import('/packages/model/index.js?v='+version);const d=JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')),s=deriveJoinState(d);return s.components},version);
 async function place(v){await page.locator('#pieces-toggle').click();await page.locator('[data-shape=slab]').tap();const p=screen(v);await page.touchscreen.tap(p.x,p.y)}
 await place([0,0,0]);await place([0,.125,.5]);await place([1,.125,0]);
 let doc=await saved();assert.equal(doc.pieces.length,3);assert.equal(Object.keys(await state()).length,3);assert.equal(new Set(Object.values(await state())).size,1);
 await page.screenshot({path:resolve(root,'test-results/phone-short-face-after-long.png')});
 await page.locator('#projects-toggle').click();await page.locator('#new-project').click();await page.locator('#close-projects').click();
 await place([0,0,0]);await place([1,.125,0]);await place([1,.125,.5]);
 doc=await saved();assert.equal(doc.pieces.length,3);assert.equal(Object.keys(await state()).length,3);
 const seam=await page.evaluate(async version=>{const {deriveJoinState,joinGeometry,pieceHull,localAxes}=await import('/packages/model/index.js?v='+version),d=JSON.parse(localStorage.getItem('sadies-suite-workshop-document-v3')),s=deriveJoinState(d);return d.pieces.map(p=>{const q=[1,.25,.5].map((x,i)=>x-p.position[i]),v=localAxes(p).map((a,i)=>a.reduce((r,e,j)=>r+e*q[j],0)/p.size[i]);return Math.max(...pieceHull(joinGeometry(p,s)).planes.map(([x,y,z,b])=>x*v[0]+y*v[1]+z*v[2]-b))})},version);
 assert.ok(seam.every(x=>x<=1e-6),JSON.stringify({seam,positions:doc.pieces.map(p=>p.position)}));
 await page.screenshot({path:resolve(root,'test-results/phone-slab-bridge-seam.png')});await page.close();
 assert.deepEqual(errors,[]);console.log('Phone: five straight default slabs connected by tap and direct tray drag; sixth right turn and tall resize keep all welds, undo works.');
}finally{await browser.close();server.close()}
