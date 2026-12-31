// Reproducible authored Workshop project. All edits go through the public
// editor command API; no custom geometry or direct document construction.
import {createEditor,makePiece,encodeProjectFile} from '../packages/model/index.js';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
const out=fileURLToPath(new URL('../content/examples/',import.meta.url)),editor=createEditor(),commands=[];
const edit=cmd=>{editor.dispatch(cmd);commands.push(cmd)};
const baseHeight=.25;
const finishes={
 grass:['sage','plaster','#91b286'],wall:['cream','plaster','#f2d6ac'],roof:['azure','paint','#3d8489'],
 coral:['coral','paint','#e67b6d'],cream:['cream','paint','#fff1cf'],gold:['ochre','paint','#ecc468'],
 wood:['wood','timber','#a36c43'],dark:['wood','timber','#684633'],glass:['azure','paint','#82c4d5'],
 sign:['azure','paint','#2c656b'],stone:['stone','stone','#d4bd9f'],plant:['sage','paint','#5e9947'],
 leaf:['sage','paint','#87b95f'],cat:['cream','plaster','#f4d9ae'],black:['plum','paint','#414247'],
};
const labels={},house=[],groups=[];
function add(label,shape,size,pos,finish,{rotation=0,tilt=0,base=true,group=null}={}){
 const [color,material,tint]=finishes[finish],position=pos.map((v,i)=>v+(i===1&&base?baseHeight:0));
 try{edit({type:'add',...makePiece(shape,color,material,tint),size,position,rotation,tilt})}
 catch(e){throw Error(label+': '+e.message+' | '+JSON.stringify({shape,size,position}))}
 const id=editor.snapshot().pieces.at(-1).id;labels[label]=id;if(group)group.push(id);return id;
}
const H=(label,shape,size,pos,finish,opts={})=>add(label,shape,size,pos,finish,{...opts,group:house});
function strokes(id,face,lines,color,width=30){
 edit({type:'draw-stroke',segments:lines.map(points=>({id,face,color,width,points:points.map(p=>p.map(Math.round))}))});
}
function stroke(id,face,points,color,width=30){strokes(id,face,[points],color,width)}
const glyph={
 S:[[[1,.9],[.2,.9],[0,.7],[.2,.52],[.8,.5],[1,.3],[.8,.1],[0,.1]]],
 A:[[[0,.1],[.5,.95],[1,.1]],[[.23,.45],[.77,.45]]],
 D:[[[0,.1],[0,.9],[.57,.9],[.95,.7],[.95,.3],[.57,.1],[0,.1]]],
 I:[[[.5,.1],[.5,.9]],[[.12,.9],[.88,.9]],[[.12,.1],[.88,.1]]],
 E:[[[1,.9],[0,.9],[0,.1],[1,.1]],[[0,.5],[.85,.5]]],
 C:[[[1,.9],[.25,.9],[0,.7],[0,.3],[.25,.1],[1,.1]]],
 F:[[[0,.1],[0,.9],[1,.9]],[[0,.5],[.85,.5]]],
 "'":[[[.5,.95],[.4,.73]]],
};
function lettering(id,text,{x=90,y=150,w=844,h=720,color='#fff1d5',vertical=29,horizontal=48,face=5}={}){
 const gap=.22,unit=w/(text.length+(text.length-1)*gap);
 for(let i=0;i<text.length;i++)for(const path of glyph[text[i]]??[]){
  for(let j=1;j<path.length;j++){
   const a=path[j-1],b=path[j],p=[a,b].map(([u,v])=>[x+i*unit*(1+gap)+u*unit,y+v*h]);
   stroke(id,face,p,color,Math.abs(b[1]-a[1])<.2?horizontal:vertical);
  }
 }
}
function catFace(id,scale=1){
 const ink='#574034',pink='#d66f72';
 for(const x of [325,699]){
  stroke(id,5,[[x,615]],ink,105);
  stroke(id,5,[[x-18,637]],'#fff8e6',32);
 }
 stroke(id,5,[[488,480],[536,480],[512,447],[488,480]],pink,55);
 stroke(id,5,[[512,445],[512,389],[462,360],[421,395]],ink,28);
 stroke(id,5,[[512,389],[562,360],[603,395]],ink,28);
 for(const sign of [-1,1])for(const [dy,tilt] of [[0,35],[-66,-22]])
  stroke(id,5,[[512+sign*100,442+dy],[512+sign*280,442+dy+tilt]],ink,22);
}
function glassArt(id){
 const white='#eaf7eb',blue='#447987';
 stroke(id,5,[[115,115],[910,115],[910,910],[115,910],[115,115]],white,58);
 stroke(id,5,[[512,115],[512,910]],white,44);
 stroke(id,5,[[115,505],[910,505]],white,44);
 stroke(id,5,[[200,760],[325,865]],'#d9f6f4',22);
 stroke(id,5,[[690,245],[820,350]],'#d9f6f4',22);
}
add('Garden foundation','slab',[8,.25,6.5],[0,.125,.7],'grass',{base:false});
// Main cozy architectural silhouette.
H('Café plaster walls','block',[4,2.4,3],[0,1.2,0],'wall');
H('Teal pitched roof','wedge',[4.6,1.15,3.45],[0,2.975,0],'roof');
// Base skirting, kept outside the building rather than intersecting it.
for(const x of [-1.3,1.3])H('Front timber sill '+x,'slab',[1.4,.18,.15],[x,.09,1.575],'wood');
H('Right timber sill','slab',[3,.18,.15],[2.075,.09,0],'wood',{rotation:1});
// Entry and tiny portal window.
const door=H('Teal café door','block',[.86,1.28,.14],[0,.8,1.57],'roof');
stroke(door,5,[[145,120],[879,120],[879,905],[145,905],[145,120]],'#e7c896',34);
const doorGlass=H('Door glass','block',[.38,.42,.125],[0,1.11,1.7025],'glass');glassArt(doorGlass);
H('Brass door knob','sphere',[.15,.15,.15],[.25,.63,1.715],'gold');
H('Entrance step','slab',[1.15,.15,.6],[0,.075,1.8],'dark');
const mat=H('Door mat','slab',[.76,.125,.38],[0,.2125,1.95],'coral');
stroke(mat,3,[[180,210],[844,210],[844,814],[180,814],[180,210]],'#ffe3b6',38);
// Two front windows and one on the visible side wall.
for(const x of [-1.38,1.38]){
 const win=H('Front window '+x,'block',[.90,.82,.16],[x,1.28,1.58],'glass');glassArt(win);
 H('Window flower box '+x,'block',[.96,.22,.4],[x,.68,1.7],'wood');
 for(const [j,dx] of [-.30,0,.30].entries()){
  H('Leaf '+x+' '+j,'sphere',[.22,.22,.22],[x+dx,.90,1.8],j===1?'plant':'leaf');
  H('Flower '+x+' '+j,'sphere',[.18,.18,.18],[x+dx,1.10,1.8],j===1?'gold':'coral');
 }
}
const side=H('Side café window','block',[1.28,1.05,.14],[2.07,1.28,.05],'glass',{rotation:1});glassArt(side);
// Five cheerful awning stripes, each independently editable.
for(let i=0;i<5;i++)H('Awning stripe '+i,'slab',[.45,.18,.70],[(i-2)*.45,1.80,1.85],i%2?'cream':'coral');
const sign=H("Sadie's signboard",'block',[2.6,.43,.17],[0,2.12,1.585],'sign');lettering(sign,"SADIE'S",{vertical:24,horizontal:58});
stroke(sign,5,[[53,75],[971,75],[971,949],[53,949],[53,75]],'#f0cc7a',15);
// Rounded cat logo mounted to the triangular roof front, with peaked ears.
const head=H('Roof cat face','block',[1.05,.65,.22],[0,3.14,1.835],'cat');catFace(head);
for(const [i,x] of [-.33,.33].entries()){
 const ear=H('Roof cat ear '+i,'wedge',[.36,.33,.22],[x,3.63,1.835],'cat');
 stroke(ear,5,[[320,205],[512,710],[704,205],[320,205]],'#df8f94',65);
}
// Small front path leading to the cafe.
for(let i=0;i<3;i++)add('Stone path '+i,'slab',[.78,.125,.40],[0,.0625,2.40+i*.48],'stone');
// A painted sidewalk chalkboard.
const chalk=add('Café chalkboard','block',[.65,.85,.15],[.95,.425,2.55],'black');
lettering(chalk,'CAFE',{x:110,y:400,w:804,h:440,vertical:27,horizontal:30,color:'#f5e4bf'});
stroke(chalk,5,[[240,260],[480,260],[480,170],[240,170],[240,260]],'#f5e4bf',40);
stroke(chalk,5,[[480,255],[560,235],[560,195],[480,180]],'#f5e4bf',26);
stroke(chalk,5,[[280,310],[300,355],[325,310]],'#f5e4bf',18);
// Outdoor tea table and two simple stools.
const table=[];
add('Pedestal table leg','cylinder',[.25,.65,.25],[2.8,.325,2.5],'dark',{group:table});
add('Round café tabletop','cylinder',[.95,.15,.95],[2.8,.725,2.5],'wood',{group:table});
const cup=add('Little coffee cup','cylinder',[.21,.23,.21],[2.7,.915,2.4],'cream',{group:table});
stroke(cup,3,[[512,512]],'#73513d',160);
for(const [i,pos] of [[3.5,2.5],[2.8,3.25]].entries()){
 const stool=[];add('Stool base '+i,'cylinder',[.25,.36,.25],[pos[0],.18,pos[1]],'dark',{group:stool});
 add('Stool seat '+i,'cylinder',[.43,.14,.43],[pos[0],.43,pos[1]],'coral',{group:stool});groups.push(stool);
}
groups.push(table);
// Side bench.
const bench=[];
for(const [i,z] of [-.87,.07].entries())add('Bench leg '+i,'block',[.20,.35,.20],[2.6,.175,z],'dark',{group:bench});
add('Bench seat','slab',[.50,.15,1.35],[2.6,.425,-.4],'wood',{group:bench});
add('Bench back','slab',[.14,.42,1.35],[2.39,.71,-.4],'wood',{group:bench});groups.push(bench);
// Two rounded toy trees, with melded foliage.
for(const [i,x,z] of [[0,-3.1,-1.55],[1,3.1,-1.85]]){
 const tree=[];add('Tree trunk '+i,'cylinder',[.28,.75,.28],[x,.375,z],'wood',{group:tree});
 add('Leaf crown '+i,'sphere',[1.02,1,.96],[x,1.25,z],'leaf',{group:tree});
 add('Leaf crown top '+i,'sphere',[.74,.65,.74],[x,2.075,z],'leaf',{group:tree});groups.push(tree);
}
// Little Sadie waiting by the door.
const kitty=[],kx=-1.45,kz=2.8;
add('Kitty body','sphere',[.48,.56,.48],[kx,.28,kz],'cat',{group:kitty});
const face=add('Kitty head','block',[.52,.42,.48],[kx,.77,kz],'cat',{group:kitty});catFace(face);
for(const [i,x] of [kx-.16,kx+.16].entries()){
 const ear=add('Kitty ear '+i,'wedge',[.20,.22,.20],[x,1.09,kz+.08],'cat',{group:kitty});
 stroke(ear,5,[[320,205],[512,710],[704,205],[320,205]],'#df8f94',65);
}
add('Kitty tail','cylinder',[.14,.42,.14],[kx-.31,.21,kz],'cat',{group:kitty});groups.push(kitty);
for(const ids of [house,...groups])if(ids.length>=2)edit({type:'create-group',ids});
const model=editor.snapshot(),name="Sadie's Cat Café",encoded=encodeProjectFile(name,model);
writeFileSync(join(out,'sadies-cat-cafe.sadie.txt'),encoded);
console.log({name,pieces:model.pieces.length,groups:model.groups.length,commands:commands.length,art:model.pieces.reduce((s,p)=>s+p.art.length,0),bytes:Buffer.byteLength(encoded)});
