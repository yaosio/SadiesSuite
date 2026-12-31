import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));await mkdir(resolve(root,'test-results'),{recursive:true});
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),rect={left:0,top:0,width:390,height:844};
try{
 const tower={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0]],upper:Array.from({length:7},(_,i)=>[0,0,i+1])},back={id:'p1',kind:'house',anchor:[-5,-5],yaw:0,style:'villa',color:'sage',variant:2,cells:[[0,0],[0,1],[1,0]]},plan=loadDirectPlan({type:'direct-town',version:3,seed:11,nextPlace:2,nextRoad:0,roads:[],places:[tower,back]}),page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),plan);await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='2');
 const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1}))});
 await page.locator('#home').tap();await page.waitForTimeout(200);let v=JSON.parse((await stats()).view),at=projectWorldPoint(v,rect,[1.20,6.8,.1]);
 const desired=Math.max(1.12,v.zoom*1.22);console.log('start',v,at,desired);await page.mouse.move(...at);await page.mouse.wheel(0,-Math.log(desired/v.zoom)/.0015);await page.waitForFunction(z=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-z)<.025,desired);
 await page.locator('#roof-view').tap();
 await page.waitForFunction(()=>{const d=document.querySelector('#town').dataset;return d.interiorReady==='true'&&Number(d.interiorFade)>.95&&d.lensOwners.includes('p0')&&d.lensOwners.includes('p1')},{},{timeout:90000});
 let a=await stats();console.log('side',a.inspect,a.lensLevels,a.view);assert.equal(Math.round(JSON.parse(a.lensLevels).p0),3);assert.equal(Math.round(JSON.parse(a.lensLevels).p1),0);
 await page.screenshot({path:resolve(root,'test-results/direct-tower-behind.png'),timeout:90000});
 async function panTo(y){const now=JSON.parse((await stats()).view),q=projectWorldPoint(now,rect,[0,y,0]),delta=[195-q[0],422-q[1]];assert.ok(Math.abs(delta[0])<300&&Math.abs(delta[1])<370,JSON.stringify({delta,q,now}));await touch('touchStart',[[195-delta[0]/2,422-delta[1]/2]]);for(let i=1;i<=12;i++)await touch('touchMove',[[195-delta[0]/2+delta[0]*i/12,422-delta[1]/2+delta[1]*i/12]]);await touch('touchEnd',[]);await page.waitForTimeout(500)}
 await panTo(12.8);await page.waitForFunction(()=>Math.round(JSON.parse(document.querySelector('#town').dataset.lensLevels).p0)===6,{},{timeout:90000});a=await stats();console.log('upper',a.inspect,a.lensLevels,a.view);
 await panTo(4.8);await page.waitForFunction(()=>Math.round(JSON.parse(document.querySelector('#town').dataset.lensLevels).p0)===2,{},{timeout:90000});a=await stats();console.log('lower',a.inspect,a.lensLevels,a.view);
 assert.deepEqual(loadDirectPlan(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')))),plan);assert.deepEqual(errors,[]);console.log('Actual view: approach a tower side, show its fourth floor and the separate home behind it, pan automatically to floors seven and three without arrows.');
 await page.close()
}finally{await browser.close();server.close()}
