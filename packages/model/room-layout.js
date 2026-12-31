// Logical room divisions are data on the shared positive grid edges.
// The camera still sees the entire structural storey.
const key=c=>[c.x,c.y,c.z].join(',');
const directions=[[1,0],[-1,0],[0,1],[0,-1]];
const faceKey=(axis,sign)=>axis+':'+sign;
export const ROOM_USES=Object.freeze(['common','bedroom','bathroom','kitchen']);
export function dividerBetween(a,b){
 if(!a||!b||a.y!==b.y)return undefined;
 if(a.z===b.z&&Math.abs(a.x-b.x)===1)return (a.x<b.x?a:b).dividers?.x;
 if(a.x===b.x&&Math.abs(a.z-b.z)===1)return (a.z<b.z?a:b).dividers?.z;
}
function connected(cells){
 if(!cells.length)return false;
 const map=new Map(cells.map(c=>[key(c),c])),seen=new Set([key(cells[0])]),queue=[cells[0]];
 for(let i=0;i<queue.length;i++){const c=queue[i];for(const [dx,dz] of directions){
  const k=key({x:c.x+dx,y:c.y,z:c.z+dz});if(map.has(k)&&!seen.has(k)){seen.add(k);queue.push(map.get(k))}
 }}
 return seen.size===cells.length;
}
export function exposedFaces(c,has){
 return [{axis:0,sign:-1},{axis:0,sign:1},{axis:2,sign:-1},{axis:2,sign:1}].filter(({axis,sign})=>!has(c.x+(axis===0?sign:0),c.y,c.z+(axis===2?sign:0))&&!c.joined?.[axis+':'+sign]);
}
const preferred=faces=>faces.find(f=>f.axis===2&&f.sign===1)??faces[0];
export function exteriorEntrances(cells){
 const rooms=cells.filter(c=>!c.kind&&c.y===0),map=new Map(rooms.map(c=>[key(c),c])),out=new Map(),seen=new Set();
 const has=(x,y,z)=>map.has(key({x,y,z}));
 for(const c of rooms){
  const faces=exposedFaces(c,has);
  if(c.entry===undefined){const face=preferred(faces);if(face)out.set(key(c),face);continue}
  if(seen.has(key(c)))continue;
  const queue=[c];seen.add(key(c));
  for(let i=0;i<queue.length;i++)for(const [dx,dz] of directions){
   const v=queue[i],k=key({x:v.x+dx,y:v.y,z:v.z+dz}),next=map.get(k);
   if(next&&next.entry!==undefined&&!seen.has(k)){seen.add(k);queue.push(next)}
  }
  const choices=queue.map(v=>({c:v,faces:exposedFaces(v,has)})).filter(v=>v.faces.length);
  // Keep the designated door when possible; extending/removing a room
  // cannot leave the planned home with no remaining exterior entrance.
  const chosen=choices.find(v=>typeof v.c.entry==='string')??choices.sort((a,b)=>Number(a.c.roomUse!=='common')-Number(b.c.roomUse!=='common')||b.c.z-a.c.z||a.c.x-b.c.x)[0];
  if(chosen){const face=chosen.faces.find(f=>faceKey(f.axis,f.sign)===chosen.c.entry)??preferred(chosen.faces);out.set(key(chosen.c),face)}
 }
 return out;
}
// A bounded planner: split a storey into a common room and private wing;
// larger private wings may have a separate one-cell bathroom.
export function planNewHome(cells){
 const result=cells.map(c=>({...c})),by=new Map(result.map(c=>[key(c),c])),has=(x,y,z)=>by.has(key({x,y,z}));
 for(const y of [...new Set(result.map(c=>c.y))]){
  const floor=result.filter(c=>c.y===y);if(!floor.length||!connected(floor))continue;
  const candidates=[];
  for(const axis of ['x','z']){
   const values=[...new Set(floor.map(c=>c[axis]))].sort((a,b)=>a-b);
   for(const cut of values.slice(0,-1)){
    const left=floor.filter(c=>c[axis]<=cut),right=floor.filter(c=>c[axis]>cut);
    if(!connected(left)||!connected(right))continue;
    const edges=left.filter(c=>c[axis]===cut&&has(c.x+(axis==='x'?1:0),c.y,c.z+(axis==='z'?1:0)));
    if(!edges.length)continue;
    const smaller=Math.min(left.length,right.length),cost=Math.abs(smaller-Math.min(2,Math.floor(floor.length/2)))+.1*edges.length;
    candidates.push({axis,left,right,edges,cost});
   }
  }
  const split=candidates.sort((a,b)=>a.cost-b.cost)[0];
  for(const c of floor){c.roomUse=y===0?'common':'bedroom';if(y===0)c.entry=null}
  if(split){
   const privateSide=split.left.length<=split.right.length?split.left:split.right;
   const privateKeys=new Set(privateSide.map(key));
   for(const c of floor)c.roomUse=privateKeys.has(key(c))?'bedroom':'common';
   // A larger private wing can spare a connected one-cell bathroom.
   if(privateSide.length>=2&&floor.length>=4){
    const commonAdjacent=c=>directions.some(([dx,dz])=>by.get(key({x:c.x+dx,y:c.y,z:c.z+dz}))?.roomUse==='common');
    const bathroom=privateSide.filter(c=>connected(privateSide.filter(v=>v!==c))).sort((a,b)=>Number(commonAdjacent(b))-Number(commonAdjacent(a))||a.z-b.z||a.x-b.x)[0];
    if(bathroom)bathroom.roomUse='bathroom';
   }
   // Build partitions along every differing-purpose edge. A spanning tree
   // of the room adjacency graph gives each room access without unnecessary
   // doors between private rooms that already have common-room access.
   const edgesByPair=new Map();
   for(const c of floor)for(const axis of ['x','z']){
    const v=by.get(key({x:c.x+(axis==='x'?1:0),y:c.y,z:c.z+(axis==='z'?1:0)}));
    if(!v||v.roomUse===c.roomUse)continue;
    c.dividers={...c.dividers,[axis]:'wall'};
    const pair=[c.roomUse,v.roomUse].sort().join(':');const list=edgesByPair.get(pair)??[];list.push({c,axis});edgesByPair.set(pair,list);
   }
   const parent=new Map(ROOM_USES.map(k=>[k,k])),root=k=>{while(parent.get(k)!==k)k=parent.get(k);return k};
   const ordered=[...edgesByPair.entries()].sort(([a],[b])=>Number(!a.includes('common'))-Number(!b.includes('common'))||(a<b?-1:a>b?1:0));
   for(const [pair,edges] of ordered){
    const [a,b]=pair.split(':'),x=root(a),y=root(b);if(x===y)continue;parent.set(x,y);
    const door=edges.sort((a,b)=>a.c.z-b.c.z||a.c.x-b.c.x)[Math.floor(edges.length/2)];
    door.c.dividers[door.axis]='door';
   }
  }
  if(y===0){
   const entries=floor.filter(c=>c.roomUse==='common').map(c=>({c,face:preferred(exposedFaces(c,has))})).filter(x=>x.face).sort((a,b)=>Number(b.face.axis===2&&b.face.sign===1)-Number(a.face.axis===2&&a.face.sign===1)||b.c.z-a.c.z||a.c.x-b.c.x);
   if(entries.length)entries[0].c.entry=faceKey(entries[0].face.axis,entries[0].face.sign);
  }
 }
 return result;
}
export function pruneInteriorDividers(cells){
 const keys=new Set(cells.filter(c=>!c.kind).map(key));
 return cells.map(c=>{
  if(!c.dividers)return c;
  const dividers={};
  for(const axis of ['x','z'])if(c.dividers[axis]&&keys.has(key({x:c.x+(axis==='x'?1:0),y:c.y,z:c.z+(axis==='z'?1:0)})))dividers[axis]=c.dividers[axis];
  return {...c,dividers};
 });
}
