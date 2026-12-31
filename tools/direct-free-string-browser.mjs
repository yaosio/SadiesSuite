import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,directWorld} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),rect={left:0,top:0,width:1280,height:800};
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
try{
 const h={id:'p0',kind:'house',anchor:[-18.75,0],yaw:0,style:'cottage',color:'sage',variant:0,cells:Array.from({length:16},(_,i)=>[i,0])},plan=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[h]}),page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true,deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),plan);
 await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?string=1&direct-test',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),read=async()=>loadDirectPlan(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')))),cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1}))});
 const initial=JSON.parse((await stats()).view);await page.mouse.move(640,400);await page.mouse.wheel(0,-Math.log(.28/initial.zoom)/.0015);await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.28)<.02);
 await page.locator('#brushes [data-brush=shape]').tap();
 const ends=[[-.8,0],[38.3,0]];
 async function pull(i,delta){
  const p=(await read()).places[0],at=directWorld(p,...ends[i]),far=directWorld(p,...ends[1-i]),v=JSON.parse((await stats()).view),project=t=>projectWorldPoint(v,rect,[t[0],2.25,t[1]]),from=project(at),to=project([at[0]+delta[0],at[1]+delta[1]]);assert.ok([from,to].every(([x,y])=>x>15&&x<1265&&y>75&&y<700),JSON.stringify({from,to,v}));
  await touch('touchStart',[from]);await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='clay');
  for(let k=1;k<=20;k++){const f=k/20;await touch('touchMove',[[from[0]+(to[0]-from[0])*f,from[1]+(to[1]-from[1])*f]]);await page.waitForTimeout(40)}
  await touch('touchEnd',[]);await page.waitForTimeout(180);const q=(await read()).places[0],trace=JSON.parse((await stats()).shapeInputTrace),farMoved=d(directWorld(q,...ends[1-i]),far);assert.ok(q.cells.length===16&&!q.link);assert.ok(farMoved>.25,JSON.stringify({i,farMoved,trace}));assert.ok(trace.blocked<=3);return {i,farMoved,trace,gripError:d(directWorld(q,...ends[i]),[at[0]+delta[0],at[1]+delta[1]])}
 }
 const result=[await pull(1,[0,7]),await pull(0,[-3,-5]),await pull(1,[2,-4])];assert.deepEqual(errors,[]);console.log(JSON.stringify(result));
 await page.locator('#undo').tap();await page.locator('#undo').tap();await page.locator('#undo').tap();await page.waitForFunction(()=>!JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].joints);assert.deepEqual(await read(),plan);
}finally{await browser.close();server.close()}
