// Read WebGL pixels synchronously after a renderer draw; default
// framebuffers may have been cleared by the time an awaited query runs.
import assert from 'node:assert/strict';
export const captureHook='if(window.zoomCapture&&s.settled&&!s.pending){window.zoomImage=canvas.toDataURL();window.zoomCapture=false}';
export async function captureHierarchyImage(page){
 return page.evaluate(async()=>{window.zoomCapture=true;await hierarchyTest.set({span:3,yaw:.65,pitch:.64});const image=window.zoomImage,i=new Image();i.src=image;await i.decode();const c=document.createElement('canvas');c.width=c.height=32;const ctx=c.getContext('2d');ctx.drawImage(i,0,0,32,32);const pixels=ctx.getImageData(0,0,32,32).data,colors=new Set();let opaque=0;for(let p=0;p<pixels.length;p+=4){if(pixels[p+3]>0)opaque++;colors.add([pixels[p],pixels[p+1],pixels[p+2]].join(','))}if(opaque<1000||colors.size<8)throw Error('blank WebGL screenshot');return image})
}
export async function compareHierarchyImages(page,before,after){
 const metrics=await page.evaluate(async([a,b])=>{
  const pixels=async src=>{const i=new Image();i.src=src;await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(i,0,0);return {data:ctx.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height}};
  const x=await pixels(a),y=await pixels(b);if(x.w!==y.w||x.h!==y.h)throw Error('pixel dimensions differ');let different=0,total=0;for(let p=0;p<x.data.length;p+=4){let delta=0;for(let k=0;k<4;k++)delta+=Math.abs(x.data[p+k]-y.data[p+k]);if(delta)different++;total+=delta}return {pixels:x.w*x.h,different,mean:total/x.data.length}
 },[before,after]);
 // A raster edge can round by one pixel on a re-upload despite the same
 // geometry and camera. Do not mistake that for geometry loss.
 assert.ok(metrics.different<=Math.max(1,Math.floor(metrics.pixels*.0001))&&metrics.mean<.001,'same-pose raster difference: '+JSON.stringify(metrics));return metrics
}
