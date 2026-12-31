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
