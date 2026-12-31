// Compound outdoor destinations reference the same independent household
// objects used in Workshop. Each recipe has a level base, optional raised
// paths, and asset-local object positions; all are ordinary checked solids.
const site=(surface,parts,paths=[])=>Object.freeze({surface:Object.freeze(surface),parts:Object.freeze(parts.map(Object.freeze)),paths:Object.freeze(paths.map(Object.freeze))});
export const GROWTH_SITE_RECIPES=Object.freeze({
 'village-square':site({size:[7.9,.125,7.5],material:'grass',color:'sage',tint:'#97b976'},[
  ['garden-fountain',0,0,1.6,.25],['garden-bench',-2.35,1.15],['garden-bench',2.35,1.15],
  ['oak-tree',-2.9,-2.5],['oak-tree',2.9,-2.5],['oak-tree',-2.9,2.5],['oak-tree',2.9,2.5],
  ['flower-pot',-1.8,-1.55],['flower-pot',1.8,-1.55],['flower-pot',-1.8,1.55],['flower-pot',1.8,1.55]
 ],[
  [0,0,2.8,2.8],[0,2.575,1,2.35],[0,-2.575,1,2.35],[2.675,0,2.55,1],[-2.675,0,2.55,1]
 ]),
 'pocket-park':site({size:[3.4,.125,3.2],material:'grass',color:'sage',tint:'#9fbd78'},[
  ['oak-tree',-1.03,-.85],['oak-tree',1.03,-.85],['garden-bench',0,.95],
  ['flower-pot',-1.15,1.05],['flower-pot',1.15,1.05]
 ]),
 'orchard':site({size:[4.3,.125,4.4],material:'grass',color:'sage',tint:'#b9c788'},[
  ['oak-tree',-1.2,-1.45],['oak-tree',1.2,-1.45],['oak-tree',-1.2,0],['oak-tree',1.2,0],['oak-tree',-1.2,1.45],['oak-tree',1.2,1.45]
 ],[[0,0,.7,4.4]])
});
