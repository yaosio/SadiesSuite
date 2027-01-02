// A small art kit rather than independently random furniture colors.
// Every finish uses ordinary validated material/color/tint fields.
import {floorRoomCells} from './floor-space.js?v=0.17.37';
const paint=(color,tint)=>Object.freeze({color,material:'paint',tint});
const wood=tint=>Object.freeze({color:'wood',material:'timber',tint});
const theme=(name,primary,accent,light,grain)=>Object.freeze({name,primary,accent,light:paint('cream',light),wood:wood(grain)});
export const DECOR_THEMES=Object.freeze([
 theme('Woodland',paint('sage','#8faf85'),paint('ochre','#d8ad70'),'#f1e9d3','#ab8867'),
 theme('Seaside',paint('azure','#78b4c0'),paint('sage','#b3cbb0'),'#f2ede0','#b4a18b'),
 theme('Strawberry',paint('coral','#d9999e'),paint('plum','#ac8eb6'),'#fff0e2','#bc9579'),
 theme('Twilight',paint('plum','#a596bd'),paint('azure','#93b8c6'),'#eee9f5','#9b8076'),
 theme('Sunshine',paint('ochre','#e7bc71'),paint('coral','#d89a82'),'#fff2d9','#b89876'),
]);
export const isDecorTheme=n=>Number.isInteger(n)&&n>=0&&n<DECOR_THEMES.length;
export const decorThemeFromSeed=seed=>(seed>>>0)%DECOR_THEMES.length;
const key=c=>[c.x,c.y,c.z].join(',');
export function floorDecorTheme(floor){
 const ordered=[...floor].sort((a,b)=>a.z-b.z||a.x-b.x);
 const chosen=ordered.find(c=>isDecorTheme(c.decorTheme));if(chosen)return chosen.decorTheme;
 // Old saved zones had their own random palettes. Give them a deterministic
 // common theme without requiring a destructive save migration.
 const first=ordered.find(c=>c.zones?.length);
 return first?decorThemeFromSeed(first.zones[0].seed):undefined;
}
export function decorThemeMap(cells,read=null){
 const mapped=new Map(),visited=new Set();
 for(const cell of cells){
  // No work on an entirely unfurnished town.
  if(cell.kind||(!cell.zones?.length&&cell.decorTheme===undefined)||visited.has(key(cell)))continue;
  const floor=read?read(cell).rooms:floorRoomCells(cells,cell),value=floorDecorTheme(floor);
  for(const c of floor){visited.add(key(c));if(value!==undefined)mapped.set(key(c),value)}
 }
 return mapped;
}
export function themedFinish(part,finish,index){
 if(index===undefined||!part.startsWith('furniture-'))return finish;
 const t=DECOR_THEMES[index],surface=style=>finish.material==='ceramic'||finish.material==='fabric'?{...style,material:finish.material}:style;
 if(finish.material==='timber')return t.wood;
 // Keep recognizable functional colors on fixtures and plants.
 if(/(?:sink|tap|lamp-stem|leaves|fruit|rocket-(?:foot|body|nose)|stack-(?:base|middle|upper|cap))$/.test(part))return finish;
 if(/(?:book|cup|bowl|pot|stool-seat|cushion)$/.test(part))return surface(t.accent);
 if(finish.color==='cream')return surface(t.light);
 return surface(t.primary);
}
