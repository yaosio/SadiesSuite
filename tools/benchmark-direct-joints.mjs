import * as cur from '../packages/view3d/direct-warp.js';
import {buildDirectAssetDetails,deriveJoinState,joinGeometry} from '../packages/model/index.js';
import {createPieceLibrary} from '../packages/view3d/pieces.js';
import {straightJoints} from '../packages/model/direct-joints.js';
const p={id:'p0',kind:'house',style:'cottage',color:'sage',variant:0,anchor:[0,0],yaw:0,cells:Array.from({length:16},(_,i)=>[i,0])},d=buildDirectAssetDetails(p,{furnished:true}),joins=deriveJoinState(d.model),lib=createPieceLibrary(),sources=d.model.pieces.map(piece=>{const m=lib.meshFor(joinGeometry(piece,joins));m.updateMatrix();return {g:m.geometry,m:m.matrix.clone()}});
const j=straightJoints(p,0,0,.12),visual={joints:j},O=sources.map(s=>cur.bendGeometry(s.g,s.m,0,{...visual,scalarJoint:true})),C=sources.map(s=>cur.bendGeometry(s.g,s.m,0,visual)),steps=Array.from({length:18},(_,i)=>({joints:{...j,turns:j.turns.map(([k,t])=>[k,t+.04*Math.sin(k*.7+i*.2)])}}));
function run(gs,scalarJoint=false){const t=performance.now();for(const v of steps)for(let i=0;i<gs.length;i++)if(!cur.updateBentGeometry(gs[i],sources[i].g,sources[i].m,0,{...v,scalarJoint}))throw Error('update');return performance.now()-t}
run(O,true);run(C);const trials=[];for(let i=0;i<4;i++){const a=i%2?run(C):run(O,true),b=i%2?run(O,true):run(C);trials.push(i%2?[b,a]:[a,b]);}
let maxP=0,maxN=0,vertices=0;for(let i=0;i<O.length;i++){const a=O[i].attributes,b=C[i].attributes;vertices+=a.position.count;for(let k=0;k<a.position.array.length;k++){maxP=Math.max(maxP,Math.abs(a.position.array[k]-b.position.array[k]));maxN=Math.max(maxN,Math.abs(a.normal.array[k]-b.normal.array[k]))}}
if(maxP>1e-6||maxN>1e-6)throw Error('Matched geometry changed');
console.log(JSON.stringify({pieces:sources.length,vertices,steps:steps.length,trials,maxP,maxN}));
