// An isolated example, never injected into anyone's normal saved town.
export async function loadStorybookPlan(){
 const response=await fetch(new URL('../../content/examples/storybook-village-plan.json?v=0.9.41',import.meta.url));
 if(!response.ok)throw Error('The storybook village could not be loaded.');
 const data=await response.json();
 if(data?.version!==1||!Array.isArray(data.cells))throw Error('Invalid storybook village.');
 return data.cells;
}
