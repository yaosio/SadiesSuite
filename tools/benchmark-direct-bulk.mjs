// Cold whole-building recipes: the same checked semantic plans, no WebGL.
import {createHash} from 'node:crypto';
import {buildDirectAssetDetails} from '../packages/model/index.js';
const fixtures=[['small',3,2],['villa36',6,6],['villa64',8,8],['villa96',8,12],['villa128',8,16],['villa256',16,16],['villa320',16,20]];
for(const [name,w,h] of fixtures){
 const p={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'villa',color:'sage',variant:2,cells:Array.from({length:w*h},(_,i)=>[i%w-Math.floor(w/2),Math.floor(i/w)-Math.floor(h/2)])};
 const t=performance.now(),shell=buildDirectAssetDetails(p,{exterior:true}),t1=performance.now(),furnished=buildDirectAssetDetails(p,{furnished:true}),t2=performance.now();
 const hash=d=>createHash('sha256').update(JSON.stringify(d)).digest('hex');
 console.log(JSON.stringify({name,cells:w*h,shellMs:t1-t,furnishedMs:t2-t1,shellPieces:shell.model.pieces.length,furnishedPieces:furnished.model.pieces.length,zones:furnished.cells.reduce((n,c)=>n+(c.zones?.length??0),0),shellHash:hash(shell),furnishedHash:hash(furnished)}))
}
