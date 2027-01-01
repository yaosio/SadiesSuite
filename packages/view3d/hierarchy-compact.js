import * as T from '../../vendor/three.module.min.js';
// Static reusable components: positions stay quantized through GPU upload.
// Each fine instance needs only owner and part IDs (two uint16s), rather
// than a copied 4x4 matrix. Both pose and placement are shared palettes.
// Proxies use 3-float translations — no vertex texture reads for proxies.
export function compactGeometry(desc,buffer,{uniformColor=false}={}){
 const n=desc.vertices*3,o=desc.offsets,geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(new Uint16Array(new Uint16Array(buffer,o[0],n)),3,true));
 geo.setAttribute('normal',new T.BufferAttribute(new Int8Array(new Int8Array(buffer,o[1],n)),3,true));
 if(!uniformColor)geo.setAttribute('color',new T.BufferAttribute(new Uint8Array(new Uint8Array(buffer,o[2],n)),3,true));
 geo.setIndex(new T.BufferAttribute(desc.index32?new Uint32Array(new Uint32Array(buffer,o[3],desc.indices)):new Uint16Array(new Uint16Array(buffer,o[3],desc.indices)),1));return geo
}
export function materialFor(bounds,palette,{fine=false,alpha=1,depth=false,color=null,translucent=alpha<1}={}){
 const material=depth?new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}):new T.MeshStandardMaterial({vertexColors:!color,roughness:.68,transparent:translucent,opacity:alpha,depthWrite:!translucent,side:translucent?T.DoubleSide:T.FrontSide,forceSinglePass:translucent});
 if(color&&!depth)material.color.setRGB(...color);
 const lo={value:new T.Vector3(...bounds.slice(0,3))},span={value:new T.Vector3(...bounds.slice(0,3).map((x,k)=>bounds[k+3]-x))};
 material.onBeforeCompile=shader=>{
  shader.uniforms.hLo=lo;shader.uniforms.hSpan=span;if(fine)shader.uniforms.hPoseTable=palette.poses;
  if(fine)shader.uniforms.hOwnerTable=palette.owners;
  const pose=fine?`attribute float hPart;
attribute float hOwner;
uniform highp sampler2D hPoseTable;
uniform highp sampler2D hOwnerTable;
vec3 hRotate(vec4 q,vec3 v){vec3 t=2.0*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}
`:'attribute vec3 hOffset;';
  shader.vertexShader=`uniform vec3 hLo;
uniform vec3 hSpan;
${pose}
`+shader.vertexShader;
    const poseInit=`int hPartI=int(hPart+.5);
 vec4 hQ=texelFetch(hPoseTable,ivec2(0,hPartI),0);
 vec4 hTS=texelFetch(hPoseTable,ivec2(1,hPartI),0);
 vec3 hScale=vec3(hTS.w,texelFetch(hPoseTable,ivec2(2,hPartI),0).xy);
 vec3 hWorld=texelFetch(hOwnerTable,ivec2(0,int(hOwner+.5)),0).xyz;`;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 transformed=hLo+transformed*hSpan;
 ${fine?(depth?poseInit:'')+' transformed=hRotate(hQ,transformed*hScale)+hTS.xyz+hWorld;':'transformed+=hOffset;'}`);
  // Source poses are TRS (possibly non-uniform positive scale), so the
  // normals use reciprocal scale followed by rotation. Normals are expressed in the decoded source frame,
  // not quantized coordinates. Depth shaders need positions only.
  if(fine&&!depth)shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
 ${poseInit}
 objectNormal=hRotate(hQ,objectNormal/max(hScale,vec3(1e-8)));`);
 };
 material.customProgramCacheKey=()=> 'hierarchy-compact-'+(fine?'fine':'proxy')+(depth?'-depth':'');
 return material
}
function dynamicInstanceAttribute(array,itemSize){
 const attr=new T.InstancedBufferAttribute(array,itemSize).setUsage(T.DynamicDrawUsage);
 // Three clears update ranges after bufferSubData, but not initial
 // bufferData. Both uploads consume every queued edit.
 attr.onUpload(()=>attr.clearUpdateRanges());return attr;
}
export function compactBatch(data,capacity){
 const g=new T.InstancedBufferGeometry();for(const [key,attr] of Object.entries(data.geo.attributes))g.setAttribute(key,attr);g.setIndex(data.geo.index);
 const offset=data.fine?null:dynamicInstanceAttribute(new Float32Array(capacity*3),3);
 if(offset)g.setAttribute('hOffset',offset);
 let pose=null,owner=null;if(data.fine){pose=dynamicInstanceAttribute(new Uint16Array(capacity),1);owner=dynamicInstanceAttribute(new Uint16Array(capacity),1);g.setAttribute('hPart',pose);g.setAttribute('hOwner',owner)}
 const mesh=new T.Mesh(g,data.material);mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=!data.glass;mesh.customDepthMaterial=data.depthMaterial;return {mesh,capacity,data,offset,pose,owner}
}
// Source buffers may also belong to a live color or shadow batch. When
// replacing only a batch, dispose its instance data and VAO, not the source.
export function disposeCompactBatch(batch,{preserveSource=false}={}){
 const g=batch.mesh.geometry,source=batch.data.geo;
 if(preserveSource){
  for(const [key,attr] of Object.entries(source.attributes))if(g.getAttribute(key)===attr)g.deleteAttribute(key);
  if(g.index===source.index)g.setIndex(null)
 }
 g.dispose();
}
// A span shares a list of local part IDs across every owner. No transient
// JS object/array is allocated per fine instance on a camera change.
export function setCompactBatch(batch,spans,count){
 const a=batch.offset?.array,p=batch.pose?.array,o=batch.owner?.array;let i=0,alo=Infinity,ahi=-1,plo=Infinity,phi=-1,olo=Infinity,ohi=-1;
 for(const t of spans){if(a){const j=3*i,x=Math.fround(t.x),y=Math.fround(t.y),z=Math.fround(t.z);if(a[j]!==x||a[j+1]!==y||a[j+2]!==z){a[j]=x;a[j+1]=y;a[j+2]=z;alo=Math.min(alo,j);ahi=j+2}i++}else for(const id of t.parts){if(p[i]!==id){p[i]=id;plo=Math.min(plo,i);phi=i}if(o[i]!==t.owner){o[i]=t.owner;olo=Math.min(olo,i);ohi=i}i++}}
 if(i!==count)throw Error('instance count mismatch');batch.mesh.geometry.instanceCount=count;
 let bytes=0,ranges=0;
 // Preserve edits queued before the renderer actually uploads an attribute.
 const update=(attr,lo,hi)=>{if(hi<lo)return;for(const r of attr.updateRanges){lo=Math.min(lo,r.start);hi=Math.max(hi,r.start+r.count-1)}attr.clearUpdateRanges();attr.addUpdateRange(lo,hi-lo+1);attr.needsUpdate=true;bytes+=(hi-lo+1)*attr.array.BYTES_PER_ELEMENT;ranges++};
 update(batch.offset,alo,ahi);update(batch.pose,plo,phi);update(batch.owner,olo,ohi);return {bytes,ranges}
}
export function compactBatchBytes(b){return (b.offset?.array.byteLength??0)+(b.pose?.array.byteLength??0)+(b.owner?.array.byteLength??0)}

// TRS encoding is mathematically equivalent to the affine source matrices.
// Check shear/reflection during asset import; this experiment supports positive TRS only.
export function encodePosePalette(matrices){
 const n=matrices.length/16,packed=new Float32Array(n*12),m=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),s=new T.Vector3(),roundtrip=new T.Matrix4();
 for(let i=0;i<n;i++){m.fromArray(matrices,i*16);m.decompose(v,q,s);if(Math.min(s.x,s.y,s.z)<=0)throw Error('positive TRS palette required');roundtrip.compose(v,q,s);for(let k=0;k<16;k++)if(Math.abs(roundtrip.elements[k]-m.elements[k])>1e-5)throw Error('non-TRS source matrix');packed.set([q.x,q.y,q.z,q.w,v.x,v.y,v.z,s.x,s.y,s.z,0,0],i*12)}
 return packed
}
