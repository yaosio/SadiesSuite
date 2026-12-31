import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {createDirectEditor,emptyDirectPlan,loadDirectPlan} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(process.env.COMPARE_ROOT??fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const e=createDirectEditor(emptyDirectPlan(42));for(let i=0;i<80;i++){e.begin('building',[-45+(i%10)*10,-35+Math.floor(i/10)*10]);e.end({tap:true})}const fixture=e.snapshot(),rect={left:0,top:0,width:390,height:844};
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const med=a=>a.length?[...a].sort((a,b)=>a-b)[a.length>>1]:0;
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),fixture);
 await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='80');
 const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id=1])=>({x,y,id}))});
 await page.locator('#home').tap();await page.waitForTimeout(300);const v=JSON.parse((await stats()).view);await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(.24/v.zoom)/.0015);await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.24)<.01);await page.waitForTimeout(300);
 console.log('Ready 80-house mid-distance scene');const initial=await stats(),view=JSON.parse(initial.view),point=([x,z])=>projectWorldPoint(view,rect,[x,0,z]);
 await page.evaluate(()=>{const c=document.querySelector('#town');window.frames=[];window.phase='idle';let last=c.dataset.frame;new MutationObserver(()=>{if(last===c.dataset.frame)return;last=c.dataset.frame;const q=c.dataset;window.frames.push({phase:window.phase,draw:Number(q.drawMs),calls:Number(q.drawCalls),tri:Number(q.triangles),owners:Number(q.changedOwners),chunks:Number(q.rebuiltChunks),broad:q.coarseActive==='true',broadRebuilt:Number(q.broadRebuilt??0),shadows:Number(q.shadowUpdates??0),input:Number(q.inputMs??0),commit:Number(q.commitMs??0),...JSON.parse(q.shapeProfile)})}).observe(c,{attributes:true,attributeFilter:['data-frame']})});
 const phase=async(name,brush,action)=>{await page.locator('#brushes [data-brush='+brush+']').tap();await page.waitForTimeout(80);await page.evaluate(s=>window.phase=s,name);await action();await page.waitForFunction(()=>document.querySelector('#town').dataset.animations==='0');await page.waitForTimeout(100);await page.evaluate(()=>window.phase='idle');console.log('Finished phase',name,(await stats()).places,(await stats()).roads)};
 async function swipe(a,b,n=12,roadOnly=false){const startShadow=Number((await stats()).shadowUpdates??0),x=point(a),y=point(b);assert.ok([...x,...y].every(Number.isFinite));assert.ok(x[0]>20&&x[0]<370&&y[0]>20&&y[0]<370,JSON.stringify({x,y,view}));await touch('touchStart',[x]);for(let i=1;i<=n;i++){await touch('touchMove',[[x[0]+(y[0]-x[0])*i/n,x[1]+(y[1]-x[1])*i/n]]);await page.waitForTimeout(40)}if(roadOnly&&startShadow>0)assert.equal(Number((await stats()).shadowUpdates),startShadow,'moving and adding non-casting road paving must not redraw the shadow map');await touch('touchEnd',[])}
 await phase('path','path',()=>swipe([-20,0],[20,0],12,true));await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places.some(p=>p.link));const afterPath=await stats();assert.ok(Number(afterPath.roads)>10);
 if(!process.env.PATH_ONLY){await phase('garden','garden',()=>swipe([-12,-10],[12,-10]));const afterGarden=await stats();assert.ok(Number(afterGarden.places)>80);
 await phase('build','building',async()=>{for(const p of [[-10,10],[0,10],[10,10]]){const x=point(p);await touch('touchStart',[x]);await touch('touchEnd',[]);await page.waitForTimeout(350)}})}
 const final=loadDirectPlan(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))));assert.ok(final.places.filter(p=>p.kind==='house').length>=80+(process.env.PATH_ONLY?0:1));assert.deepEqual(errors,[]);
 const frames=await page.evaluate(()=>window.frames),results={};for(const name of process.env.PATH_ONLY?['path']:['path','garden','build']){
  const edited=frames.filter(f=>f.phase===name&&f.owners>0);assert.ok(edited.length,JSON.stringify(frames));results[name]={changedFrames:edited.length,drawMedian:med(edited.map(f=>f.draw)),drawMax:Math.max(...edited.map(f=>f.draw)),callsMedian:med(edited.map(f=>f.calls)),trianglesMedian:med(edited.map(f=>f.tri)),changedOwners:edited.reduce((s,f)=>s+f.owners,0),broadFrames:edited.filter(f=>f.broad).length,broadGroupsMedian:med(edited.map(f=>f.broadRebuilt)),broadGroupsMax:Math.max(...frames.filter(f=>f.phase===name).map(f=>f.broadRebuilt)),reconcileMedian:med(edited.map(f=>f.reconcile??0)),commitMax:Math.max(...edited.map(f=>f.commit??0))};
 }
 console.log(JSON.stringify({results,counts:{houses:final.places.filter(p=>p.kind==='house').length,gardens:final.places.filter(p=>p.kind==='garden').length,roads:final.roads.length,linked:final.places.filter(p=>p.link).length}}));
}finally{await browser.close();server.close()}
