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
 const h={...house(5),upper:[[0,0,1],[1,0,1]]},a=await open(h),old=JSON.parse((await a.stats()).view),top=directWorld(h,0,0),at=projectWorldPoint(old,rect,[top[0],4.55,top[1]]);
 await a.page.mouse.move(...at);await a.page.mouse.wheel(0,-Math.log(1.35/old.zoom)/.0015);await a.page.locator('#roof-view').tap();
 await a.page.waitForFunction(()=>document.querySelector('#town').dataset.interiorReady==='true'&&Number(document.querySelector('#town').dataset.interiorFade)>.995&&Number(document.querySelector('#town').dataset.interiorLevel)>.95);
 await a.page.waitForTimeout(300);const upper=await a.stats();assert.equal(upper.visibleRoofPieces,'0',JSON.stringify(upper));assert.equal(upper.solidTransparent,'0');assert.equal(await a.page.locator('#direct-floor-label').textContent(),'Floor 2');
 await a.page.screenshot({path:resolve(root,'test-results/direct-mixed-height-interior.png'),timeout:90000});
 await a.page.locator('#direct-floor-down').tap();await a.page.waitForFunction(()=>Number(document.querySelector('#town').dataset.interiorLevel)<.01);const ground=await a.stats();assert.equal(ground.visibleRoofPieces,'0');assert.equal(ground.solidTransparent,'0');assert.deepEqual(loadDirectPlan(await a.read()),a.fixture);
 await a.page.close();assert.deepEqual(errors,[]);console.log('Actual uneven house cutaway: two upper rooms and lower wings revealed, no opaque visible furniture in transparent pass; floor switching and unchanged save.')
}finally{await browser.close();server.close()}
