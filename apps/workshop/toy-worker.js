// Run the exact shared validated builder away from input/rendering.
import {buildToyTown} from '../../packages/model/index.js?v=0.9.1';
self.onmessage=({data})=>{
 const {id,cells}=data;
 try{self.postMessage({id,town:buildToyTown(cells)})}
 catch(error){self.postMessage({id,error:error.message})}
};
