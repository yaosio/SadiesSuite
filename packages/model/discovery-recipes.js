// Soft local context terms; only true activity safety is gated strictly.
// Existing authored reservations, road widths and topology are unchanged.
import {NATURE_RECIPES} from './nature-recipes.js?v=0.17.38';
const g=(fact,op,value)=>({fact,op,value}),t=(fact,from,to,weight)=>({fact,from,to,weight});
const r=(id,subject,slot,base,gate,terms,output,requirements=[])=>({id,subject,slot,base,gate,terms,output,requirements});
const nature=(id,base,gate,terms,assets,orient='fixed',ground='garden',requirements=[])=>r(id,'nature','appearance',base,gate,terms,{assets,orient,ground},requirements);
// A venue defines its semantic decoration vocabulary once. Every role
// has a compatible palette, including the unfeatured default; ordinary
// recipes cannot outscore a venue-compatible role by accumulating facts.
// Region membership and boundary proximity determine theme, not asset IDs.
export const DECORATION_THEMES=Object.freeze([
 {id:'race',surface:'raceway',visible:'raceVisible',radius:4,roles:[
  {id:'edge',base:.5,assets:['race-barrier','race-barrier','race-start-totem'],orient:'path'},
  {id:'infield',base:1,needs:[g('decorZone','eq','inside')],assets:['race-barrier','race-start-totem'],orient:'path'},
  {id:'amenity',base:1.5,needs:[g('decorZone','eq','outside'),g('featured','eq',true)],assets:['spectator-stand','ticket-kiosk','spectator-stand'],orient:'path'}
 ]}
]);
const themeRules=DECORATION_THEMES.flatMap(theme=>theme.roles.map(role=>r(
 'venue-'+theme.id+'-'+role.id,'venue:'+theme.id,'appearance',role.base,g('decorTheme','eq',theme.id),[],
 {assets:role.assets,orient:role.orient,ground:role.ground??'garden'},role.needs??[]
)));
export const DECORATION_THEME_RADIUS=Math.max(0,...DECORATION_THEMES.map(t=>t.radius));
// The old road loop recipes are replaced by one authoritative region rule.
// Isolated paths and ordinary small contextual decoration coexist.
export const DISCOVERY_RECIPES=Object.freeze([
 ...NATURE_RECIPES.filter(q=>!['storybook-race','courtyard-walk','park-promenade','promenade','race-side'].includes(q.id)),
 ...themeRules,
 nature('woodland-edge',.71,g('natureCount','gte',2),[t('natureCount',2,7,.24),t('houseDistance',1,8,.24)],['mushroom-patch','nature-fern','birdbath'],'fixed','wood'),
 nature('picnic-grove',1.20,g('featured','eq',true),[t('natureCount',1,5,.30),t('pathDistance',4,1,.18)],['picnic-table','garden-bench','blossom-tree'],'path','park',[g('natureCount','gte',2)]),
 nature('mailbox-lane',1.06,g('houseCount','gte',2),[t('doorDistance',5,1,.25),t('pathDistance',3,1,.12)],['town-postbox','flower-barrel','planter-trough'],'house','garden',[g('featured','eq',true)]),
 nature('little-market',1.20,g('junction','eq',true),[t('houseCount',1,4,.28)],['market-stall','street-clock','planter-trough'],'path','garden',[g('featured','eq',true)]),
 nature('quiet-water-garden',1.36,g('natureCount','gte',3),[t('natureCount',3,7,.30),t('houseDistance',2,6,.18)],['birdbath','garden-fountain'],'fixed','park',[g('featured','eq',true),g('pathDistance','lte',3),g('houseDistance','gte',3)]),
 nature('social-square-seat',1.41,g('regionTheme','eq','social'),[t('houseCount',1,5,.3)],['stone-seat','street-clock','market-stall'],'path','garden',[g('featured','eq',true),g('pathDistance','lte',2.5)]),
 nature('flower-loop-edge',1.32,g('regionTheme','eq','flowers'),[t('natureCount',0,4,.23)],['flower-border','planter-trough','garden-bench'],'path','park',[g('pathDistance','lte',2.5)]),
 nature('apartment-mail-lobby',1.59,g('tallHouseCount','gte',1),[t('tallHouseCount',1,3,.30),t('doorDistance',4,1,.15)],['apartment-mailboxes','parcel-crate','town-postbox'],'house','garden',[g('featured','eq',true),g('houseDistance','lte',4)]),
 nature('woodland-rest-stop',1.18,g('natureCount','gte',3),[t('natureCount',3,6,.36),t('houseDistance',2,8,.27)],['wishing-well','mushroom-patch','garden-lantern'],'path','wood',[g('pathDistance','lte',3),g('houseDistance','gte',4),g('featured','eq',true)]),
 nature('garden-gateway',1.22,g('natureCount','gte',2),[t('pathDistance',3,1,.3)],['flower-barrel','planter-trough','path-signpost'],'path','garden',[g('pathDistance','lte',2.5),g('featured','eq',true)]),
 nature('civic-clock-corner',1.38,g('junction','eq',true),[t('houseCount',2,5,.35)],['street-clock','town-postbox','garden-lantern'],'path','garden',[g('houseCount','gte',2),g('featured','eq',true)]),
 nature('orchard-picnic',1.16,g('natureCount','gte',4),[t('natureCount',4,7,.25),t('pathDistance',2,6,.25)],['picnic-table','blossom-tree','wishing-well'],'fixed','wood',[g('pathDistance','gte',2),g('houseDistance','gte',3),g('featured','eq',true)]),
 r('tower-lane','road','appearance',1.03,g('tallHouseCount','gte',1),[t('tallHouseCount',1,3,.25),t('doorDistance',5,1,.12)],{surface:'street'}),
 r('garden-market-lane','road','appearance',.85,g('natureCount','gte',2),[t('natureCount',2,5,.22),t('houseCount',1,4,.31)],{surface:'square'},[g('houseCount','gte',1)]),
 r('curved-green-lane','road','appearance',.73,g('natureCount','gte',1),[t('natureCount',1,4,.35),t('houseDistance',1,6,.15)],{surface:'garden'}),
 // Regional appearance has a broad fallback, soft style scores, independent
 // accessory themes, and competition with local activity diversity.
 r('loop-promenade','region','surface',.65,g('type','eq','region'),[t('length',6,25,.23)],{surface:'promenade',kind:'walk'}),
 r('loop-park','region','surface',.35,g('type','eq','region'),[t('insideNature',0,2,1.2),t('insideNature',2,5,.20),t('adjacentHouses',0,4,.08)],{surface:'promenade',kind:'park'}),
 r('loop-courtyard','region','surface',.30,g('type','eq','region'),[t('adjacentHouses',0,4,.85),t('insideNature',2,0,.10)],{surface:'square',kind:'courtyard'}),
 r('loop-race','region','surface',.04,g('type','eq','region'),[t('length',10,20,.20),t('area',3,14,.10),t('gapRatio',.40,0,.18),t('raceContext',0,1,.40),t('raceShape',0,1,.35),t('insideNature',2,0,.07),t('insideNature',1,2,-.55),t('insideHouses',0,1,-.70),t('racePressure',0,1,-1.40)],{surface:'raceway',kind:'race'},[g('raceContext','gte',.40)]),
 r('loop-flowers','region','ornament',.50,g('type','eq','region'),[t('insideNature',0,4,.30)],{theme:'flowers'}),
 r('loop-social','region','ornament',.45,g('type','eq','region'),[t('adjacentHouses',0,5,.45)],{theme:'social'}),
 r('loop-sport','region','ornament',.40,g('type','eq','region'),[t('standScore',0,1,.65)],{theme:'sport'}),
]);
