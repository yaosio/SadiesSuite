// The exact ordinary checked model and join builder run on visible demand or after an idle
// released edit. Nothing here changes an authored town.
import {buildDirectAssetDetails,deriveJoinState} from '../model/index.js?v=0.16.2';
self.onmessage=({data})=>{
 const {id,house}=data;
 try{
  const start=performance.now();let town;
  try{town=buildDirectAssetDetails(house,{furnished:true})}
  catch{try{town=buildDirectAssetDetails(house)}catch{town=buildDirectAssetDetails(house,{exterior:true})}}
  const joins=deriveJoinState(town.model);self.postMessage({id,town:{...town,joins},ms:performance.now()-start})
 }catch(e){self.postMessage({id,error:e.message})}
};
