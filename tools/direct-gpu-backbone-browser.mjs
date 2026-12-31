import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,directWorld,directDoor} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(process.env.SUITE_ROOT??fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),rect={left:0,top:0,width:1280,height:800},quant=(l,q)=>[...l].sort((a,b)=>a-b)[Math.min(l.length-1,Math.floor(l.length*q))];


try{
 const w=61,h={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'sage',variant:0,cells:Array.from({length:w*2},(_,i)=>[i%w-30,Math.floor(i/w)]),joints:{axis:0,center:1.25,turns:Array.from({length:w},(_,i)=>[i-30,.015])}},fixture=loadDirectPlan(process.env.TEST_FIXTURE?JSON.parse(await readFile(process.env.TEST_FIXTURE,'utf8')):{type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[h]}),owner=fixture.places[0],endCell=owner.cells.reduce((a,b)=>a[0]>b[0]?a:b),farCell=owner.cells.reduce((a,b)=>a[0]<b[0]?a:b),tip=directWorld(owner,endCell[0]*2.5+1,endCell[1]*2.5+(process.env.TEST_FIXTURE?0:1.25)),far=directWorld(owner,farCell[0]*2.5,farCell[1]*2.5);
 for(const mode of JSON.parse(process.env.MODES??'["cpu","gpu"]')){
  const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true,deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),fixture);await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test'+(mode==='gpu'?'&gpu=1':''),{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
  const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1}))});
  await page.locator('#home').tap();await page.waitForTimeout(120);await page.screenshot({path:resolve(root,'test-results/gpu-start-'+mode+'.png'),timeout:90000});let v=JSON.parse((await stats()).view),at=projectWorldPoint(v,rect,[tip[0],2.25,tip[1]]);await page.mouse.move(...at);await page.mouse.wheel(0,-Math.log(.40/v.zoom)/.0015);await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.40)<.02);v=JSON.parse((await stats()).view);at=projectWorldPoint(v,rect,[tip[0],2.25,tip[1]]);
  const delta=[640-at[0],400-at[1]];await page.mouse.move(640-delta[0]/2,400-delta[1]/2);await page.mouse.down({button:'right'});await page.mouse.move(640+delta[0]/2,400+delta[1]/2,{steps:5});await page.mouse.up({button:'right'});await page.waitForTimeout(120);v=JSON.parse((await stats()).view);
  const project=p=>projectWorldPoint(v,rect,[p[0],2.25,p[1]]),from=project(tip);await page.locator('#brushes [data-brush=shape]').tap();await touch('touchStart',[from]);await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='clay');const samples=[];
  for(let i=1;i<=20;i++){const target=[tip[0]+.8*Math.sin(i*.15),tip[1]+5.5*Math.sin(i*.18)],pos=project(target);await touch('touchMove',[pos]);await page.waitForTimeout(35);const d=await stats();if(+d.frame!==samples.at(-1)?.frame)samples.push({frame:+d.frame,cpu:+d.drawMs,model:+d.shapeModelMs,reconcile:JSON.parse(d.shapeProfile).reconcile??0,gpuOwners:+d.gpuOwners})}
  await touch('touchEnd',[]);await page.waitForTimeout(250);const end=await stats(),p=loadDirectPlan(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')))).places[0];assert.deepEqual(errors,[]);if(mode==='gpu')assert.ok(samples.some(v=>v.gpuOwners===1),JSON.stringify(samples));
  await page.locator('#home').tap();await page.waitForTimeout(400);await page.screenshot({path:resolve(root,'test-results/gpu-backbone-'+mode+'.png'),timeout:90000});console.log(JSON.stringify({mode,gpuOwners:+end.gpuOwners,samples:samples.length,first:+end.shapeFirstActual,peak:+end.shapePeakActual,metrics:Object.fromEntries(['cpu','model','reconcile'].map(k=>[k,{median:quant(samples.map(v=>v[k]),.5),p95:quant(samples.map(v=>v[k]),.95),max:Math.max(...samples.map(v=>v[k]))}])),input:JSON.parse(end.shapeInputTrace),farMove:Math.hypot(...directWorld(p,farCell[0]*2.5,farCell[1]*2.5).map((x,i)=>x-far[i])),release:+end.commitMs}));await page.close()
 }
}finally{await browser.close();server.close()}
