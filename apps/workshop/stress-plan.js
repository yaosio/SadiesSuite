// Data-only precomputed worst-detail fixture, so filling does not run the
// expensive greedy planner on the phone. The normal model validates it again.
export async function loadStressPlan(){
 const response=await fetch(new URL('../../content/examples/toy-stress-plan.json?v=0.9.10',import.meta.url));
 if(!response.ok)throw Error('The stress-test layout could not be loaded.');
 const data=await response.json();
 if(data?.version!==1||!Array.isArray(data.cells))throw Error('Invalid stress-test layout.');
 return data.cells;
}
