// Compare separate object-cover draws with immutable masked low-cover shards
// at the identical camera/LOD, including real pixels, overdraw and orbit CPU.
import assert from 'node:assert/strict';import {chromium} from 'playwright-core';import {readFile} from 'node:fs/promises';import {createServer} from 'node:http';import {resolve,extname} from 'node:path';import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css'};
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname,p=resolve(root,'.'+path);if(!p.startsWith(root+'/'))throw Error('bad');let content=await readFile(p);if(path.endsWith('/hierarchy-lab.js'))content=content.toString().replace('function update(s){','function update(s){if(window.ocCapture&&s.settled&&!s.pending){window.ocImage=canvas.toDataURL();window.ocCapture=false}');res.writeHead(200,{'Content-Type':mime[extname(p)]??'application/octet-stream'});res.end(content)}catch{if(!res.destroyed){res.writeHead(404);res.end()}}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
 const reference=new Map(),results=[];
 for(const mask of [false,true]){
  const page=await browser.newPage({viewport:{width:378,height:673},deviceScaleFactor:2.857142857}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_'))errors.push(m.text())});
  await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/hierarchy-lab.html?room=orchard-pond&test&fixed&span=3&object-cover=1'+(mask?'&object-mask=1':''));
  await page.waitForFunction(()=>window.hierarchyLab?.().settled&&!hierarchyLab().pending&&!hierarchyLab().activeFetches,{},{timeout:90000});
  for(const [span,mode] of [[3,'full'],[8,'adaptive'],[17,'adaptive'],[25,'adaptive'],[130,'adaptive']]){
   const r=await page.evaluate(async({span,mode})=>{window.ocCapture=true;let s=await hierarchyTest.set({span,mode,yaw:.65,pitch:.64,shadows:true});return {s,image:window.ocImage}},{span,mode});
   assert.ok(r.s.settled);if(span<130){assert.equal(r.s.instances,r.s.visibleObjects);assert.equal(r.s.counts.reduce((s,n)=>s+n,0),r.s.visibleObjects)}assert.equal(r.s.objectMask,mask);
   const median=(a,k)=>a.map(v=>v[k]).sort((a,b)=>a-b)[Math.floor(a.length/2)],samples=[];
   for(let i=0;i<5;i++)samples.push(await page.evaluate(async({span,mode,yaw})=>hierarchyTest.set({span,mode,yaw,pitch:.64,shadows:true}),{span,mode,yaw:.65+i*.013}));
   const row={mask,span,mode,triangles:r.s.triangles,submitted:r.s.submittedTriangles,calls:r.s.calls,visibleObjects:r.s.visibleObjects,levels:r.s.counts,decoded:r.s.decodedBytes,budget:r.s.completeCutBudget,resident:r.s.residentBytes,maskDraws:r.s.maskDraws,maskSubmitted:r.s.maskSubmitted,maskLogical:r.s.maskLogical,selectionMedian:median(samples,'selectionMs'),submitMedian:median(samples,'submitMs'),cpuMedian:median(samples,'cpuMs')};
   if(!mask)reference.set(span,r);else{
    const old=reference.get(span);assert.deepEqual(r.s.counts,old.s.counts);assert.equal(r.s.triangles,old.s.triangles);
    const metric=await page.evaluate(async([a,b])=>{const pixels=async src=>{const img=new Image();img.src=src;await img.decode();const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);return ctx.getImageData(0,0,c.width,c.height).data};const x=await pixels(a),y=await pixels(b);if(x.length!==y.length)throw Error('view size mismatch');let total=0,large=0,changed=0,opaque=0;const colors=new Set();for(let i=0;i<x.length;i+=4){let max=0;for(let k=0;k<3;k++){const n=Math.abs(x[i+k]-y[i+k]);total+=n;max=Math.max(max,n)}changed+=max?1:0;large+=max>32?1:0;opaque+=x[i+3]?1:0;if(i%400===0)colors.add(x.slice(i,i+3).join(','))}if(opaque<x.length/4*.95||colors.size<8)throw Error('blank render');return {pixels:x.length/4,changed,large,mean:total/(x.length*.75)}},[old.image,r.image]);
    // The same quantized vertices and placement transforms render within
    // raster rounding, including true color and actual depth occlusion.
    assert.ok(metric.mean<.15&&metric.large<metric.pixels*.002,'mask image changed: '+JSON.stringify(metric));row.pixelComparison=metric;
   }results.push(row);console.log(JSON.stringify(row));
  }assert.deepEqual(errors,[]);await page.close();
 }
 console.log('PASS identical logical triangles and visible object counts; nonblank same-pose image parity and masked submission metrics');
}finally{await browser?.close();server.close()}
