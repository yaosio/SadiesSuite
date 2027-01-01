// Regression for camera-edge streaming churn at the A36's real viewport.
// A previously downloaded depth packet must not be fetched again simply
// because one target proxy crosses the frustum. Verify the first rendered
// image at each yaw against that exact same pose after settlement.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'};
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<!doctype html><title>Streaming continuity</title><style>body{margin:0}canvas{width:378px;height:673px;display:block}</style><canvas></canvas>')}
 const p=resolve(root,'.'+path);if(!p.startsWith(root+'/'))throw Error('bad');
 res.writeHead(200,{'Content-Type':mime[extname(p)]??'application/octet-stream'});res.end(await readFile(p))
}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true});
 const results=[];
 for(const prefetch of process.argv.includes('--compare-preload')?[false,true]:[true]){
  const page=await browser.newPage({viewport:{width:378,height:673},deviceScaleFactor:2.857142857}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await page.goto('http://127.0.0.1:'+server.address().port);
  const out=await page.evaluate(async prefetch=>{
   const {createGeometryHierarchyView}=await import('/packages/view3d/geometry-hierarchy-view.js'),canvas=document.querySelector('canvas');
   const v=await createGeometryHierarchyView(canvas,{manifestURL:new URL('/content/storybook-assets/race-hierarchy/race-hierarchy.json',location.href),codec:true,spatial:true,singleShadow:true,completeCutPrefetch:prefetch});
   const wait=ms=>new Promise(r=>setTimeout(r,ms)),get=(yaw,span)=>v.draw({yaw,pitch:.64,span,side:9,mode:'adaptive',shadows:true});
   const slim=s=>({settled:s.settled,pending:s.pending,triangles:s.triangles,frontier:s.frontier.length,visible:s.visibleTargetNodes,fine:s.fineLoaded,streamedBytes:s.streamedBytes,codecPacks:s.codecPacks,residentBytes:s.residentBytes,decodedBytes:s.decodedBytes,instanceBytes:s.instanceBytes,rawBytes:s.rawBytes,activeGeometryBytes:s.activeGeometryBytes,packedCacheBytes:s.packedCacheBytes,warmBytes:s.warmBytes,completeCut:s.completeCut,completeCutBytes:s.completeCutBytes});
   async function settle(yaw,span){let s;for(let i=0;i<50;i++){s=get(yaw,span);if(s.settled&&!s.pending)return s;await wait(20)}throw Error('unsettled '+yaw+' '+JSON.stringify(slim(s)))}
   const stages=[];
   for(const span of [8,5,3]){
    const t=performance.now(),before=v.stats().streamedBytes??0,cold=get(.65,span),start=await settle(.65,span),coldMs=performance.now()-t,rows=[],frames=new Set();
    // Capture the raw first draw, never hiding a transient root fallback
    // behind the settle helper. Compare pixels at that same camera pose.
    for(const yaw of [span===8?.8:.75,1,1.2,1.4,1.6,1.4,1.2,1,.8,.65]){
     const first=get(yaw,span),pixels=prefetch?canvas.toDataURL():null,steady=await settle(yaw,span);if(pixels!==null)frames.add(pixels);
     rows.push({yaw,first:slim(first),steady:slim(steady),samePixels:pixels===null?null:pixels===canvas.toDataURL()});
    }
    stages.push({span,cold:slim(cold),start:slim(start),coldMs,coldTransfer:start.streamedBytes-before,uniquePixelFrames:frames.size,rows});
   }
   await wait(1700);const afterFocusIdle=slim(v.stats()),afterIdleMove=slim(get(.8,3));
   const coarse=await settle(.65,130);await wait(1700);
   return {prefetch,sourceTriangles:v.stats().sourceTriangles,codecActive:v.stats().codecActive,stages,afterFocusIdle,afterIdleMove,coarse:slim(coarse),afterWide:slim(v.stats())};
  },prefetch);
  results.push(out);
  assert.equal(out.codecActive,true,'comparison requires matching, working codec manifest');
  console.log(JSON.stringify({prefetch,sourceTriangles:out.sourceTriangles,stages:out.stages.map(s=>({span:s.span,coldMs:s.coldMs,coldTransfer:s.coldTransfer,frontier:s.start.frontier,completeCutBytes:s.start.completeCutBytes,collapses:s.rows.filter(r=>!r.first.settled).length,warmTransfer:s.rows.at(-1).steady.streamedBytes-s.start.streamedBytes,peakResident:Math.max(s.start.residentBytes,...s.rows.flatMap(r=>[r.first.residentBytes,r.steady.residentBytes])),peakActive:Math.max(s.start.activeGeometryBytes,...s.rows.flatMap(r=>[r.first.activeGeometryBytes,r.steady.activeGeometryBytes])),peakPacked:Math.max(s.start.packedCacheBytes,...s.rows.flatMap(r=>[r.first.packedCacheBytes,r.steady.packedCacheBytes])),peakWarm:Math.max(s.start.warmBytes,...s.rows.flatMap(r=>[r.first.warmBytes,r.steady.warmBytes])),fine:s.start.fine,uniquePixelFrames:s.uniquePixelFrames})),afterFocusIdle:out.afterFocusIdle,afterIdleMove:out.afterIdleMove,afterWide:out.afterWide}));
  assert.equal(out.stages[0].cold.settled,false);assert.ok(out.stages.every(s=>s.start.settled));
  if(prefetch)for(const stage of out.stages){
   assert.ok(stage.start.completeCut);assert.ok(stage.start.completeCutBytes<=4*1024*1024);
   assert.ok(stage.rows.every(r=>r.first.settled&&r.first.frontier===stage.start.frontier&&r.first.pending===0&&r.samePixels&&r.first.triangles===r.steady.triangles),'warm camera orbit must not collapse to a coarse ancestor or change the image on settlement');
   assert.ok(stage.uniquePixelFrames>=3,'pixel oracle must see actual camera-dependent images, not an empty canvas');
   assert.ok(stage.rows.every(r=>r.first.streamedBytes===stage.start.streamedBytes&&r.first.codecPacks===stage.start.codecPacks),'warm camera orbit reloaded a packet');
   assert.ok(stage.rows.every(r=>r.first.warmBytes<=768*1024&&r.first.packedCacheBytes<=1024*1024),'residency budgets exceeded');
   assert.ok(stage.rows.every(r=>r.first.residentBytes===r.first.decodedBytes+r.first.rawBytes+r.first.instanceBytes+r.first.packedCacheBytes),'resident source/instance/cache accounting drifted');
  }
  if(prefetch){
   assert.equal(out.afterFocusIdle.packedCacheBytes,0);assert.ok(out.afterIdleMove.settled);assert.equal(out.afterIdleMove.streamedBytes,out.afterFocusIdle.streamedBytes);
  }
  assert.equal(out.coarse.fine,0);assert.equal(out.afterWide.warmBytes,0);assert.equal(out.afterWide.packedCacheBytes,0);assert.deepEqual(errors,[]);await page.close();
 }
 if(results.length===2){
  assert.equal(results[0].sourceTriangles,results[1].sourceTriangles,'fixture changed during comparison');
  for(let i=0;i<results[0].stages.length;i++)assert.deepEqual(results[0].stages[i].rows.map(r=>r.steady.triangles),results[1].stages[i].rows.map(r=>r.steady.triangles),'prefetch must not alter visible detail');
 }
 console.log('PASS cold load, stable camera-edge image, no repeated packet transfer, bounded warm residency and wide release');
}finally{await browser?.close();server.close()}
