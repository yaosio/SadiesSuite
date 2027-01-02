// Run the exact shared validated builder away from input/rendering.
import {createToyTownBuilder,deriveJoinState,furnishPlannedFloor} from '../../packages/model/index.js?v=0.17.39';
import {loadStressPlan} from './stress-plan.js?v=0.17.39';
let builder=createToyTownBuilder();
self.onmessage=async({data})=>{
 const {id,cells,stress,cold,measure,interior}=data;
 try{const start=performance.now(),layout=stress?await loadStressPlan():interior?furnishPlannedFloor(cells,interior.target,interior.seed):cells,loaded=performance.now();
 if(cold)builder=createToyTownBuilder();
 const town=builder.build(layout),built=performance.now(),joins=deriveJoinState(town.model),joined=performance.now();
 self.postMessage({id,town:{...town,joins,...(measure?{profile:{planLoadMs:loaded-start,modelBuildMs:built-loaded,joinsMs:joined-built,worker:true,...builder.stats()}}:{})}})}
 catch(error){self.postMessage({id,error:error.message})}
};
