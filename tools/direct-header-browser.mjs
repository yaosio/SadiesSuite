import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {directBrowserVersion} from './direct-browser-version.mjs';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),version=await directBrowserVersion(root),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad path');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const base='http://127.0.0.1:'+server.address().port+'/apps/workshop/';
try{
 for(const width of [320,360,390])for(const name of ['toy.html','nature-town.html']){
  const page=await browser.newPage({viewport:{width,height:824},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto(base+name+'?direct-test&clay=1&storybook=1&storybook-interiors=1&storybook-nature=1&gpu=1&tiles=1&string=1&realShadow=1&profile=1');
  await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='0');
  const layout=await page.evaluate(()=>{
   const badge=document.querySelector('#app-version'),rect=e=>{const r=e.getBoundingClientRect();return {id:e.id,left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}},buttons=[...document.querySelectorAll('#town-controls nav button:not([hidden])')];
   return {width:innerWidth,viewport:document.documentElement.clientWidth,text:badge.textContent,profile:badge.dataset.profileVersion,title:badge.title,badge:rect(badge),nav:rect(document.querySelector('#town-controls nav')),buttons:buttons.map(b=>({...rect(b),hit:document.elementFromPoint(b.getBoundingClientRect().x+b.offsetWidth/2,b.getBoundingClientRect().y+b.offsetHeight/2)===b})),fullscreen:document.fullscreenEnabled,inside:document.querySelector('#inside-controls .brand b').textContent}
  });
  assert.equal(layout.width,width);assert.equal(layout.viewport,width);assert.equal(layout.text,version);assert.equal(layout.inside,'Look inside');
  assert.ok(layout.profile.includes('Interiors')&&layout.profile.includes('Nature art')&&layout.profile.includes('GPU lab'));assert.ok(layout.title.includes(layout.profile));assert.ok(layout.badge.right<=layout.nav.left);assert.ok(layout.nav.right<=width);
  assert.deepEqual(layout.buttons.map(b=>b.id),['undo','turn','home',...(layout.fullscreen?['fullscreen']:[]),'new-town']);
  for(let i=0;i<layout.buttons.length;i++){const b=layout.buttons[i];assert.ok(b.left>=0&&b.right<=width&&b.height>=40&&b.width>=32&&b.hit,JSON.stringify(b));if(i)assert.ok(layout.buttons[i-1].right<=b.left);}
  // Assert the actual downloaded report still identifies all loaded modes.
  await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.profileText=text}}});document.querySelector('#perf-copy').click()});
  await page.waitForFunction(()=>window.profileText);assert.equal(await page.evaluate(()=>JSON.parse(window.profileText).version),layout.profile);
  assert.deepEqual(errors,[]);console.log(JSON.stringify({page:name,width,badge:layout.badge.width,nav:layout.nav.width,buttonCount:layout.buttons.length,gap:layout.nav.left-layout.badge.right}));await page.close();
 }
 // Original growth routes still show the original two-line brand, not the
 // newer direct header, while the actual inside title remains unchanged.
 const page=await browser.newPage({viewport:{width:390,height:824},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await page.goto(base+'toy.html?layout=free');await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='0');
 assert.equal(await page.locator('#town-controls .brand b').textContent(),'Little Town');
 assert.equal(await page.locator('#town-controls .brand #app-version').textContent(),'v0.10.5');
 assert.equal(await page.locator('#inside-controls .brand b').textContent(),'Look inside');
 await page.close();
}finally{await browser.close();server.close()}
