// Explicit architectural families; older plans without a style still replay
// exactly the original recipe. Shapes share ordinary model commands.
export const HOUSE_STYLES=Object.freeze(['cottage','townhouse','villa']);
export const houseStyleFromSeed=seed=>HOUSE_STYLES[(seed>>>8)%HOUSE_STYLES.length];
const footprints=Object.freeze({
 cottage:[[[0,0,0]],[[0,0,0],[1,0,0]],[[0,0,0],[1,0,0],[0,0,1]]],
 townhouse:[[[0,0,0]],[[0,0,0],[0,1,0]],[[0,0,0],[0,1,0],[0,2,0]]],
 villa:[[[0,0,0],[1,0,0]],[[0,0,0],[1,0,0],[0,0,1]],[[0,0,0],[1,0,0],[0,0,1],[1,0,1]],[[0,0,0],[0,1,0],[1,0,0]]]
});
export function houseFootprint(style,seed){
 const choices=footprints[style];if(!choices)throw Error('Unknown house style.');
 return choices[seed%choices.length].map(p=>[...p]);
}

// Six coordinated appearances per family, selected by the persisted direct
// house variant. Only exterior choices vary; room purposes, door and local
// footprint retain their existing checked geometry. The ordinary recipe
// remains available unchanged to older Workshop kits.
const roof=(form,height,finish,detail='')=>Object.freeze({form,height,finish,detail});
const palettes=[
 {color:'azure',material:'tile',tint:'#407e89'},
 {color:'coral',material:'tile',tint:'#b56650'},
 {color:'sage',material:'tile',tint:'#587d64'},
 {color:'plum',material:'tile',tint:'#786c91'},
 {color:'ochre',material:'tile',tint:'#b58a4b'},
 {color:'stone',material:'tile',tint:'#687d88'}
].map(Object.freeze);
const trim=[
 {color:'wood',material:'timber',tint:'#a8835e'},
 {color:'cream',material:'paint',tint:'#fff1d8'},
 {color:'sage',material:'paint',tint:'#547b66'},
 {color:'plum',material:'paint',tint:'#736789'},
 {color:'coral',material:'paint',tint:'#ac604e'},
 {color:'stone',material:'stone',tint:'#a6a7a1'}
].map(Object.freeze);
const look=(form,height,finish,wall,windows,detail,accent,awning,ornament='')=>Object.freeze({roof:roof(form,height,palettes[finish],ornament),wall,windows,detail,accent:trim[accent],awning});
const appearances=Object.freeze({
 cottage:Object.freeze([
  look('classic',.92,0,'plaster',1,'shutters',0,'striped'),
  look('ridge',1.18,1,'timber',1,'shutters',1,'canopy'),
  look('hip',.66,2,'plaster',2,'caps',2,'striped'),
  look('barrel',.78,3,'plaster',1,'box',1,'canopy'),
  look('tiered',.56,4,'stone',2,'band',1,'canopy','chimney'),
  look('ridge',.79,5,'plaster',1,'box',4,'striped')
 ]),
 townhouse:Object.freeze([
  look('terrace',.28,0,'plaster',2,'caps',1,'canopy'),
  look('tiered',.58,1,'stone',1,'band',1,'canopy','chimney'),
  look('hip',.86,2,'plaster',3,'caps',0,'canopy'),
  look('ridge',.48,3,'plaster',2,'box',3,'striped'),
  look('terrace',.36,4,'timber',1,'shutters',1,'canopy','tower'),
  look('barrel',.60,5,'plaster',2,'caps',5,'canopy')
 ]),
 villa:Object.freeze([
  look('cupola',.34,1,'plaster',3,'caps',1,'canopy'),
  look('hip',.72,1,'stone',2,'band',1,'canopy'),
  look('barrel',.64,2,'plaster',1,'box',0,'striped'),
  look('tiered',.62,3,'plaster',2,'caps',3,'canopy','chimney'),
  look('ridge',.93,4,'timber',2,'box',1,'canopy'),
  look('dome',.62,0,'plaster',1,'shutters',2,'canopy')
 ])
});
export function houseAppearance(style,variant){return appearances[style]?.[variant]??null}
