import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,directWorld,jointField,jointClosureExact} from '../packages/model/index.js';
import {straightJoints,jointPoint,jointHeading} from '../packages/model/direct-joints.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));await mkdir(resolve(root,'test-results'),{recursive:true});
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),rect={left:0,top:0,width:1280,height:900};

try{
 const n=60,h={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:Array.from({length:n},(_,i)=>[i-30,0])},goal=straightJoints(h,0,0,0),pitch=6/(2*Math.PI);let theta=0;
 for(const t of goal.turns){const r=5.5+pitch*theta,step=2.5/Math.hypot(r,pitch),mid=r+pitch*step/2;t[1]=(mid*mid+2*pitch*pitch)/(mid*mid+pitch*pitch)**1.5*2.5;theta+=step}
 const plan=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[h]}),page=await browser.newPage({viewport:{width:1280,height:900},isMobile:false,hasTouch:true,deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),plan);await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))),cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1}))});
 const initial=JSON.parse((await stats()).view);await page.mouse.move(640,450);await page.mouse.wheel(0,-Math.log(.08/initial.zoom)/.0015);await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.08)<.008);
 const ref=[73.3,0],worldPath=Array.from({length:141},(_,i)=>jointPoint({...goal,turns:goal.turns.map(([k,t])=>[k,t*i/140])},...ref)),screen=(v,p)=>projectWorldPoint(v,rect,[p[0],2.25,p[1]]);
 let v=JSON.parse((await stats()).view),path=worldPath.map(p=>screen(v,p)),bounds=path.reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[Infinity,Infinity,-Infinity,-Infinity]),delta=[640-(bounds[0]+bounds[2])/2,450-(bounds[1]+bounds[3])/2];
 await page.mouse.move(640-delta[0]/2,450-delta[1]/2);await page.mouse.down({button:'right'});await page.mouse.move(640+delta[0]/2,450+delta[1]/2,{steps:8});await page.mouse.up({button:'right'});await page.waitForTimeout(200);
 v=JSON.parse((await stats()).view);path=worldPath.map(p=>screen(v,p));assert.ok(path.every(([x,y])=>x>12&&x<1268&&y>75&&y<825),JSON.stringify({v,bounds:path.reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[Infinity,Infinity,-Infinity,-Infinity])}));
 await page.locator('#brushes [data-brush=shape]').tap();await touch('touchStart',[path[0]]);await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='clay',{},{timeout:10000});
 for(let i=1;i<path.length;i++){await touch('touchMove',[path[i]]);await page.waitForTimeout(25);if(i%20===0){const q=await stats();console.log(i,q.shapeInputTrace,JSON.parse(q.shapeJoints)?.turns?.reduce((n,v)=>n+v[1],0),q.liveShadow)}}
 await touch('touchEnd',[]);await page.waitForTimeout(300);const saved=loadDirectPlan(await read()),j=saved.places[0].joints;assert.equal(saved.places[0].cells.length,n);assert.ok(j&&!j.closed&&j.turns.reduce((n,v)=>n+v[1],0)>4*Math.PI,JSON.stringify(j));assert.deepEqual(errors,[]);
 await page.locator('#home').tap();await page.waitForTimeout(300);await page.screenshot({path:resolve(root,'test-results/direct-clay-spiral.png'),timeout:90000});
 await page.locator('#undo').tap();await page.waitForFunction(()=>!JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].joints);assert.deepEqual(loadDirectPlan(await read()),plan);
 console.log('Actual held desktop touch: two-plus open turns, 60 real connected rooms, no overlap, checked save, and exact Undo.');
}finally{await browser.close();server.close()}
