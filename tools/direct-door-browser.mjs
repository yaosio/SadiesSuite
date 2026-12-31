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
 const p=house(6),a=await open(p),original=directDoor(p),end=original.entry.cell[0]<3?5:0,center=directWorld(p,end*2.5,0),z=original.entry.face==='2:1'?-3.1:3.1;
 await a.page.locator('#brushes [data-brush=path]').tap();await a.drag(a.point([center[0]-2,z]),a.point([center[0]+2,z]));
 await a.page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].link);
 const relocated=loadDirectPlan(await a.read());assert.notDeepEqual(relocated.places[0].entry,original.entry);assert.deepEqual(relocated.places[0].anchor,p.anchor);assert.equal(relocated.places[0].yaw,p.yaw);assert.deepEqual(relocated.places[0].cells,p.cells);
 await a.page.screenshot({path:resolve(root,'test-results/direct-new-frontage.png'),timeout:90000});await a.page.close();
 const q=house(3),b=await open(q),door=directDoor(q),endEntry={cell:[2,0],face:'0:1'},target=directDoor({...q,entry:endEntry});
 await b.page.locator('#brushes [data-brush=shape]').tap();const near=b.point(door.step,.65);await b.drag([near[0]+7,near[1]],b.point(target.step,.08),'door');
 await b.page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].entryPinned===true);
 const pinned=loadDirectPlan(await b.read());assert.deepEqual(pinned.places[0].entry,endEntry);assert.deepEqual(pinned.places[0].anchor,q.anchor);assert.equal(pinned.places[0].link,undefined);
 await b.page.waitForFunction(()=>!document.querySelector('#door-grab').hidden);await b.page.screenshot({path:resolve(root,'test-results/direct-door-pinned.png'),timeout:90000});await b.touch('touchStart',[b.point(target.step,.08)]);await b.touch('touchEnd',[]);await b.page.waitForFunction(()=>!JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].entryPinned);assert.deepEqual((await b.read()).places[0].entry,endEntry);await b.page.locator('#undo').tap();await b.page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].entryPinned);await b.page.locator('#undo').tap();await b.page.waitForFunction(()=>!JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].entryPinned);assert.deepEqual(loadDirectPlan(await b.read()),b.fixture);await b.page.close();
 const r=house(5),c=await open(r),d=directDoor(r),cell=d.entry.face==='2:1'&&d.entry.cell[0]===2?1:2,grab=directWorld(r,cell*2.5,1.24);
 await c.page.locator('#brushes [data-brush=shape]').tap();await c.drag(c.point(grab,1.05),c.point([grab[0],grab[1]+2.6],1.05),'edge');
 await c.page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].cells.length===6);
 const wing=loadDirectPlan(await c.read());assert.deepEqual(wing.places[0].cells.filter(v=>v[1]===1),[[cell,1]]);
 await c.page.screenshot({path:resolve(root,'test-results/direct-local-wing-phone.png'),timeout:90000});await c.page.close();assert.deepEqual(errors,[]);
 console.log('Actual path relocated a large-house entrance without rotation; real doorway drag pinned it and Undo restored it; a grab on a long wall added just one wing.');
}finally{await browser.close();server.close()}
