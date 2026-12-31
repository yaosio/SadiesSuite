import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,directDoor,directWorld} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),rect={left:0,top:0,width:390,height:844};
const house=n=>({id:'p0',kind:'house',anchor:[-(n-1)*1.25,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:Array.from({length:n},(_,i)=>[i,0])}),doc=p=>loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[p]});
const errors=[];
async function open(p){
 const fixture=doc(p),page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(v=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(v)),fixture);await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))),cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1}))});
 await page.locator('#home').tap();await page.waitForTimeout(200);
 const old=JSON.parse((await stats()).view);await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(.58/old.zoom)/.0015);await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.58)<.01);
 const v=JSON.parse((await stats()).view),point=([x,z],y=0)=>projectWorldPoint(v,rect,[x,y,z]);
 async function drag(a,b,grip=null){assert.ok(a[0]>15&&a[0]<375&&b[0]>15&&b[0]<375,JSON.stringify({a,b}));await touch('touchStart',[a]);if(grip)await page.waitForFunction(g=>document.querySelector('#town').dataset.shapeGrip===g,grip);for(let i=1;i<=12;i++){await touch('touchMove',[[a[0]+(b[0]-a[0])*i/12,a[1]+(b[1]-a[1])*i/12]]);await page.waitForTimeout(30)}await touch('touchEnd',[])}
 return {page,stats,fixture,read,point,drag,touch}
}
try{
 const levels=Number(process.env.TOWER_LEVELS??8),h={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'villa',color:'sage',variant:2,cells:[[0,0],[1,0],[2,0],[3,0],[4,0],[4,1],[4,2],[3,2],[2,2]],upper:Array.from({length:levels-1},(_,i)=>[4,2,i+1])},neighbor={id:'p1',kind:'house',anchor:[-5,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0],[0,1]]},fixture=loadDirectPlan({type:'direct-town',version:3,seed:41,nextPlace:2,nextRoad:0,roads:[],places:[h,neighbor]});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(v=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(v)),fixture);await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='2');
 const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],i)=>({x,y,id:i+1}))});
 await page.locator('#home').tap();await page.waitForTimeout(250);
 const v=JSON.parse((await stats()).view),top=directWorld(h,10,5),at=projectWorldPoint(v,rect,[top[0],levels*2+.55,top[1]]);assert.ok(at[0]>30&&at[0]<360&&at[1]>50&&at[1]<780,JSON.stringify({at,v}));
 const spread=48,end=spread*1.34/v.zoom,pinch=(s,shift=0)=>[[at[0]-s/2+shift,at[1]],[at[0]+s/2+shift,at[1]]];
 await touch('touchStart',pinch(spread));for(let i=1;i<=10;i++){await touch('touchMove',pinch(spread+(end-spread)*i/10,i*.8));await page.waitForTimeout(65)}await touch('touchEnd',[]);await page.waitForTimeout(180);const roofMode=await stats();assert.equal(roofMode.interiorFade,'0');assert.equal(roofMode.inspect,'');assert.equal(await page.locator('#roof-view').getAttribute('aria-pressed'),'false');await page.screenshot({path:resolve(root,'test-results/direct-tower-exterior-detail.png'),timeout:90000});await page.locator('#roof-view').tap();
 await page.waitForFunction(n=>{const d=document.querySelector('#town').dataset;return d.inspect==='p0'&&Number(d.interiorFade)>.95&&Number(d.interiorLevel)>n-.1&&d.interiorReady==='true'},levels-1,{timeout:90000});
 const zoomed=await stats();if(levels===8)assert.ok(zoomed.lensOwners.includes('p1'),JSON.stringify(zoomed));assert.equal(await page.locator('#direct-floor-label').textContent(),'Floor '+levels);assert.ok(JSON.parse(zoomed.view).targetHeight>Math.max(0,(levels-1)*2-2));
 await page.screenshot({path:resolve(root,'test-results/direct-tower-lens.png'),timeout:90000});
 await touch('touchStart',[[195,420]]);for(let i=1;i<=6;i++){await touch('touchMove',[[195-i*4,420+i*7]]);await page.waitForTimeout(40)}await touch('touchEnd',[]);
 await page.waitForFunction(()=>document.querySelector('#town').dataset.inspect==='p0');const panned=await stats();assert.ok(Number(panned.interiorLevel)>=Math.max(0,levels-5),JSON.stringify(panned));
 await page.locator('#roof-view').tap();await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.interiorFade)===0);assert.equal(await page.locator('#roof-view').getAttribute('aria-pressed'),'false');
 assert.deepEqual(loadDirectPlan(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')))),fixture);assert.deepEqual(errors,[]);
 console.log('Actual irregular '+levels+'-floor tower: pinch on the visible top roof, slight pinch-center drift, exterior close-up remains opaque; explicit lens reveal at the actual top floor, pan retains actual visible cutaway and unchanged save.');
 await page.close()
}finally{await browser.close();server.close()}
