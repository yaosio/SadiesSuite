// Real portrait WebGL regression: a changing zoom must not collapse a
// previously coherent detailed cut to its root while packets are pending.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'};
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<!doctype html><title>Zoom continuity</title><style>body{margin:0}canvas{width:378px;height:673px;display:block}</style><canvas></canvas>')}
 const p=resolve(root,'.'+path);if(!p.startsWith(root+'/'))throw Error('bad');
 res.writeHead(200,{'Content-Type':mime[extname(p)]??'application/octet-stream'});res.end(await readFile(p))
}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true});
 const page=await browser.newPage({viewport:{width:378,height:673},deviceScaleFactor:2.857142857}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await page.goto('http://127.0.0.1:'+server.address().port);
 const out=await page.evaluate(async()=>{
  const {createGeometryHierarchyView}=await import('/packages/view3d/geometry-hierarchy-view.js'),canvas=document.querySelector('canvas'),v=await createGeometryHierarchyView(canvas,{manifestURL:new URL('/content/storybook-assets/race-hierarchy/race-hierarchy.json',location.href),codec:true,spatial:true,singleShadow:true});
  const wait=ms=>new Promise(r=>setTimeout(r,ms)),get=span=>v.draw({yaw:.65,pitch:.64,span,side:9,mode:'adaptive',shadows:true});
  const key=s=>s.frontier.map(f=>f.id+':'+f.kind).join(','),slim=s=>({settled:s.settled,pending:s.pending,held:s.transitionHeld,transitionBytes:s.transitionBytes,target:s.targetFrontier,frontier:s.frontier.length,fine:s.fineLoaded,triangles:s.triangles,decoded:s.decodedBytes,streamed:s.streamedBytes,packs:s.codecPacks,resident:s.residentBytes,packed:s.packedCacheBytes,warm:s.warmBytes});
  async function settle(span){let s;for(let i=0;i<50;i++){s=get(span);if(s.settled&&!s.pending)return s;await wait(20)}throw Error('unsettled '+span)}
  const initial=await settle(3),rows=[],pixels=new Set();let prior=initial;
  for(const span of [3.3,3.5,3.7,4,4.3,4.7,5.2,6,7,8,7,6,5.2,4.7,4.3,4,3.7,3.5,3.3,3]){
   // No asynchronous task can complete between these two real renders.
   const first=get(span),image=canvas.toDataURL(),second=get(span),samePixels=image===canvas.toDataURL(),steady=await settle(span);
   pixels.add(image);rows.push({span,first:slim(first),steady:slim(steady),preservedPrevious:key(first)===key(prior),samePixels,sameFirstCut:key(first)===key(second)});prior=steady;
  }
  // Reversing the pinch across adjacent exact/proxy thresholds should
  // reuse alternate representations as well as avoiding the root flash.
  const start=await settle(4.3),nearRows=[];
  for(const span of [4.5,4.7,4.9,4.7,4.5,4.3,4.5,4.7,4.9,4.7,4.5,4.3]){
   const first=get(span),steady=await settle(span);nearRows.push({span,first:slim(first),steady:slim(steady)})
  }
  // A continuous pinch can supersede pending targets without waiting
  // for their packets. The last coherent detailed cut remains valid.
  await settle(3);const rapid=[];
  for(const span of [4.2,5.5,6.5,8,6.5,5.5,4.2,3])rapid.push({span,first:slim(get(span))});
  const rapidFinal=await settle(3),coarse=await settle(130);await wait(1700);
  return {codecActive:v.stats().codecActive,initial:slim(initial),rows,uniquePixels:pixels.size,nearStart:slim(start),nearRows,rapid,rapidFinal:slim(rapidFinal),coarse:slim(coarse),afterWide:slim(v.stats())}
 });
 // A changed pixel image between different zooms is expected. The same
 // pose must be stable while a transition is held, and the old coherent
 // frontier must remain intact until the new frontier is resident.
 assert.ok(out.codecActive);assert.ok(out.uniquePixels>3);assert.ok(out.rows.every(r=>r.samePixels&&r.sameFirstCut));
 assert.ok(out.rows.some(r=>r.first.held),'test must actually exercise a streaming transition');
 assert.ok(out.rows.every(r=>r.first.frontier>1&&(!r.first.held||r.preservedPrevious)),'previous coherent detailed cut was lost');
 assert.ok(out.rows.every(r=>r.first.settled||r.first.held),'unsettled zoom unexpectedly fell back instead of holding');
 assert.ok([...out.rows,...out.nearRows].every(r=>[r.first,r.steady].every(s=>s.warm<=768*1024&&s.packed<=1024*1024&&s.transitionBytes<=4*1024*1024+768*1024&&s.decoded<=4*1024*1024+768*1024)),'source or packet budget exceeded');
 const secondArc=out.nearRows.slice(6);assert.ok(secondArc.every(r=>r.first.settled&&r.first.pending===0&&r.first.packs===secondArc[0].first.packs),'repeated neighboring zoom arc must not decode again');
 assert.ok(out.rapid.every(r=>r.first.frontier>1&&(r.first.settled||r.first.held)&&r.first.decoded<=4*1024*1024+768*1024&&r.first.packed<=1024*1024),'unsettled continuous pinch lost its cut');assert.ok(out.rapidFinal.settled);
 assert.equal(out.afterWide.fine,0);assert.equal(out.afterWide.packed,0);assert.equal(out.afterWide.warm,0);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({initial:out.initial,rootCollapses:out.rows.filter(r=>r.first.frontier===1).length,heldTransitions:out.rows.filter(r=>r.first.held).length,uniquePixels:out.uniquePixels,final:out.rows.at(-1).steady,peakDecoded:Math.max(...out.rows.flatMap(r=>[r.first.decoded,r.steady.decoded])),peakResident:Math.max(...out.rows.flatMap(r=>[r.first.resident,r.steady.resident])),peakTransitionBytes:Math.max(...out.rows.map(r=>r.first.transitionBytes)),nearStart:out.nearStart,nearFirstArc:out.nearRows[5].steady,nearSecondArc:out.nearRows.at(-1).steady,rapidHeld:out.rapid.filter(r=>r.first.held).length,rapidFinal:out.rapidFinal,afterWide:out.afterWide}));
 console.log('PASS coherent zoom transitions, repeated-pose pixels, adjacent-scale reuse and bounded residency');
}finally{await browser?.close();server.close()}
