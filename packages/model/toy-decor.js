import {emitHousehold} from './household-objects.js?v=0.17.34';
// Contextual little garden and fence recipes. All output is normal editable
// Workshop shape/finish commands through the caller, never a custom mesh.
const green={color:'sage',material:'plaster',tint:'#a6be88'},soil={color:'wood',material:'plaster',tint:'#a17d5c'},
 wood={color:'wood',material:'timber',tint:'#b88d60'},stone={color:'stone',material:'stone',tint:'#b3aaa0'},
 leaf={color:'sage',material:'paint',tint:'#6c9c63'},pot={color:'coral',material:'paint',tint:'#c67b62'},
 water={color:'azure',material:'paint',tint:'#6cadae'};
const petals=[{color:'coral',material:'paint',tint:'#e38c91'},{color:'ochre',material:'paint',tint:'#edcb72'},{color:'plum',material:'paint',tint:'#ba9ac6'},{color:'cream',material:'paint',tint:'#fff1d9'}];
const paintColors={cream:'#f1dfbd',coral:'#dba395',sage:'#a2b787',azure:'#9bc7d3',plum:'#b9a0c3',ochre:'#e4c17b'};
export function gardenRecipe(c,add,step,paint,neighbor=()=>null){
 const X=c.x*step,Z=c.z*step;
 const p=(part,shape,size,x,y,z,finish)=>add(c,part,shape,size,[X+x,y,Z+z],finish);
 if(c.kit===4){
  // Full garden lawn, but reserve space for the house's actual projecting
  // doorstep/planter or a fence post. Lawn pads touch adjacent lawn pads.
  const edge=(dx,dz)=>{const n=neighbor(dx,dz);return step/2-(n&&(!n.kind||n.kind==='fence')?.40:0)};
  const left=edge(-1,0),right=edge(1,0),back=edge(0,-1),front=edge(0,1);
  p('garden','slab',[left+right,.125,back+front],(right-left)/2,.0625,(front-back)/2,{...green,material:'grass',tint:'#9bc183'});
  const base={wood,sage:leaf,glaze:{...pot,material:'ceramic'},light:stone,blue:water,textile:{color:c.color,material:'fabric',tint:paintColors[c.color]}};
  const place=(id,x,y,z,finishes=base)=>emitHousehold(id,[x,y,z],p,paint,finishes);
  switch(c.seed%4){
   case 0:
    p('flower-bed','slab',[1.26,.125,1.26],0,.1875,0,soil);
    for(const [i,x,z] of [[0,-.36,-.36],[1,.36,-.36],[2,-.36,.36],[3,.36,.36]])place('flower-pot',x,.25,z,{...base,hue:petals[((c.seed>>>5)+i)%petals.length]});
    break;
   case 1:
    place((c.seed>>>6)%2?'oak-tree':'pine-tree',0,.125,0);
    for(const [x,z] of [[-.59,-.59],[.59,.59]])p('pebble','sphere',[.22,.13,.24],x,.19,z,stone);
    break;
   case 2:
    place('garden-bench',0,.125,0);
    for(const x of [-.57,.57])place('flower-pot',x,.125,.48,{...base,hue:petals[(c.seed>>>5)%petals.length]});
    break;
   default: place('garden-fountain',0,.125,0);
  }
  return;
 }
 p('garden','slab',[1.55,.125,1.55],0,.0625,0,green);
 switch(c.seed%4){
  case 0: {
   p('flower-bed','slab',[1.26,.125,1.26],0,.1875,0,soil);
   for(const [i,x,z] of [[0,-.36,-.36],[1,.36,-.36],[2,-.36,.36],[3,.36,.36]]){
    p('flowerpot','cylinder',[.32,.25,.32],x,.375,z,pot);
    p('leaves','sphere',[.30,.22,.30],x,.61,z,leaf);
    p('blossom','sphere',[.18,.18,.18],x,.81,z,petals[((c.seed>>>5)+i)%petals.length]);
   }
   break;
  }
  case 1:{
   if(c.kit===3)emitHousehold('pine-tree',[0,.125,0],p,paint, {wood,sage:leaf});
   else{p('trunk','cylinder',[.23,.85,.23],0,.55,0,wood);
    p('canopy','sphere',[1.18,.95,1.18],0,1.45,0,leaf);}
   for(const [x,z] of [[-.5,-.48],[.5,.48]])p('pebble','sphere',[.22,.13,.24],x,.19,z,stone);
   break;
  }
  case 2:{
   for(const x of [-.39,.39])p('bench-leg','block',[.15,.33,.29],x,.29,0,wood);
   p('bench-seat','slab',[1.08,.125,.43],0,.5175,0,wood);
   p('bench-back','block',[1.08,.38,.125],0,.77,-.1525,wood);
   p('bench-cushion','slab',[.95,.125,.25],0,.6425,.06,{color:c.color,material:'paint',tint:paintColors[c.color]});
   for(const x of [-.36,.36])p('stepping-stone','slab',[.32,.125,.24],x,.1875,.56,stone);
   break;
  }
  default:{
   p('fountain-base','cylinder',[1.05,.18,1.05],0,.215,0,stone);
   p('fountain-water','cylinder',[.85,.125,.85],0,.3675,0,water);
   p('fountain-stem','cylinder',[.22,.48,.22],0,.67,0,stone);
   p('fountain-globe','sphere',[.28,.28,.28],0,1.05,0,water);
  }
 }
}
export function fenceRecipe(c,add,hasFence,step){
 const X=c.x*step,Z=c.z*step,finish=c.color==='cream'?wood:{color:c.color,material:'paint',tint:paintColors[c.color]};
 const p=(part,shape,size,x,y,z)=>add(c,part,shape,size,[X+x,y,Z+z],finish);
 const h=.82+.08*(c.seed%3),post=.22;
 p('fence-post','block',[post,h,post],0,h/2,0);
 const neighbors=[[1,0],[-1,0],[0,1],[0,-1]],attached=neighbors.filter(([x,z])=>hasFence(c.x+x,c.z+z));
 const directions=attached.length===0?(c.seed%2?[[1,0],[-1,0]]:[[0,1],[0,-1]]):attached.length===1?[attached[0],attached[0].map(n=>-n)]:attached;
 for(const [x,z] of directions){
  const connects=hasFence(c.x+x,c.z+z),d=connects?step/2:.68,start=post/2,end=connects?d:d-post/2,len=end-start;
  if(!connects)p('fence-post','block',[post,h,post],x*d,h/2,z*d);
  for(const y of [.28,.57])p('fence-rail','block',x?[len,.125,.125]:[.125,.125,len],x*(start+end)/2,y,z*(start+end)/2);
 }
}
export function pathRecipe(c,add,hasPath,step,hasEntrance=()=>false){
 const X=c.x*step,Z=c.z*step;
 const finish=[{color:'stone',material:'stone',tint:'#b8b6b0'},{color:'ochre',material:'stone',tint:'#d9c49e'},{color:'coral',material:'stone',tint:'#c6a49a'}][c.seed%3];
 const p=(size,x,z)=>add(c,'path','slab',size,[X+x,.0625,Z+z],c.kit===4?{...finish,material:'paving'}:finish);
 const neighbors=[[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dz])=>hasPath(c.x+dx,c.z+dz)||hasEntrance(dx,dz));
 const xConnected=neighbors.some(d=>d[0]!==0),zConnected=neighbors.some(d=>d[1]!==0);
 const width=.92,sx=!neighbors.length||xConnected&&!zConnected?1.5:width,sz=!neighbors.length||zConnected&&!xConnected?1.5:width;
 p([sx,.125,sz],0,0);
 // Uniform-width paving on straight runs and at junctions. Meet the
 // neighboring path exactly, keeping unconnected ends away from doors.
 for(const [dx,dz] of neighbors){
  const core=(dx?sx:sz)/2,end=step/2-(hasEntrance(dx,dz) ? .22 : 0),length=end-core,offset=core+length/2;
  p(dx?[length,.125,width]:[width,.125,length],dx*offset,dz*offset);
 }
}
