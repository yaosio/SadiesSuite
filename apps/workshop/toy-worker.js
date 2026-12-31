// Run the exact shared validated builder away from input/rendering.
import {createToyTownBuilder,deriveJoinState} from '../../packages/model/index.js?v=0.9.7';
import {loadStressPlan} from './stress-plan.js?v=0.9.7';
const builder=createToyTownBuilder();
self.onmessage=async({data})=>{
 const {id,cells,stress}=data;
 try{const town=builder.build(stress?await loadStressPlan():cells);self.postMessage({id,town:{...town,joins:deriveJoinState(town.model)}})}
 catch(error){self.postMessage({id,error:error.message})}
};
