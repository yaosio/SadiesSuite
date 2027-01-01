import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const server=createServer(async(req,res)=>{
 try{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>Compact buffer lifecycle</title><canvas></canvas>');return}
  const p=resolve(root,'.'+pathname);
  if(relative(root,p).startsWith('..'))throw Error('Outside root');
  res.writeHead(200,{'Content-Type':extname(p)==='.js'?'text/javascript':'application/octet-stream'});
  res.end(await readFile(p))
 }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true});
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://127.0.0.1:'+server.address().port);
 const q=await page.evaluate(async()=>{
  const T=await import('/vendor/three.module.min.js'),{compactBatch,setCompactBatch,disposeCompactBatch}=await import('/packages/view3d/hierarchy-compact.js');
  const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:false,preserveDrawingBuffer:true});renderer.setSize(96,96);
  const gl=renderer.getContext(),allocations=[],updates=[],deletes=[];
  const bufferData=gl.bufferData.bind(gl),bufferSubData=gl.bufferSubData.bind(gl),deleteBuffer=gl.deleteBuffer.bind(gl);
  gl.bufferData=(target,data,...rest)=>{allocations.push({data,buffer:gl.getParameter(target===gl.ARRAY_BUFFER?gl.ARRAY_BUFFER_BINDING:gl.ELEMENT_ARRAY_BUFFER_BINDING)});return bufferData(target,data,...rest)};
  gl.bufferSubData=(target,offset,data,start,count)=>{updates.push({data,offset,start,count});return bufferSubData(target,offset,data,start,count)};
  gl.deleteBuffer=buffer=>{deletes.push(buffer);return deleteBuffer(buffer)};
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,10);camera.position.z=2;renderer.setClearColor(0x000000);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([-.09,-.09,0,.09,-.09,0,0,.09,0],3));geo.setIndex([0,1,2]);
  const material=new T.ShaderMaterial({vertexShader:'attribute vec3 hOffset;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+hOffset,1.0);}',fragmentShader:'void main(){gl_FragColor=vec4(1.0,0.2,0.1,1.0);}'});
  const data={geo,material,fine:false},spans=[-.75,-.25,.25,.75].map(x=>({x,y:0,z:0})),shadowSpans=spans.map(s=>({...s,y:.48}));
  const color=compactBatch(data,4),shadow=compactBatch(data,4);
  setCompactBatch(color,spans,4);setCompactBatch(shadow,shadowSpans,4);scene.add(color.mesh,shadow.mesh);renderer.render(scene,camera);
  const initialRanges=color.offset.updateRanges.length;
  const rootArrays=[geo.getAttribute('position').array,geo.index.array];
  const rootBuffers=allocations.filter(a=>rootArrays.includes(a.data)).map(a=>a.buffer);
  const oldShadowBuffer=allocations.find(a=>a.data===shadow.offset.array)?.buffer;
  updates.length=0;
  spans[1]={...spans[1],x:-.19};const edit=setCompactBatch(color,spans,4);renderer.render(scene,camera);
  const partialUpdates=updates.filter(u=>u.data===color.offset.array).map(({offset,start,count})=>({offset,start,count}));
  const pixels=()=>{const p=new Uint8Array(96*96*4);gl.readPixels(0,0,96,96,gl.RGBA,gl.UNSIGNED_BYTE,p);return p};
  const before=pixels(),allocCount=allocations.length;deletes.length=0;
  scene.remove(shadow.mesh);disposeCompactBatch(shadow,{preserveSource:true});
  const replacement=compactBatch(data,4);setCompactBatch(replacement,shadowSpans,4);scene.add(replacement.mesh);renderer.render(scene,camera);
  const after=pixels(),differingPixels=Array.from({length:96*96},(_,i)=>i).filter(i=>[0,1,2,3].some(k=>before[4*i+k]!==after[4*i+k])).length;
  const coloredPixels=before.filter((n,i)=>i%4===0&&n>0).length;
  const result={initialRanges,edit,partialUpdates,rootBufferCount:rootBuffers.length,rootDeletes:deletes.filter(b=>rootBuffers.includes(b)).length,rootReallocs:allocations.slice(allocCount).filter(a=>rootArrays.includes(a.data)).length,oldShadowDeleted:!!oldShadowBuffer&&deletes.includes(oldShadowBuffer),differingPixels,coloredPixels,glError:gl.getError()};
  scene.remove(replacement.mesh,color.mesh);disposeCompactBatch(replacement,{preserveSource:true});disposeCompactBatch(color);geo.dispose();material.dispose();renderer.dispose();return result
 });
 assert.equal(q.initialRanges,0);assert.deepEqual(q.edit,{bytes:12,ranges:1});assert.deepEqual(q.partialUpdates,[{offset:12,start:3,count:3}]);
 assert.equal(q.rootBufferCount,2);assert.equal(q.rootDeletes,0);assert.equal(q.rootReallocs,0);assert.ok(q.oldShadowDeleted);assert.equal(q.differingPixels,0);assert.ok(q.coloredPixels>100);assert.equal(q.glError,0);assert.deepEqual(errors,[]);
 console.log('PASS compact WebGL lifecycle:',JSON.stringify(q))
}finally{await browser?.close();server.close()}
