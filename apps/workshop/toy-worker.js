// Run the exact shared validated builder away from input/rendering.
import {createToyTownBuilder,deriveJoinState} from '../../packages/model/index.js?v=0.9.12';
import {loadStressPlan} from './stress-plan.js?v=0.9.12';
const builder=createToyTownBuilder();
self.onmessage=async({data})=>{
 const {id,cells,stress,cold}=data;
 try{const start=performance.now(),layout=stress?await loadStressPlan():cells,loaded=performance.now();
 const town=(cold?createToyTownBuilder():builder).build(layout),built=performance.now(),joins=deriveJoinState(town.model),joined=performance.now();
 self.postMessage({id,town:{...town,joins,...(cold?{profile:{planLoadMs:loaded-start,modelBuildMs:built-loaded,joinsMs:joined-built,worker:true}}:{})}})}
 catch(error){self.postMessage({id,error:error.message})}
};
