// Adding a discovery is a data change, not a new branch in a brush, model
// search, or renderer. All visual assets fit inside the authored Nature patch.
const gate=(fact,op,value)=>({fact,op,value});
const term=(fact,from,to,weight)=>({fact,from,to,weight});
const r=(id,subject,base,when,terms,output,requirements=[])=>({id,subject,slot:'appearance',base,gate:when,terms,requirements,output});
export const NATURE_RECIPES=Object.freeze([
 r('meadow','nature',.3,gate('type','eq','nature'),[term('pathDistance',2,8,.35),term('houseDistance',2,8,.2)],{assets:['wildflower-clump','nature-fern','wildflower-clump','nature-shrubs'],orient:'fixed',ground:'meadow'}),
 r('woodland','nature',.12,gate('natureCount','gte',3),[term('natureCount',2,7,.98),term('pathDistance',2,7,.25),term('houseDistance',2,7,.25)],{assets:['oak-tree','pine-tree','blossom-tree','nature-shrubs'],orient:'fixed',ground:'wood'},[gate('pathDistance','gte',2.2),gate('houseDistance','gte',2.4)]),
 r('wayside','nature',.64,gate('pathDistance','lte',2.5),[term('pathDistance',2.5,.7,.45)],{assets:['flower-border','wildflower-clump','flower-border','nature-shrubs'],orient:'path',ground:'garden'}),
 r('wayside-feature','nature',1.05,gate('pathDistance','lte',2.5),[term('pathDistance',2.5,.7,.35)],{assets:['stone-seat','garden-lantern','path-signpost'],orient:'path',ground:'garden'},[gate('featured','eq',true)]),
 r('front-garden','nature',.75,gate('houseDistance','lte',3.6),[term('houseDistance',3.6,.2,.45),term('doorDistance',5,1.2,.3)],{assets:['courtyard-planter','flower-border','flower-barrel','nature-shrubs'],orient:'house',ground:'garden'}),
 r('orchard','nature',.86,gate('natureCount','gte',4),[term('natureCount',4,8,.25)],{assets:['blossom-tree','blossom-tree','wildflower-clump'],orient:'fixed',ground:'wood'},[gate('houseDistance','lte',4),gate('pathDistance','gte',2.0)]),
 r('doorstep','nature',1.24,gate('doorDistance','lte',2),[term('doorDistance',2,.5,.35)],{assets:['courtyard-planter','flower-barrel','flower-border'],orient:'house',ground:'garden'}),
 r('pocket-park','nature',1.42,gate('insideLoop','eq',true),[term('natureCount',0,5,.28)],{assets:['blossom-tree','wildflower-clump','nature-shrubs','flower-border'],orient:'fixed',ground:'park'}),
 r('park-edge','nature',1.66,gate('insideLoop','eq',true),[term('pathDistance',2,.7,.1)],{assets:['stone-seat','garden-bench','flower-border'],orient:'path',ground:'park'},[gate('pathDistance','lte',1.8),gate('featured','eq',true)]),
 r('courtyard-garden','nature',1.85,gate('insideLoop','eq',true),[term('houseCount',3,6,.2)],{assets:['courtyard-planter','flower-border','garden-lantern'],orient:'path',ground:'garden'},[gate('houseCount','gte',3)]),
 r('park-seat','nature',2.14,gate('parkSeat','eq',true),[],{assets:['stone-seat','garden-bench'],orient:'path',ground:'park'}),
 r('park-centerpiece','nature',2.2,gate('centerpiece','eq',true),[],{assets:['garden-fountain','birdbath'],orient:'fixed',ground:'park'}),
 // A featured patch outside a plausible race loop can become a tiny
 // trackside amenity, without adding controls or changing authored land.
 r('race-side','nature',2.04,gate('standScore','gte',.55),[],{assets:['spectator-stand','spectator-stand','ticket-kiosk','spectator-stand','race-barrier'],orient:'path',ground:'garden'},[gate('insideLoop','eq',false),gate('featured','eq',true),gate('pathDistance','lte',2),gate('loopLength','gte',18),gate('loopAspect','gte',1.15),gate('insideNature','lte',1),gate('insideHouses','lte',0)]),
 r('trail','road',.4,gate('type','eq','road'),[],{surface:'trail'}),
 r('garden-walk','road',.75,gate('natureCount','gte',2),[term('natureCount',2,5,.45)],{surface:'garden'}),
 r('village-street','road',.75,gate('houseCount','gte',2),[term('houseCount',2,5,.5),term('doorDistance',5,.9,.18)],{surface:'street'}),
 r('crossroads','road',1.12,gate('junction','eq',true),[term('houseCount',0,4,.2)],{surface:'square'},[gate('houseCount','gte',2)]),
 r('storybook-race','road',2.05,gate('standScore','gte',.55),[term('loopAspect',1.2,2.5,.2),term('standScore',.55,1,.25)],{surface:'raceway',activity:'race'},[gate('inLoop','eq',true),gate('loopLength','gte',18),gate('loopAspect','gte',1.15),gate('insideNature','lte',1),gate('insideHouses','lte',0)]),
 r('courtyard-walk','road',1.55,gate('adjacentHouses','gte',3),[term('adjacentHouses',3,6,.2)],{surface:'square',activity:'courtyard'},[gate('inLoop','eq',true),gate('insideHouses','lte',0),gate('insideNature','lte',1)]),
 r('park-promenade','road',1.48,gate('insideNature','gte',2),[term('insideNature',2,6,.1)],{surface:'promenade',activity:'park'},[gate('inLoop','eq',true),gate('insideHouses','lte',0)]),
 r('promenade','road',1.28,gate('inLoop','eq',true),[term('natureCount',0,4,.15)],{surface:'promenade'}),
]);
export const NATURE_ROAD_STYLES=Object.freeze({trail:{paving:'#d2bd9f',edge:'#b49f80',material:'paving',offset:0},garden:{paving:'#d0caac',edge:'#9fae83',material:'paving',offset:.001},street:{paving:'#b0bdb4',edge:'#929d94',material:'stone',offset:.002},promenade:{paving:'#d5aa91',edge:'#b78e75',material:'paving',offset:.003},square:{paving:'#c5b7a5',edge:'#9f9b8e',material:'tile',offset:.0035},raceway:{paving:'#607471',edge:'#cc8c77',material:'paint',offset:.005}});

export const NATURE_GROUND_COLORS=Object.freeze({meadow:'#9eba78',wood:'#789764',garden:'#b3b582',park:'#8eb570'});

// Low-growing decorative plants may use more of an already reserved
// patch than their nominal stand-alone model. Large trees, seating,
// landmarks and racing props retain the original placement scale.
export const BOTANICAL_PATCH_GROWTH=Object.freeze({'wildflower-clump':1.45,'nature-fern':1.45,'nature-shrubs':1.35,'flower-border':1.45,'mushroom-patch':1.4,'flower-pot':1.45});
