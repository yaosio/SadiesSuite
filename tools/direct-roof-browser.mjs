import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,directDoor,directWorld} from '../packages/model/index.js';
import {projectWorldPoint,cameraFrame} from '../packages/camera/index.js';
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
 const h=house(3),a=await open(h),p=h.cells[2],v=JSON.parse((await a.stats()).view),scale=844/cameraFrame(v,390/844).verticalSpan*Math.cos(v.pitch),roof=a.point(directWorld(h,p[0]*2.5,p[1]*2.5),2.55);
 await a.page.locator('#brushes [data-brush=shape]').tap();
 await a.touch('touchStart',[roof]);await a.page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='roof');
 await a.touch('touchMove',[[roof[0],roof[1]-Math.max(8,.85*scale)]]);await a.page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='height'&&Number(document.querySelector('#town').dataset.elastic)>.15);assert.equal(Number((await a.stats()).rooms),3);assert.deepEqual(await a.read(),a.fixture);
 await a.page.screenshot({path:resolve(root,'test-results/direct-roof-clay.png'),timeout:90000});
 for(let i=1;i<=10;i++){await a.touch('touchMove',[[roof[0],roof[1]-scale*(.85+1.35*i/10)]]);await a.page.waitForTimeout(45)}
 await a.touch('touchEnd',[]);await a.page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].upper?.length===1);
 const raised=loadDirectPlan(await a.read());assert.deepEqual(raised.places[0].upper,[[2,0,1]]);assert.deepEqual(raised.places[0].cells,h.cells);assert.deepEqual(raised.places[0].anchor,h.anchor);
 await a.page.waitForTimeout(350);await a.page.screenshot({path:resolve(root,'test-results/direct-roof-raised.png'),timeout:90000});const top=a.point(directWorld(h,p[0]*2.5,p[1]*2.5),4.55);
 await a.drag(top,[top[0],top[1]+scale*2.1]);await a.page.waitForFunction(()=>!JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].upper);
 assert.deepEqual(loadDirectPlan(await a.read()),a.fixture);await a.page.locator('#undo').tap();await a.page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].upper?.length===1);
 await a.page.close();assert.deepEqual(errors,[]);console.log('Actual roof pull: elastic preview, exact grabbed column grows one storey, downward pull removes it, Undo restores it.')
}finally{await browser.close();server.close()}
