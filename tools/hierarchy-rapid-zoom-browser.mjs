// Actual user-facing portrait lab; slow detail responses make cancellation
// deterministic. Exercise rapid wheel zoom and verify idle source budgets.
import assert from 'node:assert/strict';
import {captureHook,captureHierarchyImage,compareHierarchyImages} from './hierarchy-browser-image.mjs';
import {chromium} from 'playwright-core';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css'};
const arg=(key)=>process.argv.find(a=>a.startsWith('--'+key+'='))?.split('=').slice(1).join('=');
const scene=arg('scene')??'flowerbeds',delay=Number(arg('delay')??200),baseline=arg('baseline-dir'),latency=process.argv.includes('--latency');
if(!/^[a-z0-9-]+$/.test(scene)||!Number.isFinite(delay)||delay<0)throw Error('invalid scene/delay');
const delayed=new RegExp(scene+'-level-[1-9][0-9]*\\.(?:bin|meshopt)\\.gz$');
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname,p=resolve(root,'.'+path);if(!p.startsWith(root+'/'))throw Error('bad');
 if(delayed.test(path))await new Promise(r=>setTimeout(r,delay));
 if(res.destroyed)return;
 res.writeHead(200,{'Content-Type':mime[extname(p)]??'application/octet-stream'});let content=await readFile(baseline&&path.includes('/'+scene+'-hierarchy/')?resolve(baseline,scene+'-hierarchy',path.split('/').at(-1)):p);if(path.endsWith('/hierarchy-lab.js'))content=content.toString().replace('function update(s){','function update(s){'+captureHook);res.end(content);
}catch{if(!res.destroyed){res.writeHead(404);res.end()}}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
 const page=await browser.newPage({viewport:{width:378,height:673},deviceScaleFactor:2.857142857}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_ABORTED'))errors.push(m.text())});
 await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/hierarchy-lab.html?room='+scene+'&test&fixed&span=130&codec=1&spatial=1&single-shadow=1');
 await page.waitForFunction(()=>window.hierarchyLab?.().settled&&!hierarchyLab().pending,{},{timeout:90000});
 const stats=()=>page.evaluate(()=>hierarchyLab()),slim=s=>({span:s.span,pending:s.pending,visiblePending:s.visiblePending,active:s.activeFetches,cancelled:s.cancelledPacks,frontier:s.frontier.length,triangles:s.triangles,held:s.transitionHeld,fine:s.fineLoaded,decoded:s.decodedBytes,packed:s.packedCacheBytes,warm:s.warmBytes,complete:s.completeCut,completeBudget:s.completeCutBudget,packs:s.codecPacks,streamed:s.streamedBytes});
 // The WebGL framebuffer may be cleared after draw; capture
 // synchronously from update(s) at an identical, explicit camera pose.
 const imageAtFrame=()=>captureHierarchyImage(page);
 async function wheel(to){
  await page.evaluate(to=>{const from=hierarchyLab().span;document.querySelector('canvas').dispatchEvent(new WheelEvent('wheel',{deltaY:Math.log(to/from)/.0015,cancelable:true,bubbles:true}))},to);
  await page.waitForFunction(to=>Math.abs(hierarchyLab().span-to)<.002,to,{timeout:10000});return slim(await stats());
 }
 async function settle(){await page.waitForFunction(()=>hierarchyLab().settled&&!hierarchyLab().pending&&!hierarchyLab().activeFetches,{},{timeout:90000});return slim(await stats())}
 if(latency){
  const start=performance.now(),initial=await wheel(3);let visibleMs=null,visible=null,final=null;
  while(performance.now()-start<90000){const s=await stats();
   if(visibleMs===null&&s.settled&&s.visiblePending===0){visibleMs=performance.now()-start;visible=slim(s)}
   if(s.settled&&!s.pending&&!s.activeFetches){final=slim(s);break}
   await new Promise(r=>setTimeout(r,40))
  }
  assert.ok(final&&visible);const allMs=performance.now()-start,firstImage=await imageAtFrame(),{createHash}=await import('node:crypto');
  await wheel(3.9);await settle();await wheel(3);await settle();
  const pixelComparison=await compareHierarchyImages(page,firstImage,await imageAtFrame());assert.deepEqual(errors,[]);
  console.log(JSON.stringify({scene,delay,baseline:!!baseline,initial,visibleMs,visible,allMs,final,pixelHash:createHash('sha256').update(firstImage).digest('hex'),pixelComparison}))
 }else{
 const rapid=[];for(const span of [45,17,8,3,8,17,45,100,130])rapid.push(await wheel(span));
 assert.ok(rapid.some(s=>s.pending>6),'must exercise queued work');
 assert.ok(rapid.every(s=>s.active<=6),'active fetch/decode limit exceeded');
 assert.ok(rapid.at(-1).cancelled>0,'no obsolete requests canceled');
 assert.equal(rapid.at(-1).visiblePending,0);assert.equal(rapid.at(-1).pending,0,'wide map must not wait for obsolete packets');
 const wide=await settle();await page.waitForFunction(()=>hierarchyLab().packedCacheBytes===0,{},{timeout:5000});const quiet=slim(await stats());assert.equal(quiet.fine,0);assert.equal(quiet.warm,0);assert.equal(quiet.packed,0);assert.equal(quiet.packs,wide.packs,'stale decode appeared after quiet');
 await wheel(3);const close=await settle();assert.ok(close.complete);assert.ok(close.fine>=100);const image=await imageAtFrame();
 const near=[];for(const span of [3.3,3.9,4.5,5.5,7,8,7,5.5,4.5,3.9,3.3,3]){const first=await wheel(span),steady=await settle();near.push({first,steady})}
 assert.ok(near.slice(0,3).every(r=>r.first.frontier>1),'near zoom should not fall back to a whole root');
 assert.ok(near.every(r=>r.first.active<=6&&r.steady.decoded<=r.steady.completeBudget+768*1024&&r.steady.packed<=1024*1024),'geometry/packet budget exceeded');
 const final=await settle(),image2=await imageAtFrame();
 assert.equal(final.triangles,close.triangles);const pixelComparison=await compareHierarchyImages(page,image,image2);assert.ok((await stats()).codecActive);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({rapid,wide,quiet,close,near,final,pixelComparison}));console.log('PASS actual portrait rapid zoom, superseded request cancellation, near detail, same-pose pixels, bounded residency');
 }
}finally{await browser?.close();server.close()}
