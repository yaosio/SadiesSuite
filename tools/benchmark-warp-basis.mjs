import {createHash} from 'node:crypto';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=resolve(process.env.SUITE_ROOT??fileURLToPath(new URL('../',import.meta.url)));
const three=await import(pathToFileURL(resolve(root,'vendor/three.module.min.js')).href),{bendGeometry,warpBasisArrays}=await import(pathToFileURL(resolve(root,'packages/view3d/direct-warp.js')).href), T=three;
const hash=createHash('sha256'),geos=[new T.BoxGeometry(1,1,1),new T.SphereGeometry(.5,12,8),new T.CylinderGeometry(.45,.5,1,12)];
const start=performance.now(),unique=new Set();for(let i=0;i<120;i++){
 const s=geos[i%3],q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),i%4*Math.PI/2),m=new T.Matrix4().compose(new T.Vector3((i%18)*2.5+.125,Math.floor(i/18)*2+.25,(i%5)*2.5),q,new T.Vector3(.15+i%7*.21,.4+i%4*.44,.23+i%5*.24));
 for(const [k,v] of [[.018,null],[0,{joints:{axis:0,center:0,turns:Array.from({length:45},(_,j)=>[j,.012])}}]]){
  const g=bendGeometry(s,m,k,v);for(const name of ['position','normal','uv'])hash.update(Buffer.from(g.attributes[name].array.buffer));hash.update(Buffer.from(g.index.array.buffer));for(const a of warpBasisArrays(g))unique.add(a.buffer);g.dispose();
 }
}
console.log(JSON.stringify({ms:performance.now()-start,hash:hash.digest('hex'),bytes:[...unique].reduce((n,b)=>n+b.byteLength,0)}))
