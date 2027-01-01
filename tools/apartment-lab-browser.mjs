import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
try{
 await mkdir(resolve(root,'test-results'),{recursive:true});
 for(const [width,height] of [[1280,800],[412,824]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,deviceScaleFactor:1}),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>localStorage.setItem('sadies-direct-town-v3','leave-unchanged'));
  await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/apartment-lab.html?test',{waitUntil:'load'});
  await page.waitForFunction(()=>window.apartmentLab?.().draws>0,{},{timeout:60000});
  await page.waitForTimeout(500);let a=await page.evaluate(()=>apartmentLab());console.log('initial',width,a.plan.places.map(p=>[p.id,p.upper?.length]),a.recognition.map(p=>[p.place,p.apartment]),a.calls);
  await page.screenshot({path:resolve(root,'test-results/apartment-before-'+width+'.png')});
  const p=projectWorldPoint(a.view,{left:0,top:0,width,height},[1,4.2,-1]);await page.touchscreen.tap(...p);
  await page.waitForFunction(()=>apartmentLab().plan.places.find(p=>p.id==='p1').upper?.length===2,{},{timeout:10000});
  await page.waitForFunction(()=>apartmentLab().serial>=8,{},{timeout:30000});let b=await page.evaluate(()=>apartmentLab());
  assert.equal(b.recognition.filter(p=>p.apartment).length,2);assert.equal(b.recognition.find(p=>p.place==='p3').apartment,false);
  assert.equal(b.plan.places.find(p=>p.id==='p0').style,a.plan.places.find(p=>p.id==='p0').style);
  assert.equal(new Set(b.swaps.filter(s=>s.apartment).map(s=>s.t)).size,8,'visible staggered wave');
  await page.waitForFunction(()=>apartmentLab().blocks.every(b=>b.progress===b.target),{},{timeout:10000});
  await page.screenshot({path:resolve(root,'test-results/apartment-after-'+width+'.png')});
  const authored=JSON.stringify((await page.evaluate(()=>apartmentLab())).plan);
  await page.locator('#original').tap();await page.waitForFunction(()=>apartmentLab().blocks.every(b=>b.progress===0),{},{timeout:30000});
  assert.equal(JSON.stringify((await page.evaluate(()=>apartmentLab())).plan),authored,'original facade can be restored without undoing the floor');
  await page.locator('#undo').tap();await page.waitForFunction(()=>apartmentLab().plan.places.find(p=>p.id==='p1').upper?.length===1&&apartmentLab().blocks.every(b=>b.progress===0),{},{timeout:20000});
  assert.equal(await page.evaluate(()=>localStorage.getItem('sadies-direct-town-v3')),'leave-unchanged');assert.deepEqual(errors,[]);
  console.log(JSON.stringify({width,transformed:b.serial,swaps:b.swaps,localChecked:b.localChecked,calls:b.calls,triangles:b.triangles,batches:b.batches,errors}));await page.close();
 }
}finally{await browser.close();server.close()}
