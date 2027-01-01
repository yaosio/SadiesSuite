import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));await mkdir(resolve(root,'test-results'),{recursive:true});
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),rect=process.env.PHONE?{width:390,height:844}:{width:1000,height:700};
try{
 const page=await browser.newPage({viewport:rect,deviceScaleFactor:1,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});if(process.env.TEST_FIXTURE){const p=JSON.parse(await readFile(process.env.TEST_FIXTURE,'utf8'));await page.addInitScript(p=>localStorage.setItem('sadies-direct-town-v3',JSON.stringify(p)),p)}
 await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/graph-lab.html?test=1');
 await page.waitForFunction(()=>typeof window.graphLab==='function');const stats=()=>page.evaluate(()=>window.graphLab());
 for(const preset of process.env.TEST_FIXTURE?[]:process.env.PHONE?['wide']:['line','branch','court','wide','curl']){
  await page.locator('[data-preset='+preset+']').click();await page.waitForTimeout(180);let q=await stats();assert.equal(q.cells.length,{line:24,branch:30,court:56,wide:48,curl:35}[preset]);

  const index=q.cells.length-2,ids=q.quads[index],center=[ids.reduce((s,n)=>s+q.positions[2*n],0)/4,2.07,ids.reduce((s,n)=>s+q.positions[2*n+1],0)/4],start=projectWorldPoint(q.view,rect,center);
  const cdp=process.env.PHONE?await page.context().newCDPSession(page):null,touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1}))});
  if(cdp)await touch('touchStart',[start]);else{await page.mouse.move(...start);await page.mouse.down()}await page.waitForFunction(()=>window.graphLab().drag);
  for(let k=1;k<=32;k++){const pos=[start[0]-Math.sin(k/32*Math.PI)*Math.min(70,rect.width*.15),start[1]-Math.min(100,rect.width*.20)*k/32];if(cdp)await touch('touchMove',[pos]);else await page.mouse.move(...pos);await page.waitForTimeout(16)}
  if(cdp)await touch('touchEnd',[]);else await page.mouse.up();await page.waitForTimeout(250);const end=await stats();let max=0;for(let i=0;i<end.positions.length;i+=2)max=Math.max(max,Math.hypot(end.positions[i]-q.positions[i],end.positions[i+1]-q.positions[i+1]));assert.ok(max>.4,JSON.stringify({preset,max,start,status:end.status}));assert.ok(!end.drag);console.log({preset,rooms:q.cells.length,max});
  await page.screenshot({path:resolve(root,'test-results/graph-'+preset+'.png'),timeout:90000});
 }
 if(process.env.TEST_FIXTURE){const before=await page.evaluate(()=>localStorage.getItem('sadies-direct-town-v3'));await page.locator('#my-town').click();await page.waitForTimeout(400);const imported=await stats();const p=JSON.parse(before),house=p.places.filter(v=>v.kind==='house').sort((a,b)=>(b.cells.length+(b.upper?.length??0))-(a.cells.length+(a.upper?.length??0)))[0];assert.equal(imported.cells.length,house.cells.length);assert.equal(imported.levels.reduce((a,b)=>a+b,0),house.cells.length+(house.upper?.length??0));assert.equal(await page.evaluate(()=>localStorage.getItem('sadies-direct-town-v3')),before);await page.screenshot({path:resolve(root,'test-results/graph-private-import.png'),timeout:90000});console.log({importedSections:imported.cells.length,rooms:imported.levels.reduce((a,b)=>a+b,0),untouched:true})}
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
