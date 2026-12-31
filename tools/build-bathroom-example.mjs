// A visible example of reusable assets assembled using the shared object API.
import {buildHouseholdObject,emptyDocument,applyCommand,encodeProjectFile} from '../packages/model/index.js';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
let model=emptyDocument();
const add=(shape,size,position,finish)=>{
 model=applyCommand(model,{type:'add',shape,size,position,...finish});return model.pieces.at(-1).id;
};
const wall={color:'cream',material:'plaster',tint:'#f1e9df'},floor={color:'azure',material:'ceramic',tint:'#c5dcd8'};
add('slab',[4,.16,3.4],[0,.08,0],floor);
add('block',[4,1.55,.16],[0,.935,-1.62],wall);
add('block',[.16,1.55,3.24],[-1.92,.935,.08],wall);
function place(kind,x,z,finishes={}){
 const object=buildHouseholdObject(kind,finishes),ids=[];
 for(const p of object.model.pieces){
  const id=add(p.shape,p.size,[p.position[0]+x,p.position[1]+.16,p.position[2]+z],{color:p.color,material:p.material,tint:p.tint});ids.push(id);
  for(const a of p.art)model=applyCommand(model,{type:'draw-stroke',segments:[{id,face:a.face,points:a.points,color:a.color,width:a.width}]});
 }
 if(ids.length>1)model=applyCommand(model,{type:'create-group',ids});
}
place('bathtub',.68,-.95);
place('toilet',-1.33,-.9);
place('bath-vanity',1.10,.65);
place('standing-mirror',-1.35,.75);
place('bath-mat',0,.30,{textile:{color:'coral',material:'fabric',tint:'#d5a3a4'}});
const path=fileURLToPath(new URL('../content/examples/sadies-bathroom.sadie.txt',import.meta.url));
writeFileSync(path,encodeProjectFile("Sadie's Bathroom",model));
console.log(model.pieces.length+' editable primitives, '+model.groups.length+' reusable object groups.');
