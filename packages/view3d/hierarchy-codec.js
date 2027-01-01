// Reconstruct the renderer's existing packed attribute layout. Only opaque
// geometry records are encoded; glass and source-pose packets stay ordinary gzip.
export function decodeHierarchyPack(encoded,descriptor,decoder){
 if(encoded.byteLength!==descriptor.encodedBytes)throw Error('invalid meshopt packet length');
 const src=new Uint8Array(encoded),out=new Uint8Array(descriptor.decodedBytes);
 for(const [offsets,vertices,indices,indexSize,start,vbytes,ibytes] of descriptor.records){
  if(![2,4].includes(indexSize)||start<0||vbytes<=0||ibytes<=0||start+vbytes+ibytes>src.length||vertices<0||indices<0||indices%3)throw Error('invalid meshopt record');
  const [p,n,c,i]=offsets;if(p+vertices*6>out.length||n+vertices*3>out.length||c+vertices*3>out.length||i+indices*indexSize>out.length)throw Error('meshopt output outside packet');
  const v=new Uint8Array(vertices*12);decoder.decodeVertexBuffer(v,vertices,12,src.subarray(start,start+vbytes));
  decoder.decodeIndexBuffer(out.subarray(i,i+indices*indexSize),indices,indexSize,src.subarray(start+vbytes,start+vbytes+ibytes));
  for(let j=0,k=0;j<vertices;j++,k+=12){out.set(v.subarray(k,k+6),p+j*6);out.set(v.subarray(k+6,k+9),n+j*3);out.set(v.subarray(k+9,k+12),c+j*3)}
 }
 return out.buffer
}
