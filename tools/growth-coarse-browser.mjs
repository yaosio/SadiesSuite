import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadGrowthPlan,growthPlacement,growthAssetHeight} from '../packages/model/index.js';
import {growthScaleFixture} from './growth-scale-fixtures.mjs';
import {cameraFrame} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const url='http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html',errors=[];

async function openFixture(plan,direct=false){
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(p=>localStorage.setItem('sadies-growth-test-v1',JSON.stringify(p)),plan);
 await page.goto(url+'?growth-test=1&direct=1'+(direct?'&fine=1':''),{waitUntil:'load',timeout:120000});await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.places)===n,plan.places.length,{timeout:120000});
 const read=()=>page.locator('#town').evaluate(e=>({...e.dataset})),waitFrame=async old=>{await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.frame)>Number(n),old,{timeout:120000});return read()};
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-growth-test-v1')));
 await page.waitForTimeout(1000);let old=await read();await page.locator('#home').tap({timeout:120000});await waitFrame(old.frame);await page.waitForTimeout(500);const home=await read();
 return {page,read,waitFrame,saved,home};
}
async function pan({page,read,waitFrame}){
 const old=await read();await page.mouse.move(195,400);await page.mouse.down({button:'right'});await page.mouse.move(203,396);await page.mouse.up({button:'right'});return waitFrame(old.frame)
}
async function compare(page,a,b){
 return page.evaluate(async({a,b})=>{
  const load=async encoded=>{const img=new Image();img.src='data:image/png;base64,'+encoded;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);return {data:ctx.getImageData(0,0,c.width,c.height).data,w:c.width}};
  const x=await load(a),y=await load(b);let sum=0,city=0,count=0,max=0;
  for(let i=0;i<x.data.length;i++){const e=Math.abs(x.data[i]-y.data[i]);sum+=e;max=Math.max(max,e);const row=Math.floor(i/(x.w*4));if(row>250&&row<610&&i%4!==3){city+=e;count++}}
  return {mean:sum/x.data.length,centralMean:city/count,max};
 },{a,b})
}

try{
 const large=growthScaleFixture(true),fine=await openFixture(large,true);
 console.log('Fine direct HOME',fine.home);assert.equal(fine.home.coarseActive,'false');assert.ok(Number(fine.home.drawCalls)>1000);
 const a=(await fine.page.screenshot({path:resolve(root,'test-results/growth-fine.png'),timeout:120000})).toString('base64');
 const finePan=await pan(fine);console.log('Fine direct pan',finePan.drawCalls,finePan.drawMs);await fine.page.close();
 const coarse=await openFixture(large,false);console.log('Coarse direct HOME',coarse.home);assert.equal(coarse.home.coarseActive,'true');assert.equal(coarse.home.coarseInstances,coarse.home.instances);assert.ok(Number(coarse.home.drawCalls)<Number(fine.home.drawCalls)*.6);assert.equal(coarse.home.triangles,fine.home.triangles,'full-view triangle count identical');
 const b=(await coarse.page.screenshot({path:resolve(root,'test-results/growth-coarse.png'),timeout:120000})).toString('base64');
 const pixels=await compare(coarse.page,a,b);console.log('Fine vs coarse',pixels);assert.ok(pixels.mean<.1&&pixels.centralMean<.3);
 const coarsePan=await pan(coarse);console.log('Coarse direct pan',coarsePan.drawCalls,coarsePan.drawMs);assert.equal(coarsePan.view,finePan.view);assert.equal(coarsePan.coarseActive,'true');assert.equal(coarsePan.coarseInstances,coarsePan.instances);
 let old=await coarse.read();await coarse.page.mouse.move(195,400);await coarse.page.mouse.wheel(0,-2000);await coarse.waitFrame(old.frame);const near=await coarse.read();assert.equal(near.coarseActive,'false','close view retains fine culling');assert.deepEqual(await coarse.saved(),large);await coarse.page.close();
 const p=growthScaleFixture(false),editor=await openFixture(p,false);assert.equal(editor.home.coarseActive,'true');assert.equal(editor.home.coarseInstances,editor.home.instances);
 const v=JSON.parse(editor.home.view),f=cameraFrame(v,390/844),c=Math.cos(v.yaw),s=Math.sin(v.yaw),sp=Math.sin(v.pitch),cp=Math.cos(v.pitch),[tx,ty,tz]=f.target,u=844/f.verticalSpan;
 const screen=([x,z])=>({x:195+((x-tx)*c-(z-tz)*s)*u,y:422-((-ty)*cp-((x-tx)*s+(z-tz)*c)*sp)*u});
 const pts=Array.from({length:8},(_,i)=>screen([-40+5*i,-46]));
 await editor.page.mouse.move(pts[0].x,pts[0].y);await editor.page.mouse.down();
 for(const pt of pts.slice(1)){await editor.page.mouse.move(pt.x,pt.y);await editor.page.waitForTimeout(80)}
 const during=await editor.read();assert.equal(during.coarseActive,'true');assert.equal(during.coarseInstances,during.instances);assert.ok(Number(during.instances)>Number(editor.home.instances));
 await editor.page.mouse.up();await editor.waitFrame(during.frame);const committed=await editor.read();
 assert.equal(committed.coarseActive,'true');assert.equal(committed.coarseInstances,committed.instances);
 const saved=await editor.saved();assert.deepEqual(loadGrowthPlan(saved),saved);assert.ok(saved.places.length>p.places.length||saved.roads.length>p.roads.length);
 old=await editor.read();await editor.page.locator('#undo').tap();await editor.waitFrame(old.frame);const undone=await editor.read();
 assert.deepEqual(await editor.saved(),p);assert.equal(undone.coarseActive,'true');assert.equal(undone.coarseInstances,undone.instances);assert.equal(undone.instances,editor.home.instances);
 console.log('Real wide edit:',during.drawCalls,'calls,',during.instances,'instances; undo returns',undone.instances,'original instances.');await editor.page.close();
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
