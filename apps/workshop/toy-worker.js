// Run the exact shared validated builder away from input/rendering.
import {createToyTownBuilder,deriveJoinState} from '../../packages/model/index.js?v=0.9.4';
const builder=createToyTownBuilder();
self.onmessage=({data})=>{
 const {id,cells}=data;
 try{const town=builder.build(cells);self.postMessage({id,town:{...town,joins:deriveJoinState(town.model)}})}
 catch(error){self.postMessage({id,error:error.message})}
};
