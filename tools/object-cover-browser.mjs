// Actual portrait comparison of global hierarchy versus persistent object cover.
// Capture inside the draw, so snapshots are real WebGL frames, not the
// cleared default framebuffer. No app-specific synthetic renderer.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css'};
const objectMask=process.argv.includes('--object-mask');
const scene=process.argv.find(a=>a.startsWith('--scene='))?.slice(8)??'flower-arch';
const delay=Number(process.argv.find(a=>a.startsWith('--delay='))?.slice(8)??300);
const out=process.argv.find(a=>a.startsWith('--out='))?.slice(6)??'/tmp/sadie-object-cover-'+scene;
await mkdir(out,{recursive:true});const delayed=new RegExp(scene+'-level-[1-9][0-9]*\\.(?:bin|meshopt)\\.gz$');

const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname,p=resolve(root,'.'+path);if(!p.startsWith(root+'/'))throw Error('bad');
 if(delayed.test(path))await new Promise(r=>setTimeout(r,delay));if(res.destroyed)return;
 let content=await readFile(p);
 if(path.endsWith('/hierarchy-lab.js'))content=content.toString().replace('function update(s){','function update(s){if(window.coverCapture&&window.coverFrames.at(-1)?.generation!==s.generation)window.coverFrames.push({image:canvas.toDataURL(),generation:s.generation,span:s.span,frontier:s.frontier,objectCover:s.objectCover,objectMask:s.objectMask,maskDraws:s.maskDraws,maskSubmitted:s.maskSubmitted,maskLogical:s.maskLogical,maskGeometryBytes:s.maskGeometryBytes,submittedTriangles:s.submittedTriangles,visibleObjects:s.visibleObjects,instances:s.instances,counts:s.counts,calls:s.calls,resident:s.residentBytes,triangles:s.triangles,settled:s.settled,decoded:s.decodedBytes,budget:s.completeCutBudget,warm:s.warmBytes,packed:s.packedCacheBytes,pending:s.pending,selection:s.selectionMs,submit:s.submitMs});');
 res.writeHead(200,{'Content-Type':mime[extname(p)]??'application/octet-stream'});res.end(content);
}catch{if(!res.destroyed){res.writeHead(404);res.end()}}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
const spans=[5,8,12,17,25];
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
 const reports=[];
 for(const objectCover of process.argv.includes("--only-object")?[true]:[false,true]){
 const page=await browser.newPage({viewport:{width:378,height:673},deviceScaleFactor:2.857142857}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_ABORTED'))errors.push(m.text())});
 const open=()=>page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/hierarchy-lab.html?room='+scene+'&test&fixed&span=3&codec=1&spatial=1&single-shadow=1'+(objectCover?'&object-cover=1'+(objectMask?'&object-mask=1':''):''));
 const settle=()=>page.waitForFunction(()=>window.hierarchyLab?.().settled&&!hierarchyLab().pending&&!hierarchyLab().activeFetches,{},{timeout:90000});
 async function wheel(to){await page.evaluate(to=>{const from=hierarchyLab().span;document.querySelector('canvas').dispatchEvent(new WheelEvent('wheel',{deltaY:Math.log(to/from)/.0015,cancelable:true,bubbles:true}))},to);await page.waitForFunction(to=>Math.abs(hierarchyLab().span-to)<.002,to,{timeout:15000})}
 await open();await settle();await page.evaluate(()=>{window.coverCapture=true;window.coverFrames=[]});
 for(const span of spans)await wheel(span);await settle();
 const frames=await page.evaluate(()=>{window.coverCapture=false;return window.coverFrames});
 // Independent reference at identical scale and yaw, after all required
 // packets settled. Compare actual first/transient pixels to this image.
 const refs={};await wheel(3);await settle();
 for(const span of spans){await page.evaluate(()=>{window.coverCapture=true;window.coverFrames=[]});await page.evaluate(span=>hierarchyTest.set({span,yaw:.65,pitch:.64}),span);await settle();refs[span]=await page.evaluate(()=>{window.coverCapture=false;return window.coverFrames.at(-1).image});await writeFile(resolve(out,(objectCover?'object':'baseline')+'-settled-'+span+'.png'),Buffer.from(refs[span].split(',')[1],'base64'))}
 const rows=[];
 for(const [i,f] of frames.entries()){
  if(!f.image||f.span<4)continue;const key=spans.find(v=>Math.abs(v-f.span)<.002);assert.ok(key);const metric=await page.evaluate(async([a,b])=>{
   async function rgba(src){const i=new Image();i.src=src;await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(i,0,0);return {v:ctx.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height}}
   const x=await rgba(a),y=await rgba(b);assertSize(x,y);function assertSize(x,y){if(x.w!==y.w||x.h!==y.h)throw Error('dimensions differ')}
   const counts=[0,0],diff=[0,0],large=[0,0],colors=new Set();let opaque=0;
   for(let j=0;j<x.h;j++)for(let i=0;i<x.w;i++){const p=(j*x.w+i)*4,k=i<x.w*.2||i>=x.w*.8||j<x.h*.2||j>=x.h*.8?0:1;let sum=0,max=0;for(let c=0;c<3;c++){const d=Math.abs(x.v[p+c]-y.v[p+c]);sum+=d;max=Math.max(max,d)}counts[k]++;diff[k]+=sum;large[k]+=max>32?1:0;if(x.v[p+3])opaque++;if((p%400)===0)colors.add(x.v.slice(p,p+3).join(','))}
   if(opaque<x.w*x.h*.95||colors.size<8)throw Error('blank capture');return {edge:diff[0]/(counts[0]*3),center:diff[1]/(counts[1]*3),edgeLarge:large[0]/counts[0],centerLarge:large[1]/counts[1]}
  },[f.image,refs[key]]);
  assert.ok(f.packed<=1024*1024);assert.ok(f.warm<=768*1024);
  if(objectCover){assert.ok(f.decoded<=f.budget+768*1024,'object source budget exceeded');{assert.equal(f.counts.reduce((a,b)=>a+b,0),f.visibleObjects,'missing per-object representation');assert.equal(f.instances,f.visibleObjects,'object duplicate or omission');if(objectMask){assert.ok(f.maskSubmitted>=f.maskLogical,'mask omitted a triangle');assert.ok(f.maskDraws>=0)}}}
  await writeFile(resolve(out,(objectCover?'object':'baseline')+'-'+String(i).padStart(2,'0')+'-'+key+'.png'),Buffer.from(f.image.split(',')[1],'base64'));
  rows.push({...f,image:undefined,frontier:f.frontier.length,...metric});
 }
 const first=spans.map(s=>rows.find(r=>Math.abs(r.span-s)<.002)).filter(Boolean),summary={objectCover,scene,frames:rows.length,first,peak:Math.max(...rows.map(r=>r.decoded)),rows};reports.push(summary);console.log(JSON.stringify(summary));assert.deepEqual(errors,[]);await page.close();
 }
 const [a,b]=reports,mean=(rows,k)=>rows.reduce((n,r)=>n+r[k],0)/rows.length;
 if(b)console.log(JSON.stringify({baseline:{edge:mean(a.first,'edge'),center:mean(a.first,'center'),peak:a.peak},objectCover:{edge:mean(b.first,'edge'),center:mean(b.first,'center'),peak:b.peak}}));
}finally{await browser?.close();server.close()}
