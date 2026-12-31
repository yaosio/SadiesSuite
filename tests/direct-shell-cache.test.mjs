import test from 'node:test';
import assert from 'node:assert/strict';
import {townRecipe,createTownRecipeCache} from '../packages/model/toy-town.js';
import {buildDirectAssetDetails,buildToyTown,loadDirectPlan} from '../packages/model/index.js';
test('opaque derived shell fragment cache is exactly equivalent to uncached ordinary validation',()=>{
 const cache=createTownRecipeCache(),base={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'villa',color:'sage',variant:2,cells:Array.from({length:80},(_,i)=>[i%10-5,Math.floor(i/10)-4])};
 for(const p of [base,{...base,cells:[...base.cells,[5,0]]},{...base,entry:{cell:[-5,-4],face:'0:-1'},upper:[[-5,-4,1],[-4,-4,1]]},{...base,style:'cottage',variant:1}]){
  const checked=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[p]}).places[0],detail=buildDirectAssetDetails(checked,{exterior:true}),cells=detail.cells;
  const ordinary=townRecipe(cells),warm=townRecipe(cells,cache);assert.deepEqual(warm,ordinary);assert.deepEqual(townRecipe(cells,cache),ordinary);
  warm.commands.length=0;delete warm.owners.p1;assert.deepEqual(townRecipe(cells,cache),ordinary);assert.deepEqual(detail.model,buildToyTown(cells).model??buildToyTown(cells));
 }
});
