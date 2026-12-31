import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,directWorld} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));await mkdir(resolve(root,'test-results'),{recursive:true});
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),rect={left:0,top:0,width:390,height:844};

try{
 const h={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[-2,0],[-1,0],[0,0],[1,0],[2,0]],bend:.1},plan=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[h]}),page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),plan);await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))),cdp=await page.context().newCDPSession(page),touch=(type,pts,timestamp)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1})),timestamp});
 let v=JSON.parse((await stats()).view);await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(.48/v.zoom)/.0015);await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.48)<.02);
 v=JSON.parse((await stats()).view);const point=z=>{const w=directWorld(h,2.5,z);return projectWorldPoint(v,rect,[w[0],1.03,w[1]])},from=point(1.24),to=point(8.74);
 assert.ok([from,to].every(([x,y])=>x>15&&x<375&&y>70&&y<740),JSON.stringify({from,to,v}));await page.locator('#brushes [data-brush=shape]').tap();const time=Date.now()/1000;await touch('touchStart',[from],time);
 for(let i=1;i<=28;i++){const f=i/28;await touch('touchMove',[[from[0]+(to[0]-from[0])*f,from[1]+(to[1]-from[1])*f]],time+i*.035);await page.waitForTimeout(25)}
 await touch('touchEnd',[],time+1.1);await page.waitForTimeout(250);
 const saved=loadDirectPlan(await read()),q=saved.places[0],width=(p,z)=>Math.hypot(...directWorld(p,1.25,z).map((v,i)=>v-directWorld(p,3.75,z)[i]));assert.ok(q.cells.some(v=>v[0]===1&&v[1]>=2),JSON.stringify({q,stats:await stats()}));const far=(Math.max(...q.cells.map(v=>v[1]))+.5)*2.5;assert.ok(width(q,far)<=width(h,1.25)*1.1+.03);assert.deepEqual(errors,[]);
 await page.screenshot({path:resolve(root,'test-results/direct-parallel-wing.png'),timeout:90000});await page.locator('#undo').tap();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].cells.length===5);
 assert.deepEqual(loadDirectPlan(await read()),plan);console.log(JSON.stringify({actualRooms:q.cells.length,farWidth:width(q,far),baseWidth:width(h,1.25),oldUncompensatedWidth:width(h,far)}));
}finally{await browser.close();server.close()}
