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
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),rect={left:0,top:0,width:390,height:844},quant=(l,q)=>[...l].sort((a,b)=>a-b)[Math.min(l.length-1,Math.floor(l.length*q))];

try{
 const w=40,p={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'sage',variant:0,cells:Array.from({length:w},(_,i)=>[i-20,0])},fixture=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[p]}),page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(v=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(v)),fixture);
 await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1',{},{timeout:90000});
 const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1}))});
 await page.locator('#home').tap();await page.waitForTimeout(200);
 const end=Math.max(...p.cells.map(c=>c[0])),world=[end*2.5+1.24,0],point=(v,q)=>projectWorldPoint(v,rect,[q[0],1.03,q[1]]);
 let v=JSON.parse((await stats()).view),at=point(v,world);await page.mouse.move(...at);await page.mouse.wheel(0,-Math.log(.55/v.zoom)/.0015);await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.55)<.025);v=JSON.parse((await stats()).view);at=point(v,world);
 const delta=[195-at[0],422-at[1]];await page.mouse.move(195-delta[0]/2,422-delta[1]/2);await page.mouse.down({button:'right'});await page.mouse.move(195+delta[0]/2,422+delta[1]/2,{steps:8});await page.mouse.up({button:'right'});await page.waitForTimeout(150);
 v=JSON.parse((await stats()).view);const from=point(v,world),to=point(v,[world[0],world[1]+7]);assert.ok([from,to].every(([x,y])=>x>15&&x<375&&y>70&&y<740),JSON.stringify({from,to,v}));
 await page.locator('#brushes [data-brush=shape]').tap();
 await page.evaluate(()=>{window.frameTimes=[];window.phase='before';let last=performance.now();const tick=t=>{window.frameTimes.push({phase:window.phase,dt:t-last});last=t;requestAnimationFrame(tick)};requestAnimationFrame(tick)});
 await page.waitForTimeout(350);const before=await stats(),requests=Number(before.interiorRequests),shadows=Number(before.shadowUpdates);
 await page.evaluate(()=>window.phase='drag');await touch('touchStart',[from]);await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='clay');
 for(let i=1;i<=8;i++){const f=i/8;await touch('touchMove',[[from[0]+(to[0]-from[0])*f,from[1]+(to[1]-from[1])*f]])}
 const last=await stats();await page.evaluate(()=>{window.phase='released';window.releaseGeometry=[];const canvas=document.querySelector('#town');window.releaseWatch=new MutationObserver(()=>{const d=canvas.dataset;window.releaseGeometry.push({frame:+d.frame,draw:+d.drawMs,private:d.privateSettled,...JSON.parse(d.shapeProfile)})});window.releaseWatch.observe(canvas,{attributes:true,attributeFilter:['data-frame']})});await touch('touchEnd',[]);
 const released=[];for(let i=0;i<12;i++){await page.waitForTimeout(150);const s=await stats();released.push({i,busy:s.interiorBusy,bg:s.backgroundInterior,requests:+s.interiorRequests,draw:+s.drawMs,commit:+s.commitMs,warm:+s.warmPrepared,shadows:+s.shadowUpdates})}
 const saved=loadDirectPlan(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))));assert.equal(saved.places[0].cells.length,w);assert.ok(saved.places[0].joints||saved.places[0].flexNodes);assert.deepEqual(errors,[]);
 const releaseGeometry=await page.evaluate(()=>{window.releaseWatch.disconnect();return window.releaseGeometry});const frames=await page.evaluate(()=>window.frameTimes),phase=name=>{const a=frames.filter(v=>v.phase===name).map(v=>v.dt);return {n:a.length,p95:quant(a,.95),max:Math.max(...a)}};
 if(!process.env.EXPECT_BASELINE){assert.ok(releaseGeometry.some(v=>v.private==='true'),JSON.stringify(releaseGeometry));assert.ok(releaseGeometry.every(v=>v.templateSourcesMs===undefined),JSON.stringify(releaseGeometry))}
 if(!process.env.EXPECT_BASELINE)assert.ok(released.every(r=>r.requests===requests&&r.bg!=='true'),JSON.stringify(released));
 console.log(JSON.stringify({rooms:w,first:+last.shapeFirstActual,peak:+last.shapePeakActual,shadowsWhileDragging:+last.shadowUpdates-shadows,requestsBefore:requests,requestsAfter:released.at(-1).requests,post:released,releaseGeometry,raf:{before:phase('before'),drag:phase('drag'),released:phase('released')}}));
}finally{await browser.close();server.close()}
