import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {buildDirectAssetDetails,decorThemeFromSeed as themeFromSeed,buildToyTown} from '../packages/model/index.js';
import {furnishDirectRooms} from '../packages/model/direct-furnishing.js';
const fixtures=[],styles=['cottage','townhouse','villa'];
const footprints=[
 {cells:[[0,0],[1,0],[2,0],[3,0]]},
 {cells:[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]],upper:[[0,0,1],[1,0,1],[0,1,1]]},
 {cells:[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]]}
];
for(const [n,foot] of footprints.entries())for(let variant=0;variant<6;variant++){
 const p={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:styles[(variant+n)%3],color:'cream',variant,...foot},shell=buildDirectAssetDetails(p).cells,seed=393+p.variant*31;fixtures.push({id:[n,variant],shell,seed,theme:themeFromSeed(seed)})
}
const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)],run=()=>{const start=performance.now(),out=fixtures.map(v=>furnishDirectRooms(v.shell,v.seed,v.theme));return {ms:performance.now()-start,out}};
const warm=run(),runs=Array.from({length:5},run);for(const r of runs)assert.deepEqual(r.out,warm.out);
const hash=createHash('sha256').update(JSON.stringify(warm.out)).digest('hex');
for(const cells of warm.out)assert.ok(buildToyTown(cells).model.pieces.length>0);
console.log(JSON.stringify({fixtures:fixtures.length,median_ms:median(runs.map(r=>r.ms)),runs:runs.map(r=>r.ms),hash}));
